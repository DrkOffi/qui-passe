/* Boucle de jeu, niveaux, accueil, tutoriel, sons, défis. Dessin et trajectoires : dessin.js. Duel en direct : duel.js. */
(() => {
const { dessiner, chemin, chemins, trajet, position, touche, tf, rot, BRAS } = Dessin;
const SC = window.SC, SUITE = window.SUITE; // SUITE : situations 39 à 500, en partie normale
const $ = id => document.getElementById(id);
const svg = $('svg');
const S = { phase: 'accueil', lives: 3, score: 0, niveau: 1, gTime: 0, sTime: 8.5, k: 0, cur: null, duel: null }; // gTime : temps tenu
const VERSION = /[?&]v=(\d+)/.exec(document.currentScript?.src)?.[1]; // celle de index.html : rien d'autre à changer à chaque mise en ligne
const Jeu = window.Jeu = {}; // ce que duel.js emprunte ; il y dépose `Jeu.duel`
// Temps pour choisir : [score atteint, secondes]. Au-delà de 20 000, un peu moins à chaque niveau, jusqu'au 200e.
const LIMITES = [[14000, 4.5], [9000, 5], [5000, 5.6], [2000, 6.2], [1000, 6.8], [500, 7.5], [0, 8.5]];
const limite = score => score >= 20000 ? 1.5 + 2.5 * 0.95 ** Math.floor((score - 20000) / 4000) : LIMITES.find(([s]) => score >= s)[1];
const QUOTA = [2, 3, 3, 4, 4, 3]; // duel : situations par groupe (`lvl`) au premier passage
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
// Niveaux 1 et 2 : seulement des situations faciles, les feux et les panneaux de base d'abord. Dès le niveau 3 (`debut3`) : 5 moyennes, 4 difficiles et 1 facile sur 10 (24/12/2026).
// Ensuite, c'est le temps pour répondre qui rend le jeu plus dur, à chaque niveau.
const DEPUIS = 3; // premier niveau avec des situations moyennes et difficiles
function serie(seed) {
  const r = rng(seed), tas = [1, 2, 3].map(d => melange([...SC, ...SUITE].filter(s => s.dif === d), r)), base = QUOTA.slice(0, 3).flatMap((n, i) => melange(SC.filter(s => s.dif === 1 && s.lvl === i + 1), r).slice(0, n));
  const suite = [...base, ...tas[0].filter(s => !base.includes(s))], debut3 = suite.length, rang = [0, 0, 0];
  while (rang[1] < tas[1].length || rang[2] < tas[2].length) for (const d of melange([0, 1, 1, 1, 1, 1, 2, 2, 2, 2], r)) suite.push(tas[d][rang[d]++ % tas[d].length]);
  return Object.assign(suite, { debut3 });
}
// Six autres tours complets, sans deux fois la même situation de suite.
function prolonger(suite, r, liste = SC) {
  for (let i = 0; i < 6; i++) { const t = melange(liste, r); if (t[0] === suite[suite.length - 1]) t.push(t.shift()); suite = suite.concat(t); }
  return suite;
}
// Duel : la même suite chez les deux, de plus en plus dure.
function serieDuel(seed) { const r = rng(seed); return prolonger(QUOTA.flatMap((_, i) => melange(SC.filter(s => s.lvl === i + 1), r)), r); }

/* ---------- Minuteries : toutes annulées au changement d'écran ou de situation ---------- */
let tour = 0;
const apres = (ms, f) => { const t = tour; setTimeout(() => { if (t === tour) f(); }, ms); };

/* ---------- Plateau ---------- */
// Cadre le dessin pour remplir l'écran : au moins 340 unités visibles, `bas` pixels réservés à la bulle.
let reserve = 0;
function cadrer() {
  const w = $('stage').clientWidth, h = $('stage').clientHeight;
  if (!w || !h) return;
  if (S.phase === 'accueil' && $('play').offsetHeight) { // carrefour au milieu de l'espace libre, entre le titre et JOUER
    const y = e => e.getBoundingClientRect(), haut = y(document.querySelector('.accroche')).bottom;
    reserve = Math.max(0, h - haut - y($('play')).top + 2 * y($('stage')).top);
  }
  const u = 340 / Math.min(w, h);
  const y0 = 200 - (h - reserve) * u / 2; // le dessin s'arrête à 600 ; sur l'accueil, le bas de l'écran est opaque
  svg.setAttribute('viewBox', `${200 - w * u / 2} ${S.phase === 'accueil' ? y0 : Math.min(y0, 600 - h * u)} ${w * u} ${h * u}`);
}
new ResizeObserver(() => { cadrer(); if (S.phase === 'tuto') placerBulle(); }).observe($('stage'));

function montrer(s) {
  tour++; cacherAide();
  Object.assign(S, { cur: Jeu.garage ? Jeu.garage.habiller(JSON.parse(JSON.stringify(s))) : JSON.parse(JSON.stringify(s)), k: 0, vertA: 0, courses: [] });
  if (S.phase === 'play' && S.valid?.i == null) Object.assign(S.cur, Dessin.monde(S.score)); // un nouveau monde tous les 20 000 points
  // Édition de Noël : sur l'accueil et en partie, jamais dans le tutoriel ni pour une situation montrée seule.
  S.cur.noel = Dessin.noel() && (S.phase === 'accueil' || S.phase === 'play' && !!S.seq && S.valid?.i == null);
  $('stage').classList.toggle('noel', S.cur.noel); $('stage').classList.toggle('flocons', S.cur.noel && !/^f\d/.test(S.cur.env));
  const choix = s.mode === 'choix';
  $('choix').classList.toggle('on', choix && S.phase !== 'accueil');
  if (choix) { $('question').textContent = s.q; s.choix.forEach((t, i) => $('choix' + i).textContent = t); }
  $('blast').innerHTML = '';
  cadrer();
  const els = dessiner(svg, S.cur);
  for (const v of S.cur.v) v.el = els[v.id];
  Jeu.vie?.montrer();
}
svg.addEventListener('pointerdown', e => {
  const el = S.mode === 'infraction' ? Jeu.modes.vise(e) : e.target.closest('.veh');
  if (!el && !Jeu.vie?.toucher(e)) return;
  e.preventDefault(); if (el) toucher(el.dataset.id);
  const r = $('stage').getBoundingClientRect(), onde = document.createElement('i');
  onde.className = 'onde'; onde.style.left = e.clientX - r.left + 'px'; onde.style.top = e.clientY - r.top + 'px';
  $('stage').append(onde);
  onde.animate(calme.matches ? [{ opacity: 0.7 }, { opacity: 0 }] : [{ opacity: 0.9, transform: 'scale(.3)' }, { opacity: 0, transform: 'scale(1.5)' }], 380).onfinish = () => onde.remove();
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
  for (let t = Math.max(a.dep, b.dep), fin = Math.min(a.dep + a.duree, b.dep + b.duree); t < fin; t += 25)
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
  // Départ calé sur l'horloge, pas sur la prochaine image : sur un téléphone lent, deux véhicules pouvaient se toucher.
  lancer(v, course, course.dep - maintenant).startTime = maintenant;
  return course.dep - maintenant;
}
// Quand tous ceux qui avaient le vert sont passés : orange, rouge, puis vert pour ceux qui attendaient.
// Si c'est un piéton qui attend, seul son bonhomme passe au vert, une fois les voitures au rouge.
function basculerFeux() {
  const reste = S.cur.v.filter(v => !v.passe), pieton = reste.some(v => v.type === 'pieton' && v.feu === 'rouge');
  if (S.vertA || reste.some(v => feuDe(v) === 'vert') || !reste.some(v => feuDe(v) === 'rouge')) return;
  const mettre = (panneau, etat) => {
    svg.querySelectorAll(`[data-panneau="${panneau}"] .light`).forEach(l => {
      l.dataset.state = etat;
      l.insertAdjacentHTML('beforeend', `<circle r="21" fill="#ffffff00" stroke-width="4" stroke="${{ vert: '#2ee06f', orange: '#ffa51f', rouge: '#ff3b38' }[etat]}"/>`);
      const halo = l.lastElementChild;
      halo.animate(calme.matches ? [{ opacity: 0.9 }, { opacity: 0 }] : [{ opacity: 1, transform: 'scale(.6)' }, { opacity: 0, transform: 'scale(1.35)' }], 450).onfinish = () => halo.remove();
    });
    if (!$('app').classList.contains('surAccueil')) note(etat === 'vert' ? 1500 : 950, 0, 0.05, 0.09, 'square');
  };
  const delai = pieton ? 1500 : 1100;
  apres(350, () => mettre('vert', 'orange'));
  apres(900, () => mettre('vert', 'rouge'));
  apres(delai, () => mettre(pieton ? 'feuPieton' : 'rouge', 'vert'));
  S.vertA = performance.now() + delai + (pieton ? 150 : 0);
}

/* ---------- Sons ---------- */
let audio = null, sortie = null, general = null, muet = lire('muet') === '1';
// Deux volumes, de 0 à 100 (⚙️ de l'accueil et pause) : le son général règle tout, la musique seulement la musique (musique.js).
const VOLUMES = { son: 100, musique: 60 }, volume = cle => { const v = lire(cle); return v !== null && v !== '' && +v >= 0 && +v <= 100 ? +v : VOLUMES[cle]; };
const regler = () => { if (general) general.gain.setTargetAtTime(muet ? 0 : (volume('son') / 100) ** 1.6, audio.currentTime, 0.02); Jeu.musique?.regler(); };
const chut = () => { try { speechSynthesis.cancel(); } catch (e) {} };
function afficherSon() {
  $('mute').textContent = muet ? '🔇' : '🔊'; $('mute').setAttribute('aria-label', muet ? 'Remettre le son' : 'Couper le son');
  for (const [cle, id] of [['son', 'volSon'], ['musique', 'volMusique']]) { $(id).value = volume(cle); $(id).style.setProperty('--plein', volume(cle) + '%'); $(id + 'Txt').textContent = muet ? 'coupé' : volume(cle) + ' %'; }
}
afficherSon();
$('mute').onclick = () => { muet = !muet; garder('muet', muet ? '1' : '0'); afficherSon(); regler(); if (muet) chut(); };
// Bouger une barre remet le son s'il était coupé.
for (const [cle, id] of [['son', 'volSon'], ['musique', 'volMusique']]) {
  $(id).oninput = () => { garder(cle, $(id).value); if (muet) { muet = false; garder('muet', '0'); } afficherSon(); regler(); };
  $(id).onchange = () => { if (cle === 'son') sonBravo(); }; // un essai, au volume choisi
}
// Les navigateurs n'autorisent le son qu'après un geste du joueur.
document.addEventListener('pointerdown', () => {
  try {
    if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); sortie = audio.createDynamicsCompressor(); general = audio.createGain(); sortie.connect(general); general.connect(audio.destination); regler(); } // le compresseur évite la saturation
    if (audio.state === 'suspended') audio.resume();
  } catch (e) {}
}, true);
document.addEventListener('click', e => { if (e.target.closest('button')) note(720, 0, 0.05, 0.1, 'sine', 520); });
function note(freq, debut, duree, volume = 0.2, forme = 'triangle', fin = freq) {
  if (muet || !audio) return;
  const t = audio.currentTime + debut, o = audio.createOscillator(), g = audio.createGain();
  o.type = forme; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(fin, t + duree);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  o.connect(g); g.connect(sortie); o.start(t); o.stop(t + duree);
}
// Deux notes montantes, plus aiguës avec la série.
const sonBravo = (serie = 0) => { const f = 1.06 ** Math.min(12, serie); note(560 * f, 0.08, 0.12, 0.18); note(840 * f, 0.17, 0.18, 0.18); };
const sonNiveau = () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.07, 0.22, 0.2));
const sonMulti = x => [0, 4, 7, 12].forEach((d, i) => note((x === 3 ? 660 : 523) * 2 ** (d / 12), 0.1 + i * 0.05, 0.14, 0.16, 'square'));
const DEPARTS = {
  voiture: () => { note(75, 0, 0.3, 0.16, 'sawtooth', 190); bruit(0.25, 0.1, 'lowpass', 500, 1400); },
  tracteur: () => [0, 0.09, 0.18, 0.27].forEach(d => note(62, d, 0.07, 0.22, 'square', 48)),
  velo: () => [0, 0.13].forEach(d => { note(2300, d, 0.2, 0.1, 'sine'); note(3100, d, 0.14, 0.05, 'sine'); }),
  bus: () => { note(156, 0, 0.28, 0.13, 'sawtooth'); note(196, 0, 0.28, 0.11, 'sawtooth'); },
  tram: () => [0, 0.16].forEach(d => { note(1175, d, 0.4, 0.14, 'sine'); note(1760, d, 0.25, 0.07, 'sine'); }),
  pieton: () => [0, 0.12, 0.24].forEach(d => note(210, d, 0.05, 0.22, 'sine', 90)),
  pompiers: () => [435, 488, 435].forEach((f, i) => note(f, i * 0.14, 0.15, 0.13, 'square'))
};
DEPARTS.ambulance = DEPARTS.pompiers;
DEPARTS.trottinette = () => { DEPARTS.velo(); note(260, 0, 0.5, 0.06, 'sawtooth', 620); };
// Bruit filtré : explosion (grave) ou mèche qui grésille (aigu). `usure` 0 : volume constant.
function bruit(duree, volume, filtre, de, a, usure = 2.5) {
  if (muet || !audio) return;
  const t = audio.currentTime, buf = audio.createBuffer(1, audio.sampleRate * duree, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, usure) * volume;
  const src = audio.createBufferSource(), f = audio.createBiquadFilter();
  src.buffer = buf; f.type = filtre;
  f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(a, t + duree * 0.85);
  src.connect(f); f.connect(sortie); src.start(t);
}
const sonFin = () => { [440, 370, 311, 262].forEach((f, i) => note(f, i * 0.22, 0.3, 0.25, 'square')); note(196, 0.9, 1.3, 0.3, 'square', 49); };
const sonBoum = () => { bruit(1.2, 0.7, 'lowpass', 3500, 90); note(130, 0, 0.9, 0.7, 'sine', 28); };
function dire(txt) {
  chut();
  if (muet || !window.speechSynthesis) return;
  try { const u = new SpeechSynthesisUtterance(txt); u.lang = 'fr-FR'; u.rate = 1.05; u.volume = volume('son') / 100; speechSynthesis.speak(u); } catch (e) {}
}
const vibrer = motif => { try { navigator.vibrate && navigator.vibrate(motif); } catch (e) {} };

