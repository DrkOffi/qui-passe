/* Mini-jeux entre deux niveaux (23/12/2026) en partie normale, et toutes les minutes pour tous dans un défi (24/12/2026). Réussi : une vie rendue, jamais plus de 3. Raté : rien, on ne perd jamais de vie ici.
   La question et la règle se lisent avant, sans chrono ; le jeu ne démarre qu'au bouton « J'AI COMPRIS ».
   Les jeux en images sont dans images.js. Un jeu : { image() (dessin 360 x 170, en premier), reste (l'image reste pendant le jeu), titre, but (la question, visible aussi pendant le jeu), etapes [signe, texte], chrono (secondes), jouer(zone, fini) } ; fini(1 | 0 | -1, explication) : réussi, neutre, raté. */
(() => {
const { $, S, SC, note, calme, melange, lire, garder } = Jeu;
const insecable = t => t.replace(/ (?=[?!:;])/g, '\u00a0'); // jamais de « ? » seul au début d'une ligne
const VIES = 3, REGARD = 2; // s pour regarder avant que le chrono parte
let tour = 0, courant = null; // chaque lancement change de tour : les minuteries d'un ancien jeu ne font plus rien

/* ---------- Outils ---------- */
let hasard = Math.random; // dans un défi, un tirage commun : les mêmes images et les mêmes réponses chez tous
const tirer = () => hasard(), alea = (a, b) => a + tirer() * (b - a), piocher = l => l[Math.floor(tirer() * l.length)];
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
const TETES = [['Lina', '#f0c39e', '#6d33d6', 'long', '#4a2c1a'], ['Tom', '#c98f62', '#2f6fe4', 'court', '#1f1510'], ['Inès', '#e5ae84', '#e07b1a', 'long', '#1d1410'], ['Sam', '#8a5a3b', '#17936b', 'ras', '#17100c'], ['Jade', '#f3d0b0', '#d6336c', 'chignon', '#a5622a'], ['Hugo', '#b57a50', '#0f9fb5', 'court', '#2b1c14'], ['Awa', '#6f4530', '#e2b100', 'boucles', '#120c09'], ['Léo', '#eebf98', '#64748b', 'court', '#b98a4a']];
// Un visage de face, dans un carré de 60 x 56 : peau, vêtement, coupe, couleur des cheveux.
const face = (p, h, coupe = 'court', poil = '#2b1c14') => (coupe === 'long' ? `<path d="M12.5 24Q12 5 30 5T47.5 24Q48 38 45 46Q38 49 36 40H24Q22 49 15 46Q12 38 12.5 24Z" fill="${poil}"/>` : coupe === 'boucles' ? [[15, 19], [13, 28], [18, 11], [26, 7], [35, 7], [42, 11], [45, 19], [47, 28]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${poil}"/>`).join('') : coupe === 'chignon' ? `<circle cx="30" cy="6" r="6" fill="${poil}"/>` : '')
  + `<path d="M5 56Q6 44 18 42Q24 41 25 37H35Q36 41 42 42Q54 44 55 56Z" fill="${h}"/><path d="M5 56Q6 44 18 42Q24 41 25 37H35Q36 41 42 42Q54 44 55 56Z" fill="url(#volume)"/><path d="M24.6 33H35.4V40Q30 47 24.6 40Z" fill="${p}"/><path d="M24.6 35Q30 41 35.4 35V38.4Q30 43 24.6 38.4Z" fill="#4a1d0a" opacity=".28"/>`
  + `<ellipse cx="16.6" cy="25" rx="2.6" ry="3.8" fill="${p}"/><ellipse cx="43.4" cy="25" rx="2.6" ry="3.8" fill="${p}"/><path d="M17 20Q17 9 30 9T43 20Q43.6 30 38 35Q34 38.6 30 38.6T22 35Q16.4 30 17 20Z" fill="${p}"/><path d="M17 20Q17 9 30 9T43 20Q43.6 30 38 35Q34 38.6 30 38.6T22 35Q16.4 30 17 20Z" fill="url(#peau)"/>`
  + [24, 36].map(x => `<ellipse cx="${x}" cy="23.6" rx="3" ry="2.1" fill="#fff"/><circle cx="${x}" cy="23.7" r="1.7" fill="#4a2f1b"/><circle cx="${x}" cy="23.7" r=".9" fill="#0b1226"/><circle cx="${x + .6}" cy="23" r=".5" fill="#fff"/><path d="M${x - 3.2} 23Q${x} 20.4 ${x + 3.2} 23" stroke="#0b1226" stroke-width=".8" fill="none"/><path d="M${x - 3.4} 19.4Q${x} 17.6 ${x + 3.4} 19.2" stroke="${poil}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`).join('')
  + '<path d="M30 24Q28.4 28.4 29 29Q30 29.8 31.4 29" stroke="#4a1d0a" stroke-opacity=".5" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M25.4 32Q30 35.8 34.6 32Q30 33.4 25.4 32Z" fill="#a8434a" stroke="#7a2c30" stroke-width=".6"/>'
  + (coupe === 'ras' ? `<path d="M16.8 20Q16.6 7.4 30 7.4T43.2 20Q42 13.6 38 12.6Q30 10.6 22 12.6Q18 13.6 16.8 20Z" fill="${poil}"/>` : coupe === 'court' ? `<path d="M16.4 22Q13.6 6 30 5Q46.4 5 43.6 22Q42.6 16.4 40 14.6Q33 15.4 25.6 12Q20 15 18.4 16.6Q17 18.4 16.4 22Z" fill="${poil}"/><path d="M22 8.6Q29 5.6 36 8" stroke="#fff" stroke-opacity=".25" stroke-width="1.6" fill="none" stroke-linecap="round"/>` : `<path d="M16.2 25Q13.4 6 30 5.6Q46.6 6 43.8 25Q43.6 17 37.6 13Q28 18 20.4 16.6Q17 19 16.2 25Z" fill="${poil}"/><path d="M21 10Q28 6.6 36 8.8" stroke="#fff" stroke-opacity=".25" stroke-width="1.6" fill="none" stroke-linecap="round"/>`);
// Ville la nuit : ciel, étoiles, lune ou soleil, immeubles aux fenêtres allumées, vus de face.
function horizon(jour, sol = 170, astre = 300, haut = 40) {
  const r = Dessin.graine('nuit'); let s = `<defs><linearGradient id="ciel${jour ? 'J' : 'N'}" x2="0" y2="1"><stop offset="0" stop-color="${jour ? '#3f78c9' : '#0a1024'}"/><stop offset="1" stop-color="${jour ? '#f3c9a0' : '#33407a'}"/></linearGradient></defs><rect width="360" height="170" fill="url(#ciel${jour ? 'J' : 'N'})"/>`;
  if (!jour) for (let i = 0; i < 26; i++) s += `<circle cx="${(r() * 360).toFixed(1)}" cy="${(r() * 90).toFixed(1)}" r="${(.5 + r() * .9).toFixed(1)}" fill="#fff" opacity="${(.4 + r() * .6).toFixed(1)}"/>`;
  s += jour ? `<circle cx="${astre}" cy="${haut}" r="26" fill="#fff3c4" opacity=".35"/><circle cx="${astre}" cy="${haut}" r="17" fill="#ffe08a"/>` : `<circle cx="${astre}" cy="${haut}" r="28" fill="#dfe7ff" opacity=".12"/><circle cx="${astre}" cy="${haut}" r="17" fill="#eef2fb"/><circle cx="${astre - 6}" cy="${haut - 4}" r="3.6" fill="#cdd6ea"/><circle cx="${astre + 5}" cy="${haut + 5}" r="2.6" fill="#cdd6ea"/><circle cx="${astre + 4}" cy="${haut - 8}" r="1.7" fill="#cdd6ea"/>`;
  for (let x = -6; x < 360;) {
    const l = 24 + Math.floor(r() * 22), h = 26 + Math.floor(r() * 44); s += `<rect x="${x}" y="${sol - h}" width="${l}" height="${h}" fill="${jour ? ['#7f8fb0', '#94a0ba', '#6f80a6'][Math.floor(r() * 3)] : ['#182046', '#1f2955', '#141b3c'][Math.floor(r() * 3)]}"/>`;
    for (let a = x + 5; a < x + l - 6; a += 8) for (let b = sol - h + 6; b < sol - 6; b += 9) if (r() < .55) s += `<rect x="${a}" y="${b}" width="4" height="5" fill="${jour ? '#dbe9f7' : '#ffd76a'}" opacity="${jour ? .7 : .9}"/>`;
    x += l + 2;
  }
  return s;
}
const ballon = (x, y, r = 11) => `<ellipse cx="${x + 3}" cy="${y + r * .8}" rx="${r}" ry="${r * .5}" fill="#0f172a55"/><circle cx="${x}" cy="${y}" r="${r}" fill="#e5262b"/><path d="M${x - r} ${y}Q${x} ${y - r * .7} ${x + r} ${y}M${x} ${y - r}Q${x + r * .7} ${y} ${x} ${y + r}" stroke="#fff" stroke-width="${r / 6}" fill="none"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#rond)"/>`;
const tete = (...a) => `<svg viewBox="0 0 60 56" aria-hidden="true">${face(...a)}</svg>`;
function soiree(zone, fini) {
  // Toujours un piège : le même taux, permis pour l'un et interdit pour l'autre.
  const piege = piocher([0.25, 0.3, 0.35, 0.4]);
  const profils = melange([[piocher([4, 6, 8]), piege], [piocher([1, 2]), piege], [piocher([5, 7, 9]), piocher([0.55, 0.62, 0.85])], [piocher([1, 2, 6]), piocher([0, 0, 0.1])]], tirer);
  const gens = melange(TETES, tirer).slice(0, 4).map(([nom, peau, haut, ...cheveux], i) => { const [ans, taux] = profils[i], jeune = ans < 3; return { nom, peau, haut, cheveux, ans, taux, jeune, ok: taux < (jeune ? 0.2 : 0.5) }; });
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
    b.innerHTML = `${tete(x.peau, x.haut, ...x.cheveux)}<span>${x.nom}</span><small>permis depuis ${x.ans} an${x.ans > 1 ? 's' : ''}</small><b>${g(x.taux)}</b>`;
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
    vue.innerHTML = `${horizon(jour, 170, 36 + h * 13, 32)}<rect width="360" height="170" fill="#0b1226" opacity=".38"/><text x="24" y="118" fill="#fff" stroke="#0b1226" stroke-width="6" paint-order="stroke" font-size="54" font-weight="800">${heure} h</text>${barre(fin ? 214 : 288, depart / 10, 'à 1 h')}${fin && h ? barre(300, taux(h), `à ${heure} h`) : ''}`;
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
  const decor = `<rect width="360" height="190" fill="#86b665"/><rect y="50" width="360" height="90" fill="#d9d2c3"/><rect y="55" width="360" height="80" fill="#4d5462"/><path d="M0 95H360" stroke="#fff" stroke-width="3" stroke-dasharray="14 10"/>${[[40, 24], [150, 20], [262, 26], [90, 166], [210, 168], [330, 164]].map(([a, b], i) => i % 2 ? Dessin.maison(a, b, 62, 36, Dessin.TOITS[i % 5]) : Dessin.arbre(a, b, 16)).join('')}`;
  let x = 30, v = 0, vu = false, frein = 0, bloque = 0, t0 = 0, bu = false, enCours = false;
  const dessin = () => { vue.innerHTML = `${decor}<g transform="translate(${x} 116) rotate(90)">${Dessin.auto('bleue')}</g>${vu ? ballon(300, 112) : ''}`; };
  const freiner = () => { if (!enCours || frein) return; if (!vu) { bloque = t0 + 0.6; info.textContent = 'Pas encore ! Attends le ballon.'; return; } if (t0 >= bloque) frein = t0; };
  const b = bouton('FREINER', freiner); cadre.addEventListener('pointerdown', freiner);
  const essai = (ivre, suite) => {
    Object.assign(cadre.style, { filter: '' }); vue.style.filter = ivre && !calme.matches ? 'blur(2.5px)' : ''; voile.className = ivre ? 'ivre' : '';
    x = 30; v = 170; vu = false; frein = 0; bloque = 0; t0 = 0; bu = ivre; enCours = true; const seuil = alea(55, 115);
    dessin();
    animer((t, dt) => {
      if (t < 1) return; // la voiture attend 1 s
      t0 = t - 1;
      if (!vu && x > seuil) { vu = true; note(300, 0, 0.12, 0.2, 'square'); }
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
// `defi` { graine, rendu(r) } : mini-jeu commun d'un défi. duel.js tient alors l'horloge avec ce que rend `lancer` : partir, couper, dire (texte du bouton), arreter.
function lancer(suite, choix, defi) {
  hasard = defi ? Jeu.rng(defi.graine) : Math.random;
  const cle = choix || suivant(), jeu = JEUX[cle], t = ++tour;
  S.phase = 'manche'; Jeu.ecran('manche');
  $('manche').className = 'ov on feuille' + (jeu.reste ? ' reste' : ''); $('mImage').replaceChildren(svg('0 0 360 170', jeu.image())); $('mNiveau').textContent = defi ? '🎲 MINI-JEU POUR TOUS' : choix ? 'ESSAI' : `NIVEAU ${S.niveau} · MINI-JEU BONUS`;
  $('mTitre').textContent = jeu.titre; $('mBut').textContent = insecable(jeu.but); $('mZone').replaceChildren(); $('mTemps').style.display = 'none'; jauge(1);
  $('mEtapes').replaceChildren(...(jeu.etapes || []).map(([signe, texte]) => { const e = document.createElement('li'); e.append(Object.assign(document.createElement('i'), { textContent: signe }), texte); return e; }));
  $('mEnjeu').textContent = S.lives < VIES ? 'Réussi : +1 ❤️ · Raté : tu ne perds rien' : 'Tu as déjà tes 3 ❤️ : rien à perdre !';
  $('mEtapes').style.display = jeu.etapes ? '' : 'none';
  $('mGo').textContent = 'J’AI COMPRIS'; $('mGo').style.display = ''; $('mGo').disabled = false;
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
    if (defi) { $('mGo').onclick = null; $('mGo').disabled = true; return defi.rendu(r); } // la reprise est commune
    $('mGo').onclick = () => { tour++; Jeu.ecran(null); suite(); };
  };
  courant = fini;
  let parti = false;
  const partir = $('mGo').onclick = () => { if (t !== tour || parti) return; parti = true; $('mGo').style.display = 'none'; $('manche').classList.add('enJeu'); $('mTemps').style.display = jeu.chrono ? '' : 'none'; jeu.jouer($('mZone'), fini); };
  return { partir, couper: () => { partir(); fini(-1, 'Temps écoulé !'); }, dire(txt) { if (t === tour && $('mGo').textContent !== txt) $('mGo').textContent = txt; }, arreter() { if (t === tour) arreter(); } };
}
const arreter = () => { tour++; courant = null; };
// Pour un défi : seulement ceux qui finissent vite, chronomètre compris.
const courts = () => Object.keys(JEUX).filter(c => JEUX[c].chrono <= 15);
Jeu.manches = { lancer, arreter, courts, JEUX, face, TETES, horizon, ballon, outils: { alea, piocher, animer, chrono, jauge, bouton, svg, tirer } };
QP.manche = { finir: r => courant?.(r, 'test'), jeux: Object.keys(JEUX) };
})();
