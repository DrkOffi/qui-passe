/* Dessin du plateau : décors, routes, marquages, panneaux, véhicules et trajectoires.
   Repère 400 x 400, centre (200, 200), dessiné de -200 à 600 pour remplir un écran en hauteur.
   Tout est décrit pour un véhicule venant du sud, puis tourné selon le bras. */
(function (root) {
const BRAS = { S: 0, W: 90, N: 180, E: 270 };
const SENS = { S: 0, E: 1, N: 2, W: 3 }; // ordre de passage dans un anneau (anti-horaire)
const LOIN = 600, PRES = -200;
const COUL = { bleue: '#2f7df6', jaune: '#ffcf1f', verte: '#1fb65a', violette: '#a34df0' };
// demi-longueur, demi-largeur
const GABARIT = { voiture: [23, 14], bus: [40, 15], velo: [18, 8], tram: [50, 15], pompiers: [33, 15], ambulance: [29, 15], tracteur: [22, 15], pieton: [7, 7] };
const VITESSE = { velo: 0.3, pieton: 0.12, tram: 0.42, tracteur: 0.3 }; // unités par ms, 0.5 sinon
const LIGNES = { stop: 'stop', cedez: 'cedez', vert: 'feu', rouge: 'feu', clignotant: 'feu' };

function rot([x, y], a) {
  const r = a * Math.PI / 180, dx = x - 200, dy = y - 200;
  return [200 + dx * Math.cos(r) - dy * Math.sin(r), 200 + dx * Math.sin(r) + dy * Math.cos(r)];
}
const tourne = (a, contenu) => `<g transform="rotate(${a} 200 200)">${contenu}</g>`;
const brasDe = s => s.map === 'croix' ? s.arms || ['S', 'W', 'N', 'E'] : s.map === 'rondpoint' ? ['S', 'W', 'N', 'E'] : ['S', 'N'];
const aZebre = (s, b) => (s.zebra || []).includes(b);
const ligneY = (s, b) => s.map === 'rondpoint' ? 290 : aZebre(s, b) ? 292 : 260;

/* ---------- Trajectoires ---------- */
// Suite de points : [x, y] = ligne droite, [x1, y1, x2, y2, x, y] = courbe de Bézier.
function trace(x, y, ...morceaux) {
  const pts = [[x, y]];
  for (const m of morceaux) {
    const [x0, y0] = pts[pts.length - 1], [x3, y3] = m.slice(-2);
    const n = Math.max(1, Math.ceil(Math.hypot(x3 - x0, y3 - y0) / 8));
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const mix = m.length === 2 ? k => (k ? y0 : x0) * u + m[k] * t
        : k => (k ? y0 : x0) * u * u * u + 3 * m[k] * u * u * t + 3 * m[2 + k] * u * t * t + m[4 + k] * t * t * t;
      pts.push([mix(0), mix(1)]);
    }
  }
  return pts;
}
// Ajoute à chaque point son cap (0 = vers le haut, 90 = vers la droite), sans saut de 360°.
function oriente(pts) {
  const p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 0.3);
  let avant = null;
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
    let cap = Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI;
    if (avant !== null) cap += 360 * Math.round((avant - cap) / 360);
    avant = cap;
    return [q[0], q[1], cap];
  });
}

// Ordonnée de l'avant du véhicule à l'arrêt, pour un véhicule venant du sud.
function avantY(s, bras) {
  if (s.map === 'croix' || s.map === 'rondpoint') return ligneY(s, bras) + 9;
  if (s.map === 'etroit' || s.map === 'pente') return 282;
  if (s.obstacle) return 270;
  if (s.map === 'route') return s.arret ? 258 : aZebre(s, 'milieu') ? 222 : 228;
  return 250;
}

function cheminAnneau(s, v) {
  const R = 61, entre = v.from !== 'anneau', i = SENS[entre ? v.from : v.at];
  let j = SENS[v.to]; while (j <= i) j += 4;
  const deg = Math.PI / 180, pts = [];
  if (entre) {
    const y = avantY(s, v.from) + GABARIT[v.type][0];
    pts.push(...trace(220, y, [220, 292], [220, 270, 226, 257, 237.6, 248.1]).map(p => rot(p, -90 * i)));
  }
  for (let a = -90 + 90 * i + (entre ? 38 : 0), fin = -90 + 90 * j - 38; a <= fin; a += 4) pts.push([200 + R * Math.cos(a * deg), 200 - R * Math.sin(a * deg)]);
  pts.push(...trace(248.1, 237.6, [257, 226, 270, 220, 292, 220], [LOIN, 220]).map(p => rot(p, -90 * (j - 1))));
  return oriente(pts);
}

// `double` : force (ou interdit) le dépassement ; par défaut, la bonne réponse de la situation.
function chemin(s, v, double = s.bon === 0) {
  if (typeof v === 'string') v = s.v.find(x => x.id === v);
  if (v.type === 'pieton') {
    const milieu = v.bras === 'milieu', y = milieu ? 200 : 270;
    return trace(254, y, [146, y]).map(p => rot(p, milieu ? 0 : BRAS[v.bras]).concat(0));
  }
  if (s.map === 'rondpoint') return cheminAnneau(s, v);
  const L = GABARIT[v.type][0], y = avantY(s, v.from) + L, haut = [220, PRES];
  let p;
  if (v.from === 'arret') p = trace(253, 200, [253, 145, 220, 130, 220, 45], haut);
  else if (v.from === 'devant') p = trace(220, 225, haut);
  else if (v.from === 'bretelle') p = trace(220, 300, [220, 250], [220, 200, 180, 190, 180, 130], [180, PRES]);
  else if (s.map === 'insertion') p = trace(180, 288, [180, PRES]);
  else if (s.map === 'sortie' && v.from === 'E') p = trace(264 + L, 200, [252, 200], [232, 200, 220, 188, 220, 166], haut);
  else if (s.map === 'depassement') p = v.from === 'N' ? trace(180, 45, [180, LOIN])
    : double ? trace(220, 345, [220, 338], [220, 305, 180, 300, 180, 262], [180, 90], [180, 50, 220, 50, 220, 10], haut)
    : trace(220, 345, haut);
  if (p) return oriente(p);
  if (s.map === 'etroit' || s.map === 'pente') p = trace(220, y, [220, 292], [220, 262, 200, 266, 200, 235], [200, 165], [200, 134, 220, 138, 220, 108], haut);
  else if (s.obstacle === v.from) p = trace(220, y, [220, 286], [220, 246, 180, 256, 180, 214], [180, 162], [180, 122, 220, 130, 220, 88], haut);
  else {
    const x = v.piste ? 251 : 220, virage = (SENS[v.to] - SENS[v.from] + 4) % 4;
    p = virage === 1 ? trace(x, y, [220, 250], [220, 233, 233, 220, 250, 220], [LOIN, 220])
      : virage === 3 ? trace(x, y, [220, 240], [220, 207, 193, 180, 160, 180], [PRES, 180])
      : trace(x, y, [x, PRES]);
  }
  return oriente(p.map(q => rot(q, BRAS[v.from])));
}
const chemins = s => Object.fromEntries(s.v.map(v => [v.id, chemin(s, v)]));