function ajoute(cls, txt, images, duration, delay = 0) {
  const e = document.createElement('div'); e.className = cls; e.textContent = txt; $('blast').appendChild(e);
  e.animate(images, { duration, delay, easing: 'cubic-bezier(.15,.8,.3,1)' }); return e;
}
const pop = () => calme.matches ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
  : [{ opacity: 0, transform: 'scale(.1) rotate(-15deg)' }, { opacity: 1, transform: 'scale(1.35) rotate(6deg)', offset: 0.25 }, { opacity: 1, transform: 'scale(1.1) rotate(-3deg)', offset: 0.8 }, { opacity: 0, transform: 'scale(1.3)' }];
function boum() {
  sonBoum(); vibrer([200, 60, 300]);
  $('blast').innerHTML = '';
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
  ajoute('emo', '💥', pop(), 1100);
  ajoute('txt', 'BOUM !', pop(), 1100);
}

/* ---------- Niveaux : 3 vies au plus, aucune donnée ; un mini-jeu (manches.js) peut en rendre une ---------- */
// En partie normale, chaque niveau laisse moins de temps et va plus vite (véhicules et enchaînements jusqu'à 1,5 fois plus rapides).
const allureDe = () => S.duel || S.defi ? 1 : S.mode === 'chrono' || enFeu() ? 1.5 : Math.min(1.5, 1 + 0.025 * (S.niveau - 1));
const DERNIER = 200; // dernier niveau (23/12/2026)
const seuil = niveau => [2000, 5000, 9000, 14000, 20000][niveau - 1] || 20000 + 4000 * (niveau - 5); // score pour quitter ce niveau
const multi = serie => serie >= 6 ? 3 : serie >= 3 ? 2 : 1;
const points = (serie, reste) => Math.round((100 + Math.max(0, reste) * 30) * multi(serie));
// Ajoute des points au joueur `j` (S, ou le robot du duel) et rend une annonce par niveau franchi.
function gagner(j, pts) {
  const bonus = [];
  j.score += pts;
  while (j.niveau < DERNIER && j.score >= seuil(j.niveau)) j.niveau++, bonus.push(j.niveau > 5 && j.niveau % 5 === 1 ? `🚀 ${Dessin.nomMonde(seuil(j.niveau - 1))}` : '⏱️ Plus dur, ça accélère !');
  return bonus;
}
// Le temps de réflexion ne coule pas tant que l'annonce est affichée.
function annoncer(titre, detail = '') {
  const e = $('bonus'), ms = detail ? 1700 : 1200;
  S.gel = performance.now() + ms;
  e.firstElementChild.textContent = titre; e.lastElementChild.textContent = detail;
  e.getAnimations().forEach(a => a.cancel());
  e.animate(calme.matches ? [{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }]
    : [{ opacity: 0, transform: 'scale(.3) rotate(-8deg)' }, { opacity: 1, transform: 'scale(1.12) rotate(2deg)', offset: 0.14 }, { opacity: 1, transform: 'none', offset: 0.22 }, { opacity: 1, transform: 'none', offset: 0.88 }, { opacity: 0, transform: 'translateY(-24px)' }], { duration: ms });
}
// Courte explication, à sa place sous le plateau ; elle déborde sur la situation suivante sans rien lui prendre.
let finBref;
function expliquer(txt, faux = false) {
  clearTimeout(finBref);
  $('bref').textContent = txt; $('bref').classList.toggle('on', !!txt); $('bref').classList.toggle('faux', faux);
  if (txt) finBref = setTimeout(() => $('bref').classList.remove('on'), 2500);
}

