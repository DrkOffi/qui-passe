/* Mini-jeux entre deux niveaux (23/12/2026), en partie normale seulement. Réussi : une vie rendue, jamais plus de 3. Raté : rien, on ne perd jamais de vie ici.
   La question et la règle se lisent avant, sans chrono ; le jeu ne démarre qu'au bouton « J'AI COMPRIS ».
   Les jeux en images sont dans images.js. Un jeu : { image() (dessin 360 x 170, en premier), reste (l'image reste pendant le jeu), titre, but (la question, visible aussi pendant le jeu), etapes [signe, texte], chrono (secondes), jouer(zone, fini) } ; fini(1 | 0 | -1, explication) : réussi, neutre, raté. */
(() => {
const { $, S, SC, note, calme, melange, lire, garder } = Jeu;
const insecable = t => t.replace(/ (?=[?!:;])/g, '\u00a0'); // jamais de « ? » seul au début d'une ligne
const VIES = 3, REGARD = 2; // s pour regarder avant que le chrono parte
let tour = 0, courant = null; // chaque lancement change de tour : les minuteries d'un ancien jeu ne font plus rien

/* ---------- Outils ---------- */
const alea = (a, b) => a + Math.random() * (b - a), piocher = l => l[Math.floor(Math.random() * l.length)];
const g = n => n.toFixed(2).replace('.', ',') + ' g/L';
// Appelle `f(secondes écoulées, pas)` à chaque image jusqu'à ce qu'elle rende vrai. Le temps s'arrête quand l'appli est en arrière-plan.
function animer(f) {
  const t = tour; let avant = performance.now(), total = 0;
  const image = n => { if (t !== tour) return; const dt = Math.min(0.05, Math.max(0, (n - avant) / 1000)); avant = n; total += dt; if (!f(total, dt)) requestAnimationFrame(image); };
  requestAnimationFrame(image);
}
// Chrono d'un jeu : la barre attend REGARD secondes, puis se vide ; `perdu` à la fin. `encore` rend faux quand le jeu est fini.
const chrono = (secondes, encore, perdu, image = () => {}) => animer(t => { if (!encore()) return true; image(t); const p = 1 - (t - REGARD) / secondes; jauge(Math.min(1, p)); if (p <= 0) { perdu(); return true; } });
const jauge = part => { $('mTemps').firstElementChild.style.transform = `scaleX(${Math.max(0, part)})`; };
const bouton = (txt, f, cls = 'btn') => { const b = document.createElement('button'); b.className = cls; b.textContent = txt; b.addEventListener('pointerdown', e => { e.preventDefault(); f(); }); b.addEventListener('click', e => { if (!e.detail) f(); }); return b; };
const svg = (vb, contenu = '') => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', vb); e.innerHTML = contenu; return e; };

/* ---------- 1. La sortie de soirée ---------- */
const TETES = [['Lina', '#f0c39e', '#6d33d6'], ['Tom', '#c98f62', '#2f6fe4'], ['Inès', '#e5ae84', '#e07b1a'], ['Sam', '#8a5a3b', '#17936b'], ['Jade', '#f3d0b0', '#d6336c'], ['Hugo', '#b57a50', '#0f9fb5'], ['Awa', '#6f4530', '#e2b100'], ['Léo', '#eebf98', '#64748b']];
const tete = (p, h) => `<svg viewBox="0 0 60 56" aria-hidden="true"><path d="M8 56q2-16 22-16t22 16z" fill="${h}"/><circle cx="30" cy="25" r="16" fill="${p}"/><path d="M13 23q2-18 17-18t17 18q-8-9-17-9t-17 9z" fill="#2b1c14"/><circle cx="24" cy="26" r="2" fill="#0b1226"/><circle cx="36" cy="26" r="2" fill="#0b1226"/><path d="M24 33q6 4 12 0" stroke="#0b1226" stroke-width="2" fill="none"/></svg>`;
function soiree(zone, fini) {
  // Toujours un piège : le même taux, permis pour l'un et interdit pour l'autre.
  const piege = piocher([0.25, 0.3, 0.35, 0.4]);
  const profils = melange([[piocher([4, 6, 8]), piege], [piocher([1, 2]), piege], [piocher([5, 7, 9]), piocher([0.55, 0.62, 0.85])], [piocher([1, 2, 6]), piocher([0, 0, 0.1])]], Math.random);
  const gens = melange(TETES, Math.random).slice(0, 4).map(([nom, peau, haut], i) => { const [ans, taux] = profils[i], jeune = ans < 3; return { nom, peau, haut, ans, taux, jeune, ok: taux < (jeune ? 0.2 : 0.5) }; });
  const grille = document.createElement('div'); grille.className = 'gens'; zone.append(grille);
  let reste = gens.filter(x => x.ok).length, fin = false;
  const clore = (r, t) => { fin = true; gens.forEach((x, i) => { if (x.ok) grille.children[i].classList.add('ok'); }); fini(r, t); }; // montre toujours la bonne réponse
  for (const x of gens) {
    const b = bouton('', () => {
      if (fin || b.classList.contains('ok')) return;
      if (!x.ok) { b.classList.add('non'); return clore(-1, `${x.nom} ne peut pas conduire : avec ${x.jeune ? 'un permis de moins de 3 ans, c’est interdit dès 0,2' : 'ce permis, c’est interdit dès 0,5'} g/L.`); }
      b.classList.add('ok'); note(840, 0, 0.12, 0.16);
      if (!--reste) clore(1, 'Bien vu ! Moins de 0,5 g/L, ou moins de 0,2 g/L avec un permis de moins de 3 ans. Le plus sûr reste zéro.');
    }, '');
    b.innerHTML = `${tete(x.peau, x.haut)}<span>${x.nom}</span><small>permis depuis ${x.ans} an${x.ans > 1 ? 's' : ''}</small><b>${g(x.taux)}</b>`;
    grille.append(b);
  }
  const rappel = document.createElement('p'); rappel.textContent = 'Permis de moins de 3 ans : sous 0,2 g/L. Les autres : sous 0,5 g/L.'; zone.append(rappel);
  chrono(JEUX.soiree.chrono, () => !fin, () => clore(-1, 'Temps écoulé. En vert, ceux qui avaient le droit de conduire.'));
}

/* ---------- 2. Quand repartir ? (sans chrono : on avance l'heure soi-même) ---------- */
function nuit(zone, fini) {
  const depart = piocher([3, 4, 5, 6, 7, 8]), taux = h => Math.max(0, depart - h) / 10; // en dixièmes de g/L : un de moins par heure
  const vue = svg('0 0 360 170'), rang = document.createElement('div'), info = document.createElement('p'); rang.className = 'heures';
  let h = 0, fin = false;
  const dessin = () => {
    const heure = 1 + h, jour = heure >= 7, barre = (x, v, nom) => `<rect x="${x}" y="16" width="34" height="104" rx="8" fill="#ffffff26"/><rect x="${x}" y="${120 - v * 120}" width="34" height="${v * 120}" rx="5" fill="#e5262b"/><text x="${x + 17}" y="139" text-anchor="middle" fill="#fff" font-size="14" font-weight="700">${nom}</text><text x="${x + 17}" y="157" text-anchor="middle" fill="#fff" font-size="14">${g(v)}</text>`;
    vue.innerHTML = `<rect width="360" height="170" fill="${jour ? '#3d5f9e' : '#101a33'}"/><circle cx="${36 + h * 13}" cy="34" r="15" fill="${jour ? '#ffcf1f' : '#e8ecf6'}"/><text x="24" y="118" fill="#fff" font-size="54" font-weight="800">${heure} h</text>${barre(fin ? 214 : 288, depart / 10, 'à 1 h')}${fin && h ? barre(300, taux(h), `à ${heure} h`) : ''}`;
    partir.textContent = `JE CONDUIS À ${heure} H`; moins.disabled = !h; plus.disabled = h >= 12;
  };
  const avancer = d => () => { if (fin) return; h = Math.min(12, Math.max(0, h + d)); note(d > 0 ? 520 : 440, 0, 0.08, 0.12); dessin(); };
  const moins = bouton('− 1 HEURE', avancer(-1), 'btn sec'), plus = bouton('+ 1 HEURE', avancer(1), 'btn sec');
  const partir = bouton('', () => {
    if (fin) return; fin = true; dessin();
    if (h < depart) fini(-1, `Trop tôt : à ${1 + h} h, il restait environ ${g(taux(h))}. Il fallait attendre ${1 + depart} h.`);
    else if (h > depart + 1) fini(0, `Aucun danger, mais il n’y avait déjà plus rien vers ${1 + depart} h.`);
    else fini(1, `${g(depart / 10)}, moins 0,10 par heure : ${depart} heures à attendre. Ni café ni douche n’y changent rien.`);
  });
  info.textContent = `À 1 h, tu as ${g(depart / 10)}. Chaque heure enlève environ 0,10 g/L.`;
  rang.append(moins, plus); zone.append(vue, info, rang, partir); dessin();
}

/* ---------- 3. Dans ses yeux ---------- */
function yeux(zone, fini) {
  const cadre = document.createElement('div'); cadre.className = 'cadre';
  const vue = svg('0 0 360 190'), voile = document.createElement('i'), info = document.createElement('p'); cadre.append(vue, voile);
  let x = 30, v = 0, ballon = false, frein = 0, bloque = 0, t0 = 0, bu = false, enCours = false;
  const dessin = () => { vue.innerHTML = `<rect width="360" height="190" fill="#7fb069"/><rect y="55" width="360" height="80" fill="#4a5160"/><path d="M0 95H360" stroke="#fff" stroke-width="3" stroke-dasharray="14 10"/><g transform="translate(${x} 116) rotate(90)">${Dessin.auto('bleue')}</g>${ballon ? '<circle cx="300" cy="114" r="11" fill="#e5262b" stroke="#fff" stroke-width="3"/>' : ''}`; };
  const freiner = () => { if (!enCours || frein) return; if (!ballon) { bloque = t0 + 0.6; info.textContent = 'Pas encore ! Attends le ballon.'; return; } if (t0 >= bloque) frein = t0; };
  const b = bouton('FREINER', freiner); cadre.addEventListener('pointerdown', freiner);
  const essai = (ivre, suite) => {
    Object.assign(cadre.style, { filter: '' }); vue.style.filter = ivre && !calme.matches ? 'blur(2.5px)' : ''; voile.className = ivre ? 'ivre' : '';
    x = 30; v = 170; ballon = false; frein = 0; bloque = 0; t0 = 0; bu = ivre; enCours = true; const seuil = alea(55, 115);
    dessin();
    animer((t, dt) => {
      if (t < 1) return; // la voiture attend 1 s
      t0 = t - 1;
      if (!ballon && x > seuil) { ballon = true; note(300, 0, 0.12, 0.2, 'square'); }
      if (frein && t0 > frein + (bu ? 0.6 : 0)) v = Math.max(0, v - 420 * dt);
      x += v * dt; dessin();
      if (v > 0 && x < 264) return;
      enCours = false; suite(v <= 0); return true;
    });
  };
  info.textContent = 'À jeun : guette le ballon…'; zone.append(cadre, info, b); dessin();
  essai(false, ok => {
    if (!ok) return fini(-1, frein ? 'Trop tard ! Un ballon, c’est souvent un enfant derrière : pied sur le frein tout de suite.' : 'Tu n’as pas freiné. Un ballon, c’est souvent un enfant derrière.');
    info.textContent = 'Gagné ! Et si tu avais bu ? Essaie, cela ne compte pas.';
    const ivre = bouton('ESSAYER APRÈS AVOIR BU', () => { ivre.replaceWith(b); info.textContent = 'Après avoir bu : guette le ballon…'; essai(true, () => fini(1, 'Après avoir bu, la vue se rétrécit et le pied arrive en retard. À jeun, tu t’es arrêté à temps.')); });
    b.replaceWith(ivre);
  });
}

/* ---------- 4. Le téléphone qui sonne ---------- */
const MESSAGES = ['T’es où ? Réponds vite !', 'Regarde cette vidéo !', 'On mange où ce soir ?', 'Appel manqué : Maman', 'Ton pote t’a battu au jeu !'];
function telephone(zone, fini) {
  const id = piocher(['pad-1', 'pad-2', 'pad-3', 'stop-1', 'finprio-1']), s = JSON.parse(JSON.stringify(SC.find(x => x.id === id)));
  s.env = piocher(['ville', 'campagne', 'plage', 'grandeville', 'automne']);
  const cadre = document.createElement('div'), vue = svg('40 60 320 300'); cadre.className = 'cadre carrefour';
  Dessin.dessiner(vue, s);
  let fin = false; const clore = (r, t) => { if (!fin) { fin = true; notif.classList.remove('la'); fini(r, t); } };
  const notif = bouton('', () => clore(-1, 'Au volant, on ne touche pas au téléphone : c’est interdit, et cela coûte 3 points de permis.'), 'notif');
  notif.append(Object.assign(document.createElement('b'), { textContent: '💬 Message' }), piocher(MESSAGES));
  vue.addEventListener('pointerdown', e => { const v = e.target.closest('.veh'); if (!v) return; if (v.dataset.id === s.order[0]) clore(1, 'Bien vu, et tu n’as pas touché au téléphone. ' + s.bref); else clore(-1, s.expl); });
  cadre.append(vue, notif); zone.append(cadre);
  const arrive = alea(0.8, 1.5);
  chrono(JEUX.telephone.chrono, () => !fin, () => clore(-1, 'Temps écoulé. ' + s.expl), t => { if (t > arrive) notif.classList.add('la'); });
}

const JEUX = {
  soiree: { titre: 'La sortie de soirée', but: 'Qui a le droit de conduire ? Touche-les tous.', chrono: 20, jouer: soiree, etapes: [
    ['🚗', 'Quatre amis veulent rentrer en voiture. Tu vois leur taux d’alcool.'], ['✅', 'Permis depuis 3 ans ou plus : il faut moins de 0,5 g/L.'], ['🔰', 'Permis depuis moins de 3 ans : il faut moins de 0,2 g/L.'], ['⏱️', 'Tu auras 20 secondes.']] },
  nuit: { titre: 'Quand repartir ?', but: 'À quelle heure n’as-tu plus d’alcool dans le sang ?', jouer: nuit, etapes: [
    ['🌙', 'Il est 1 h du matin et tu as bu.'], ['📉', 'Chaque heure, le corps élimine environ 0,10 g/L.'], ['👆', 'Avance l’heure, puis prends le volant quand il ne reste plus rien.'], ['😌', 'Prends ton temps : pas de chrono.']] },
  yeux: { titre: 'Dans ses yeux', but: 'Freine dès que le ballon rouge apparaît.', jouer: yeux, etapes: [
    ['🚗', 'La voiture bleue avance toute seule.'], ['🔴', 'Un ballon rouge va surgir sur la route.'], ['👆', 'Touche FREINER dès que tu le vois, pas avant.']] },
  telephone: { titre: 'Le téléphone sonne', but: 'Qui passe en premier ? Touche seulement ce véhicule.', chrono: 10, jouer: telephone, etapes: [
    ['🚦', 'Un carrefour, comme d’habitude : touche celui qui passe en premier.'], ['📱', 'Ton téléphone va sonner : n’y touche surtout pas.'], ['⏱️', 'Tu auras 10 secondes.']] }
};

// Un mini-jeu à jouer, puis une image et sa question, et ainsi de suite ; toujours le moins vu, même d'une partie à l'autre.
const ACTIFS = ['soiree', 'nuit', 'yeux', 'telephone', 'files', 'distance', 'malgares', 'equipement'];
function suivant() {
  let vus = {}; try { vus = JSON.parse(lire('manches')) || {}; } catch (e) {}
  if (S.manches?.graine !== S.seed) S.manches = { graine: S.seed, n: 0 };
  const actif = S.manches.n++ % 2 === 0, l = Object.keys(JEUX).filter(c => ACTIFS.includes(c) === actif), nb = c => +vus[c] || 0, min = Math.min(...l.map(nb));
  const cle = piocher(l.filter(c => nb(c) === min)); garder('manches', JSON.stringify({ ...vus, [cle]: min + 1 })); return cle;
}

/* ---------- Déroulé : consigne, jeu, résultat ---------- */
// `suite` : ce qui reprend après. `choix` : un jeu précis, pour le mode validation.
function lancer(suite, choix) {
  const cle = choix || suivant(), jeu = JEUX[cle], t = ++tour;
  S.phase = 'manche'; Jeu.ecran('manche');
  $('manche').className = 'ov on feuille' + (jeu.reste ? ' reste' : ''); $('mImage').replaceChildren(svg('0 0 360 170', jeu.image())); $('mNiveau').textContent = choix ? 'ESSAI' : `NIVEAU ${S.niveau} · MINI-JEU BONUS`;
  $('mTitre').textContent = jeu.titre; $('mBut').textContent = insecable(jeu.but); $('mZone').replaceChildren(); $('mTemps').style.display = 'none'; jauge(1);
  $('mEtapes').replaceChildren(...(jeu.etapes || []).map(([signe, texte]) => { const e = document.createElement('li'); e.append(Object.assign(document.createElement('i'), { textContent: signe }), texte); return e; }));
  $('mEnjeu').textContent = S.lives < VIES ? 'Réussi : +1 ❤️ · Raté : tu ne perds rien' : 'Tu as déjà tes 3 ❤️ : rien à perdre !';
  $('mEtapes').style.display = jeu.etapes ? '' : 'none';
  $('mGo').textContent = 'J’AI COMPRIS'; $('mGo').style.display = '';
  const fini = (r, txt) => {
    if (t !== tour || courant !== fini) return;
    courant = null; const avant = S.lives;
    if (r > 0) S.lives = Math.min(VIES, S.lives + 1);
    Jeu.bandeau(); if (r > 0) Jeu.sonNiveau(); else [392, 330].forEach((f, i) => note(f, i * 0.14, 0.2, 0.14)); Jeu.vibrer(r > 0 ? [40, 40, 80] : 60);
    $('manche').classList.remove('enJeu'); $('manche').classList.add('fini', r > 0 ? 'reussi' : r < 0 ? 'rate' : 'neutre');
    $('mTitre').textContent = r > 0 ? 'RÉUSSI !' : r < 0 ? 'PAS CETTE FOIS' : 'PRUDENT !';
    $('mBut').textContent = insecable(txt);
    $('mEnjeu').textContent = S.lives > avant ? '+1 ❤️ : une vie rendue' : r > 0 ? 'Tu gardes tes 3 ❤️' : 'Tu ne perds aucune vie';
    $('mGo').textContent = 'CONTINUER'; $('mGo').style.display = ''; $('mTemps').style.display = 'none';
    $('mGo').onclick = () => { tour++; Jeu.ecran(null); suite(); };
  };
  courant = fini;
  $('mGo').onclick = () => { if (t !== tour) return; $('mGo').style.display = 'none'; $('manche').classList.add('enJeu'); $('mTemps').style.display = jeu.chrono ? '' : 'none'; jeu.jouer($('mZone'), fini); };
}
Jeu.manches = { lancer, JEUX, tete, TETES, outils: { alea, piocher, animer, chrono, jauge, bouton, svg } };
QP.manche = { finir: r => courant?.(r, 'test'), jeux: Object.keys(JEUX) };
})();