// Trajet minuté : accélération sur les 50 premières unités, puis vitesse constante.
function trajet(v, pts, allure = 1) {
  const V = (VITESSE[v.type] || 0.5) * allure, D = v.type === 'pieton' ? 4 : 50;
  let d = 0;
  const t = pts.map((p, i) => {
    if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    return d < D ? 2 * Math.sqrt(d * D) / V : (d + D) / V;
  });
  return { v, pts, t, duree: t[t.length - 1] };
}
function position({ pts, t }, ms) {
  if (ms <= 0) return pts[0];
  const i = t.findIndex(x => x >= ms);
  if (i < 0) return pts[pts.length - 1];
  const k = (ms - t[i - 1]) / (t[i] - t[i - 1]);
  return pts[i].map((x, n) => pts[i - 1][n] + (x - pts[i - 1][n]) * k);
}
// Un véhicule est vu comme une file de disques : suffisant pour savoir si deux véhicules se touchent.
function disques(v, [x, y, cap]) {
  const [L, l] = GABARIT[v.type], n = Math.ceil((L - l) / (l * 0.8)), a = cap * Math.PI / 180, r = [];
  for (let i = -n; i <= n; i++) { const d = n ? (L - l) * i / n : 0; r.push([x + d * Math.sin(a), y - d * Math.cos(a)]); }
  return r;
}
function touche(va, pa, vb, pb, marge = 0) {
  const seuil = GABARIT[va.type][1] + GABARIT[vb.type][1] + marge;
  return disques(va, pa).some(p => disques(vb, pb).some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < seuil));
}

/* ---------- Panneaux ---------- */
const trait = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const NOIR = '#111827', ROUGE = '#dc2626', BLEU = '#1d4ed8';
const triangle = dedans => `<polygon points="0,-13 14.5,11.5 -14.5,11.5" fill="#fff" stroke="${ROUGE}" stroke-width="3.2" stroke-linejoin="round"/>${dedans}`;
const carre = (w, h) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="3" fill="${BLEU}" stroke="#fff" stroke-width="1.5"/>`;
const fleches = (moi, face) => trait('M4.5 8 V-3', moi, 3) + `<polygon points="4.5,-9 8.3,-2.5 .7,-2.5" fill="${moi}"/>` + trait('M-4.5 -8 V3', face, 3) + `<polygon points="-4.5,9 -8.3,2.5 -.7,2.5" fill="${face}"/>`;
const PANNEAUX = {
  stop: () => `<polygon points="${[0, 1, 2, 3, 4, 5, 6, 7].map(i => (i * 45 + 22.5) * Math.PI / 180).map(a => (13.5 * Math.cos(a)).toFixed(1) + ',' + (13.5 * Math.sin(a)).toFixed(1)).join(' ')}" fill="${ROUGE}" stroke="#fff" stroke-width="1.6"/><text y="2.9" font-size="8" font-weight="800" fill="#fff" text-anchor="middle">STOP</text>`,
  cedez: () => `<polygon points="-13.5,-10.5 13.5,-10.5 0,13" fill="#fff" stroke="${ROUGE}" stroke-width="3.8" stroke-linejoin="round"/>`,
  prio: () => `<g transform="rotate(45)"><rect x="-10" y="-10" width="20" height="20" rx="1.5" fill="#fff" stroke="#64748b" stroke-width=".8"/><rect x="-6.6" y="-6.6" width="13.2" height="13.2" fill="#facc15"/></g>`,
  finprio: () => PANNEAUX.prio() + trait('M-7.5 7.5 L7.5 -7.5', NOIR, 3.2),
  droite: () => triangle(trait('M-4.5 -1 L4.5 8 M4.5 -1 L-4.5 8', NOIR, 2.6)),
  inter: () => triangle(trait('M0 8.5 V-2.5', NOIR, 3) + '<polygon points="0,-7.5 4,-1.5 -4,-1.5" fill="#111827"/>' + trait('M-5.5 4 H5.5', NOIR, 1.5)),
  giratoire: () => triangle([0, 120, 240].map(a => `<g transform="translate(0 3.5) rotate(${a})">${trait('M4.7 1.7 A5 5 0 0 0 .9 -4.9', NOIR, 1.7)}<polygon points="-1.8,-5 1.6,-7.6 1.6,-2.4" fill="#111827"/></g>`).join('')),
  pieton: () => carre(26, 26) + `<polygon points="0,-10.5 11,9.5 -11,9.5" fill="#fff"/><circle cx="0" cy="-3.8" r="1.9" fill="#111827"/>${trait('M0 -1 V3 L-3 7.6 M0 3 L3 7.6 M-3.4 2.4 L0 -.4 L3.4 2.4', NOIR, 1.7)}`,
  rencontre: () => carre(34, 28) + `<g fill="#fff"><circle cx="-9.5" cy="-8" r="2.2"/><path d="M-5 9.5 h8 v-4 h-1.5 l-1.2 -3 h-3.6 l-1.2 3 h-1.5 z"/><path d="M5 0 v-6 l4.5 -4 4.5 4 v6 z"/></g>${trait('M-9.5 -5 V2 L-12 8 M-9.5 2 L-7 8 M-13 0 L-9.5 -4 L-6 0', '#fff', 1.9)}<circle cx="8.5" cy="6.5" r="5" fill="#fff" stroke="${ROUGE}" stroke-width="1.6"/><text x="8.5" y="8.8" font-size="6" font-weight="800" fill="#111827" text-anchor="middle">20</text>`,
  // Flèche de droite : le sens de marche du conducteur qui lit le panneau.
  etroitCede: () => `<circle r="14" fill="#fff" stroke="${ROUGE}" stroke-width="3"/>` + fleches(ROUGE, NOIR),
  etroitPrio: () => carre(28, 28) + fleches('#fff', '#ef4444')
};
const feuTricolore = etat => `<g class="light" data-state="${etat}"><rect x="-8" y="-19" width="16" height="38" rx="5" fill="#111827" stroke="#f8fafc" stroke-width="1"/><circle class="r" cy="-11.5" r="4.8"/><circle class="o" r="4.8"/><circle class="g" cy="11.5" r="4.8"/></g>`;
const bonhomme = (cls, y) => `<g class="${cls}" transform="translate(0 ${y})"><circle cy="-4.6" r="2"/><path d="M-2.3 -2 h4.6 v4 h-1 v4.4 h-2.6 v-4.4 h-1 z"/></g>`;
const feuPieton = etat => `<g class="light feupieton" data-state="${etat}"><rect x="-7" y="-16" width="14" height="32" rx="4" fill="#111827" stroke="#f8fafc" stroke-width="1"/>${bonhomme('r', -7)}${bonhomme('g', 8.5)}</g>`;

function placePanneau(s, bras) {
  const y = s.map === 'croix' ? ligneY(s, bras) + (aZebre(s, bras) ? 47 : 27) : s.map === 'rondpoint' ? 306 : avantY(s, bras) + (s.map === 'route' ? 40 : 22);
  return rot([s.piste === bras ? 290 : 267, y], BRAS[bras]);
}
function panneaux(s) {
  const pose = (type, bras, [x, y], contenu, angle = 0) => `<g data-panneau="${type}" data-bras="${bras}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle}) scale(1.3)">${contenu}</g>`;
  let h = '';
  for (const [b, type] of Object.entries(s.signs)) {
    h += pose(type, b, placePanneau(s, b), PANNEAUX[type] ? PANNEAUX[type]() : feuTricolore(type), type.startsWith('etroit') ? BRAS[b] : 0);
    if (s.annonce) h += pose(s.annonce, b, rot([267, 344], BRAS[b]), PANNEAUX[s.annonce]());
  }
  for (const p of s.v) if (p.feu) { const [x, y] = chemin(s, p)[0]; h += pose('feuPieton', p.bras, [x + (x > 200 ? 28 : -28), y - 20], feuPieton(p.feu)); }
  return h;
}

/* ---------- Routes et marquages ---------- */
const ENV = {
  ville:    { sol: '#dccfb8', bord: '#f0ece4', large: 18, route: '#4a5160' },
  campagne: { sol: '#b5cc6f', bord: '#d8c79a', large: 5, route: '#565b66' },
  montagne: { sol: '#93b59a', bord: '#b9b4a8', large: 6, route: '#525965' },
  plage:    { sol: '#f6dfa6', bord: '#fff3d6', large: 14, route: '#5d6472' },
  hiver:    { sol: '#e9f1f9', bord: '#c9d8e8', large: 7, route: '#525d6d' },
  grandeville: { sol: '#b4bcc7', bord: '#e3e7ec', large: 18, route: '#434a59' },
  automne:  { sol: '#d3a758', bord: '#a87b4d', large: 6, route: '#565564' },
  nuit:     { sol: '#1b2745', bord: '#46527a', large: 18, route: '#323a4f' }
};
const rect = (x, y, w, h, c, plus = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${plus}/>`;
const ligne = (x1, y1, x2, y2, w, tirets = '', plus = '', c = '#fff') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${tirets && `stroke-dasharray="${tirets}"`} ${plus}/>`;

// Ligne du milieu, 3 unités par mètre : T1 = 3 m / 10 m, T3 = 3 m / 1,33 m.
function axe(type, y1, y2, x = 200) {
  const T = { T1: '9 30', T3: '9 4' };
  if (type === 'aucun') return '';
  if (type === 'mixte') return `<g data-axe="mixte">${ligne(x - 3, y1, x - 3, y2, 2.6)}${ligne(x + 3, y1, x + 3, y2, 2.6, T.T1)}</g>`;
  return ligne(x, y1, x, y2, 3, T[type], `data-axe="${type}"`);
}
function ligneArret(type, bras, y) {
  const style = { stop: [8], cedez: [7, '5.72 5.72'], feu: [2.6, '4 3.2'] }[LIGNES[type]];
  return style ? ligne(200, y, 240, y, style[0], style[1], `data-ligne="${LIGNES[type]}" data-bras="${bras}"`) : '';
}
function zebre(bras, y) {
  let z = ''; for (let x = 163; x < 236; x += 13.2) z += rect(x.toFixed(1), y - 14, 7.6, 28, '#fff');
  return tourne(BRAS[bras] || 0, `<g data-zebra="${bras}">${z}</g>`);
}

function autoroute(e, t) {
  const bretelle = (w, c) => `<path d="M220 80 V310 C220 380 270 400 320 460 L440 600" fill="none" stroke="${c}" stroke-width="${w}"/><polygon points="200,80 200,30 ${220 + w / 2},80" fill="${c}"/>`;
  return rect(112, PRES, 96, 800, e.bord) + bretelle(52, e.bord) + rect(118, PRES, 82, 800, e.route) + bretelle(40, e.route)
    + rect(92, PRES, 14, 800, '#8a9a6b') + ligne(99, PRES, 99, LOIN, 5, '', '', '#cbd5e1') + ligne(99, PRES, 99, LOIN, 7, '3 21', '', '#64748b')
    + ligne(121, PRES, 121, LOIN, 3) + axe(t, PRES, LOIN, 160) + ligne(200, 312, 200, LOIN, 3) + ligne(200, PRES, 200, 40, 3)
    + ligne(200, 50, 200, 306, 5, '12 12', 'data-voie="acceleration"');
}
function routeEtroite(s, e, t) {
  const forme = d => `M${160 - d} ${PRES} V130 C${160 - d} 150 ${176 - d} 150 ${176 - d} 168 V232 C${176 - d} 250 ${160 - d} 250 ${160 - d} 270 V${LOIN} H${240 + d} V270 C${240 + d} 250 ${224 + d} 250 ${224 + d} 232 V168 C${224 + d} 150 ${240 + d} 150 ${240 + d} 130 V${PRES} Z`;
  const parapets = s.map === 'etroit' ? [173, 227].map(x => ligne(x, 160, x, 240, 8, '', 'stroke-linecap="round"', '#8b6f55') + ligne(x, 160, x, 240, 3, '', 'stroke-linecap="round"', '#d6bfa3')).join('') : '';
  return `<path d="${forme(e.large)}" fill="${e.bord}"/><path d="${forme(0)}" fill="${e.route}"/>` + parapets + axe(t, 276, LOIN) + tourne(180, axe(t, 276, LOIN));
}
function pisteCyclable() {
  const velo = y => `<g transform="translate(251 ${y}) scale(.62)">${trait('M-8 5 L-3 -4 L5 -4 L8 5 M-3 -4 L1 5 L5 -4 M-8 5 H1 M-5 -7 H-1 M5 -4 L4 -8 H7', '#fff', 2)}<circle cx="-8" cy="5" r="5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="8" cy="5" r="5" fill="none" stroke="#fff" stroke-width="2"/></g>`;
  return rect(242, 240, 18, 360, '#2f9e6e') + rect(242, PRES, 18, 360, '#2f9e6e') + rect(242, 160, 18, 80, '#2f9e6e99')
    + ligne(242, 160, 242, 240, 2.5, '6 5') + ligne(260, 160, 260, 240, 2.5, '6 5') + ligne(241, 254, 241, LOIN, 2) + velo(350) + velo(110);
}