/* ---------- En feu : dix bonnes réponses d'affilée, et le décor, la musique et les véhicules s'emballent (24/12/2026) ----------
   Ni point ni temps en plus. En duel et au défi du jour, les véhicules gardent leur vitesse. */
const BRASIER = 10, enFeu = () => S.streak >= BRASIER && ['play', 'anim', 'manche'].includes(S.phase);
let flambe = false;
function enflammer() { const f = enFeu(); if (f !== flambe) { flambe = f; $('app').classList.toggle('enFeu', f); Jeu.musique?.vitesse(f); } }
const sonFeu = () => { bruit(0.9, 0.3, 'bandpass', 400, 2600); note(110, 0, 0.7, 0.16, 'sawtooth', 440); };
const FLAMME = L => `<g class="trainee" transform="translate(0 ${L - 1})" pointer-events="none"><path d="M-8 0 Q-9 9 -4 13 L-2 9 L0 21 L2 9 L4 13 Q9 9 8 0 Z" fill="#ff6a13"/><path d="M-4.4 0 Q-4.6 6 0 13 Q4.6 6 4.4 0 Z" fill="#ffe14d"/></g>`;

/* ---------- Retour des erreurs : une situation ratée revient plus tard ; réussie, elle rapporte un bonus (24/12/2026) ----------
   Partie normale seulement. Mémoire : `quipasse_arevoir`, les 12 dernières situations ratées, d'une partie à l'autre. */
