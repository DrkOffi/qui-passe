/* Boucle de jeu, accueil, tutoriel, sons, défis. Le dessin et les trajectoires sont dans dessin.js. */
(() => {
const { dessiner, chemin, chemins, trajet, position, touche, tf, rot, BRAS } = Dessin;
const SC = window.SC;
const $ = id => document.getElementById(id);
const svg = $('svg');
const S = { phase: 'accueil', lives: 3, score: 0, gTime: 90, sTime: 10, k: 0, cur: null };
const PARTIE = 90, LIMITE_MAX = 10, LIMITE_MIN = 6, LIMITE_PAS = 0.2; // en secondes
const QUOTA = [2, 3, 3, 4, 4, 3]; // situations par niveau au premier passage
const calme = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Mémoire ---------- */
const lire = cle => { try { return localStorage.getItem('quipasse_' + cle); } catch (e) { return null; } };
const garder = (cle, val) => { try { localStorage.setItem('quipasse_' + cle, val); } catch (e) {} };

/* ---------- Aléatoire reproductible (pour les défis) ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function melange(liste, r) { const a = liste.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Niveaux croissants avec quelques situations de chacun, puis tout le reste mélangé.
function serie(seed) {
  const r = rng(seed), suite = [], reste = [];
  QUOTA.forEach((n, i) => { const m = melange(SC.filter(s => s.lvl === i + 1), r); suite.push(...m.slice(0, n)); reste.push(...m.slice(n)); });
  return suite.concat(melange(reste, r));
}

/* ---------- Minuteries : toutes annulées au changement d'écran ou de situation ---------- */
let tour = 0;
const apres = (ms, f) => { const t = tour; setTimeout(() => { if (t === tour) f(); }, ms); };

/* ---------- Plateau ---------- */
// Cadre le dessin pour remplir l'écran : au moins 340 unités visibles, `bas` pixels réservés à la bulle.
let reserve = 0;
function cadrer() {
  const w = $('stage').clientWidth, h = $('stage').clientHeight;
  if (!w || !h) return;
  const u = 340 / Math.min(w, h);
  svg.setAttribute('viewBox', `${200 - w * u / 2} ${Math.min(200 - (h - reserve) * u / 2, 600 - h * u)} ${w * u} ${h * u}`);
}
new ResizeObserver(() => { cadrer(); if (S.phase === 'tuto') placerBulle(); }).observe($('stage'));

function montrer(s) {
  tour++;
  Object.assign(S, { cur: JSON.parse(JSON.stringify(s)), k: 0, vertA: 0, courses: [] });
  const choix = s.mode === 'choix';
  $('choix').classList.toggle('on', choix && S.phase !== 'accueil');
  if (choix) { $('question').textContent = s.q; s.choix.forEach((t, i) => $('choix' + i).textContent = t); }
  $('blast').innerHTML = '';
  cadrer();
  const els = dessiner(svg, S.cur);
  for (const v of S.cur.v) v.el = els[v.id];
}
svg.addEventListener('pointerdown', e => {
  const el = e.target.closest('.veh');
  if (el) { e.preventDefault(); toucher(el.dataset.id); }
});
const vehiculeDe = id => S.cur.v.find(v => v.id === id);
const feuDe = v => v.type === 'pieton' ? v.feu : S.cur.signs[v.from];

function lancer(v, course, attente = 0) {
  const { pts, t, duree } = course;
  if (v.type === 'pieton') { apres(attente, () => v.el.classList.add('marche')); apres(attente + duree, () => v.el.classList.remove('marche')); }
  return v.el.animate(pts.map((p, i) => ({ transform: tf(p), offset: Math.min(1, t[i] / duree) })), { duration: duree, delay: attente, fill: 'forwards' });
}
// Deux trajets minutés se touchent-ils ?
function seCroisent(a, b) {
  for (let t = Math.max(a.dep, b.dep), fin = Math.min(a.dep + a.duree, b.dep + b.duree); t < fin; t += 40)
    if (touche(a.v, position(a, t - a.dep), b.v, position(b, t - b.dep), 9)) return true;
  return false;
}
// Fait partir un véhicule ; il attend son feu et que la voie soit libre. Rend l'attente en ms.
function partir(v, allure = 1) {
  const maintenant = performance.now(), course = trajet(v, chemin(S.cur, v), allure);
  v.passe = true; v.el.classList.add('done');
  course.dep = Math.max(maintenant, feuDe(v) === 'rouge' && !v.sirene ? S.vertA : 0);
  // On laisse le piéton finir de traverser, même s'il est encore sur l'autre voie.
  for (const c of S.courses) if (c.v.type === 'pieton') course.dep = Math.max(course.dep, c.dep + c.duree);
  for (let i = 0; i < 120 && S.courses.some(c => seCroisent(c, course)); i++) course.dep += 50;
  S.courses.push(course);
  lancer(v, course, course.dep - maintenant);
  return course.dep - maintenant;
}
// Quand tous ceux qui avaient le vert sont passés : orange, rouge, puis vert pour ceux qui attendaient.
// Si c'est un piéton qui attend, seul son bonhomme passe au vert, une fois les voitures au rouge.
function basculerFeux() {
  const reste = S.cur.v.filter(v => !v.passe), pieton = reste.some(v => v.type === 'pieton' && v.feu === 'rouge');
  if (S.vertA || reste.some(v => feuDe(v) === 'vert') || !reste.some(v => feuDe(v) === 'rouge')) return;
  const mettre = (panneau, etat) => svg.querySelectorAll(`[data-panneau="${panneau}"] .light`).forEach(l => l.dataset.state = etat);
  const delai = pieton ? 1500 : 1100;
  apres(350, () => mettre('vert', 'orange'));
  apres(900, () => mettre('vert', 'rouge'));
  apres(delai, () => mettre(pieton ? 'feuPieton' : 'rouge', 'vert'));
  S.vertA = performance.now() + delai + (pieton ? 150 : 0);
}

/* ---------- Sons ---------- */
let audio = null, muet = lire('muet') === '1';
const chut = () => { try { speechSynthesis.cancel(); } catch (e) {} };
function afficherSon() { $('mute').textContent = muet ? '🔇' : '🔊'; $('mute').setAttribute('aria-label', muet ? 'Remettre le son' : 'Couper le son'); }
afficherSon();
$('mute').onclick = () => { muet = !muet; garder('muet', muet ? '1' : '0'); afficherSon(); if (muet) chut(); };
// Les navigateurs n'autorisent le son qu'après un geste du joueur.
document.addEventListener('pointerdown', () => {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
});
function note(freq, debut, duree, volume = 0.2, forme = 'triangle', fin = freq) {
  if (muet || !audio) return;
  const t = audio.currentTime + debut, o = audio.createOscillator(), g = audio.createGain();
  o.type = forme; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(fin, t + duree);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + duree);
}
const sonBravo = () => { note(660, 0, 0.12); note(990, 0.09, 0.18); };
const sonFin = () => { [440, 370, 311, 262].forEach((f, i) => note(f, i * 0.22, 0.3, 0.25, 'square')); note(196, 0.9, 1.3, 0.3, 'square', 49); };
function sonBoum() {
  if (muet || !audio) return;
  const t = audio.currentTime, buf = audio.createBuffer(1, audio.sampleRate * 1.2, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5) * 0.7;
  const bruit = audio.createBufferSource(), grave = audio.createBiquadFilter();
  bruit.buffer = buf; grave.type = 'lowpass';
  grave.frequency.setValueAtTime(3500, t); grave.frequency.exponentialRampToValueAtTime(90, t + 1);
  bruit.connect(grave); grave.connect(audio.destination); bruit.start(t);
  note(130, 0, 0.9, 0.7, 'sine', 28);
}
function dire(txt) {
  chut();
  if (muet || !window.speechSynthesis) return;
  try { const u = new SpeechSynthesisUtterance(txt); u.lang = 'fr-FR'; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) {}
}
const vibrer = motif => { try { navigator.vibrate && navigator.vibrate(motif); } catch (e) {} };

function boum() {
  sonBoum(); vibrer([200, 60, 300]);
  const boite = $('blast'); boite.innerHTML = '';
  const ajoute = (cls, txt, images, duration, delay = 0) => {
    const e = document.createElement('div'); e.className = cls; e.textContent = txt; boite.appendChild(e);
    e.animate(images, { duration, delay, easing: 'cubic-bezier(.15,.8,.3,1)' }); return e;
  };
  if (!calme.matches) {
    ajoute('flash', '', [{ opacity: 0.95 }, { opacity: 0 }], 350);
    for (const d of [0, 130, 260]) ajoute('ring', '', [{ opacity: 1, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(4.5)' }], 800, d);
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * 2 * Math.PI, dist = 110 + Math.random() * 170, taille = 8 + Math.random() * 16;
      const b = ajoute('bit', '', [{ opacity: 1, transform: 'translate(0,0)' },
        { opacity: 0, transform: `translate(${Math.cos(a) * dist}px,${Math.sin(a) * dist}px) rotate(${Math.random() * 720}deg)` }], 700 + Math.random() * 500);
      b.style.width = b.style.height = taille + 'px';
      b.style.background = ['#ef4444', '#f97316', '#facc15', '#475569'][i % 4];
    }
    $('stage').animate([[0, 0], [-20, 10], [18, -12], [-15, -8], [12, 9], [-7, 4], [4, -2], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px,${y}px) rotate(${x / 8}deg)` })), { duration: 650 });
  }
  const pop = calme.matches ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
    : [{ opacity: 0, transform: 'scale(.1) rotate(-15deg)' }, { opacity: 1, transform: 'scale(1.35) rotate(6deg)', offset: 0.25 }, { opacity: 1, transform: 'scale(1.1) rotate(-3deg)', offset: 0.8 }, { opacity: 0, transform: 'scale(1.3)' }];
  ajoute('emo', '💥', pop, 1100);
  ajoute('txt', 'BOUM !', pop, 1100);
}

/* ---------- Partie ---------- */
const hasard = () => 1000 + Math.floor(Math.random() * 9000);
let defi = lireCode(location.hash);

function ecran(id) { // affiche un écran, ou aucun
  for (const e of document.querySelectorAll('.ov')) e.classList.toggle('on', e.id === id);
  $('tuto').classList.remove('on');
  $('app').classList.toggle('surAccueil', id === 'accueil');
  reserve = 0; S.pause = false; chut();
}
function nouvellePartie(seed, vs = null) {
  Object.assign(S, { seed, vs, score: 0, lives: 3, streak: 0, gTime: PARTIE, n: 0, erreurs: [], phase: 'play' });
  ecran(null);
}
function startGame(seed, vs) {
  if (seed == null) { ({ seed, vs } = defi || { seed: hasard() }); defi = null; }
  nouvellePartie(+seed, vs);
  S.seq = serie(S.seed);
  jourJoue();
  suivante();
}
function suivante() { jouer(S.seq[S.n % S.seq.length]); }
function jouer(s) {
  S.limit = Math.max(LIMITE_MIN, LIMITE_MAX - S.n * LIMITE_PAS);
  S.sTime = S.limit;
  S.phase = 'play';
  $('hint').textContent = s.mode === 'choix' ? '' : S.n < 3 ? 'Touche-les dans l’ordre où ils passent' : 'Qui passe d’abord ?';
  montrer(s);
  bandeau();
}
const multi = () => S.streak >= 6 ? 3 : S.streak >= 3 ? 2 : 1;

function toucher(id) {
  if (S.phase === 'tuto') { if (ETAPES[etape].touche === id) avancer(); return; }
  if (S.phase !== 'play' || S.pause || S.cur.mode === 'choix') return;
  const v = vehiculeDe(id);
  if (!v || v.passe) return;
  const attendu = S.cur.order[S.k];
  if (id !== attendu) return rate('💥 Accident !', [[v, 1], [vehiculeDe(attendu), 1]]);
  const attente = partir(v);
  S.k++;
  if (S.k === S.cur.order.length) reussi(attente + (v.type === 'pieton' ? 950 : 800)); else basculerFeux();
}
function choisir(i) {
  if (S.phase !== 'play' || S.pause || S.cur.mode !== 'choix') return;
  const [a, b, c] = S.cur.v, double = i === 0;
  if (i !== S.cur.bon) return rate(double ? '💥 Interdit !' : 'Tu pouvais doubler !', [[a, 1, double], [b, double ? 0.3 : 1], ...(c ? [[c, 1]] : [])]);
  // Les véhicules partent ensemble, celui de devant roule moins vite s'il est doublé.
  for (const v of S.cur.v) lancer(v, trajet(v, chemin(S.cur, v), v === b && double ? 0.35 : 1));
  reussi(double ? 1250 : 900);
}
$('choix0').onclick = () => choisir(0);
$('choix1').onclick = () => choisir(1);

function reussi(ms) {
  S.phase = 'anim';
  S.streak++;
  const pts = Math.round((100 + Math.max(0, S.sTime) * 30) * multi());
  S.score += pts;
  sonBravo(); flotte('+' + pts); bandeau();
  apres(ms, () => { S.n++; if (S.seq) suivante(); else jouer(S.cur); });
}
// Vie perdue. `mobiles` : [véhicule, allure, dépassement forcé], lancés ensemble jusqu'au choc.
function rate(titre, mobiles = []) {
  S.phase = 'anim';
  S.lives--; S.streak = 0;
  const s = S.cur;
  S.erreurs.push(s);
  bandeau();
  let choc = mobiles.length ? 450 : 0;
  const courses = mobiles.map(([v, allure, double]) => Object.assign(trajet(v, chemin(s, v, double), allure), { dep: 0 }));
  boucle: for (let t = 0; t < 1000; t += 25) for (const a of courses) for (const b of courses)
    if (a.v.id < b.v.id && touche(a.v, position(a, t), b.v, position(b, t), -3)) { choc = t; break boucle; }
  const anims = courses.map(c => lancer(c.v, c));
  if (S.lives <= 0) return apres(choc + 250, () => { anims.forEach(a => a.pause()); finir(true); });
  apres(choc, () => { anims.forEach(a => a.pause()); boum(); });
  apres(choc + 1120, () => {
    S.phase = 'carte';
    $('cTitle').textContent = titre;
    $('cTag').textContent = s.tag;
    $('cExpl').textContent = s.expl;
    $('cOrder').textContent = bonneReponse(s);
    ecran('card');
  });
}
const bonneReponse = s => s.mode === 'choix' ? 'Bonne réponse : ' + s.choix[s.bon].toLowerCase() : 'Bon ordre : ' + s.order.map(id => s.v.find(v => v.id === id).nom).join(' → ');
$('cNext').onclick = () => { ecran(null); S.n++; if (S.seq) suivante(); else jouer(S.cur); };

function flotte(t) {
  $('float').textContent = t;
  $('float').animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-30px)' }], { duration: 800 });
}
function bandeau() {
  $('score').textContent = S.score;
  $('lives').textContent = '❤️'.repeat(S.lives) + '🖤'.repeat(3 - S.lives);
  $('lives').setAttribute('aria-label', S.lives + (S.lives > 1 ? ' vies' : ' vie'));
  $('combo').textContent = 'x' + multi(); $('combo').classList.toggle('on', multi() > 1);
  $('clock').textContent = Math.max(0, Math.ceil(S.gTime)) + ' s';
  const part = Math.max(0, S.sTime / S.limit);
  $('tfill').style.transform = `scaleX(${part})`; $('tfill').classList.toggle('low', part < 0.3);
}
let dernier = performance.now();
function horloge(t) {
  const dt = Math.min(0.1, Math.max(0, (t - dernier) / 1000)); dernier = t;
  if (S.phase === 'play' && !S.pause) {
    S.gTime -= dt; S.sTime -= dt;
    bandeau();
    if (S.gTime <= 0) finir(false);
    else if (S.sTime <= 0) rate('⏱ Trop lent !');
  }
  requestAnimationFrame(horloge);
}
requestAnimationFrame(horloge);

/* ---------- Pause ---------- */
function pause() { if (!['play', 'anim'].includes(S.phase) || S.pause) return; S.pause = true; $('pause').classList.add('on'); }
$('pauseBtn').onclick = pause;
$('reprendre').onclick = () => { S.pause = false; $('pause').classList.remove('on'); };
$('quitter').onclick = () => accueil();
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); chut(); } });

/* ---------- Fin de partie et défis ---------- */
function finir(plusDeVie) {
  tour++;
  S.phase = 'over';
  const avant = +lire('best') || 0, best = Math.max(avant, S.score);
  garder('best', best);
  if (S.seed === graineDuJour()) garder('defi', JSON.stringify({ g: S.seed, s: Math.max(S.score, scoreDuJour() || 0) }));
  ecran('over');
  $('choix').classList.remove('on');
  $('over').classList.toggle('temps', !plusDeVie);
  $('overTitre').textContent = plusDeVie ? 'GAME OVER' : 'TEMPS ÉCOULÉ !';
  $('oSous').textContent = plusDeVie ? 'Tu n’as plus de vies' : 'Les 90 secondes sont passées';
  $('oScore').textContent = S.score;
  $('oBest').textContent = S.score > avant ? '🏆 Nouveau record !' : 'Record : ' + best;
  $('oVs').textContent = S.vs == null ? '' : S.score > S.vs ? `Défi gagné ! Il fallait battre ${S.vs}.` : S.score === S.vs ? `Égalité à ${S.vs} !` : `Défi raté : il fallait battre ${S.vs}.`;
  const s = S.erreurs[S.erreurs.length - 1], regle = $('oRegle');
  regle.innerHTML = '<b></b><span></span>';
  regle.firstChild.textContent = s ? 'À retenir : ' + s.tag : 'Aucune erreur, bravo !';
  regle.lastChild.textContent = s ? s.expl : 'Tu as respecté toutes les priorités.';
  $('share').textContent = 'DÉFIER'; $('shareTxt').classList.remove('on');
  if (plusDeVie) { sonFin(); vibrer(500); } else { note(880, 0, 0.25, 0.25, 'square'); note(880, 0.35, 0.25, 0.25, 'square'); note(880, 0.7, 0.6, 0.25, 'square'); }
}
$('again').onclick = () => startGame(hasard());
$('home').onclick = () => accueil();
$('share').onclick = async () => {
  const code = `${S.seed}-${S.score}`, lien = location.protocol.startsWith('http') ? ` ${location.origin}${location.pathname}#defi-${code}` : '';
  const text = `J’ai fait ${S.score} points sur « Qui passe ? » 🚦 Tu fais mieux ? Code défi : ${code}${lien}`;
  try { if (navigator.share) return await navigator.share({ text }); await navigator.clipboard.writeText(text); $('share').textContent = 'COPIÉ ✓'; }
  catch (e) { if (e.name === 'AbortError') return; }
  $('shareTxt').value = text; $('shareTxt').classList.add('on');
};
function lireCode(txt) { const m = /(\d{1,8})-(\d{1,6})/.exec(txt || ''); return m ? { seed: +m[1], vs: +m[2] } : null; }
$('codeBtn').onclick = () => { defi = lireCode($('codeIn').value); if (!defi) { $('codeIn').value = ''; $('codeIn').placeholder = 'Ex. 4821-1350'; } $('codeIn').blur(); afficherAccueil(); };

// Lien de défi ouvert alors que le jeu tourne déjà.
addEventListener('hashchange', () => { const d = lireCode(location.hash); if (d) { defi = d; if (S.phase === 'accueil') afficherAccueil(); } });

/* ---------- Défi du jour et jours d'affilée ---------- */
const graineDuJour = (decalage = 0) => { const d = new Date(); d.setDate(d.getDate() + decalage); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const objet = cle => { try { return JSON.parse(lire(cle)) || {}; } catch (e) { return {}; } };
const scoreDuJour = () => { const d = objet('defi'); return d.g === graineDuJour() ? d.s : null; };
const joursDeSuite = () => { const s = objet('serie'); return s.jour === graineDuJour() || s.jour === graineDuJour(-1) ? s.n : 0; };
function jourJoue() { if (objet('serie').jour !== graineDuJour()) garder('serie', JSON.stringify({ n: joursDeSuite() + 1, jour: graineDuJour() })); }

/* ---------- Accueil, avec la circulation derrière ---------- */
const VITRINE = ['giratoire-1', 'pad-4', 'gauche-2', 'secours-2', 'gauche-5', 'feu-1', 'etroit-2', 'velo-1'];
function accueil() {
  tour++;
  S.phase = 'accueil';
  ecran('accueil');
  afficherAccueil();
  circulation(0);
}
function afficherAccueil() {
  const best = +lire('best') || 0, jour = scoreDuJour(), n = joursDeSuite();
  $('record').textContent = best ? '🏆 Ton record : ' + best : '';
  $('serie').textContent = n;
  $('jourTxt').textContent = jour != null ? `Fait : ${jour} points. Tu peux mieux ?` : n ? `${n} jour${n > 1 ? 's' : ''} d’affilée, continue !` : 'La même série pour tous';
  $('chal').textContent = defi ? `⚔️ Défi : bats ${defi.vs} points !` : '';
}
function circulation(i) {
  montrer(SC.find(s => s.id === VITRINE[i % VITRINE.length]));
  S.cur.order.forEach((id, k) => apres(700 + k * 900, () => { partir(vehiculeDe(id)); basculerFeux(); }));
  apres(2600 + S.cur.order.length * 1000, () => circulation(i + 1));
}
let ensuite = () => startGame();
const commencer = f => { if (lire('tuto')) f(); else { tuto(); ensuite = f; } };
$('play').onclick = () => commencer(() => startGame());
$('defiJour').onclick = () => commencer(() => startGame(graineDuJour()));
$('tutoBtn').onclick = () => tuto(true);

/* ---------- Tutoriel ---------- */
const STOP_CEDEZ = { id: 'tuto-lignes', map: 'croix', env: 'campagne', signs: { N: 'prio', S: 'prio', E: 'stop', W: 'cedez' }, order: ['A', 'B', 'C'],
  v: [{ id: 'A', nom: 'bleue', type: 'voiture', from: 'S', to: 'N' }, { id: 'B', nom: 'jaune', type: 'voiture', from: 'E', to: 'W' }, { id: 'C', nom: 'verte', type: 'voiture', from: 'W', to: 'E' }] };
// vise : ce que montre la pointe ; dx : pied de la pointe, décalé pour ne rien cacher ; touche : véhicule sous la main ; dit : version lue quand le texte contient des dessins.
const ETAPES = [
  { sc: 'feu-1', vise: '[data-panneau][data-bras="S"]', txt: 'Bienvenue ! À chaque carrefour, <b>c’est toi qui dis qui passe en premier</b>. Regarde les feux, les panneaux et les lignes au sol.' },
  { touche: 'A', txt: 'La <b>bleue</b> a le feu <b>vert</b> : elle passe en premier. Touche-la !' },
  { touche: 'B', dx: -75, txt: 'Maintenant, le feu de la <b>jaune</b> est passé au vert. Touche la jaune !' },
  { sc: STOP_CEDEZ, vise: '[data-ligne="cedez"]', touche: 'A', halo: ['E', 'W'], txt: '<b>STOP</b> <i class="trait"></i> ligne continue : arrêt obligatoire.<br><b>Cédez</b> <i class="trait cedez"></i> pointillés : tu laisses passer.<br>La <b>bleue</b> est prioritaire : touche-la !',
    dit: 'Stop, ligne continue : arrêt obligatoire. Cédez-le-passage, pointillés : tu laisses passer. La bleue est prioritaire : touche-la !' },
  { sc: 'pieton-2', touche: 'P', dx: 6, txt: 'Un <b>piéton</b> s’engage ? La voiture le laisse traverser. Touche le piéton d’abord !' },
  { vise: '#lives', haut: true, txt: 'Tu as <b>3 vies</b> et <b>90 secondes</b>. La barre qui descend, c’est ton temps pour ce carrefour. Une erreur ou trop lent : boum, une vie en moins !' }
];
let etape = 0;
function tuto(depuisAide = false) {
  Object.assign(S, { phase: 'tuto', lives: 3, score: 0, streak: 0, gTime: PARTIE, sTime: 7, limit: 10, seq: null });
  garder('tuto', '1');
  ensuite = depuisAide ? null : () => startGame();
  ecran(null);
  $('choix').classList.remove('on'); $('hint').textContent = '';
  $('tuto').classList.add('on');
  bandeau();
  montrerEtape(0);
}
function montrerEtape(i) {
  etape = i;
  const e = ETAPES[i];
  $('tuto').classList.remove('attend');
  $('tutoTxt').innerHTML = e.txt;
  $('tutoNum').textContent = `${i + 1} / ${ETAPES.length}`;
  $('tutoSuivant').textContent = i === ETAPES.length - 1 ? 'JOUER' : 'Suivant';
  if (e.sc) montrer(typeof e.sc === 'string' ? SC.find(s => s.id === e.sc) : e.sc);
  for (const b of e.halo || []) { const [x, y] = rot([220, 260], BRAS[b]); svg.insertAdjacentHTML('beforeend', `<circle class="halo" cx="${x}" cy="${y}" r="27"/>`); }
  placerBulle();
  dire(e.dit || $('tutoTxt').textContent);
}
function placerBulle() {
  const e = ETAPES[etape], bulle = $('bulle'), app = $('app').getBoundingClientRect(), stage = $('stage').getBoundingClientRect();
  reserve = 196; cadrer();
  const haut = e.haut ? stage.top - app.top + 72 : app.height - bulle.offsetHeight - 14;
  bulle.style.top = haut + 'px';
  const cadre = el => { const r = el.getBoundingClientRect(); return { x: r.left - app.left, y: r.top - app.top, w: r.width, h: r.height }; };
  const cible = e.touche && cadre(vehiculeDe(e.touche).el);
  $('main').style.display = cible ? '' : 'none';
  if (cible) { $('main').style.left = cible.x + cible.w / 2 + 'px'; $('main').style.top = cible.y + cible.h / 2 + 'px'; }
  // La pointe part de la bulle et s'arrête au bord de ce qu'elle explique.
  const but = e.vise ? cadre(document.querySelector(e.vise)) : cible;
  const px = e.vise ? but.x + but.w / 2 : but.x + 4, py = but.y + but.h + (e.vise ? 3 : -8);
  const base = Math.max(50, Math.min(app.width - 50, e.vise ? px + (e.haut ? 0 : 12) : px + (e.dx || -30))), bord = haut + 4;
  $('pointe').firstElementChild.setAttribute('points', `${base - 15},${bord} ${base + 15},${bord} ${px},${py}`);
}
// « Suivant », ou le véhicule montré touché : il passe, puis l'étape suivante s'affiche.
function avancer() {
  if (S.phase !== 'tuto' || $('tuto').classList.contains('attend')) return;
  const e = ETAPES[etape], suite = () => montrerEtape(etape + 1);
  if (etape === ETAPES.length - 1) return fermerTuto(true);
  if (!e.touche) return suite();
  $('tuto').classList.add('attend'); chut();
  const attente = partir(vehiculeDe(e.touche));
  basculerFeux(); sonBravo();
  apres(attente + 1200, suite);
}
function fermerTuto(jouerApres) { tour++; const f = ensuite; ensuite = () => startGame(); if (f) f(); else if (jouerApres) startGame(); else accueil(); }
$('tutoSuivant').onclick = avancer;
$('tutoX').onclick = () => fermerTuto(false);

/* ---------- Démarrage ---------- */
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
document.addEventListener('gesturestart', e => e.preventDefault());
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

window.QP = {
  S, startGame, tap: toucher, choisir, accueil, tuto, chemin, chemins,
  // Affiche une situation précise, hors partie.
  show(id) { nouvellePartie(0); S.seq = null; jouer(SC.find(s => s.id === id)); }
};
accueil();
})();