function routes(s, e) {
  const g = e.large, bras = brasDe(s), rond = s.map === 'rondpoint', croix = s.map === 'croix' || rond, t = s.axe || 'T1';
  if (s.map === 'insertion') return autoroute(e, t);
  if (s.map === 'etroit' || s.map === 'pente') return routeEtroite(s, e, t);
  const pave = s.signs.S === 'rencontre', c = pave ? '#b98f7c' : e.route;
  let h = '';
  // Trottoirs ou bas-côtés
  for (const b of bras) h += tourne(BRAS[b], rect(160 - g, croix ? 160 - g : 190, 80 + 2 * g, 460, e.bord));
  if (s.piste) h += tourne(BRAS[s.piste], rect(240, PRES, 40, 800, e.bord));
  if (rond) h += `<circle cx="200" cy="200" r="${86 + g}" fill="${e.bord}"/>`;
  if (s.arret) h += rect(240, 88, 50, 194, e.bord, 'rx="10"');
  // Chaussée
  for (const b of bras) h += tourne(BRAS[b], rect(160, croix ? 160 : 190, 80, 450, c));
  if (pave) for (let y = PRES; y < LOIN; y += 14) for (let i = 0; i < 4; i++) h += rect(161 + 20 * i, y + (i % 2 ? 7 : 0), 18, 12, '#c79f8b', 'rx="1.5"');
  if (croix) for (const [a, b] of ['SE', 'EN', 'NW', 'WS']) if (bras.includes(a) && bras.includes(b)) h += tourne(BRAS[a], `<path d="M239 239 H254 A14 14 0 0 0 240 254 H239 Z" fill="${c}"/>`);
  if (s.arret) h += `<path d="M239 92 C258 94 275 104 275 126 V244 C275 260 244 268 239 268 Z" fill="${c}"/>` + trait('M242 146 l28 14 -28 14 28 14 -28 14 28 14 -28 14 28 14', '#facc15', 2.4);
  if (s.map === 'sortie') h += rect(258, 100, 400, 200, '#7d8492', 'rx="8"') + `<path d="M240 172 L260 178 V222 L240 228 Z" fill="#cfc8bb" stroke="#a8a195" stroke-width="1.5"/>` + [116, 146, 176, 224, 254, 284].map(y => ligne(312, y, 420, y, 2.4)).join('');
  if (rond) h += `<circle cx="200" cy="200" r="86" fill="${c}"/><circle cx="200" cy="200" r="38" fill="${e.bord}" stroke="#fff" stroke-width="3"/><circle cx="200" cy="200" r="31" fill="${s.env === 'nuit' ? '#2c6b50' : '#6fae5c'}"/>` + ilot(s);
  if (s.rails) for (const y of [171, 189, 211, 229]) h += ligne(PRES, y, LOIN, y, 4.5, '', '', '#2b303a') + ligne(PRES, y, LOIN, y, 2, '', '', '#c3cad5');
  if (s.piste) h += tourne(BRAS[s.piste], pisteCyclable());
  // Marquages
  if (croix) for (const b of bras) h += tourne(BRAS[b], axe(t, ligneY(s, b) + 5, LOIN) + ligneArret(s.signs[b], b, ligneY(s, b)));
  else if (aZebre(s, 'milieu')) h += axe(t, 220, LOIN) + tourne(180, axe(t, 220, LOIN));
  else h += axe(t, PRES, LOIN);
  for (const b of s.zebra || []) h += zebre(b, b === 'milieu' ? 200 : 270);
  if (s.obstacle) h += tourne(BRAS[s.obstacle], travaux());
  return h;
}
const ilot = s => ['ville', 'grandeville', 'nuit'].includes(s.env) ? disque(200, 200, 15, '#e2e8f0') + disque(200, 200, 12, '#56c2ee') + disque(200, 200, 4, '#fff')
  : arbre(200, 200, 17, s.env === 'automne' ? ROUX[0] : undefined) + [0, 60, 120, 180, 240, 300].map(a => disque(200 + 24 * Math.cos(a / 57.3), 200 + 24 * Math.sin(a / 57.3), 3, a % 120 ? '#facc15' : '#f472b6')).join('');