const ECART = 4, BONUS_REVU = 200, REVU = '💪 Tu ne te fais plus avoir !';
const normale = () => !!S.seq && !S.mode && !S.duel && !S.defi && !S.valid && !S.essai;
const situation = id => SC.find(s => s.id === id) || SUITE.find(s => s.id === id);
function aRevoir() { let l = null; try { l = JSON.parse(lire('arevoir')); } catch (e) {} return Array.isArray(l) ? l.filter(situation).slice(-12) : []; }
const retenir = (id, ratee) => garder('arevoir', JSON.stringify([...aRevoir().filter(x => x !== id), ...(ratee ? [id] : [])]));

/* ---------- Partie ---------- */
const hasard = () => 1000 + Math.floor(Math.random() * 9000);
let defi = lireCode(location.hash);

function ecran(id) { // affiche un écran, ou aucun
  for (const e of document.querySelectorAll('.ov')) e.classList.toggle('on', e.id === id);
  for (const e of ['tuto', 'bombe', 'decompte']) $(e).classList.remove('on');
  $('app').classList.toggle('surAccueil', id === 'accueil');
  reserve = 0; S.pause = false; chut(); cacherAide(); enflammer(); Jeu.musique?.ecran(id);
}
function nouvellePartie(seed, vs = null) {
  Object.assign(S, { seed, vs, score: 0, lives: 3, streak: 0, niveau: 1, gel: 0, gTime: 0, n: 0, reussies: 0, erreurs: [], phase: 'play', essai: false, aTouche: false, mortSubite: false, valid: null, defi: null, pieces: 0, tours: 0, prochain: ECART, enPlus: false, revue: false, mode: null });
  Jeu.vie?.tirer();
  $('app').classList.remove('enValid'); $('bonus').getAnimations().forEach(a => a.cancel());
  ecran(null); expliquer('');
}
// `mode` : null (partie normale), 'chrono' ou 'infraction' (modes.js).
function startGame(seed, vs, mode = null) {
  Jeu.duel?.quitter();
  if (seed == null) { ({ seed, vs } = defi || { seed: hasard() }); defi = null; }
  nouvellePartie(+seed, vs); S.mode = mode;
  S.seq = mode === 'infraction' ? Jeu.modes.dossiers(S.seed) : serie(S.seed);
  suivante();
  if (mode) Jeu.modes.depart();
}
// De temps en temps, une situation ratée s'ajoute avant la suite prévue, qui ne change pas.
function suivante() {
  const prevue = S.seq[S.n % S.seq.length], id = ++S.tours >= S.prochain && normale() && aRevoir().find(x => x !== prevue.id && x !== S.cur?.id);
  S.enPlus = !!id; if (id) S.prochain = S.tours + ECART;
  jouer(id ? situation(id) : prevue);
}
function jouer(s) {
  if (S.mode) Jeu.modes.temps(); else S.limit = S.sTime = S.duel ? Jeu.duel.limite() : S.defi ? Jeu.defi.limite() : limite(S.score) + 0.5 * Math.max(0, s.v.length - 2); // une demi-seconde de plus par véhicule au-delà de deux
  S.phase = 'play'; S.revue = normale() && aRevoir().includes(s.id);
  $('hint').textContent = S.mode === 'infraction' ? Jeu.modes.consigne(s) : S.revue ? '🔁 Déjà ratée : prends ta revanche !' : S.valid?.reponse ? `${bonneReponse(s)} · ${s.src}` : s.mode === 'choix' ? '' : S.n < 3 ? 'Touche-les dans l’ordre où ils passent' : 'Qui passe d’abord ?';
  montrer(s);
  if (S.mode === 'infraction') Jeu.modes.filmer();
  bandeau();
}

