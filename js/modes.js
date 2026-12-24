/* Modes de jeu, choisis après JOUER (24/12/2026) : partie normale (jeu.js), Chrono 60 s, Trouve l'infraction (scènes : infractions.js).
   Chacun a son record ; ces parties n'entrent pas dans les dix meilleurs scores. */
(() => {
const { $, S, SC, lire, garder, note, vibrer, apres, bandeau, flotte, expliquer, enchainer } = Jeu, { le, majuscule } = INFRACTIONS;
const DUREE = 60, FAUTE = 3, GAIN = 10; // secondes, secondes perdues par erreur, pièces par bonne réponse
const FIGE = 1700; // arrêt sur image à la fin du film, avant qu'il recommence
const pluriel = (n, un, des) => n > 1 ? des : un;
const MODES = {
  chrono: { unite: n => pluriel(n, 'bonne réponse', 'bonnes réponses'), texte: n => `${n} ${pluriel(n, 'bonne réponse', 'bonnes réponses')} en 60 secondes` },
  infraction: { unite: n => pluriel(n, 'infraction trouvée', 'infractions trouvées'), texte: n => `${n} ${pluriel(n, 'infraction trouvée', 'infractions trouvées')}` }
};
const record = mode => +lire(mode) || 0;

/* ---------- Écran de choix ---------- */
function choisir() {
  Jeu.duel?.quitter(); Jeu.stopper(); S.phase = 'modes'; S.valid = null;
  const best = +lire('best') || 0, textes = { normal: best && `Record : ${best}`, chrono: record('chrono') && `Record : ${record('chrono')}`, infraction: record('infraction') && `Record : ${record('infraction')}` };
  for (const b of document.querySelectorAll('.carteMode')) b.querySelector('small').textContent = textes[b.dataset.mode] || '';
  Jeu.ecran('modes');
}
// Le tutoriel, à la première partie : inutile pour les infractions, où l'on ne touche qu'un conducteur.
const LANCER = { normal: () => Jeu.commencer(() => QP.startGame()), chrono: () => Jeu.commencer(() => QP.startGame(Jeu.hasard(), null, 'chrono')), infraction: () => QP.startGame(Jeu.hasard(), null, 'infraction') };
for (const b of document.querySelectorAll('.carteMode')) b.onclick = () => LANCER[b.dataset.mode]();
$('modesFermer').onclick = () => Jeu.accueil();

/* ---------- Commun ---------- */
function depart() {
  if (S.mode === 'chrono') Jeu.annoncer('⏱️ 60 SECONDES', 'Réponds juste, et vite !'); else Jeu.annoncer('🕵️ Qui est en tort ?', 'Regarde bien, puis touche-le');
}
// Temps au début de chaque situation : un seul compte à rebours en chrono, un temps par scène pour les infractions.
function temps() {
  if (S.mode === 'chrono') { if (S.tours <= 1) S.limit = S.sTime = DUREE; }
  else S.limit = S.sTime = Math.max(6, 14 - 0.4 * S.score);
}
function gagne() { S.score++; S.reussies++; S.streak++; if (S.streak === Jeu.BRASIER) Jeu.sonFeu(); Jeu.garage.gagner(GAIN); flotte('+1', true); bandeau(); }
function finir() {
  Jeu.stopper(); S.phase = 'over'; figer();
  const { mode, score } = S, avant = record(mode), chrono = mode === 'chrono';
  if (!S.valid) garder(mode, Math.max(avant, score));
  $('over').className = 'ov fin-' + mode; Jeu.ecran('over');
  $('choix').classList.remove('on');
  $('overTitre').textContent = chrono ? 'TERMINÉ !' : 'GAME OVER';
  $('oSous').textContent = chrono ? 'Les 60 secondes sont passées' : 'Tu n’as plus de vies';
  $('oScore').textContent = score; $('oUnite').textContent = MODES[mode].unite(score);
  const fautes = S.erreurs.length;
  $('oBilan').textContent = (chrono ? fautes ? `${fautes} ${pluriel(fautes, 'erreur', 'erreurs')}` : score ? 'Sans une erreur !' : 'Rien touché' : `Tenu ${Jeu.duree(S.gTime)}`) + (S.pieces ? ` · +${S.pieces} 🪙` : '');
  $('oBest').textContent = score > avant ? '🏆 Nouveau record !' : 'Record : ' + avant;
  $('oVs').textContent = ''; Jeu.regleRatee();
  $('share').textContent = 'PARTAGER MON SCORE'; $('shareTxt').classList.remove('on');
  if (chrono) Jeu.sonNiveau(); else Jeu.sonFin(); vibrer(chrono ? [60, 60, 200] : 500);
}
const partager = () => Jeu.partager(`J’ai fait ${MODES[S.mode].texte(S.score)} sur « Qui passe ? » 🚦 Tu fais mieux ?${Jeu.lienVers('').replace(/#$/, '')}`, $('share'), $('shareTxt'));
const resume = () => [record('chrono') && `⏱️ Chrono : ${record('chrono')}`, record('infraction') && `🕵️ Infractions : ${record('infraction')}`, +lire('zigzag') && `🎉 Zigzag trouvé ${lire('zigzag')} fois`].filter(Boolean).join(' · ');

/* ---------- Chrono 60 s : ni vies ni cartes, une erreur coûte trois secondes ---------- */
function reussi(ms) { gagne(); Jeu.sonBravo(S.streak); apres(Math.min(ms, 700), enchainer); }
function choc(ms, arreter) {
  S.sTime = Math.max(0, S.sTime - FAUTE); bandeau();
  expliquer('✗ ' + S.cur.bref, true); flotte(`−${FAUTE} s`);
  note(220, 0, 0.25, 0.28, 'sawtooth', 90); vibrer(160);
  apres(ms, () => { arreter(); Jeu.bruit(0.4, 0.5, 'lowpass', 1600, 120); secouer(); });
  apres(ms + 650, enchainer);
}
const secouer = () => { if (!Jeu.calme.matches) $('stage').animate([0, -9, 8, -5, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), 300); };

/* ---------- Trouve l'infraction ---------- */
let films = [];
// Une scène dessinée exprès, une situation du jeu, et ainsi de suite.
function dossiers(seed) {
  const r = Jeu.rng(seed), a = Jeu.melange(INFRACTIONS.FAITES, r), b = Jeu.melange(calculees(), r);
  return Array.from({ length: 2 * Math.max(a.length, b.length) }, (_, i) => i % 2 ? b[(i >> 1) % b.length] : a[(i >> 1) % a.length]);
}
let liste = null;
const calculees = () => liste ||= INFRACTIONS.calculees([...SC, ...SUITE]);
// Tous roulent pendant `ms`, l'image s'arrête, puis le film recommence. Il s'arrête plus tôt si le fautif va sortir de l'écran.
function filmer() {
  const s = S.cur, pas = 40, dep = v => s.dep?.[v.id] || 0, b = $('svg').viewBox.baseVal;
  const course = v => { const pts = Dessin.chemin(s, v); return pts.length < 2 ? null : v.vit ? constante(pts, v.vit) : Dessin.trajet(v, pts, INFRACTIONS.ALLURE); };
  const dedans = ([x, y]) => x > b.x + 30 && x < b.x + b.width - 30 && y > b.y + 30 && y < b.y + b.height - 30;
  let ms = s.ms; const fautif = s.v.find(v => v.id === s.order[0]), sien = course(fautif);
  for (let t = pas, vu = false; sien && t <= ms; t += pas) { const la = dedans(Dessin.position(sien, t - dep(fautif))); if (vu && !la) ms = t - pas; vu ||= la; }
  const total = ms + FIGE;
  films = s.v.flatMap(v => {
    const c = course(v), images = []; if (!c) return [];
    for (let t = 0; t <= ms; t += pas) images.push({ transform: Dessin.tf(Dessin.position(c, t - dep(v))), offset: t / total });
    images.push({ ...images[images.length - 1], offset: 1 });
    if (v.type === 'pieton') v.el.classList.add('marche');
    return [v.el.animate(images, { duration: total, iterations: Infinity })];
  });
}
function constante(pts, vit) { let d = 0; const t = pts.map((p, i) => (d += i && Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) / vit); return { pts, t }; }
function figer() { for (const f of films) f.pause(); films = []; for (const e of document.querySelectorAll('#svg .marche')) e.classList.remove('marche'); }
// Celui dont le dessin est sous le doigt ; à défaut, celui dont la zone de toucher est là.
function vise(ev) {
  const la = document.elementsFromPoint(ev.clientX, ev.clientY).filter(e => e.closest('#layer .veh'));
  return (la.find(e => e.getAttribute('fill') !== 'transparent') || la[0])?.closest('.veh');
}
function accuser(v) {
  if (v.id !== S.cur.order[0]) return Jeu.rate(`Non, pas ${le(v)} !`);
  S.phase = 'anim'; figer(); designer();
  expliquer('✓ ' + S.cur.bref); gagne();
  [0, 1, 2, 3].forEach(i => note(i % 2 ? 660 : 880, i * 0.13, 0.13, 0.13, 'square')); vibrer([30, 40, 30]);
  apres(1500, enchainer);
}
// Le fautif, entouré de rouge et nommé.
function designer() {
  const f = S.cur.v.find(v => v.id === S.cur.order[0]), m = new DOMMatrix(getComputedStyle(f.el).transform), [L] = Dessin.GABARIT[f.type], r = Math.min(44, L + 9), b = $('svg').viewBox.baseVal, y = m.f + (f.type === 'pieton' ? -14 : 0);
  const haut = y - r - 16 > b.y + 8, x = Math.max(b.x + 46, Math.min(b.x + b.width - 46, m.e));
  $('svg').insertAdjacentHTML('beforeend', `<g class="tort" pointer-events="none"><circle cx="${m.e}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="7"/><circle cx="${m.e}" cy="${y}" r="${r}" fill="none" stroke="#e30b17" stroke-width="4"/><g transform="translate(${x} ${haut ? y - r - 14 : y + r + 14})"><rect x="-39" y="-12" width="78" height="24" rx="12" fill="#e30b17" stroke="#fff" stroke-width="2"/><text y="5" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">EN TORT</text></g></g>`);
}
function rate(titre) {
  const s = S.cur, f = s.v.find(v => v.id === s.order[0]);
  figer(); designer();
  if (!S.valid?.infini) S.lives = Math.max(0, S.lives - 1);
  S.erreurs.push(s); bandeau();
  note(220, 0, 0.35, 0.28, 'sawtooth', 90); vibrer(200); secouer();
  apres(1600, () => {
    if (S.lives <= 0) return finir();
    S.phase = 'carte';
    $('cTitle').textContent = titre; $('cTag').textContent = s.tag; $('cExpl').textContent = s.expl;
    $('cOrder').textContent = `En tort : ${le(f)}`; $('cNext').textContent = 'CONTINUER';
    Jeu.ecran('card');
  });
}
const consigne = s => S.valid?.reponse ? `En tort : ${le(s.v.find(v => v.id === s.order[0]))} · ${s.src}` : 'Qui est en tort ? Touche-le !';

Jeu.modes = { MODES, DUREE, choisir, depart, temps, reussi, choc, finir, partager, resume, dossiers, filmer, vise, accuser, rate, consigne };
QP.modes = { choisir, dossiers, calculees };
})();