function travaux() {
  const cone = (x, y) => disque(x, y, 5, '#f97316') + disque(x, y, 2.6, '#fff') + disque(x, y, 1.2, '#f97316');
  const barriere = y => rect(205, y, 32, 8, '#fff', 'rx="2"') + [205, 217, 229].map(x => `<polygon points="${x},${y + 8} ${x + 4},${y} ${x + 9},${y} ${x + 5},${y + 8}" fill="${ROUGE}"/>`).join('');
  return `<path d="M207 178 L216 171 L233 173 L236 190 L230 206 L212 207 L205 195 Z" fill="#8a6a4a"/><path d="M212 182 L222 177 L230 184 L227 198 L214 200 Z" fill="#5f4630"/>` + barriere(212) + barriere(158) + cone(205, 226) + cone(221, 230) + cone(236, 226)
    + `<g transform="translate(268 250) scale(1.2)"><polygon points="0,-13 14.5,11.5 -14.5,11.5" fill="#facc15" stroke="${ROUGE}" stroke-width="3" stroke-linejoin="round"/>${disque(-2, -3, 1.9, NOIR)}${trait('M-2 0 L-3 4 L-6 8.5 M-3 4 L0 8.5 M-2 0 L3 4 L6 8', NOIR, 1.7)}<path d="M4 9 q3 -4 6 0 z"/></g>`;
}