function toucher(id) {
  if (S.phase === 'tuto') { if (ETAPES[etape].touche === id) avancer(); return; }
  if (S.phase !== 'play' && !S.essai || S.pause || S.cur.mode === 'choix') return;
  const v = vehiculeDe(id);
  if (!v || v.passe) return;
  S.aTouche = true; cacherAide();
  if (S.mode === 'infraction') return Jeu.modes.accuser(v);
  const attendu = S.cur.order[S.k];
  if (id !== attendu) return rate('💥 Accident !', [[v, 1], [vehiculeDe(attendu), 1]]);
  const attente = partir(v, allureDe());
  DEPARTS[v.type](); rebond(v);
  if (enFeu() && !['pieton', 'velo', 'tram'].includes(v.type)) v.el.insertAdjacentHTML('afterbegin', FLAMME(Dessin.GABARIT[v.type][0]));
  S.k++;
  if (S.k === S.cur.order.length) Jeu.vie?.saluer(v), reussi(attente + (v.type === 'pieton' ? 950 : 800) / allureDe()); else basculerFeux();
}
// Partie commencée, moitié du temps passée et aucun véhicule touché : une main passe sur chacun. Elle les montre tous, dans un ordre au hasard, pour ne pas souffler la réponse.
let aide = null;
function aider() {
  if (S.aTouche || aide || S.phase !== 'play' || S.duel || S.mode === 'infraction' || S.valid?.i != null || S.cur.mode === 'choix') return;
  const cadre = $('stage').getBoundingClientRect(), pieton = S.cur.v.some(v => v.type === 'pieton'), lieux = melange(S.cur.v, Math.random).map(v => { const r = v.el.getBoundingClientRect(); return [Math.min(cadre.width - 28, Math.max(28, r.left + r.width / 2 - cadre.left)), Math.min(cadre.height - 60, Math.max(20, r.top + r.height / 2 - cadre.top))]; });
  $('aideTxt').textContent = pieton ? 'Touche les véhicules et le piéton !' : 'Touche les véhicules !';
  $('aide').classList.add('on'); vibrer(30);
  const doigt = $('aideMain'), n = lieux.length, a = (p, e) => `translate(${p[0].toFixed(0)}px,${p[1].toFixed(0)}px) scale(${e})`;
  aide = doigt.animate(lieux.flatMap((p, i) => [{ transform: a(p, 1), offset: i / n }, { transform: a(p, 0.8), offset: (i + 0.35) / n }, { transform: a(p, 1), offset: (i + 0.6) / n }]).concat({ transform: a(lieux[0], 1), offset: 1 }), { duration: 750 * n, iterations: Infinity });
}
function cacherAide() { if (!aide) return; aide.cancel(); aide = null; $('aide').classList.remove('on'); }
function rebond(v) {
  if (!calme.matches) v.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 230, composite: 'add' });
}
function choisir(i) {
  if (S.phase !== 'play' || S.pause || S.cur.mode !== 'choix') return;
  const [a, b, c] = S.cur.v, double = i === 0;
  if (i !== S.cur.bon) return rate(double ? '💥 Interdit !' : 'Tu pouvais doubler !', [[a, 1, double], [b, double ? 0.3 : 1], ...(c ? [[c, 1]] : [])]);
  // Les véhicules partent ensemble, celui de devant roule moins vite s'il est doublé.
  for (const v of S.cur.v) lancer(v, trajet(v, chemin(S.cur, v), v === b && double ? 0.35 : 1));
  DEPARTS[a.type](); rebond(a);
  reussi(double ? 1250 : 900);
}
$('choix0').onclick = () => choisir(0);
$('choix1').onclick = () => choisir(1);

function reussi(ms) {
  expliquer('✓ ' + S.cur.bref);
  if (S.essai) return Jeu.duel.essai(true, ms);
  S.phase = 'anim';
  if (S.mode) return Jeu.modes.reussi(ms);
  const avant = S.score, x = multi(S.streak), pts = points(++S.streak, S.sTime) + (S.revue ? BONUS_REVU : 0), feu = S.streak === BRASIER, bonus = S.defi ? [] : gagner(S, pts);
  S.reussies++;
  if (S.defi) { S.score += pts; Jeu.defi.noter(); }
  if (S.revue) retenir(S.cur.id, false);
  Jeu.garage.crediter(avant, S.score);
  flotte('+' + pts, true); bandeau();
  if (multi(S.streak) > x) { sonMulti(multi(S.streak)); battre($('combo'), 1.6); } else sonBravo(S.streak);
  if (bonus.length) { annoncer(`NIVEAU ${S.niveau} !`, bonus.join('  ')); sonNiveau(); vibrer([40, 40, 80]); if (S.revue) expliquer(`${REVU} +${BONUS_REVU}`); }
  else if (S.revue) annoncer(REVU, `+${BONUS_REVU} points`);
  else if (feu && !S.duel) annoncer('🔥 EN FEU !', `${BRASIER} d’affilée`);
  else if (!S.defi && [500, 1000].some(s => avant < s && S.score >= s)) annoncer('⏱️ Ça accélère !');
  if (feu) { sonFeu(); vibrer([30, 30, 30, 30, 90]); }
  Jeu.duel?.informer();
  if (bonus.length && !S.duel) apres(Math.max(ms, 1300), () => Jeu.manches.lancer(enchainer)); else apres(ms, enchainer);
}
// Vie perdue. `mobiles` : [véhicule, allure, dépassement forcé], lancés ensemble jusqu'au choc.
function rate(titre, mobiles = []) {
  expliquer(''); cacherAide();
  if (S.essai) return Jeu.duel.essai(false);
  S.phase = 'anim';
  const s = S.cur;
  S.streak = 0;
  if (S.mode === 'infraction') return Jeu.modes.rate(titre);
  const chrono = S.mode === 'chrono';
  // En partie normale, faire du mal à un piéton coûte deux vies (23/12/2026).
  const pieton = !S.duel && !S.defi && !chrono && mobiles.some(([v]) => v.type === 'pieton');
  if (!S.valid?.infini && !chrono) S.lives = Math.max(0, S.lives - (pieton ? 2 : 1));
  S.erreurs.push(s);
  if (normale()) { retenir(s.id, true); S.prochain = Math.max(S.prochain, S.tours + ECART); }
  if (S.defi) Jeu.defi.noter();
  bandeau();
  let choc = mobiles.length ? 450 : 0;
  const courses = mobiles.map(([v, allure, double]) => Object.assign(trajet(v, chemin(s, v, double), allure), { dep: 0 }));
  boucle: for (let t = 0; t < 1000; t += 25) for (const a of courses) for (const b of courses)
    if (a.v.id < b.v.id && touche(a.v, position(a, t), b.v, position(b, t), -3)) { choc = t; break boucle; }
  const anims = courses.map(c => lancer(c.v, c));
  if (chrono) return Jeu.modes.choc(choc, () => anims.forEach(a => a.pause()));
  if (S.lives <= 0) {
    if (S.duel) Jeu.duel.ko(choc + 250);
    return apres(choc + 250, () => { anims.forEach(a => a.pause()); if (!S.duel) finir(); });
  }
  Jeu.duel?.informer();
  apres(choc, () => { anims.forEach(a => a.pause()); boum(); });
  apres(choc + 1120, () => {
    S.phase = 'carte';
    $('cTitle').textContent = pieton ? '🚶 Piéton renversé : 2 vies perdues' : titre;
    $('cTag').textContent = s.tag + (s.dif ? ' · ' + DIFS[s.dif] : '');
    $('cExpl').textContent = s.expl;
    $('cOrder').textContent = bonneReponse(s);
    $('cNext').textContent = 'CONTINUER';
    S.carteFin = performance.now() + 4000; // en duel, la carte se ferme seule
    ecran('card');
  });
}
const DIFS = { 1: 'facile', 2: 'moyen', 3: 'difficile' }; // complexité d'une situation (`dif`)
const bonneReponse = s => s.mode === 'choix' ? 'Bonne réponse : ' + s.choix[s.bon].toLowerCase() : 'Bon ordre : ' + s.order.map(id => s.v.find(v => v.id === id).nom).join(' → ');
// Place dans la série : les faciles tant qu'on est aux niveaux 1 et 2, la suite dès le niveau 3.
const placer = () => { const d = S.seq?.debut3; if (d && !S.mode) S.n = S.niveau < DEPUIS ? S.n % d : S.n < d ? d : S.n; };
function enchainer() { if (!S.enPlus) S.n++; S.enPlus = false; placer(); if (S.defi && S.n >= Jeu.defi.EPREUVES) Jeu.defi.finir(); else if (S.seq) suivante(); else jouer(S.cur); }
function continuer() { ecran(null); enchainer(); }
$('cNext').onclick = continuer;

// Texte bref au milieu du plateau ; les points montent ensuite vers le score.
function flotte(t, versScore = false) {
  const e = $('float'), a = e.getBoundingClientRect(), b = $('score').getBoundingClientRect();
  e.textContent = t;
  if (calme.matches) return e.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], 800);
  e.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)', offset: 0.2 }, { opacity: 1, transform: 'translateY(0)', offset: versScore ? 0.5 : 0.8 },
    { opacity: 0, transform: versScore ? `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top - a.top}px) scale(.45)` : 'none' }], { duration: 800, easing: 'ease-in' });
  if (versScore) battre($('score'), 1.25, 700);
}
function battre(e, taille, delay = 0) { if (!calme.matches) e.animate([{ transform: 'scale(1)' }, { transform: `scale(${taille})` }, { transform: 'scale(1)' }], { duration: 260, delay }); }
const coeurs = n => '❤️'.repeat(n) + '🖤'.repeat(Math.max(0, 3 - n));
const duree = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function bandeau() {
  $('score').textContent = S.score; $('score').style.fontSize = [23, 19, 16, 13.5][Math.min(3, Math.max(0, String(S.score).length - 4))] + 'px'; // 5 vies tiennent à côté
  $('niveau').textContent = S.mode ? Jeu.modes.MODES[S.mode].unite(S.score) : S.defi ? `Épreuve ${Math.min(S.n + 1, Jeu.defi.EPREUVES)}/${Jeu.defi.EPREUVES}` : 'Niveau ' + S.niveau;
  const chrono = S.mode === 'chrono', reste = Math.max(0, Math.ceil(S.sTime));
  $('app').classList.toggle('enChrono', chrono); // en chrono, un vrai chronomètre à la place des vies
  if (chrono) { const c = $('chrono'); c.children[1].textContent = reste; c.children[0].style.setProperty('--part', S.sTime / S.limit); c.classList.toggle('fin', reste <= 10); c.setAttribute('aria-label', `${reste} secondes`); }
  $('lives').textContent = coeurs(S.lives); $('lives').setAttribute('aria-label', S.lives + (S.lives > 1 ? ' vies' : ' vie'));
  enflammer(); $('combo').textContent = (flambe ? '🔥 x' : 'x') + multi(S.streak); $('combo').classList.toggle('on', !S.mode && multi(S.streak) > 1);
  $('clock').textContent = duree(S.gTime);
  const part = Math.max(0, S.sTime / S.limit);
  $('tfill').style.transform = `scaleX(${part})`; $('tfill').classList.toggle('low', part < (chrono ? 1 / 6 : 0.3)); $('tbar').classList.toggle('urgent', S.sTime < (chrono ? 5 : 2));
}
let dernier = performance.now();
// Fait avancer le temps. En duel il est réel : duel.js appelle aussi `pas` quand l'appli est en arrière-plan.
function pas() {
  const t = performance.now(), dt = Math.min(S.duel ? Infinity : 0.1, Math.max(0, (t - dernier) / 1000)); dernier = t;
  Jeu.duel?.avancer();
  if (!S.duel && !S.pause && (S.phase === 'play' || S.phase === 'anim')) S.gTime += dt;
  const chrono = S.mode === 'chrono';
  if ((S.phase === 'play' || S.essai || chrono && S.phase === 'anim') && !S.pause) {
    const demi = Math.ceil(S.sTime * 2);
    if (t >= S.gel && !S.valid?.fige) S.sTime -= dt, Jeu.vie?.presser();
    if (S.sTime > 0 && S.sTime < (chrono ? 5 : 2) && Math.ceil(S.sTime * 2) < demi) note(demi % 2 ? 1250 : 950, 0, 0.04, 0.13, 'square');
    if (S.sTime < (chrono ? S.limit - 5 : S.limit / 2)) aider();
    bandeau();
    if (S.sTime <= 0) chrono ? finir() : rate('⏱ Trop lent !');
  } else if (S.phase === 'carte' && S.duel) {
    $('cNext').textContent = `CONTINUER (${Math.max(0, Math.ceil((S.carteFin - t) / 1000))})`;
    if (t >= S.carteFin) continuer();
  }
}
function horloge() { pas(); requestAnimationFrame(horloge); }
requestAnimationFrame(horloge);