/* ---------- Décor ---------- */
// Aléatoire fixé par l'identifiant : une situation a toujours le même décor.
function graine(txt) { let a = 7; for (const c of txt) a = Math.imul(a, 31) + c.charCodeAt(0) | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const disque = (x, y, r, c) => `<circle cx="${+x.toFixed(1)}" cy="${+y.toFixed(1)}" r="${r}" fill="${c}"/>`;
const ombre = (x, y, r) => disque(x + 3, y + 4, r, '#0f172a26');
function arbre(x, y, r, t = ['#3f8f4b', '#56a95c', '#7cc474']) { return ombre(x, y, r) + disque(x, y, r, t[0]) + disque(x - r * .15, y - r * .15, r * .75, t[1]) + disque(x - r * .3, y - r * .32, r * .36, t[2]); }
function sapin(x, y, r, neige) {
  const etoile = (k, c) => `<polygon points="${Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, q = r * k * (i % 2 ? .68 : 1); return (x + q * Math.cos(a)).toFixed(1) + ',' + (y + q * Math.sin(a)).toFixed(1); }).join(' ')}" fill="${c}"/>`;
  return ombre(x, y, r) + etoile(1, '#22604a') + etoile(.72, '#2f7d5d') + etoile(neige ? .52 : .4, neige ? '#fff' : '#48a17a');
}
function palmier(x, y, r) { return ombre(x, y, r * .8) + [0, 51, 103, 154, 206, 257, 309].map(a => `<ellipse cx="${x + r * .55}" cy="${y}" rx="${r * .6}" ry="${r * .2}" fill="${a % 2 ? '#3fa05a' : '#2f8a4c'}" transform="rotate(${a} ${x} ${y})"/>`).join('') + disque(x, y, 3, '#8a5a34'); }
function parasol(x, y, r, c) { return rect(x + r * .6, y - 6, 11, 22, c === '#ef4444' ? '#38bdf8' : '#fb7185', 'rx="2"') + ombre(x, y, r) + disque(x, y, r, '#fff') + [0, 90, 180, 270].map(a => `<path d="M${x} ${y} L${x + r} ${y} A${r} ${r} 0 0 1 ${x + r * .707} ${y + r * .707} Z" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join('') + disque(x, y, 1.8, '#475569'); }
function rocher(x, y, r, neige) { return ombre(x, y, r * .9) + `<path d="M${x - r} ${y + r * .5} L${x - r * .6} ${y - r * .6} L${x + r * .1} ${y - r} L${x + r * .8} ${y - r * .3} L${x + r} ${y + r * .6} L${x} ${y + r * .9} Z" fill="#87909c"/><path d="M${x - r * .6} ${y - r * .6} L${x + r * .1} ${y - r} L${x + r * .8} ${y - r * .3} L${x + r * .2} ${y - r * .15} L${x - r * .2} ${y - r * .3} Z" fill="${neige ? '#fff' : '#b3bac4'}"/>`; }
function maison(x, y, w, h, [clair, sombre]) {
  return rect(x - w / 2 + 4, y - h / 2 + 5, w, h, '#0f172a2e', 'rx="3"') + rect(x - w / 2, y - h / 2, w, h, clair, 'rx="3"') + `<path d="M${x - w / 2} ${y} h${w} v${h / 2 - 3} q0 3 -3 3 h${6 - w} q-3 0 -3 -3 z" fill="${sombre}"/>`
    + `<path d="M${x - w / 2} ${y} h${w}" stroke="#0f172a40" stroke-width="1.5"/>` + rect(x + w / 4 - 4, y - h / 3, 8, 8, '#8a4b3c', 'stroke="#fff8"') + rect(x - w / 4 - 5, y + h / 6, 10, 7, '#bfe3f7', 'rx="1" stroke="#0f172a40"');
}
function bonhommeDeNeige(x, y) { return ombre(x, y + 2, 10) + `<g fill="#fff" stroke="#b6c6d6"><circle cx="${x}" cy="${y + 5}" r="9"/><circle cx="${x}" cy="${y - 6}" r="6.5"/></g>` + disque(x - 2, y - 7, 1, NOIR) + disque(x + 2, y - 7, 1, NOIR) + `<polygon points="${x},${y - 5.5} ${x + 7},${y - 4} ${x},${y - 3.5}" fill="#f97316"/>` + trait(`M${x - 5} ${y - 1} H${x + 5}`, '#ef4444', 2.6); }
// Immeuble vu du dessus et un peu du sud : le toit, puis la façade et ses rangées de fenêtres.
function immeuble(x, y, w, h, haut, [toit, mur, vitre], r, [pelouse, bosquet, allee] = ['#7db35f', '#4c8a45', '#e8dcc0']) {
  const g = x - w / 2, t = y - (h + haut) / 2, b = t + h, cy = t + h / 2, choix = Math.floor(r() * 4);
  let s = rect(g + 7, t + 9, w, h + haut, '#0f172a33', 'rx="2"') + rect(g, b - 2, w, haut + 2, mur);
  for (let i = b + 5; i < b + haut - 2; i += 8) s += ligne(g + 4, i, g + w - 3, i, 4.4, r() < .5 ? '5 3.5' : '7 3', '', vitre);
  s += rect(g, t, w, h, toit, 'stroke="#0f172a40"') + rect(g + 3, t + 3, w - 6, h - 6, '#ffffff24');
  if (choix === 0 && w > 44) return s + disque(x, cy, 13, '#475569') + `<circle cx="${x}" cy="${cy}" r="10.5" fill="none" stroke="#facc15" stroke-width="1.6"/>` + trait(`M${x - 4} ${cy - 5} V${cy + 5} M${x + 4} ${cy - 5} V${cy + 5} M${x - 4} ${cy} H${x + 4}`, '#fff', 2);
  if (choix === 1) return s + rect(g + 6, t + 6, w - 12, h - 12, pelouse, 'rx="3"') + rect(x - 2, t + 6, 4, h - 12, allee) + disque(g + 12, cy, 4.5, bosquet) + disque(g + w - 12, cy - 3, 5, bosquet);
  if (choix === 2 && w > 44) return s + rect(g + 8, cy - 7, w - 28, 14, '#fff', 'rx="4"') + rect(g + 10, cy - 5, w - 32, 10, '#38bdf8', 'rx="3"') + [0, 7].map(d => rect(g + w - 16, cy - 7 + d, 8, 4, '#f59e0b', 'rx="1"')).join('');
  return s + rect(g + 7, t + 7, 11, 9, '#8b95a5', 'rx="1" stroke="#0f172a40"') + disque(g + 12.5, t + 11.5, 3, '#cbd5e1') + rect(g + w - 17, t + h - 15, 10, 8, '#8b95a5', 'rx="1" stroke="#0f172a40"') + rect(x - 5, cy - 4, 10, 7, '#0f172a2e');
}
function parking(x, y, r) {
  let s = rect(x - 34, y - 26, 68, 52, '#6d7686', 'rx="4"') + [-30, -10, 10, 30].map(d => ligne(x + d, y - 23, x + d, y + 23, 1.6)).join('');
  for (const d of [-20, 0, 20]) if (r() < .75) s += `<g transform="translate(${x + d} ${y + (r() < .5 ? -3 : 3)}) scale(.62)" opacity=".9">${carrosserie(['#aeb6c2', '#7d8896', '#c9b99a', '#8b6a6a'][Math.floor(r() * 4)], 23, 13)}</g>`;
  return s;
}
const feuille = (x, y, r) => `<path d="M${x - 4} ${y} q4 -5 8 0 q-4 5 -8 0" fill="${['#c2410c', '#ea8a1f', '#f2c14e', '#9f3a1c'][Math.floor(r() * 4)]}" transform="rotate(${Math.floor(r() * 180)} ${x} ${y})"/>`;
const lampadaire = (x, y) => `<circle cx="${x}" cy="${y}" r="58" fill="url(#lueur)"/>` + disque(x, y, 4.5, '#0f172a') + disque(x, y, 3, '#fff3c4');
// toit, façade, fenêtres
const IMMEUBLES = [['#c5ccd6', '#5f7089', '#cfe8f7'], ['#dcc9ab', '#a08463', '#fdf3dc'], ['#c98b74', '#8a5646', '#f7dfc9'], ['#9db9cf', '#3f627f', '#bfe3f7'], ['#eceff3', '#8391a6', '#dff1fb']];
const IMMEUBLES_NUIT = [['#34406a', '#26304f', '#ffd76a'], ['#3d3a63', '#2c2a4a', '#ffc24d'], ['#2c4a63', '#203649', '#ffe9a8'], ['#4a3d5c', '#352b44', '#ffd76a']];
const ROUX = [['#a8431c', '#d2641f', '#f0923a'], ['#b9771a', '#e0a02a', '#f7cb5c'], ['#8c2f22', '#b8432b', '#dc6d44'], ['#7a6a2a', '#a3903a', '#cdbb5e']];
const TOITS = [['#d9694c', '#bf5238'], ['#5b7a99', '#48647f'], ['#e2a04a', '#c98534'], ['#8b6fb0', '#735897'], ['#4f9d94', '#3d837b']];

// Zones interdites au décor : routes, panneaux, piétons, parking... [x0, y0, x1, y1]
function zonesPrises(s, g) {
  const z = [], m = g + 3, autour = ([x, y], r) => z.push([x - r, y - r, x + r, y + r]);
  const croix = s.map === 'croix' || s.map === 'rondpoint', bras = brasDe(s);
  if (bras.includes('S')) z.push([160 - m, 160, 240 + m, LOIN]);
  if (bras.includes('N')) z.push([160 - m, PRES, 240 + m, 240]);
  if (croix) z.push([PRES, 160 - m, LOIN, 240 + m]);
  if (s.map === 'rondpoint') autour([200, 200], 86 + g);
  if (s.piste) z.push([240, PRES, 283, LOIN]);
  if (s.arret) z.push([240, 80, 325, 290]);
  if (s.map === 'sortie') z.push([240, 94, LOIN, 306]);
  if (s.map === 'insertion') z.push([86, PRES, 250, LOIN], [240, 300, 300, LOIN], [290, 370, 380, LOIN], [360, 440, LOIN, LOIN]);
  if (s.map === 'etroit') z.push([PRES, 162, LOIN, 238]);
  if (s.map === 'pente') z.push([250, 180, 370, 222]);
  z.routes = z.length; // au-delà : panneaux et piétons
  if (s.obstacle) autour([268, 250], 20);
  for (const b in s.signs) { autour(placePanneau(s, b), 24); if (s.annonce) autour(rot([267, 344], BRAS[b]), 21); }
  for (const p of s.v) if (p.type === 'pieton') { const milieu = p.bras === 'milieu', a = milieu ? 0 : BRAS[p.bras], y = milieu ? 200 : 270; autour(rot([262, y], a), 46); autour(rot([146, y], a), 28); }
  return z;
}

function decor(s, e) {
  const r = graine(s.id), z = zonesPrises(s, e.large), un = l => l[Math.floor(r() * l.length)];
  let fond = '', dessus = '';
  // Essaie de poser un élément (demi-largeur w, demi-hauteur h) là où rien ne le gêne.
  const seme = (essais, w, h, dessine, pas = 1) => {
    for (let i = 0; i < essais; i++) {
      const x = Math.round((-60 + r() * 520) / pas) * pas, y = Math.round((-190 + r() * 780) / pas) * pas;
      if (z.some(q => x + w > q[0] && x - w < q[2] && y + h > q[1] && y - h < q[3])) continue;
      z.push([x - w, y - h, x + w, y + h]); dessus += dessine(x, y);
    }
  };
  if (s.env === 'ville') {
    fond += [[-70, -80], [70, -40], [330, 40], [330, 330], [70, 350], [70, 480], [330, 480], [330, -90]].map(([x, y]) => rect(x - 62, y - 55, 124, 110, '#a9cf8a', 'rx="12"')).join('');
    seme(120, 28, 24, (x, y) => maison(x, y, 52, 42, un(TOITS)), 6);
    seme(80, 19, 24, (x, y) => maison(x, y, 34, 42, un(TOITS)), 6);
    seme(160, 10, 10, (x, y) => arbre(x, y, 10));
  } else if (s.env === 'campagne') {
    const champs = [['#efcf5e', '#dcb746'], ['#8fbb52', '#7dab43'], ['#b9a0e0', '#9b7fcf'], ['#c79a68', '#b38654'], ['#d7dd72', '#c4cb5c']], k = Math.floor(r() * 5);
    [[-200, -200, 236], [200, -200, 236], [-200, 40, 160], [200, 40, 160], [-200, 200, 196], [200, 200, 196], [-200, 400, 196], [200, 400, 196]].forEach(([x, y, ht], i) => {
      const [a, b] = champs[(k + i * 2 + (i >> 2)) % 5]; let l = '';
      for (let j = 10; j < 394; j += 13) l += i % 2 ? `M${x + j} ${y + 8} V${y + ht - 8}` : j < ht - 8 ? `M${x + 8} ${y + j} H${x + 392}` : '';
      fond += rect(x + 4, y + 4, 392, ht - 8, a, 'rx="10"') + trait(l, b, 4);
    });
    seme(8, 27, 24, (x, y) => maison(x, y, 50, 40, TOITS[0]));
    seme(45, 14, 14, (x, y) => arbre(x, y, 13));
    seme(12, 10, 8, (x, y) => ombre(x, y, 8) + disque(x, y, 8.5, '#e8b93f') + disque(x, y, 5.5, '#d39f27') + disque(x, y, 2.5, '#e8b93f'));
    seme(40, 8, 8, (x, y) => arbre(x, y, 8, ['#4f8f3f', '#69ab52', '#8cc56d']));
  } else if (s.env === 'montagne') {
    for (let i = 0; i < 9; i++) fond += trait(`M${PRES} ${-160 + i * 90} Q-60 ${-215 + i * 90} 90 ${-160 + i * 90} T380 ${-165 + i * 90} T640 ${-160 + i * 90}`, i % 2 ? '#7fa58a' : '#a9c7a9', i % 2 ? 5 : 16);
    seme(26, 32, 28, (x, y) => rocher(x, y, 31, true));
    seme(8, 24, 20, (x, y) => maison(x, y, 44, 36, ['#a8683f', '#8c5331']));
    seme(170, 14, 14, (x, y) => sapin(x, y, 14));
    seme(90, 9, 9, (x, y) => r() < .4 ? rocher(x, y, 8) : sapin(x, y, 9));
  } else if (s.env === 'grandeville') {
    for (let x = -196; x < 600; x += 40) fond += ligne(x, PRES, x, LOIN, 1, '', '', '#a5aebb') + ligne(PRES, x, LOIN, x, 1, '', '', '#a5aebb');
    seme(60, 32, 46, (x, y) => immeuble(x, y, 60, 50, 38, un(IMMEUBLES), r), 4);
    seme(20, 36, 28, (x, y) => parking(x, y, r), 4);
    seme(90, 23, 31, (x, y) => immeuble(x, y, 42, 38, 20, un(IMMEUBLES), r), 4);
    seme(120, 10, 10, (x, y) => rect(x - 9, y - 9, 18, 18, '#8f7a5f', 'rx="2"') + arbre(x, y, 9));
  } else if (s.env === 'automne') {
    for (let i = 0; i < 26; i++) fond += `<ellipse cx="${Math.round(-60 + r() * 520)}" cy="${Math.round(-190 + r() * 780)}" rx="${30 + Math.round(r() * 40)}" ry="${16 + Math.round(r() * 18)}" fill="${un(['#c08d3f', '#dfb96c', '#b98544'])}" opacity=".6"/>`;
    for (let i = 0; i < 220; i++) fond += feuille(Math.round(-60 + r() * 520), Math.round(-190 + r() * 780), r);
    const buche = (x, y) => disque(x, y, 4.6, '#7a4d2b') + disque(x, y, 2.8, '#d9b17c');
    seme(6, 26, 22, (x, y) => maison(x, y, 48, 38, ['#8a5a3a', '#6f452b']));
    seme(9, 13, 9, (x, y) => ombre(x, y, 9) + buche(x - 7, y + 3) + buche(x, y + 3) + buche(x + 7, y + 3) + buche(x - 3.5, y - 4) + buche(x + 3.5, y - 4));
    seme(70, 18, 18, (x, y) => arbre(x, y, 17, un(ROUX)));
    seme(150, 12, 12, (x, y) => arbre(x, y, 11, un(ROUX)));
    seme(30, 7, 7, (x, y) => disque(x, y + 2, 2.4, '#f5ead8') + `<path d="M${x - 5} ${y} a5 5 0 0 1 10 0 z" fill="#c62f2f"/>` + disque(x - 2, y - 2, .9, '#fff') + disque(x + 2, y - 2, .9, '#fff'));
  } else if (s.env === 'nuit') {
    // Lampadaires au bord des trottoirs, là où il n'y a ni route, ni panneau, ni piéton.
    dessus += '<defs><radialGradient id="lueur"><stop offset="0" stop-color="#ffdf8a" stop-opacity=".5"/><stop offset="1" stop-color="#ffdf8a" stop-opacity="0"/></radialGradient></defs>';
    const libre = ([x, y]) => !z.some((q, i) => { const bord = i < z.routes ? -e.large : 5; return x > q[0] - bord && x < q[2] + bord && y > q[1] - bord && y < q[3] + bord; });
    for (const a of [148, 252]) for (const b of [-140, -40, 60, 340, 440, 540]) for (const p of [[a, b], [b, a]]) if (libre(p)) dessus += lampadaire(...p);
    const jardin = ['#24583f', '#17402f', '#5a6488'];
    seme(60, 32, 42, (x, y) => immeuble(x, y, 60, 46, 34, un(IMMEUBLES_NUIT), r, jardin), 4);
    seme(90, 23, 29, (x, y) => immeuble(x, y, 42, 36, 18, un(IMMEUBLES_NUIT), r, jardin), 4);
    seme(120, 10, 10, (x, y) => arbre(x, y, 10, ['#17402f', '#205540', '#2c6b50']));
  } else if (s.env === 'plage') {
    const cote = x => `M${PRES} ${PRES} H${x} q22 50 0 100 t0 100 t0 100 t0 100 t0 100 t0 100 t0 100 t0 100 H${PRES} Z`;
    fond += `<path d="${cote(92)}" fill="#33b5d9" stroke="#fff" stroke-width="7"/><path d="${cote(52)}" fill="#1d93c2"/>`;
    for (let y = -170; y < 600; y += 62) fond += trait(`M${40 + y % 5 * 6} ${y} q7 -6 14 0 t14 0`, '#d5f3fb', 3);
    z.push([PRES, PRES, 118, LOIN]);
    seme(9, 27, 24, (x, y) => maison(x, y, 50, 40, un([TOITS[4], TOITS[2], TOITS[1]])));
    seme(110, 18, 16, (x, y) => parasol(x, y, 13, un(['#ef4444', '#f59e0b', '#2563eb', '#ec4899'])));
    seme(50, 15, 15, (x, y) => palmier(x, y, 17));
    seme(20, 7, 7, (x, y) => rocher(x, y, 5));
  } else {
    fond += [[40, 20, 90], [360, 90, 80], [70, 380, 100], [350, 400, 90], [330, -90, 90], [50, 540, 80]].map(([x, y, q]) => `<ellipse cx="${x}" cy="${y}" rx="${q}" ry="${q * .6}" fill="#f8fbff"/>`).join('');
    seme(14, 28, 24, (x, y) => maison(x, y, 50, 42, ['#fff', un(['#d9694c', '#5b7a99', '#a8683f'])]));
    seme(8, 13, 16, bonhommeDeNeige);
    seme(130, 14, 14, (x, y) => sapin(x, y, 14, true));
    seme(40, 8, 8, (x, y) => sapin(x, y, 8, true));
  }
  if (s.map === 'etroit') {
    const [eau, clair, rive] = s.env === 'hiver' ? ['#a9d5ea', '#e3f4fb', '#fff'] : ['#4fb3e0', '#9bdcf5', '#d9c48d'];
    fond += `<path d="M${PRES} 174 Q-50 164 50 174 T250 172 T450 174 T650 172 V228 Q500 236 400 226 T200 228 T0 226 T${PRES} 228 Z" fill="${eau}" stroke="${rive}" stroke-width="6"/>` + [40, 95, 285, 340].map((x, i) => trait(`M${x} ${190 + i % 2 * 18} q8 -6 16 0 t16 0`, clair, 3)).join('');
  }
  if (s.map === 'sortie') {
    const garee = (y, c) => `<g transform="translate(345 ${y}) rotate(270)" opacity=".85">${carrosserie(c, 23, 14)}</g>`;
    dessus += garee(131, '#aeb6c2') + garee(269, '#8d97a6') + `<g transform="translate(288 124) scale(1.2)">${carre(22, 22)}<text y="6.5" font-size="18" font-weight="800" fill="#fff" text-anchor="middle">P</text></g>`;
  }
  if (s.arret) dessus += rect(292, 168, 22, 60, '#0f172a2e', 'rx="3"') + rect(288, 164, 22, 60, '#7cc7e8', 'rx="3" stroke="#f8fafc" stroke-width="2.5"') + `<g transform="translate(299 146) scale(1.05)">${carre(24, 18)}<text y="4" font-size="10" font-weight="800" fill="#fff" text-anchor="middle">BUS</text></g>`;
  if (s.map === 'pente') dessus += `<g transform="translate(308 201)"><rect x="-54" y="-17" width="108" height="34" rx="10" fill="#0f172ae0"/><text x="8" y="5.5" font-size="15" font-weight="800" fill="#fff" text-anchor="middle">ÇA MONTE</text><g transform="translate(-41 0) rotate(${s.haut === 'N' ? 0 : 180})">${trait('M0 8 V-7 M-5 -2 L0 -8 L5 -2', '#facc15', 3.4)}</g></g>`;
  return { fond, dessus };
}

/* ---------- Véhicules et piétons ---------- */
const FLECHE = ['', 'M-4 7 V1 Q-4 -3 0 -3 H5 M1.5 -7 L5.5 -3 L1.5 1', 'M0 8 V-6 M-5 -1.5 L0 -7 L5 -1.5', 'M4 7 V1 Q4 -3 0 -3 H-5 M-1.5 -7 L-5.5 -3 L-1.5 1'];
function carrosserie(c, L, l) {
  return rect(-l + 2, -L + 4, 2 * l + 1, 2 * L, '#0f172a40', 'rx="8"') + [-L + 6, L - 15].map(y => rect(-l - 1.5, y, 2 * l + 3, 9, '#1f2937', 'rx="2"')).join('')
    + `<path d="M${-l} ${-L + 9} Q${-l} ${-L} ${-l + 8} ${-L} H${l - 8} Q${l} ${-L} ${l} ${-L + 9} V${L - 6} Q${l} ${L} ${l - 6} ${L} H${-l + 6} Q${-l} ${L} ${-l} ${L - 6} Z" fill="${c}" stroke="#0f172a99" stroke-width="1.4"/>`
    + `<path d="M${-l + 3} ${-L + 14} Q0 ${-L + 8} ${l - 3} ${-L + 14} L${l - 5} ${-L + 21} H${-l + 5} Z" fill="#17233b"/><path d="M${-l + 5} ${L - 9} H${l - 5} L${l - 3.5} ${L - 4} H${-l + 3.5} Z" fill="#17233b"/>`
    + [-l + 2, l - 8].map(x => rect(x, -L + 1, 6, 3.6, '#fffbe0', 'rx="1.6"') + rect(x, L - 3, 6, 2.6, '#ff5a4d', 'rx="1"')).join('');
}
const caisse = (L, l, c, plus) => rect(-l + 3, -L + 4, 2 * l, 2 * L, '#0f172a40', 'rx="5"') + rect(-l, -L, 2 * l, 2 * L, c, 'rx="5" stroke="#0f172a99" stroke-width="1.4"') + rect(-l + 2.5, -L + 3, 2 * l - 5, 8, '#17233b', 'rx="2.5"') + plus;
const gyro = y => `<g class="gyro">${rect(-11, y, 10, 6, '#3b82f6', 'rx="2"')}${rect(1, y, 10, 6, '#3b82f6', 'rx="2"')}</g>`;
const ecrit = (y, taille, c, t) => `<text y="${y}" font-size="${taille}" font-weight="800" fill="${c}" text-anchor="middle">${t}</text>`;
const CORPS = {
  voiture: v => carrosserie(COUL[v.nom] || '#94a3b8', 23, 14),
  bus: () => caisse(40, 15, '#0ea5a4', ecrit(-19, 9.5, '#fff', 'BUS') + rect(-9, -12, 18, 12, '#ffffff55', 'rx="2"') + rect(-9, 14, 18, 14, '#ffffff55', 'rx="2"')),
  tram: () => caisse(50, 15, '#e5e7eb', rect(-15, -34, 30, 5, '#e11d74') + rect(-15, 36, 30, 5, '#e11d74') + rect(-15, -1.5, 30, 3, '#64748b') + trait('M-7 14 L0 20 L7 14 M0 20 V28', '#475569', 2) + ecrit(-15, 9.5, '#17233b', 'TRAM')),
  pompiers: () => caisse(33, 15, '#e02424', gyro(-20) + rect(-6, 6, 12, 24, '#f1f5f9', 'rx="1"') + trait('M-6 11 H6 M-6 16 H6 M-6 21 H6 M-6 26 H6', '#64748b', 1.6) + rect(-15, -11, 30, 3, '#facc15')),
  ambulance: () => caisse(29, 15, '#fff', gyro(-16) + rect(-15, -8, 30, 3, '#2563eb') + ecrit(5.5, 9, '#1d4ed8', 'SAMU') + `<path d="M-2.5 9 h5 v4 h4 v5 h-4 v4 h-5 v-4 h-4 v-5 h4 z" fill="#2563eb"/>`),
  tracteur: () => [-15, 9].map(x => rect(x, 0, 6, 21, '#1f2937', 'rx="2"') + rect(x < 0 ? -12 : 7, -20, 5, 11, '#1f2937', 'rx="2"')).join('') + rect(-6, -22, 12, 26, '#d9480f', 'rx="3" stroke="#0f172a99"') + rect(-9, 0, 18, 18, '#f97316', 'rx="3" stroke="#0f172a99"') + rect(-6, 3, 12, 11, '#17233b', 'rx="2"') + rect(3, -15, 3, 6, '#374151'),
  velo: () => '<g transform="scale(1.25)">' + rect(-1.6, -15, 3.2, 12, NOIR, 'rx="1.6"') + rect(-1.6, 4, 3.2, 12, NOIR, 'rx="1.6"') + trait('M0 -8 V8', '#f43f5e', 2.6) + trait('M-7 -7 H7', NOIR, 2.2) + trait('M-5 1 L-6 -6 M5 1 L6 -6', '#f2c49b', 2.6) + `<ellipse cy="3" rx="6.8" ry="5" fill="#f97316" stroke="#0f172a"/><circle r="4.8" fill="#fff" stroke="#0f172a"/>` + trait('M0 -3.5 V3.5 M-2.4 -2.6 V2.6 M2.4 -2.6 V2.6', '#64748b', 1) + '</g>'
};
// Personnages vus de face : adulte, enfant avec cartable, mamie avec sa canne. Les pieds sont au point (0, 0).
const LOOKS = [
  { peau: '#f2c49b', poil: '#3b2417', haut: '#ea580c', bas: '#1e3a8a', ech: 1.2 },
  { peau: '#8d5a3b', poil: '#111827', haut: '#db2777', bas: '#334155', ech: 1.02, sac: '#facc15' },
  { peau: '#f6d3b3', poil: '#e5e7eb', haut: '#7c3aed', bas: '#475569', ech: 1.1, chignon: true, canne: true }
];
function personnage(k) {
  const membre = (cls, x, y, len, w, c) => `<rect class="${cls}" x="${x - w / 2}" y="${y}" width="${w}" height="${len}" rx="${w / 2}" fill="${c}"/>`;
  return `<g transform="scale(${k.ech}) translate(0 -15)" stroke="#0f172a" stroke-width="1"><ellipse cy="18" rx="9" ry="2.5" fill="#0004" stroke="none"/>
    ${membre('leg l1', -3, 6, 12, 5, k.bas)}${membre('leg l2', 3, 6, 12, 5, k.bas)}${k.sac ? `<rect x="-9" y="-6" width="18" height="13" rx="4" fill="${k.sac}"/>` : ''}
    ${membre('arm a1', -7.5, -5, 11, 4, k.haut)}${membre('arm a2', 7.5, -5, 11, 4, k.haut)}${k.canne ? '<path d="M9 18 V4 Q9 1 12 2" stroke="#78350f" stroke-width="2" fill="none"/>' : ''}
    <rect x="-6" y="-7" width="12" height="16" rx="5" fill="${k.haut}"/>${k.chignon ? `<circle cy="-21" r="3.5" fill="${k.poil}"/>` : ''}<circle cy="-13" r="6.5" fill="${k.peau}"/>
    <path d="M-6.5 -13 A6.5 6.5 0 0 1 6.5 -13 Q3 -17 0 -16 Q-3 -17 -6.5 -13 Z" fill="${k.poil}"/><g fill="#0f172a" stroke="none"><circle cx="-2.2" cy="-12" r=".9"/><circle cx="2.2" cy="-12" r=".9"/></g></g>`;
}
const coche = (x, y) => `<g class="ok" transform="translate(${x} ${y})"><circle r="8.5" fill="#16a34a" stroke="#fff" stroke-width="1.5"/>${trait('M-4 0 l3 3 5 -6', '#fff', 2.4)}</g>`;

const PHARE = '<defs><linearGradient id="phare" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe98a" stop-opacity="0"/><stop offset=".25" stop-color="#ffe98a" stop-opacity=".5"/><stop offset="1" stop-color="#ffe98a" stop-opacity="0"/></linearGradient></defs>';
function vehicule(s, v) {
  if (v.type === 'pieton') {
    const look = LOOKS[Math.floor(graine(s.id)() * LOOKS.length)];
    return `<g class="veh ped" data-id="${v.id}"><rect x="-24" y="-44" width="48" height="56" fill="transparent"/>${personnage(look)}${coche(17, -32)}</g>`;
  }
  const [L, l] = GABARIT[v.type], virage = v.from in SENS && v.to in SENS && s.map !== 'rondpoint' ? (SENS[v.to] - SENS[v.from] + 4) % 4 : 2;
  const cote = v.from === 'arret' || v.from === 'bretelle' || virage === 3 ? -1 : virage === 1 ? 1 : 0;
  const clignotant = cote ? `<g class="cligno">${[-L + 3, L - 3].map(y => disque(cote * (l - 1), y, 3.4, '#ff9d00')).join('')}</g>` : '';
  const fleche = v.type === 'voiture' ? `<g transform="translate(0 5)">${trait(FLECHE[virage], '#0f172a66', 5.4)}${trait(FLECHE[virage], '#fff', 3)}</g>` : '';
  const zone = v.type === 'velo' ? [-13, -26, 44, 52] : [-23, -L - 4, 46, 2 * L + 8];
  // Les faisceaux commencent après la ligne d'arrêt (9 devant le véhicule), pour ne pas la ternir.
  const phares = s.env === 'nuit' ? `<path d="M${7 - l} ${-L - 12} L${-l - 7} ${-L - 48} H${l + 7} L${l - 7} ${-L - 12} Z" fill="url(#phare)" pointer-events="none"/>` : '';
  return `<g class="veh" data-id="${v.id}">${rect(...zone, 'transparent')}${phares}${CORPS[v.type](v)}${fleche}${clignotant}${coche(0, -L + 2)}</g>`;
}

const tf = p => `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) rotate(${p[2].toFixed(1)}deg)`;

// Dessine la situation et rend les éléments des véhicules, par identifiant.
function dessiner(svg, s) {
  const e = ENV[s.env], d = decor(s, e);
  svg.innerHTML = rect(PRES, PRES, 800, 800, e.sol) + d.fond + routes(s, e) + d.dessus + panneaux(s) + (s.env === 'nuit' ? PHARE : '') + `<g id="layer">${s.v.map(v => vehicule(s, v)).join('')}</g>`;
  const els = {};
  for (const v of s.v) { els[v.id] = svg.querySelector(`#layer [data-id="${v.id}"]`); els[v.id].style.transform = tf(chemin(s, v)[0]); }
  return els;
}

root.Dessin = { dessiner, chemin, chemins, trajet, position, touche, tf, ligneY, GABARIT, LIGNES, rot, BRAS };
if (typeof module !== 'undefined') module.exports = root.Dessin;
})(typeof window !== 'undefined' ? window : globalThis);