/* ---------- Pause ---------- */
function pause() { if (!['play', 'anim'].includes(S.phase) || S.pause) return; S.pause = true; cacherAide(); textesPause('Pause', '', 'REPRENDRE', 'ACCUEIL'); }
function textesPause(...textes) { ['pauseTitre', 'pauseTxt', 'reprendre', 'quitter'].forEach((id, i) => { $(id).textContent = textes[i]; }); $('reprendre').before($('sons')); $('pause').classList.add('on'); }
/* ---------- Réglages : les deux volumes, les musiques, le mode validation ---------- */
$('reglages').onclick = () => { tour++; S.phase = 'options'; $('oDisque').before($('sons')); ecran('options'); };
$('oFermer').onclick = () => accueil();
$('pauseBtn').onclick = () => { if (S.duel) Jeu.duel.sortie(); else pause(); };
$('reprendre').onclick = () => { S.pause = false; $('pause').classList.remove('on'); };
$('quitter').onclick = () => { if (S.duel) Jeu.duel.abandonner(); else accueil(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!S.duel) pause(); chut(); } });

/* ---------- Fin de partie et défis ---------- */
// Garde record, meilleur niveau et tableau des scores ; rend l'ancien record. Une partie du mode validation ne compte pas.
function noterRecord(mode = 'solo') {
  const avant = +lire('best') || 0;
  if (S.valid) return avant;
  if (S.score) {
    const liste = lireScores(), partie = { s: S.score, n: S.niveau, t: Math.round(S.gTime), d: Date.now(), m: mode, p: pseudo() };
    garder('scores', JSON.stringify([...liste, partie].sort((a, b) => b.s - a.s).slice(0, 10)));
    derniere = partie.d;
  }
  garder('best', Math.max(avant, S.score));
  garder('niveau', Math.max(+lire('niveau') || 1, S.niveau));
  return avant;
}
const nombre = x => Number.isFinite(x) && x >= 0;
let derniere = 0; // date de la dernière partie notée, mise en valeur dans le tableau
// Avant le tableau, seul le record était gardé : il en devient la première ligne.
function lireScores() {
  let l = null; try { l = JSON.parse(lire('scores')); } catch (e) {}
  if (Array.isArray(l)) return l.filter(x => x && nombre(x.s) && nombre(x.n));
  const best = +lire('best') || 0;
  return best ? [{ s: best, n: +lire('niveau') || 1 }] : [];
}
const MODES = { jour: '🔥 ', duel: '⚔️ ', robot: '🤖 ' };
function tableau() {
  tour++; S.phase = 'scores';
  const liste = lireScores(), total = +lire('couronnes') || 0, suite = +lire('victoires') || 0;
  $('sListe').replaceChildren(...liste.map((x, i) => {
    const li = document.createElement('li');
    li.classList.toggle('nouveau', !!x.d && x.d === derniere);
    for (const [e, t] of [['span', i + 1], ['strong', propre(x.p) || '–'], ['b', x.s], ['span', `${Object.hasOwn(MODES, x.m) ? MODES[x.m] : ''}niv. ${x.n}${nombre(x.t) ? ' · ' + duree(x.t) : ''}`]]) li.append(Object.assign(document.createElement(e), { textContent: t }));
    return li;
  }));
  $('sVide').style.display = liste.length ? 'none' : '';
  $('sDuel').textContent = total ? `👑 ${total} couronne${total > 1 ? 's' : ''} en duel · série en cours : ${suite}` : '';
  $('sModes').textContent = Jeu.modes.resume();
  ecran('scores');
}
$('scoresBtn').onclick = tableau;
$('sJouer').onclick = () => Jeu.modes.choisir();
$('sFermer').onclick = () => accueil();
function finir() {
  if (S.defi) return Jeu.defi.finir();
  if (S.mode) return Jeu.modes.finir();
  tour++;
  S.phase = 'over';
  const avant = noterRecord();
  $('over').className = 'ov'; $('oUnite').textContent = 'points';
  ecran('over');
  $('choix').classList.remove('on');
  $('overTitre').textContent = 'GAME OVER';
  $('oSous').textContent = 'Tu n’as plus de vies';
  $('oBilan').textContent = `Niveau ${S.niveau} · tenu ${duree(S.gTime)} · ${S.reussies} réussie${S.reussies > 1 ? 's' : ''}${S.pieces ? ` · +${S.pieces} 🪙` : ''}`;
  $('oScore').textContent = S.score;
  $('oBest').textContent = S.score > avant ? '🏆 Nouveau record !' : 'Record : ' + avant;
  $('oVs').textContent = S.vs == null ? '' : S.score > S.vs ? `Défi gagné ! Il fallait battre ${S.vs}.` : S.score === S.vs ? `Égalité à ${S.vs} !` : `Défi raté : il fallait battre ${S.vs}.`;
  regleRatee();
  $('share').textContent = 'PARTAGER MON SCORE'; $('shareTxt').classList.remove('on');
  sonFin(); vibrer(500);
}
function regleRatee() {
  const s = S.erreurs[S.erreurs.length - 1], regle = $('oRegle');
  if (!s) return regle.replaceChildren();
  regle.innerHTML = '<b></b><span></span>';
  regle.firstChild.textContent = 'À retenir : ' + s.tag;
  regle.lastChild.textContent = s.expl;
}
$('again').onclick = () => startGame(hasard(), null, S.mode);
$('home').onclick = () => accueil();
const lienVers = ancre => location.protocol.startsWith('http') ? ` ${location.origin}${location.pathname}#${ancre}` : '';
// Partage du téléphone, sinon copie ; `zone` montre le texte, à copier soi-même si besoin.
async function partager(text, bouton, zone) {
  try { if (navigator.share) return await navigator.share({ text }); await navigator.clipboard.writeText(text); bouton.textContent = 'COPIÉ ✓'; }
  catch (e) { if (e.name === 'AbortError') return; }
  zone.value = text; zone.classList.add('on');
}
$('share').onclick = () => {
  if (S.mode) return Jeu.modes.partager();
  const code = `${S.seed}-${S.score}`;
  return partager(`J’ai fait ${S.score} points sur « Qui passe ? » 🚦 Tu fais mieux ? Code défi : ${code}${lienVers('defi-' + code)}`, $('share'), $('shareTxt'));
};
function lireCode(txt) { const m = /(\d{1,8})-(\d{1,6})/.exec(txt || ''); return m ? { seed: +m[1], vs: +m[2] } : null; }
// Ancien code de défi par score : proposé sur l'accueil. Rend faux si le texte n'en contient pas.
function defier(txt) { const d = lireCode(txt); if (d) { defi = d; accueil(); } return !!d; }

// Lien de défi ouvert alors que le jeu tourne déjà.
addEventListener('hashchange', () => { const d = lireCode(location.hash); if (d) { defi = d; if (S.phase === 'accueil') afficherAccueil(); } });

/* ---------- Accueil, avec la circulation derrière ---------- */
const VITRINE = ['giratoire-1', 'pad-4', 'gauche-2', 'secours-2', 'gauche-5', 'feu-1', 'etroit-2', 'velo-1'];
function accueil() {
  Jeu.duel?.quitter();
  tour++;
  S.phase = 'accueil'; S.mode = null;
  $('accueil').classList.remove('duelOuvert');
  ecran('accueil');
  afficherAccueil();
  circulation(0);
  if (!pseudo() && !/^#duel-/i.test(location.hash)) demanderPseudo(); // un lien de défi le demande lui-même
}
/* Pseudo : demandé à la première ouverture, affiché en haut de l'accueil et dans les scores. Il ne quitte le téléphone que pendant un défi : les autres joueurs du salon le voient (24/12/2026). */
let sansMemoire = ''; // navigation privée : le pseudo vit le temps de la page
const propre = t => String(t ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12).trim();
const pseudo = () => propre(lire('pseudo')) || sansMemoire;
let apresPseudo = null; // où aller ensuite : l'accueil, ou le salon d'un défi
function demanderPseudo(suite = null) { apresPseudo = suite; tour++; S.phase = 'pseudo'; $('pseudoIn').value = pseudo(); $('pseudoMsg').textContent = ''; ecran('pseudo'); }
$('pseudoForme').onsubmit = e => {
  e.preventDefault(); const p = propre($('pseudoIn').value);
  if (!p) { $('pseudoMsg').textContent = 'Écris au moins une lettre.'; return $('pseudoIn').focus(); }
  sansMemoire = p; garder('pseudo', p); $('pseudoIn').blur(); (apresPseudo || accueil)();
};
$('pseudoBtn').onclick = () => demanderPseudo();
const couronnes = n => n > 5 ? '👑 × ' + n : '👑'.repeat(n);
function afficherAccueil() {
  const best = +lire('best') || 0;
  $('pseudoBtn').textContent = pseudo(); $('pseudoBtn').hidden = !pseudo();
  $('record').textContent = best ? `Record : ${best}` : '';
  const total = +lire('couronnes') || 0, suite = +lire('victoires') || 0;
  $('duelTxt').textContent = total ? `${suite ? couronnes(suite) + ' de suite · ' : ''}${total} couronne${total > 1 ? 's' : ''} au total` : 'De 2 à 4, chacun son téléphone';
  Jeu.defi?.carte(); Jeu.garage?.carte();
  $('chal').textContent = defi ? `⚔️ Défi : bats ${defi.vs} points !` : '';
}
function circulation(i) {
  montrer(SC.find(s => s.id === VITRINE[i % VITRINE.length]));
  S.cur.order.forEach((id, k) => apres(700 + k * 900, () => { partir(vehiculeDe(id)); basculerFeux(); }));
  apres(2600 + S.cur.order.length * 1000, () => circulation(i + 1));
}
let ensuite = () => startGame();
const commencer = f => { if (lire('tuto')) f(); else { tuto(); ensuite = f; } };
// JOUER demande le mode (24/12/2026) ; un défi reçu, lui, se joue toujours en partie normale.
$('play').onclick = () => { if (defi) commencer(() => startGame()); else Jeu.modes.choisir(); };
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
  { vise: '#lives', haut: true, txt: 'Tu as <b>3 vies</b> : tiens le plus longtemps possible ! La barre qui descend, c’est ton temps pour ce carrefour. Une erreur ou trop lent : boum, une vie en moins !' }
];
let etape = 0;
function tuto(depuisAide = false) {
  Jeu.duel?.quitter();
  Object.assign(S, { phase: 'tuto', lives: 3, score: 0, streak: 0, niveau: 1, gel: 0, gTime: 0, sTime: 6, limit: 8.5, seq: null, essai: false, valid: null, mode: null });
  $('app').classList.remove('enValid');
  garder('tuto', '1');
  ensuite = depuisAide ? null : () => startGame(); // `commencer` y met ensuite le mode choisi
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
  DEPARTS[vehiculeDe(e.touche).type](); rebond(vehiculeDe(e.touche));
  basculerFeux(); sonBravo();
  apres(attente + 1200, suite);
}
function fermerTuto(jouerApres) { tour++; const f = ensuite; ensuite = () => startGame(); if (f) f(); else if (jouerApres) Jeu.modes.choisir(); else accueil(); }
$('tutoSuivant').onclick = avancer;
$('tutoX').onclick = () => fermerTuto(false);

/* ---------- Démarrage ---------- */
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
document.addEventListener('gesturestart', e => e.preventDefault());
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

window.QP = {
  S, startGame, serieDuel, tap: toucher, choisir, accueil, tuto, chemin, chemins,
  // Affiche une situation précise, hors partie.
  show(id) { Jeu.duel?.quitter(); nouvellePartie(0); S.seq = null; jouer([...SC, ...SUITE, ...EXPERT].find(s => s.id === id) || id); }
};
Object.assign(Jeu, { sons: { contexte: () => audio, sortie: () => sortie, volume, coupe: () => muet }, $, S, SC, serie, seuil, DERNIER, placer, rate, DIFS, jouer, sonNiveau, calme, limite, lire, garder, rng, serieDuel, hasard, apres, stopper: () => { tour++; }, pas, montrer, suivante, nouvellePartie, ecran, bandeau, flotte, annoncer, expliquer, bonneReponse,
  battre, coeurs, couronnes, duree, points, gagner, note, bruit, vibrer, melange, commencer, sonFin, sonBoum, noterRecord, regleRatee, finir, sonBravo, sonFeu, enFeu, BRASIER, partager, lienVers, defier, accueil, textesPause, pseudo, propre, demanderPseudo, enchainer });
$('version').textContent = VERSION ? 'v' + VERSION : '';
accueil();
})();
