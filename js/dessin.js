/* Dessin du plateau : décors, routes, marquages, panneaux, véhicules et trajectoires.
   Repère 400 x 400, centre (200, 200), dessiné de -200 à 600 pour remplir un écran en hauteur.
   Tout est décrit pour un véhicule venant du sud, puis tourné selon le bras. */
(function (root) {
const BRAS = { S: 0, W: 90, N: 180, E: 270 };
const SENS = { S: 0, E: 1, N: 2, W: 3 }; // ordre de passage dans un anneau (anti-horaire)
const LOIN = 600, PRES = -200;
const COUL = { bleue: '#2f7df6', jaune: '#ffcf1f', verte: '#1fb65a', violette: '#a34df0' };
// demi-longueur, demi-largeur
const GABARIT = { voiture: [23, 14], bus: [40, 15], velo: [18, 8], trottinette: [18, 8], tram: [50, 15], pompiers: [33, 15], ambulance: [29, 15], tracteur: [22, 15], pieton: [7, 7] };
const VITESSE = { velo: 0.3, trottinette: 0.3, pieton: 0.12, tram: 0.42, tracteur: 0.3 }; // unités par ms, 0.5 sinon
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
  if (v.pose) return [v.pose]; // infractions.js : à l'arrêt quelque part, ou sur un trajet à lui
  if (v.pts) return oriente(v.pts).map(([x, y, cap]) => [x, y, v.type === 'pieton' ? 0 : v.recule ? cap + 180 : cap]);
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
const NOIR = '#0b0f17', ROUGE = '#e30b17', BLEU = '#0b35d8';
const barre = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`, plein = (d, c = NOIR) => `<path d="${d}" fill="${c}"/>`;
/* Redessinés le 24/12/2026 d'après « Tous les panneaux et leur définition » : liseré, bande, formes et proportions relevés dessus. Codes officiels en commentaire. */
const triangle = dedans => `<g stroke-linejoin="round"><polygon points="0,-13 14.2,11.6 -14.2,11.6" fill="#fff" stroke="#8b95a1" stroke-width="3"/><polygon points="0,-13 14.2,11.6 -14.2,11.6" fill="#fff" stroke="#fff" stroke-width="2.4"/><polygon points="0,-11.7 13,10.7 -13,10.7" fill="#fff" stroke="${ROUGE}" stroke-width="2.6"/></g>${dedans}`;
const carre = (w, h) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="3" fill="#fff" stroke="#475569" stroke-width=".7"/><rect x="${1.5 - w / 2}" y="${1.5 - h / 2}" width="${w - 3}" height="${h - 3}" rx="1.4" fill="${BLEU}"/>`;
const rondRouge = (dedans, r = 10.4) => `<circle r="14.2" fill="#fff" stroke="#8b95a1" stroke-width=".6"/><circle r="13.6" fill="${ROUGE}"/><circle r="${r}" fill="#fff"/>${dedans}`;
// Flèche verticale : axe x, de y0 (queue) à y1 (pointe), fût et tête.
const fleche = (x, y0, y1, fut, tete, c) => { const k = Math.sign(y1 - y0), y = y1 - k * tete * .85; return plein(`M${x - fut / 2} ${y0} H${x + fut / 2} V${y} H${x + tete / 2} L${x} ${y1} L${x - tete / 2} ${y} H${x - fut / 2} Z`, c); };
const marcheur = (x, y, e, c = NOIR) => `<g transform="translate(${x} ${y}) scale(${e})"><circle cy="-9.4" r="2" fill="${c}"/>${plein('M-1.6 -7 H1.7 L2.6 -4.6 L5 -2.4 L4.2 -1.2 L1.5 -3.2 L1.4 .2 L3.2 3.6 L5.2 7.4 L3.2 8.2 L.2 2.9 L-2 5.4 L-3.8 8.6 L-5.6 7.6 L-3.4 3.8 L-1.8 .4 L-1.8 -3.6 L-3.4 -2.4 L-4.2 .2 L-5.6 -.2 L-4.6 -3.8 Z', c)}</g>`;
const cycliste = c => `<g fill="none" stroke="${c}" stroke-linejoin="round"><circle cx="-4.8" cy="6.4" r="2.9" stroke-width=".9"/><circle cx="4.8" cy="6.4" r="2.9" stroke-width=".9"/><path d="M-4.8 6.4 L-2.6 2.2 L2.8 2.6 L.4 6.6 Z M4.8 6.4 L2.4 1.2 M-3.4 1.4 L-2.4 3.2" stroke-width=".9"/><path d="M1.6 -2.6 L1.9 1.6 L.2 3 L.4 6.2" stroke-width="2.2"/><path d="M1.4 -2.6 L-.6 .6 L-3 1.4" stroke-width="1.4"/></g><circle cx="1.2" cy="-5.2" r="1.7" fill="${c}"/>`;
const rame = c => plein('M-6.6 3.4 L-5.6 .9 H5.6 L6.6 3.4 V6.4 H-6.6 Z', c) + [-3.9, -.9, 2.1].map(x => `<rect x="${x - .9}" y="1.9" width="2.4" height="1.9" fill="#fff"/>`).join('') + barre('M-8 7.6 H8', c, .7) + barre('M-1.2 .9 L.8 -1.2 L-1 -3.4 M-4.6 -3.5 H4.6', c, .7);
const bandes = (y, h, c = NOIR) => [-7.6, -4.2, -.9, 2.4, 5.7].map((x, i) => plein(`M${x + (2 - i) * .35} ${y} h2 l${(i - 2) * .45} ${h} h-2.2 Z`, c)).join('');
const PANNEAUX = {
  // AB4, lettres étroites et hautes comme les vraies
  stop: () => { const oct = r => [0, 1, 2, 3, 4, 5, 6, 7].map(i => (i * 45 + 22.5) * Math.PI / 180).map(a => (r * Math.cos(a)).toFixed(1) + ',' + (r * Math.sin(a)).toFixed(1)).join(' ');
    return `<polygon points="${oct(15)}" fill="#fff" stroke="#8b95a1" stroke-width=".6"/><polygon points="${oct(13.7)}" fill="${ROUGE}"/><path d="M-6 -2 Q-6.2 -3.5 -8 -3.5 Q-9.9 -3.5 -9.9 -1.8 Q-9.9 -.5 -8 0 Q-6 .5 -6 1.9 Q-6 3.6 -8 3.6 Q-9.9 3.6 -10 2 M-4.7 -3.5 H-.5 M-2.6 -3.5 V4.4 M4.4 -1.3 V1.4 Q4.4 3.6 2.5 3.6 Q.7 3.6 .7 1.4 V-1.3 Q.7 -3.5 2.5 -3.5 Q4.4 -3.5 4.4 -1.3 Z M6.3 4.4 V-3.5 H8 Q10 -3.5 10 -1.5 Q10 .6 8 .6 H6.3" fill="none" stroke="#fff" stroke-width="1.6"/>`; },
  // AB3a
  cedez: () => `<g stroke-linejoin="round"><polygon points="-14,-10.8 14,-10.8 0,13.4" fill="#fff" stroke="#8b95a1" stroke-width="3"/><polygon points="-14,-10.8 14,-10.8 0,13.4" fill="#fff" stroke="#fff" stroke-width="2.4"/><polygon points="-13.2,-10.2 13.2,-10.2 0,12.6" fill="${ROUGE}" stroke="${ROUGE}" stroke-width="1.6"/></g><polygon points="-8.1,-7 8.1,-7 0,7" fill="#fff"/>`,
  // AB6, AB7
  prio: () => `<g transform="rotate(45)"><rect x="-10.4" y="-10.4" width="20.8" height="20.8" rx="1.8" fill="#fff" stroke="${NOIR}" stroke-width=".9"/><rect x="-6.4" y="-6.4" width="12.8" height="12.8" fill="#ffe500" stroke="${NOIR}" stroke-width=".8"/></g>`,
  finprio: () => PANNEAUX.prio() + barre('M-7.7 7.7 L7.7 -7.7', NOIR, 3.4),
  // AB1, AB2, AB25
  droite: () => triangle(barre('M-4.1 -1.2 L4.1 7 M4.1 -1.2 L-4.1 7', NOIR, 2.4)),
  inter: () => triangle(plein('M0 -6.8 L2.6 -2.7 V7.3 L0 6 L-2.6 7.3 V-2.7 Z') + `<rect x="-4.9" y=".5" width="9.8" height="1.9" fill="${NOIR}"/>`),
  giratoire: () => triangle(`<g transform="translate(0 2.6)">${[0, 120, 240].map(a => `<g transform="rotate(${a})">${barre('M4.9 -1.3 A5.1 5.1 0 0 0 -.4 -5.1', NOIR, 1.4)}${plein('M-3.6 -4.8 L.5 -7.6 L-.6 -5.1 L1 -2.8 Z')}</g>`).join('')}</g>`),
  // C20a, B52
  pieton: () => carre(28, 28) + plein('M0 -11 L11.6 9.6 H-11.6 Z', '#fff') + bandes(4.4, 4.6) + marcheur(0, 1, .82),
  rencontre: () => carre(32, 30) + marcheur(-8, 2.4, 1, '#fff') + `<path d="M-1.6 -5 V-7.6 L-.6 -8 L.6 -11 H5.4 L6.6 -8 L7.6 -7.6 V-5 H6.2 V-4 H4.6 V-5 H1.4 V-4 H-.2 V-5 Z" fill="#fff"/><path d="M1.2 -8.2 L2 -10 H4.2 L5 -8.2 Z" fill="${BLEU}"/><g transform="translate(6.4 -.4) scale(.6)">${cycliste('#fff')}</g><circle cx="8.8" cy="8.4" r="4.7" fill="#fff" stroke="${ROUGE}" stroke-width="1.5"/><text x="8.8" y="10.5" font-size="5.8" font-weight="800" fill="${NOIR}" text-anchor="middle">20</text>`,
  // B15, C18 : la flèche de droite est le sens de marche du conducteur qui lit le panneau.
  etroitCede: () => rondRouge(fleche(-3.7, -7, 7, 2.8, 6.2, NOIR) + fleche(4, 7, -7, 1.7, 4.6, ROUGE)),
  etroitPrio: () => carre(28, 28) + fleche(-5.6, -9.8, 9.8, 2.6, 7, '#ff2f3a') + fleche(5.6, 9.8, -9.8, 4, 10.4, '#fff'),
  // Triangles qui annoncent : A17 (feux), A9 (tramway), A21 (cyclistes), A13a (enfants), A13b (passage piéton), A14 (danger)
  annonceFeux: () => triangle(`<rect x="-2.6" y="-5.2" width="5.2" height="14" rx="2.6" fill="${NOIR}"/>` + [['#f0101a', -2.6], ['#ffe500', 1.8], ['#22a845', 6.2]].map(([c, y]) => `<circle cy="${y}" r="1.9" fill="${c}"/>`).join('')),
  annonceTram: () => triangle(`<g transform="translate(0 1.6) scale(.92)">${rame(NOIR)}</g>`),
  annonceVelo: () => triangle(`<g transform="translate(0 .6) scale(.9)">${cycliste(NOIR)}</g>`),
  annonceEnfants: () => triangle(marcheur(-2.2, 2.2, .74) + marcheur(3.6, 4.4, .5)),
  annoncePassage: () => triangle(bandes(4.8, 4) + marcheur(0, 1.4, .74)),
  danger: () => triangle(plein('M-1.6 -4.6 Q0 -6.8 1.6 -4.6 L.8 4 H-.8 Z') + `<circle cy="6.6" r="1.4" fill="${NOIR}"/>`),
  // Interdictions (« Trouve l'infraction ») : B1, B2a, B3
  sensInterdit: () => `<circle r="14.2" fill="#fff" stroke="#8b95a1" stroke-width=".6"/><circle r="13.6" fill="${ROUGE}"/><rect x="-10.2" y="-2.5" width="20.4" height="5" fill="#fff"/>`,
  gaucheInterdite: () => rondRouge(barre('M4.4 7.2 V-.6 Q4.4 -2.8 2.2 -2.8 H-3', NOIR, 2.6) + plein('M-2.6 -6.2 L-7.2 -2.8 L-2.6 .6 Z') + barre('M-7.4 -7.4 L7.4 7.4', ROUGE, 2.4)),
  doublerInterdit: () => rondRouge([[-4.4, ROUGE], [4.4, NOIR]].map(([x, c]) => plein(`M${x - 3.7} 3.6 V-.4 L${x - 2.6} -1 L${x - 1.8} -3.6 H${x + 1.8} L${x + 2.6} -1 L${x + 3.7} -.4 V3.6 H${x + 2.4} V2.6 H${x - 2.4} V3.6 Z`, c) + `<path d="M${x - 1.8} -1.1 L${x - 1.2} -2.8 H${x + 1.2} L${x + 1.8} -1.1 Z" fill="#fff"/>`).join(''))
};
// M7, panonceau schéma : la route prioritaire en trait large, les autres branches en trait fin. Orienté comme le carrefour vu du dessus.
const BOUT = { S: [0, 7.4], W: [-7.4, 0], N: [0, -7.4], E: [7.4, 0] };
const schema = (prio, bras) => `<rect x="-9.5" y="-9.5" width="19" height="19" rx="2" fill="#fff" stroke="${NOIR}" stroke-width=".7"/>` + bras.filter(b => !prio.includes(b)).map(b => barre(`M${BOUT[b][0] * .45} ${BOUT[b][1] * .45} L${BOUT[b]}`, NOIR, 1.5)).join('')
  + barre(`M${BOUT[prio[0]]} Q0 0 ${BOUT[prio[1]]}`, NOIR, 4);
const feuTricolore = etat => `<g class="light" data-state="${etat}"><rect x="-8" y="-19" width="16" height="38" rx="5" fill="#111827" stroke="#f8fafc" stroke-width="1"/><circle class="r" cy="-11.5" r="4.8"/><circle class="o" r="4.8"/><circle class="g" cy="11.5" r="4.8"/></g>`;
const bonhomme = (cls, y) => `<g class="${cls}" transform="translate(0 ${y})"><circle cy="-4.6" r="2"/><path d="M-2.3 -2 h4.6 v4 h-1 v4.4 h-2.6 v-4.4 h-1 z"/></g>`;
const feuPieton = etat => `<g class="light feupieton" data-state="${etat}"><rect x="-7" y="-16" width="14" height="32" rx="4" fill="#111827" stroke="#f8fafc" stroke-width="1"/>${bonhomme('r', -7)}${bonhomme('g', 8.5)}</g>`;

function placePanneau(s, bras) {
  const y = s.map === 'croix' ? ligneY(s, bras) + (aZebre(s, bras) ? 47 : 27) : s.map === 'rondpoint' ? 306 : avantY(s, bras) + (s.map === 'route' ? 40 : 22);
  const p = rot([s.piste === bras ? 290 : 267, y], BRAS[bras]);
  if (s.sous) p[0] += { S: 12, W: 0, N: -8, E: 0 }[bras];
  return p;
}
function panneaux(s) {
  const pose = (type, bras, [x, y], contenu, angle = 0) => `<g data-panneau="${type}" data-bras="${bras}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle}) scale(1.3)">${contenu}</g>`;
  let h = '';
  for (const [b, type] of Object.entries(s.signs)) {
    const [x, y] = placePanneau(s, b), dedans = PANNEAUX[type] ? PANNEAUX[type]() : feuTricolore(type), sous = s.sous?.[b];
    // `schema` : panonceau M7 sous le panneau. `sous` : panneau de priorité à côté du feu clignotant.
    h += pose(type, b, [x, y], s.schema ? dedans + `<g transform="translate(0 ${b === 'S' || b === 'W' ? 25 : -25})">${schema(s.schema, brasDe(s))}</g>` : sous ? `<g transform="translate(-17.5 0)">${dedans}</g>` : dedans, type.startsWith('etroit') ? BRAS[b] : 0);
    if (sous) h += `<g data-panneau="${sous}" data-bras="${b}" transform="translate(${(x + 11.5).toFixed(1)} ${y.toFixed(1)}) scale(1.3)">${PANNEAUX[sous]()}</g>`;
    if (s.annonce && !aZebre(s, b)) h += pose(s.annonce, b, rot([s.piste === b ? 290 : 267, 344], BRAS[b]), PANNEAUX[s.annonce]());
  }
  for (const [type, x, y] of s.poses || []) h += pose(type, '', [x, y], PANNEAUX[type]());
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
  nuit:     { sol: '#1b2745', bord: '#46527a', large: 18, route: '#323a4f' },
  // Mondes de plus en plus futuristes, un tous les 20 000 points (23/12/2026). `sombre` : phares allumés.
  f1:  { nom: 'Éco-ville', sol: '#bfe0b4', bord: '#f1f7ee', large: 18, route: '#4a5563' },
  f2:  { nom: 'Ville de verre', sol: '#b4cfe3', bord: '#eef6fc', large: 18, route: '#434e62' },
  f3:  { nom: 'Cité néon', sol: '#140d2e', bord: '#46328a', large: 16, route: '#2f3450', sombre: 1 },
  f4:  { nom: 'Cité sous dômes', sol: '#e9c98f', bord: '#f7e6c2', large: 12, route: '#4a4e5c' },
  f5:  { nom: 'Ville sous la mer', sol: '#0c5a80', bord: '#2b8fb0', large: 12, route: '#2c4256', sombre: 1 },
  f6:  { nom: 'Ville des nuages', sol: '#8fc9f5', bord: '#ffffff', large: 12, route: '#434e6a' },
  f7:  { nom: 'Base lunaire', sol: '#a8adba', bord: '#d8dce4', large: 10, route: '#414756' },
  f8:  { nom: 'Colonie sur Mars', sol: '#c9663c', bord: '#eba676', large: 10, route: '#4a4350' },
  f9:  { nom: 'Station spatiale', sol: '#0a1024', bord: '#8b9ab8', large: 14, route: '#333c52', sombre: 1 },
  f10: { nom: 'Autre galaxie', sol: '#241050', bord: '#7a4fd0', large: 14, route: '#303a4e', sombre: 1 }
};
// Décor du score atteint : rien avant 20 000, puis les dix mondes, puis les cinq derniers dans d'autres couleurs.
function monde(score) {
  const n = Math.floor(score / 20000), k = n - 11;
  return n < 1 ? null : { env: 'f' + (n <= 10 ? n : 6 + k % 5), teinte: n <= 10 ? 0 : 45 * (1 + Math.floor(k / 5) % 7) };
}
// Tourne les couleurs d'un dessin sur le cercle chromatique.
const teinter = (txt, deg) => deg ? txt.replace(/#([\da-f]{6})(?=[\da-f]{0,2}\b)/gi, (_, h) => {
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b), l = M - d / 2, s = d && d / (1 - Math.abs(2 * l - 1));
  const t = (d && (M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d)) * 60 + deg + 360;
  return '#' + [0, 8, 4].map(n => { const k = (n + t / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
}) : txt;
/* Édition de Noël (24/12/2026) : du 1er décembre au 6 janvier, à la date du téléphone. Seulement du décor : routes, lignes, panneaux, véhicules et trajets ne changent pas. */
const noel = (jour = new Date()) => jour.getMonth() === 11 || jour.getMonth() === 0 && jour.getDate() <= 6;
// Recouvre les couleurs d'un dessin d'une part de neige (bleutée la nuit).
const neiger = (txt, part, sombre) => txt.replace(/#([\da-f]{6})(?=[\da-f]{0,2}\b)/gi, (_, h) => '#' + (sombre ? [104, 122, 166] : [240, 246, 252]).map((n, i) => Math.round(parseInt(h.slice(2 * i, 2 * i + 2), 16) * (1 - part) + n * part).toString(16).padStart(2, '0')).join(''));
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
  if (rond) h += `<circle cx="200" cy="200" r="86" fill="${c}"/><circle cx="200" cy="200" r="38" fill="${e.bord}" stroke="#fff" stroke-width="3"/><circle cx="200" cy="200" r="31" fill="${s.noel && !e.nom ? '#f6fafd' : s.env === 'nuit' ? '#2c6b50' : e.nom ? e.bord : '#6fae5c'}"/>` + ilot(s);
  if (s.rails) for (const y of [171, 189, 211, 229]) h += ligne(PRES, y, LOIN, y, 4.5, '', '', '#2b303a') + ligne(PRES, y, LOIN, y, 2, '', '', '#c3cad5');
  if (s.piste) h += tourne(BRAS[s.piste], pisteCyclable());
  // Marquages
  if (croix) for (const b of bras) h += tourne(BRAS[b], axe(t, ligneY(s, b) + 5, LOIN) + ligneArret(LIGNES[s.sous?.[b]] ? s.sous[b] : s.signs[b], b, ligneY(s, b)));
  else if (aZebre(s, 'milieu')) h += axe(t, 220, LOIN) + tourne(180, axe(t, 220, LOIN));
  else h += axe(t, PRES, LOIN);
  for (const b of s.zebra || []) h += zebre(b, b === 'milieu' ? 200 : 270);
  if (s.obstacle) h += tourne(BRAS[s.obstacle], travaux());
  return h;
}
const ilot = s => s.noel && !ENV[s.env].nom ? sapinDeNoel(200, 200, 28, 1) : ['ville', 'grandeville', 'nuit'].includes(s.env) || ENV[s.env].nom ? disque(200, 200, 15, '#e2e8f0') + disque(200, 200, 12, '#56c2ee') + disque(200, 200, 4, '#fff')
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
// Boules et étoile ; `grand` : le sapin du rond-point, plus garni.
const BOULES = ['#ff3b4e', '#ffd23f', '#38bdf8', '#f472b6'];
function sapinDeNoel(x, y, r, grand) {
  const boule = (i, n, k, q) => { const a = i * 2 * Math.PI / n + k; return disque(x + r * k * Math.cos(a), y + r * k * Math.sin(a), q, BOULES[i % 4]); };
  const n = grand ? 12 : 7, q = grand ? 2.4 : Math.max(1.3, r * .13);
  return sapin(x, y, r) + Array.from({ length: n }, (_, i) => boule(i, n, .74, q)).join('') + Array.from({ length: grand ? 7 : 4 }, (_, i) => boule(i, grand ? 7 : 4, .44, q)).join('')
    + `<polygon points="${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, k = r * (i % 2 ? .11 : .25); return (x + k * Math.cos(a)).toFixed(1) + ',' + (y + k * Math.sin(a)).toFixed(1); }).join(' ')}" fill="#ffe14d"/>`;
}
function palmier(x, y, r) { return ombre(x, y, r * .8) + [0, 51, 103, 154, 206, 257, 309].map(a => `<ellipse cx="${x + r * .55}" cy="${y}" rx="${r * .6}" ry="${r * .2}" fill="${a % 2 ? '#3fa05a' : '#2f8a4c'}" transform="rotate(${a} ${x} ${y})"/>`).join('') + disque(x, y, 3, '#8a5a34'); }
function parasol(x, y, r, c) { return rect(x + r * .6, y - 6, 11, 22, c === '#ef4444' ? '#38bdf8' : '#fb7185', 'rx="2"') + ombre(x, y, r) + disque(x, y, r, '#fff') + [0, 90, 180, 270].map(a => `<path d="M${x} ${y} L${x + r} ${y} A${r} ${r} 0 0 1 ${x + r * .707} ${y + r * .707} Z" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join('') + disque(x, y, 1.8, '#475569'); }
function rocher(x, y, r, neige) { return ombre(x, y, r * .9) + `<path d="M${x - r} ${y + r * .5} L${x - r * .6} ${y - r * .6} L${x + r * .1} ${y - r} L${x + r * .8} ${y - r * .3} L${x + r} ${y + r * .6} L${x} ${y + r * .9} Z" fill="#87909c"/><path d="M${x - r * .6} ${y - r * .6} L${x + r * .1} ${y - r} L${x + r * .8} ${y - r * .3} L${x + r * .2} ${y - r * .15} L${x - r * .2} ${y - r * .3} Z" fill="${neige ? '#fff' : '#b3bac4'}"/>`; }
function maison(x, y, w, h, [clair, sombre]) {
  return rect(x - w / 2 + 4, y - h / 2 + 5, w, h, '#0f172a2e', 'rx="3"') + rect(x - w / 2, y - h / 2, w, h, clair, 'rx="3"') + `<path d="M${x - w / 2} ${y} h${w} v${h / 2 - 3} q0 3 -3 3 h${6 - w} q-3 0 -3 -3 z" fill="${sombre}"/>`
    + `<path d="M${x - w / 2} ${y} h${w}" stroke="#0f172a40" stroke-width="1.5"/>` + rect(x + w / 4 - 4, y - h / 3, 8, 8, '#8a4b3c', 'stroke="#fff8"') + rect(x - w / 4 - 5, y + h / 6, 10, 7, '#bfe3f7', 'rx="1" stroke="#0f172a40"');
}
function bonhommeDeNeige(x, y) { return ombre(x, y + 2, 10) + `<circle cx="${x}" cy="${y + 5}" r="9" fill="#fff" stroke="#b6c6d6"/>` + trait(`M${x - 5} ${y - 1} H${x + 5}`, '#ef4444', 2.6) + `<g class="tete"><circle cx="${x}" cy="${y - 6}" r="6.5" fill="#fff" stroke="#b6c6d6"/>${disque(x - 2, y - 7, 1, NOIR)}${disque(x + 2, y - 7, 1, NOIR)}<polygon points="${x},${y - 5.5} ${x + 7},${y - 4} ${x},${y - 3.5}" fill="#f97316"/></g>`; }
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
// Ce qui réagit au doigt (24/12/2026) : l'animation et le son sont dans vie.js. Rien de tout cela n'est sur la route, ni sur un panneau, ni sur un véhicule.
const jouet = (nom, x, y, r, contenu) => `<g class="jouet" data-jouet="${nom}" data-x="${x}" data-y="${y}" data-r="${r}">${contenu}<circle cx="${x}" cy="${y}" r="${Math.max(r, 13)}" fill="transparent"/></g>`;
const feuille = (x, y, r) => `<path d="M${x - 4} ${y} q4 -5 8 0 q-4 5 -8 0" fill="${['#c2410c', '#ea8a1f', '#f2c14e', '#9f3a1c'][Math.floor(r() * 4)]}" transform="rotate(${Math.floor(r() * 180)} ${x} ${y})"/>`;
const LUEUR = '<defs><radialGradient id="lueur"><stop offset="0" stop-color="#ffdf8a" stop-opacity=".5"/><stop offset="1" stop-color="#ffdf8a" stop-opacity="0"/></radialGradient></defs>';
// Allumé la nuit, éteint le jour ; le toucher change son état.
const lampadaire = (x, y, allume) => `<g class="lampe${allume ? ' allumee' : ''}"><circle class="lueur" cx="${x}" cy="${y}" r="58" fill="url(#lueur)" pointer-events="none"/>${jouet('lampe', x, y, 5, disque(x, y, 4.5, '#0f172a') + `<circle class="ampoule" cx="${x}" cy="${y}" r="3"/>`)}</g>`;
// toit, façade, fenêtres
const IMMEUBLES = [['#c5ccd6', '#5f7089', '#cfe8f7'], ['#dcc9ab', '#a08463', '#fdf3dc'], ['#c98b74', '#8a5646', '#f7dfc9'], ['#9db9cf', '#3f627f', '#bfe3f7'], ['#eceff3', '#8391a6', '#dff1fb']];
const IMMEUBLES_NUIT = [['#34406a', '#26304f', '#ffd76a'], ['#3d3a63', '#2c2a4a', '#ffc24d'], ['#2c4a63', '#203649', '#ffe9a8'], ['#4a3d5c', '#352b44', '#ffd76a']];
const ROUX = [['#a8431c', '#d2641f', '#f0923a'], ['#b9771a', '#e0a02a', '#f7cb5c'], ['#8c2f22', '#b8432b', '#dc6d44'], ['#7a6a2a', '#a3903a', '#cdbb5e']];
const TOITS = [['#d9694c', '#bf5238'], ['#5b7a99', '#48647f'], ['#e2a04a', '#c98534'], ['#8b6fb0', '#735897'], ['#4f9d94', '#3d837b']];

/* Mondes futuristes, vus du dessus */
const vert = ['#2f9e6e', '#4cc38a', '#8ce3b5'], lisere = (x, y, r, c, w = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const solaire = (x, y, w, h) => rect(x - w / 2 + 3, y - h / 2 + 4, w, h, '#0f172a2e', 'rx="2"') + rect(x - w / 2, y - h / 2, w, h, '#1e4fa3', 'rx="2" stroke="#e8f1fb" stroke-width="1.6"') + trait(`M${x - w / 2 + 3} ${y} H${x + w / 2 - 3} M${x - w / 6} ${y - h / 2 + 2} V${y + h / 2 - 2} M${x + w / 6} ${y - h / 2 + 2} V${y + h / 2 - 2}`, '#7db4f5', 1.3);
const eolienne = (x, y, r) => ombre(x, y, r * .5) + [20, 140, 260].map(a => `<path d="M${x} ${y} L${x + 3} ${y - r * .4} L${x} ${y - r} L${x - 2} ${y - r * .4} Z" fill="#fff" stroke="#94a3b8" stroke-width=".8" transform="rotate(${a} ${x} ${y})"/>`).join('') + disque(x, y, 3.4, '#64748b');
const poly = (x, y, r, n, c, plus = '', a0 = 0) => `<polygon points="${Array.from({ length: n }, (_, i) => { const a = a0 + i * 2 * Math.PI / n; return (x + r * Math.cos(a)).toFixed(1) + ',' + (y + r * Math.sin(a)).toFixed(1); }).join(' ')}" fill="${c}" ${plus}/>`;
const tourVerre = (x, y, r, c, piste) => poly(x + 5, y + 7, r, 6, '#0f172a2e') + poly(x, y, r, 6, c, 'stroke="#fff" stroke-width="2"') + poly(x, y, r * .7, 6, '#ffffff4d') + (piste ? disque(x, y, r * .48, '#334155') + lisere(x, y, r * .36, '#5eead4') + trait(`M${x - 4} ${y - 5} V${y + 5} M${x + 4} ${y - 5} V${y + 5} M${x - 4} ${y} H${x + 4}`, '#fff', 1.8) : trait(`M${x - r * .5} ${y + r * .3} L${x + r * .2} ${y - r * .5} M${x - r * .1} ${y + r * .45} L${x + r * .5} ${y - r * .2}`, '#ffffffb0', 2.4));
const drone = (x, y, c = '#334155') => trait(`M${x - 7} ${y - 7} L${x + 7} ${y + 7} M${x + 7} ${y - 7} L${x - 7} ${y + 7}`, c, 2.4) + [-7, 7].flatMap(a => [-7, 7].map(b => disque(x + a, y + b, 4.4, '#ffffff8c') + disque(x + a, y + b, 1.3, c))).join('') + disque(x, y, 4, c) + disque(x, y, 1.7, '#5eead4');
const tourNeon = (x, y, w, h, c, r) => rect(x - w / 2, y - h / 2, w, h, '#1f1548', `rx="4" stroke="${c}" stroke-width="2.6"`) + rect(x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, c + '26', `rx="2" stroke="${c}" stroke-opacity=".5"`)
  + (r() < .5 ? [0, 1, 2].map(i => ligne(x - w / 2 + 9, y - h / 4 + i * h / 4, x + w / 2 - 9, y - h / 4 + i * h / 4, 3, r() < .5 ? '6 4' : '3 3', '', c)).join('') : poly(x, y, Math.min(w, h) * .28, 3 + Math.floor(r() * 4), 'none', `stroke="${c}" stroke-width="3" stroke-linejoin="round"`, r()));
const dome = (x, y, r, sol, dedans = '') => ombre(x, y, r) + disque(x, y, r, '#e2e8f0') + disque(x, y, r - 3, sol) + dedans + disque(x, y, r - 3, '#d6f3ff40') + trait(`M${x - r * .62} ${y - r * .1} A${r * .64} ${r * .64} 0 0 1 ${x + r * .05} ${y - r * .64}`, '#ffffffd9', 3) + trait(`M${x - r + 3} ${y} H${x + r - 3} M${x} ${y - r + 3} V${y + r - 3}`, '#ffffff59', 1.2);
const serre = (x, y, r, sol = '#6cc06a') => dome(x, y, r, sol, [[-.35, .2], [.3, -.25], [.2, .4]].map(([a, b]) => arbre(x + a * r, y + b * r, r * .24, vert)).join(''));
const habitat = (x, y, r, c) => dome(x, y, r, '#f1f5f9', rect(x - r * .4, y - r * .4, r * .8, r * .8, c, 'rx="3"') + rect(x - r * .2, y - r * .2, r * .4, r * .4, '#ffe9a8', 'rx="2"'));
const cratere = (x, y, r, [creux, bord]) => disque(x, y, r, bord) + disque(x + r * .08, y + r * .1, r * .8, creux) + `<path d="M${x - r * .68} ${y + r * .1} A${r * .72} ${r * .72} 0 0 1 ${x + r * .3} ${y - r * .58} A${r * .85} ${r * .85} 0 0 0 ${x - r * .68} ${y + r * .1} Z" fill="#0f172a40"/>`;
const rover = (x, y, c) => [-9, 0, 9].map(d => rect(x - 11, y + d - 3, 22, 6, '#1f2937', 'rx="2"')).join('') + rect(x - 7, y - 13, 14, 26, c, 'rx="3" stroke="#0f172a66"') + rect(x - 5, y - 1, 10, 11, '#1e4fa3', 'stroke="#7db4f5" stroke-width=".8"') + rect(x - 4, y - 10, 8, 5, '#17233b', 'rx="1.5"');
const fusee = (x, y) => disque(x, y, 21, '#475569') + lisere(x, y, 17, '#facc15', 1.6) + [0, 120, 240].map(a => `<path d="M${x - 2.5} ${y} V${y - 15} H${x + 2.5} V${y} Z" fill="#ef4444" transform="rotate(${a} ${x} ${y})"/>`).join('') + disque(x, y, 9, '#fff') + disque(x, y, 5.5, '#cbd5e1') + disque(x, y, 2.4, '#ef4444');
const nuage = (x, y, r) => [[-.55, .1, .42], [.55, .12, .4], [0, -.1, .6], [.1, .25, .45]].map(([a, b, q]) => disque(x + a * r + 2, y + b * r + 4, r * q, '#5b9bd040')).join('') + [[-.55, .1, .42], [.55, .12, .4], [0, -.1, .6], [.1, .25, .45]].map(([a, b, q]) => disque(x + a * r, y + b * r, r * q, '#fff')).join('');
const ile = (x, y, r, c) => disque(x + 5, y + 8, r, '#2f6fa84d') + disque(x, y, r, '#fff') + disque(x, y, r - 4, '#8fd694') + rect(x - r * .4, y - r * .45, r * .8, r * .8, c, 'rx="4" stroke="#fff" stroke-width="2"') + disque(x, y - r * .05, r * .2, '#e0f2fe') + arbre(x - r * .58, y + r * .42, r * .17, vert) + arbre(x + r * .55, y + r * .5, r * .17, vert);
const dirigeable = (x, y, c) => `<ellipse cx="${x + 4}" cy="${y + 8}" rx="13" ry="27" fill="#2f6fa840"/>` + poly(x, y + 25, 11, 3, c, '', -Math.PI / 2) + `<ellipse cx="${x}" cy="${y}" rx="13" ry="27" fill="${c}"/><ellipse cx="${x - 3}" cy="${y - 3}" rx="5" ry="20" fill="#ffffff73"/>`;
const corail = (x, y, c) => [0, 60, 120, 180, 240, 300].map(a => `<g transform="rotate(${a} ${x} ${y})">${trait(`M${x} ${y} V${y - 11} M${x} ${y - 6} l4 -4`, c, 3.2)}</g>`).join('') + disque(x, y, 4, c);
const poisson = (x, y, c, sens) => `<g transform="translate(${x} ${y}) scale(${sens} 1)"><ellipse rx="8" ry="4.4" fill="${c}"/><polygon points="-6,0 -13,-5 -13,5" fill="${c}"/><circle cx="4.5" cy="-1" r="1.2" fill="#0f172a"/></g>`;
const moduleSpatial = (x, y, c) => rect(x - 31, y - 9, 18, 18, '#1e4fa3', 'stroke="#7db4f5"') + rect(x + 13, y - 9, 18, 18, '#1e4fa3', 'stroke="#7db4f5"') + trait(`M${x - 13} ${y} H${x + 13} M${x - 22} ${y - 8} V${y + 8} M${x + 22} ${y - 8} V${y + 8}`, '#cbd5e1', 2) + rect(x - 9, y - 21, 18, 42, '#e2e8f0', 'rx="8" stroke="#64748b"') + rect(x - 9, y - 8, 18, 5, c) + disque(x, y + 8, 4, '#38bdf8');
const anneauSpatial = (x, y, r, c) => trait(`M${x - r + 4} ${y} H${x + r - 4} M${x} ${y - r + 4} V${y + r - 4}`, '#94a3b8', 5) + lisere(x, y, r - 5, '#cbd5e1', 9) + `<circle cx="${x}" cy="${y}" r="${r - 5}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="5 4"/>` + disque(x, y, r * .3, '#e2e8f0') + disque(x, y, r * .17, c);
const planete = (x, y, r, [c, d], anneau) => disque(x, y, r, c) + `<path d="M${x - r * .94} ${y - r * .3} Q${x} ${y - r * .05} ${x + r * .94} ${y - r * .3} L${x + r} ${y + r * .05} Q${x} ${y + r * .3} ${x - r} ${y + r * .05} Z" fill="${d}"/>` + `<path d="M${x + r * .5} ${y - r * .87} A${r} ${r} 0 0 1 ${x - r * .5} ${y + r * .87} A${r * 1.25} ${r * 1.25} 0 0 0 ${x + r * .5} ${y - r * .87} Z" fill="#00000038"/>` + (anneau ? `<ellipse cx="${x}" cy="${y}" rx="${r * 1.55}" ry="${r * .42}" fill="none" stroke="#ffe3a3" stroke-width="3.4" transform="rotate(-18 ${x} ${y})"/><path d="M${x - r * .98} ${y - r * .16} A${r} ${r} 0 0 1 ${x + r * .98} ${y - r * .16} L${x + r * .85} ${y - r * .3} H${x - r * .85} Z" fill="${c}"/>` : '');
const cristal = (x, y, r, c) => [-38, 30, 0].map((a, i) => `<g transform="rotate(${a} ${x} ${y + r * .6})"><polygon points="${x - r * .24},${y + r * .6} ${x - r * .24},${y - r * (i === 2 ? .6 : .2)} ${x},${y - r * (i === 2 ? 1 : .55)} ${x + r * .24},${y - r * (i === 2 ? .6 : .2)} ${x + r * .24},${y + r * .6}" fill="${c}" stroke="#ffffff99" stroke-width="1"/><polygon points="${x - r * .24},${y + r * .6} ${x - r * .24},${y - r * (i === 2 ? .6 : .2)} ${x},${y - r * (i === 2 ? 1 : .55)} ${x},${y + r * .6}" fill="#ffffff59"/></g>`).join('');
function futur(n, r, un, seme) {
  let f = ''; const X = () => Math.round(-60 + r() * 520), Y = () => Math.round(-190 + r() * 780);
  const etoiles = (nb, l) => { for (let i = 0; i < nb; i++) f += disque(X(), Y(), un([.8, 1.1, 1.7]), un(l)); };
  const taches = (nb, c, a, b) => { for (let i = 0; i < nb; i++) f += `<ellipse cx="${X()}" cy="${Y()}" rx="${a + Math.round(r() * a)}" ry="${b + Math.round(r() * b)}" fill="${un(c)}"/>`; };
  if (n === 1) {
    taches(16, ['#a9d49c', '#cdeac2'], 40, 26);
    seme(24, 32, 42, (x, y) => immeuble(x, y, 60, 48, 32, un([['#eef7f0', '#7fae9b', '#d9f6ea'], ['#e4f1f7', '#6d9db3', '#d6f3ff']]), r, ['#5db56a', '#2f8a4c', '#f1f7ee']), 4);
    seme(22, 24, 15, (x, y) => solaire(x, y, 44, 26), 4); seme(16, 24, 24, (x, y) => eolienne(x, y, 23)); seme(12, 24, 24, (x, y) => serre(x, y, 22)); seme(150, 10, 10, (x, y) => arbre(x, y, 10, vert));
  } else if (n === 2) {
    for (let k = -200; k < 600; k += 50) f += ligne(k, PRES, k, LOIN, 1.4, '', '', '#cfe2f0') + ligne(PRES, k, LOIN, k, 1.4, '', '', '#cfe2f0');
    seme(50, 34, 34, (x, y) => tourVerre(x, y, 31, un(['#4aa3df', '#5bc0c9', '#7d8fe0', '#3f86c4']), r() < .4), 4); seme(70, 23, 24, (x, y) => tourVerre(x, y, 20, un(['#7cc4ea', '#86d6d2', '#a5b1ee'])), 4);
    seme(26, 13, 13, (x, y) => drone(x, y)); seme(90, 9, 9, (x, y) => arbre(x, y, 9, vert));
  } else if (n === 3) {
    for (let k = -200; k < 600; k += 25) f += ligne(k, PRES, k, LOIN, 1, '', '', '#2c1f5c') + ligne(PRES, k, LOIN, k, 1, '', '', '#2c1f5c');
    const neon = ['#ff2e97', '#19e3ff', '#a855ff', '#ffe14d', '#3bffa0'];
    seme(60, 32, 36, (x, y) => tourNeon(x, y, 58, 66, un(neon), r), 4); seme(90, 21, 22, (x, y) => tourNeon(x, y, 36, 38, un(neon), r), 4); seme(40, 13, 13, (x, y) => drone(x, y, un(neon)));
  } else if (n === 4) {
    for (let i = 0; i < 18; i++) f += trait(`M${PRES} ${-190 + i * 46} q60 -16 120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0`, i % 2 ? '#dcb878' : '#f3d9a6', 4);
    seme(26, 38, 38, (x, y) => r() < .5 ? serre(x, y, 35) : habitat(x, y, 35, un(['#f59e0b', '#38bdf8', '#fb7185']))); seme(40, 25, 25, (x, y) => r() < .6 ? serre(x, y, 22) : habitat(x, y, 22, '#14b8a6'));
    seme(24, 24, 15, (x, y) => solaire(x, y, 44, 26)); seme(50, 12, 12, (x, y) => rocher(x, y, 10)); seme(14, 13, 13, (x, y) => drone(x, y));
  } else if (n === 5) {
    taches(18, ['#0f6a93', '#0a4c6e'], 46, 26);
    seme(26, 38, 38, (x, y) => habitat(x, y, 35, un(['#22d3ee', '#f472b6', '#facc15']))); seme(30, 25, 25, (x, y) => serre(x, y, 22, '#2aa198'));
    seme(70, 14, 14, (x, y) => corail(x, y, un(['#fb7185', '#fbbf24', '#c084fc', '#34d399']))); seme(50, 15, 8, (x, y) => poisson(x, y, un(['#ffb020', '#ff7a90', '#8be9ff']), r() < .5 ? 1 : -1)); seme(60, 7, 7, (x, y) => lisere(x, y, un([3, 5]), '#bdeeffb0', 1.4));
  } else if (n === 6) {
    taches(14, ['#a9d8fa', '#7bbcee'], 60, 30);
    seme(36, 37, 40, (x, y) => ile(x, y, 34, un(['#60a5fa', '#a78bfa', '#f9a8d4', '#fcd34d']))); seme(12, 16, 36, (x, y) => dirigeable(x, y, un(['#f97316', '#e11d74', '#7c3aed'])));
    seme(60, 30, 24, (x, y) => nuage(x, y, 28)); seme(60, 17, 14, (x, y) => nuage(x, y, 15)); seme(20, 13, 13, (x, y) => drone(x, y));
  } else if (n === 7) {
    const c = ['#8b91a0', '#c4c9d4']; taches(14, ['#9da3b1', '#b5bac6'], 46, 24);
    seme(18, 34, 34, (x, y) => cratere(x, y, 32, c)); seme(20, 32, 32, (x, y) => habitat(x, y, 29, un(['#f97316', '#38bdf8']))); seme(10, 24, 24, (x, y) => fusee(x, y)); seme(18, 24, 15, (x, y) => solaire(x, y, 44, 26));
    seme(16, 14, 16, (x, y) => rover(x, y, '#f1f5f9')); seme(90, 11, 11, (x, y) => cratere(x, y, un([5, 7, 10]), c));
  } else if (n === 8) {
    const c = ['#a34e2b', '#dd8455']; taches(20, ['#bb5a33', '#d67a4c'], 52, 22);
    seme(22, 36, 36, (x, y) => serre(x, y, 33)); seme(14, 30, 30, (x, y) => habitat(x, y, 27, '#7c3aed')); seme(12, 30, 30, (x, y) => cratere(x, y, 28, c)); seme(12, 24, 24, (x, y) => fusee(x, y)); seme(18, 14, 16, (x, y) => rover(x, y, '#fde68a'));
    seme(20, 24, 15, (x, y) => solaire(x, y, 44, 26)); seme(80, 10, 10, (x, y) => cratere(x, y, un([5, 7, 9]), c));
  } else if (n === 9) {
    etoiles(230, ['#fff', '#bcd3ff', '#ffe9b0']); f += planete(400, 520, 150, ['#2d7fd0', '#3fa66b']);
    seme(12, 42, 42, (x, y) => anneauSpatial(x, y, 40, un(['#22d3ee', '#facc15', '#f472b6']))); seme(40, 33, 23, (x, y) => moduleSpatial(x, y, un(['#ef4444', '#f59e0b', '#22c55e']))); seme(16, 21, 21, (x, y) => fusee(x, y)); seme(20, 13, 13, (x, y) => drone(x, y, '#94a3b8'));
  } else {
    taches(16, ['#5b21b680', '#be185d59', '#1d4ed866'], 60, 40); etoiles(260, ['#fff', '#ffd6f5', '#a5f3fc']);
    const p = [['#f59e0b', '#fcd34d'], ['#06b6d4', '#67e8f9'], ['#ec4899', '#f9a8d4'], ['#84cc16', '#d9f99d'], ['#ef4444', '#fca5a5']];
    seme(10, 45, 32, (x, y) => planete(x, y, 28, un(p), true)); seme(18, 24, 24, (x, y) => planete(x, y, 22, un(p))); seme(60, 18, 22, (x, y) => cristal(x, y, 20, un(['#22d3ee', '#e879f9', '#a3e635']))); seme(14, 33, 23, (x, y) => moduleSpatial(x, y, '#e879f9')); seme(60, 9, 9, (x, y) => planete(x, y, un([4, 6, 8]), un(p)));
  }
  return f;
}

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
  for (const b in s.signs) { autour(placePanneau(s, b), s.sous ? 38 : 24); if (s.schema) { const [x, y] = placePanneau(s, b); autour([x, y + (b === 'S' || b === 'W' ? 33 : -33)], 18); } if (s.annonce && !aZebre(s, b)) autour(rot([s.piste === b ? 290 : 267, 344], BRAS[b]), 22); }
  for (const [, x, y] of s.poses || []) autour([x, y], 22);
  for (const p of s.v) if (p.type === 'pieton') { const milieu = p.bras === 'milieu', a = milieu ? 0 : BRAS[p.bras], y = milieu ? 200 : 270; autour(rot([262, y], a), 46); autour(rot([146, y], a), 28); }
  return z;
}

// Un point loin des routes, des panneaux et des piétons ? `marge` : place voulue autour.
const dehors = (s, x, y, marge) => !zonesPrises(s, ENV[s.env].large).some(q => x + marge > q[0] && x - marge < q[2] && y + marge > q[1] && y - marge < q[3]);

function decor(s, e) {
  const r = graine(s.id), z = zonesPrises(s, e.large), un = l => l[Math.floor(r() * l.length)];
  let fond = '', dessus = '';
  // Noël : toits enneigés, arbres changés en sapins, un sur trois décoré.
  const N = s.noel && !e.nom, sombre = s.env === 'nuit', blanc = sombre ? '#93a4cc' : '#f6fafd';
  const bonhomme = (x, y) => jouet('neige', x, y, 13, bonhommeDeNeige(x, y)), plante = (x, y, q, t) => jouet('arbre', x, y, q, pousse(x, y, q, t));
  const pousse = (x, y, q, t) => N ? r() < .34 ? sapinDeNoel(x, y, q) : sapin(x, y, q, true) : t === 1 ? sapin(x, y, q, true) : (s.env === 'montagne' ? sapin : arbre)(x, y, q, t);
  const logis = (x, y, l, h, [a, b]) => maison(x, y, l, h, [N ? blanc : a, b]);
  const tour = (x, y, l, h, ht, [a, b, c], q, jardin) => N ? immeuble(x, y, l, h, ht, [blanc, b, c], q, [sombre ? '#6f80aa' : '#e3edf6', '#22604a', '#cbd5e1']) : immeuble(x, y, l, h, ht, [a, b, c], q, jardin);
  // Essaie de poser un élément (demi-largeur w, demi-hauteur h) là où rien ne le gêne.
  const seme = (essais, w, h, dessine, pas = 1) => {
    for (let i = 0; i < essais; i++) {
      const x = Math.round((-60 + r() * 520) / pas) * pas, y = Math.round((-190 + r() * 780) / pas) * pas;
      if (z.some(q => x + w > q[0] && x - w < q[2] && y + h > q[1] && y - h < q[3])) continue;
      z.push([x - w, y - h, x + w, y + h]); dessus += dessine(x, y);
    }
  };
  // Lampadaires au bord des trottoirs, là où il n'y a ni route, ni panneau, ni piéton.
  if (['ville', 'grandeville', 'nuit'].includes(s.env)) {
    dessus += LUEUR;
    const libre = ([x, y]) => !z.some((q, i) => { const bord = i < z.routes ? -e.large : 5; return x > q[0] - bord && x < q[2] + bord && y > q[1] - bord && y < q[3] + bord; });
    for (const a of [148, 252]) for (const b of [-140, -40, 60, 340, 440, 540]) for (const p of [[a, b], [b, a]]) if (libre(p)) dessus += lampadaire(...p, sombre);
  }
  if (e.nom) { fond = teinter(futur(+s.env.slice(1), r, un, seme), s.teinte); dessus = teinter(dessus, s.teinte); }
  else if (s.env === 'ville') {
    fond += [[-70, -80], [70, -40], [330, 40], [330, 330], [70, 350], [70, 480], [330, 480], [330, -90]].map(([x, y]) => rect(x - 62, y - 55, 124, 110, '#a9cf8a', 'rx="12"')).join('');
    seme(120, 28, 24, (x, y) => logis(x, y, 52, 42, un(TOITS)), 6);
    seme(80, 19, 24, (x, y) => logis(x, y, 34, 42, un(TOITS)), 6);
    seme(160, 10, 10, (x, y) => plante(x, y, 10));
  } else if (s.env === 'campagne') {
    const champs = [['#efcf5e', '#dcb746'], ['#8fbb52', '#7dab43'], ['#b9a0e0', '#9b7fcf'], ['#c79a68', '#b38654'], ['#d7dd72', '#c4cb5c']], k = Math.floor(r() * 5);
    [[-200, -200, 236], [200, -200, 236], [-200, 40, 160], [200, 40, 160], [-200, 200, 196], [200, 200, 196], [-200, 400, 196], [200, 400, 196]].forEach(([x, y, ht], i) => {
      const [a, b] = champs[(k + i * 2 + (i >> 2)) % 5]; let l = '';
      for (let j = 10; j < 394; j += 13) l += i % 2 ? `M${x + j} ${y + 8} V${y + ht - 8}` : j < ht - 8 ? `M${x + 8} ${y + j} H${x + 392}` : '';
      fond += rect(x + 4, y + 4, 392, ht - 8, a, 'rx="10"') + trait(l, b, 4);
    });
    seme(8, 27, 24, (x, y) => logis(x, y, 50, 40, TOITS[0]));
    seme(45, 14, 14, (x, y) => plante(x, y, 13));
    seme(12, 10, 8, (x, y) => ombre(x, y, 8) + disque(x, y, 8.5, '#e8b93f') + disque(x, y, 5.5, '#d39f27') + disque(x, y, 2.5, '#e8b93f'));
    seme(40, 8, 8, (x, y) => plante(x, y, 8, ['#4f8f3f', '#69ab52', '#8cc56d']));
  } else if (s.env === 'montagne') {
    for (let i = 0; i < 9; i++) fond += trait(`M${PRES} ${-160 + i * 90} Q-60 ${-215 + i * 90} 90 ${-160 + i * 90} T380 ${-165 + i * 90} T640 ${-160 + i * 90}`, i % 2 ? '#7fa58a' : '#a9c7a9', i % 2 ? 5 : 16);
    seme(26, 32, 28, (x, y) => rocher(x, y, 31, true));
    seme(8, 24, 20, (x, y) => logis(x, y, 44, 36, ['#a8683f', '#8c5331']));
    seme(170, 14, 14, (x, y) => plante(x, y, 14));
    seme(90, 9, 9, (x, y) => r() < .4 ? rocher(x, y, 8) : plante(x, y, 9));
  } else if (s.env === 'grandeville') {
    for (let x = -196; x < 600; x += 40) fond += ligne(x, PRES, x, LOIN, 1, '', '', '#a5aebb') + ligne(PRES, x, LOIN, x, 1, '', '', '#a5aebb');
    seme(60, 32, 46, (x, y) => tour(x, y, 60, 50, 38, un(IMMEUBLES), r), 4);
    seme(20, 36, 28, (x, y) => parking(x, y, r), 4);
    seme(90, 23, 31, (x, y) => tour(x, y, 42, 38, 20, un(IMMEUBLES), r), 4);
    seme(120, 10, 10, (x, y) => rect(x - 9, y - 9, 18, 18, '#8f7a5f', 'rx="2"') + plante(x, y, 9));
  } else if (s.env === 'automne') {
    for (let i = 0; i < 26; i++) fond += `<ellipse cx="${Math.round(-60 + r() * 520)}" cy="${Math.round(-190 + r() * 780)}" rx="${30 + Math.round(r() * 40)}" ry="${16 + Math.round(r() * 18)}" fill="${un(['#c08d3f', '#dfb96c', '#b98544'])}" opacity=".6"/>`;
    for (let i = 0; i < 220; i++) fond += feuille(Math.round(-60 + r() * 520), Math.round(-190 + r() * 780), r);
    const buche = (x, y) => disque(x, y, 4.6, '#7a4d2b') + disque(x, y, 2.8, '#d9b17c');
    seme(6, 26, 22, (x, y) => logis(x, y, 48, 38, ['#8a5a3a', '#6f452b']));
    seme(9, 13, 9, (x, y) => ombre(x, y, 9) + buche(x - 7, y + 3) + buche(x, y + 3) + buche(x + 7, y + 3) + buche(x - 3.5, y - 4) + buche(x + 3.5, y - 4));
    seme(70, 18, 18, (x, y) => plante(x, y, 17, un(ROUX)));
    seme(150, 12, 12, (x, y) => plante(x, y, 11, un(ROUX)));
    seme(30, 7, 7, (x, y) => disque(x, y + 2, 2.4, '#f5ead8') + `<path d="M${x - 5} ${y} a5 5 0 0 1 10 0 z" fill="#c62f2f"/>` + disque(x - 2, y - 2, .9, '#fff') + disque(x + 2, y - 2, .9, '#fff'));
  } else if (s.env === 'nuit') {
    const jardin = ['#24583f', '#17402f', '#5a6488'];
    seme(60, 32, 42, (x, y) => tour(x, y, 60, 46, 34, un(IMMEUBLES_NUIT), r, jardin), 4);
    seme(90, 23, 29, (x, y) => tour(x, y, 42, 36, 18, un(IMMEUBLES_NUIT), r, jardin), 4);
    seme(120, 10, 10, (x, y) => plante(x, y, 10, ['#17402f', '#205540', '#2c6b50']));
  } else if (s.env === 'plage') {
    const cote = x => `M${PRES} ${PRES} H${x} q22 50 0 100 t0 100 t0 100 t0 100 t0 100 t0 100 t0 100 t0 100 H${PRES} Z`;
    fond += `<path d="${cote(92)}" fill="#33b5d9" stroke="#fff" stroke-width="7"/><path d="${cote(52)}" fill="#1d93c2"/>`;
    for (let y = -170; y < 600; y += 62) fond += trait(`M${40 + y % 5 * 6} ${y} q7 -6 14 0 t14 0`, '#d5f3fb', 3);
    z.push([PRES, PRES, 118, LOIN]);
    seme(9, 27, 24, (x, y) => logis(x, y, 50, 40, un([TOITS[4], TOITS[2], TOITS[1]])));
    seme(110, 18, 16, (x, y) => N && r() < .5 ? bonhomme(x, y) : jouet('parasol', x, y, 13, parasol(x, y, 13, un(['#ef4444', '#f59e0b', '#2563eb', '#ec4899']))));
    seme(50, 15, 15, (x, y) => jouet('arbre', x, y, 17, palmier(x, y, 17)));
    seme(20, 7, 7, (x, y) => rocher(x, y, 5));
  } else {
    fond += [[40, 20, 90], [360, 90, 80], [70, 380, 100], [350, 400, 90], [330, -90, 90], [50, 540, 80]].map(([x, y, q]) => `<ellipse cx="${x}" cy="${y}" rx="${q}" ry="${q * .6}" fill="#f8fbff"/>`).join('');
    seme(14, 28, 24, (x, y) => logis(x, y, 50, 42, ['#fff', un(['#d9694c', '#5b7a99', '#a8683f'])]));
    seme(8, 13, 16, bonhomme);
    seme(130, 14, 14, (x, y) => plante(x, y, 14, 1));
    seme(40, 8, 8, (x, y) => jouet('arbre', x, y, 8, sapin(x, y, 8, true)));
  }
  if (N) fond = neiger(fond, .7, sombre);
  if (s.map === 'etroit') {
    const [eau, clair, rive] = s.env === 'hiver' || s.noel && !e.nom ? ['#a9d5ea', '#e3f4fb', '#fff'] : e.nom ? ['#19c5d9', '#a5f3fc', e.bord] : ['#4fb3e0', '#9bdcf5', '#d9c48d'];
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
// Dégradés communs à tous les dessins : volume d'une carrosserie, vitres, objets ronds. Posés une fois dans la page.
const NUANCES = '<svg id="nuances" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'
  + '<linearGradient id="volume"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".16" stop-color="#000" stop-opacity=".06"/><stop offset=".34" stop-color="#fff" stop-opacity=".34"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset=".84" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".46"/></linearGradient>'
  + '<linearGradient id="relief" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".42" stop-color="#fff" stop-opacity=".04"/><stop offset=".6" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>'
  + '<linearGradient id="vitrage" x2="1" y2="1"><stop offset="0" stop-color="#6f8fae"/><stop offset=".3" stop-color="#2a3d57"/><stop offset=".62" stop-color="#101a2b"/><stop offset="1" stop-color="#33485f"/></linearGradient>'
  + '<radialGradient id="rond" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".3" stop-color="#fff" stop-opacity=".12"/><stop offset=".62" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".48"/></radialGradient>'
  + '<radialGradient id="peau" cx=".42" cy=".36" r=".72"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#4a1d0a" stop-opacity=".32"/></radialGradient></defs></svg>';
if (root.document?.body) root.document.body.insertAdjacentHTML('afterbegin', NUANCES);
// Une forme peinte, puis la même forme en ombre et lumière.
const peint = (d, c, nuance = 'volume', trait = '#0f172a99') => `<path d="${d}" fill="${c}" stroke="${trait}" stroke-width="1"/><path d="${d}" fill="url(#${nuance})"/>`;
const bloque = (x, y, w, h, r, c, nuance = 'volume') => rect(x, y, w, h, c, `rx="${r}" stroke="#0f172a99" stroke-width="1"`) + rect(x, y, w, h, `url(#${nuance})`, `rx="${r}"`);
const verre = d => `<path d="${d}" fill="url(#vitrage)" stroke="#0b1220" stroke-width=".7"/>`;
const pneus = (l, ys, h = 9) => ys.map(y => rect(-l, y, 2 * l, h, '#14181f', 'rx="2.2"')).join('');
const phare = (x, y, w = 5.6, h = 3) => rect(x, y, w, h, '#fffbe6', 'rx="1.4" stroke="#8b95a5" stroke-width=".6"') + rect(x + w * .3, y + h * .3, w * .4, h * .4, '#fff', 'rx=".5"');
const stop = (x, y, w = 5.6, h = 2.4) => rect(x, y, w, h, '#d3121b', 'rx="1" stroke="#5c0a0f" stroke-width=".5"') + rect(x + w * .25, y + h * .3, w * .5, h * .35, '#ff9c93', 'rx=".4"');
// Voiture vue du dessus, dessinée en 28 x 46 puis mise à la taille demandée.
const CAISSE = 'M-9.8 -23 Q0 -24.4 9.8 -23 Q13 -22 13.3 -17 L13.9 -6 V10 L13.3 18.6 Q12.8 22.5 9.6 23 Q0 23.9 -9.6 23 Q-12.8 22.5 -13.3 18.6 L-13.9 10 V-6 L-13.3 -17 Q-13 -22 -9.8 -23 Z';
function berline(c, toit = true) {
  return pneus(14.7, [-17.5, 9]) + peint(CAISSE, c)
    + trait('M-7.6 -21.4 Q-9.6 -15 -9.2 -10.5 M7.6 -21.4 Q9.6 -15 9.2 -10.5', '#0000003d', .9) + trait('M-4 -20.6 L-4.8 -12 M4 -20.6 L4.8 -12', '#ffffff3d', .8)
    + [-1, 1].map(k => `<path d="M${13.4 * k} -8.6 l${3 * k} 1 l${-.4 * k} 2.8 l${-2.6 * k} -.6 z" fill="${c}" stroke="#0f172a99" stroke-width=".7"/>`).join('')
    + (toit ? verre('M-11 -8.6 Q0 -13 11 -8.6 L11.4 12.8 Q0 17.6 -11.4 12.8 Z')
      + `<path d="M-8.4 -3.6 Q0 -6 8.4 -3.6 L8.8 9 Q0 11 -8.8 9 Z" fill="${c}"/><path d="M-8.4 -3.6 Q0 -6 8.4 -3.6 L8.8 9 Q0 11 -8.8 9 Z" fill="url(#relief)" opacity=".75"/>` + trait('M-8.4 -3.6 L-10.8 -8.4 M8.4 -3.6 L10.8 -8.4 M-8.8 9 L-11.2 12.8 M8.8 9 L11.2 12.8 M-8.7 2.6 H-11.4 M8.7 2.6 H11.4', c, 1.3)
      + trait('M-6.8 -8.4 L-3 -6.4 M1.4 -9.4 L5.4 -7.4', '#ffffff73', 1) : '')
    + trait('M-13.7 3 H-11.8 M13.7 3 H11.8 M-9 19.4 Q0 21 9 19.4', '#0000004d', .8) + phare(-12.2, -22.2) + phare(6.6, -22.2) + stop(-11.9, 20.6) + stop(6.3, 20.6) + rect(-3, 21.4, 6, 1.8, '#f1f5f9', 'rx=".4"');
}
const carrosserie = (c, L, l, toit) => rect(-l + 2, -L + 4, 2 * l + 1, 2 * L, '#0f172a47', 'rx="8"') + `<g transform="scale(${+(l / 14).toFixed(3)} ${+(L / 23).toFixed(3)})">${berline(c, toit)}</g>`;
// Grand véhicule : caisse, pare-brise, vitres de côté, rétroviseurs et feux.
const caisse = (L, l, c, plus, cotes = true) => rect(-l + 3, -L + 4, 2 * l, 2 * L, '#0f172a47', 'rx="5"') + pneus(l + .7, [-L + 11, L - 20], 10) + bloque(-l, -L, 2 * l, 2 * L, 4.5, c)
  + (cotes ? [-1, 1].map(k => rect(k < 0 ? -l : l - 1.8, -L + 13, 1.8, 2 * L - 20, 'url(#vitrage)', 'rx=".8"')).join('') : '') + verre(`M${-l + 1.8} ${-L + 10} Q0 ${-L + 7.6} ${l - 1.8} ${-L + 10} L${l - 2.6} ${-L + 3.2} Q0 ${-L + 1.4} ${-l + 2.6} ${-L + 3.2} Z`) + trait(`M${-l + 4} ${-L + 8} L${-l + 8} ${-L + 4}`, '#ffffff8c', 1.2)
  + [-1, 1].map(k => rect(k < 0 ? -l - 2.6 : l + .2, -L + 4, 2.4, 5, '#14181f', 'rx="1"')).join('') + phare(-l + 1.4, -L - .2, 5, 2) + phare(l - 6.4, -L - .2, 5, 2) + stop(-l + 1.4, L - 1.8, 5, 2) + stop(l - 6.4, L - 1.8, 5, 2) + plus;
const grille = (x, y, w, h) => rect(x, y, w, h, '#9aa5b4', 'rx="1.4" stroke="#475569" stroke-width=".7"') + trait(Array.from({ length: Math.floor(h / 2.4) - 1 }, (_, i) => `M${x + 1.6} ${(y + 2.4 * (i + 1)).toFixed(1)} H${x + w - 1.6}`).join(' '), '#5b6675', .8);
const gyro = y => rect(-12, y - 1, 24, 8, '#1f2937', 'rx="2.5"') + `<g class="gyro">${rect(-11, y, 10, 6, '#3b82f6', 'rx="2"')}${rect(1, y, 10, 6, '#3b82f6', 'rx="2"')}</g>` + rect(-9, y + 1, 6, 1.4, '#ffffff8c', 'rx=".7"') + rect(3, y + 1, 6, 1.4, '#ffffff8c', 'rx=".7"');
const ecrit = (y, taille, c, t) => `<text y="${y}" font-size="${taille}" font-weight="800" fill="${c}" text-anchor="middle">${t}</text>`;
// Casque vu du dessus, visière vers l'avant ; pilote : épaules, bras tenant le guidon, casque.
const casqueHaut = (y, r, c, visiere = '#0b1220') => `<ellipse cy="${y}" rx="${r}" ry="${r * 1.12}" fill="${c}" stroke="#0f172a" stroke-width="1"/><path d="M${-r * .78} ${y - r * .55} Q0 ${y - r * 1.5} ${r * .78} ${y - r * .55} Q0 ${y - r * .95} ${-r * .78} ${y - r * .55} Z" fill="${visiere}"/><ellipse cy="${y}" rx="${r}" ry="${r * 1.12}" fill="url(#rond)"/>`;
const pilote = (y, haut, casque, guidon, large = 7.8, manche = haut) => trait(`M${-large + 1.6} ${y} Q${-large - 2.4} ${(y + guidon) / 2} ${-large + .2} ${guidon + 1}M${large - 1.6} ${y} Q${large + 2.4} ${(y + guidon) / 2} ${large - .2} ${guidon + 1}`, '#0f172a', 4.4) + trait(`M${-large + 1.6} ${y} Q${-large - 2.4} ${(y + guidon) / 2} ${-large + .2} ${guidon + 1}M${large - 1.6} ${y} Q${large + 2.4} ${(y + guidon) / 2} ${large - .2} ${guidon + 1}`, manche, 3.2)
  + disque(-large + .2, guidon + .6, 1.7, '#1f2937') + disque(large - .2, guidon + .6, 1.7, '#1f2937') + peint(`M${-large} ${y - 1} Q${-large + .6} ${y - 4.6} 0 ${y - 4.8} Q${large - .6} ${y - 4.6} ${large} ${y - 1} Q${large - .6} ${y + 5.4} 0 ${y + 6.4} Q${-large + .6} ${y + 5.4} ${-large} ${y - 1} Z`, haut) + casque;
const roue = (y, h, w = 3.8) => rect(-w / 2, y, w, h, '#14181f', `rx="${w / 2}"`) + rect(-w / 6, y + 1.5, w / 3, h - 3, '#4b5563', 'rx=".5"');
// Trottinette électrique vue du dessus : planche, guidon, casque et gilet jaune.
const trottinette = c => rect(-3, -16, 8, 34, '#0f172a33', 'rx="4"') + roue(-20.5, 9, 3.6) + roue(12.5, 8, 3.6) + bloque(-4, -11, 8, 26, 3.4, c) + rect(-2.6, -7, 5.2, 19, '#1f2937', 'rx="1.6"') + trait('M0 -16 V-11', '#94a3b8', 2.4) + trait('M-9.4 -12 H9.4', '#cbd5e1', 2) + trait('M-10 -12 H-7 M7 -12 H10', '#111827', 3)
  + pilote(3, '#d8f23c', trait('M-6.6 5.4 Q0 8.4 6.6 5.4', '#f8fafc', 1.5) + casqueHaut(1, 4.7, '#1f2937', '#64748b'), -12, 7.4, '#475569');
const CORPS = {
  trottinette: () => trottinette('#14b8c4'),
  voiture: v => carrosserie(COUL[v.nom] || '#94a3b8', 23, 14),
  bus: () => caisse(40, 15, '#0ea5a4', rect(-11.5, -27, 23, 59, '#ffffff24', 'rx="3"') + ecrit(-17, 9.5, '#fff', 'BUS') + grille(-8, -11, 16, 13) + grille(-8, 15, 16, 12) + trait('M-11 7 H11', '#ffffff59', 1)),
  tram: () => caisse(50, 15, '#e5e7eb', rect(-15, -34, 30, 4, '#e11d74') + rect(-15, 37, 30, 4, '#e11d74') + rect(-13, -2.5, 26, 5, '#475569') + trait('M-13 -1 H13 M-13 1 H13', '#1f2937', .8) + grille(-7, -11, 14, 6) + trait('M-8 14 L0 21 L8 14 M0 21 V30 M-10 30 H10', '#334155', 1.8) + ecrit(-16, 9.5, '#17233b', 'TRAM')),
  pompiers: () => caisse(33, 15, '#e02424', rect(-15, -11, 30, 2.6, '#f8d34a') + rect(-15, 28, 30, 2, '#f8d34a') + gyro(-21) + rect(-10.5, -5, 21, 31, '#b91c1c', 'rx="2" stroke="#7f1d1d" stroke-width=".8"') + rect(-6, -3, 12, 33, '#dfe5ec', 'rx="1" stroke="#64748b" stroke-width=".8"') + trait('M-4 -2 V29 M4 -2 V29', '#94a3b8', 1.6) + trait([1, 5.5, 10, 14.5, 19, 23.5].map(y => `M-4 ${y} H4`).join(' '), '#64748b', 1.4), false),
  ambulance: () => caisse(29, 15, '#fbfdff', rect(-15, -8.6, 30, 2.6, '#2563eb') + rect(-15, 23, 30, 2.6, '#f8d34a') + gyro(-17) + ecrit(4.5, 9, '#1d4ed8', 'SAMU') + `<path d="M-2.4 8 h4.8 v3.8 h3.8 v4.8 h-3.8 v3.8 h-4.8 v-3.8 h-3.8 v-4.8 h3.8 z" fill="#2563eb"/>`, false),
  tracteur: () => rect(-10, -17, 24, 40, '#0f172a40', 'rx="4"') + [-15.5, 8.5].map(x => rect(x, -1, 7, 22, '#14181f', 'rx="2.4"') + trait([2, 5.5, 9, 12.5, 16].map(y => `M${x + 1.4} ${y + 1.6} L${x + 3.5} ${y} L${x + 5.6} ${y + 1.6}`).join(' '), '#4b5563', 1.1)).join('') + [-11.6, 7].map(x => rect(x, -20, 4.6, 11, '#14181f', 'rx="1.8"')).join('') + trait('M-9 -14.5 H9 M-9 10 H9', '#475569', 2.6)
    + bloque(-5.6, -22, 11.2, 25, 3, '#d9480f') + grille(-3.4, -20.4, 6.8, 6) + bloque(-9, -1, 18, 19.5, 3, '#f97316') + rect(-7, 1.4, 14, 14.4, 'url(#vitrage)', 'rx="2"') + rect(-6, 5, 12, 8, '#f97316', 'rx="1.6"') + trait('M-5 3 L-2 5', '#ffffff80', 1) + rect(3.4, -13, 2.6, 6, '#374151', 'rx="1"') + phare(-5, -22.6, 3, 1.6) + phare(2, -22.6, 3, 1.6),
  velo: () => '<g transform="scale(1.25)">' + rect(-1.5, -14, 4.5, 29, '#0f172a2e', 'rx="2"') + roue(-15.2, 12, 2.4) + roue(4, 12, 2.4) + trait('M0 -9 V9', '#e11d48', 2) + trait('M-7.2 -7.4 Q0 -9.4 7.2 -7.4', '#1f2937', 1.7) + trait('M-3 5 L-3.4 -1 M3 5 L3.4 3', '#1e3a8a', 3.4)
    + pilote(2.6, '#f97316', casqueHaut(.6, 4.4, '#f8fafc', '#cbd5e1') + trait('M-2 -3 Q-2.8 .6 -2 4.2 M2 -3 Q2.8 .6 2 4.2 M0 -3.6 V4.6', '#334155', 1), -7.6, 6.6, '#f2c49b') + '</g>'
};
// Tenue du garage : toutes les formes tiennent dans le gabarit de la voiture (23 x 14), pour ne rien changer aux trajets.
const fenetre = (x, y, l, h, r = 2) => rect(x, y, l, h, 'url(#vitrage)', `rx="${r}" stroke="#0b1220" stroke-width=".6"`);
const feux = (l, L) => phare(-l + 1.5, -L + .6, 5.5, 2.8) + phare(l - 7, -L + .6, 5.5, 2.8) + stop(-l + 1.5, L - 3, 5.5, 2.4) + stop(l - 7, L - 3, 5.5, 2.4);
const boite = (l, L, c, r = 4) => rect(-l + 2, -L + 3, 2 * l, 2 * L, '#0f172a47', `rx="${r}"`) + pneus(l + .7, [-L + 6, L - 15]) + bloque(-l, -L, 2 * l, 2 * L, r, c);
const retros = y => [-16.4, 14].map(x => rect(x, y, 2.4, 4, '#14181f', 'rx="1"')).join('');
const FORMES = {
  trottinette,
  citadine: c => carrosserie(c, 23, 14),
  sport: c => rect(-11, -19, 27, 44, '#0f172a47', 'rx="8"') + pneus(15, [-17, 8.5], 10) + peint('M-8.4 -23.2 Q0 -26 8.4 -23.2 L12.8 -15 L13 -10 L11.4 0 L14 9 L13.4 20.6 Q0 23.6 -13.4 20.6 L-14 9 L-11.4 0 L-13 -10 L-12.8 -15 Z', c) + trait('M-4.4 -22.6 L-6 -9 M4.4 -22.6 L6 -9', '#0000004d', 1) + trait('M-8.4 -17.4 l2 4.6 M8.4 -17.4 l-2 4.6', '#0f172a', 1.8)
    + verre('M-9.4 -6.4 Q0 -11.6 9.4 -6.4 L8.4 7.4 Q0 10 -8.4 7.4 Z') + `<path d="M-6.6 -1.6 Q0 -3.6 6.6 -1.6 L6.2 4.4 Q0 5.8 -6.2 4.4 Z" fill="${c}"/><path d="M-6.6 -1.6 Q0 -3.6 6.6 -1.6 L6.2 4.4 Q0 5.8 -6.2 4.4 Z" fill="url(#relief)"/>` + trait('M-5 11 H5 M-5.4 13.2 H5.4 M-5.8 15.4 H5.8', '#0f172a', 1.2) + retros(-7) + rect(-14.4, 18.4, 28.8, 3.4, '#14181f', 'rx="1.4"') + trait('M-9.6 -20.6 L-5.6 -22.4 M9.6 -20.6 L5.6 -22.4', '#fffbe6', 2) + stop(-11.4, 21.8, 6, 1.6) + stop(5.4, 21.8, 6, 1.6),
  cabriolet: c => carrosserie(c, 23, 14, false) + `<path d="M-10.6 -4 Q0 -7 10.6 -4 L10.6 13.6 Q0 16.4 -10.6 13.6 Z" fill="#3b2314" stroke="#0f172a80" stroke-width=".8"/>` + verre('M-11 -8.6 Q0 -13 11 -8.6 L10.4 -5 Q0 -8 -10.4 -5 Z') + [-8.8, 1.4].map(x => bloque(x, 1, 7.4, 8.4, 2, '#e2b98c') + bloque(x + 1, 8, 5.4, 3, 1.3, '#c99a68')).join('') + '<circle cx="-5" cy="-1.4" r="2.8" fill="none" stroke="#0b1220" stroke-width="1.4"/>' + trait('M-9.6 14.4 Q0 17 9.6 14.4', '#1f2937', 2),
  pickup: c => boite(14, 23, c) + verre('M-11.4 -10.4 Q0 -14 11.4 -10.4 L10.4 -5.4 Q0 -7.6 -10.4 -5.4 Z') + fenetre(-10, .4, 20, 2.4, 1) + retros(-10) + rect(-11.4, 4.6, 22.8, 15.6, '#1f2937', 'rx="1.4" stroke="#0f172a" stroke-width=".8"') + trait('M-8 6 V19 M-4 6 V19 M0 6 V19 M4 6 V19 M8 6 V19', '#4b5563', 1.2) + trait('M-6 -20 L-7 -12 M6 -20 L7 -12', '#0000003d', 1) + feux(14, 23),
  van: c => boite(14, 23, c, 5.5) + verre('M-11.6 -13.4 Q0 -16.6 11.6 -13.4 L11 -19 Q0 -21.8 -11 -19 Z') + rect(-10.4, -9.4, 20.8, 27, '#ffffff21', 'rx="2.4"') + trait('M-7 -6 V14 M0 -6 V14 M7 -6 V14', '#0000001f', 1.2) + fenetre(-14, -9, 2, 9, .8) + fenetre(12, -9, 2, 9, .8) + retros(-17) + feux(14, 23),
  // Un renne devant, la caisse à la couleur choisie, le conducteur et les cadeaux.
  traineau: c => rect(-10, -5, 26, 31, '#0f172a47', 'rx="6"') + ['#8a5a00', '#ffd45c'].map((k, i) => trait('M-14.4 22 V-2 Q-14.4 -9 -8.6 -9 M14.4 22 V-2 Q14.4 -9 8.6 -9 M-14.4 3 H-12 M14.4 3 H12 M-14.4 16 H-12 M14.4 16 H12', k, i ? 1.8 : 3.2)).join('') + trait('M-6 -6 L-3.6 -17 M6 -6 L3.6 -17', '#5b3a1e', 1.2)
    + trait('M-1.8 -22 L-7 -25.4 M-4.8 -24 L-7.4 -21 M1.8 -22 L7 -25.4 M4.8 -24 L7.4 -21', '#4a2e17', 1.5) + '<g stroke="#0f172a99" stroke-width=".8"><ellipse cy="-14.4" rx="4.6" ry="6.8" fill="#9a6236"/><ellipse cy="-22.2" rx="2.9" ry="3.8" fill="#a86d3e"/></g>' + trait('M-4 -16.4 H4', '#d21f2b', 1.6) + disque(0, -8.4, 1.6, '#fff') + disque(0, -25.6, 1.5, '#ff2d2d')
    + peint('M-8.6 -5.4 Q0 -8.6 8.6 -5.4 Q12.6 -3.4 12.6 1.6 V18 Q12.6 23.4 7.8 23.4 H-7.8 Q-12.6 23.4 -12.6 18 V1.6 Q-12.6 -3.4 -8.6 -5.4 Z', c) + trait('M-8 -3.4 Q0 -6.4 8 -3.4 Q10.6 -2 10.6 2 V17.6 Q10.6 21.4 7 21.4 H-7 Q-10.6 21.4 -10.6 17.6 V2 Q-10.6 -2 -8 -3.4', '#ffd45c', 1) + rect(-8.6, -1, 17.2, 11, '#3b2314', 'rx="3"')
    + '<ellipse cy="5" rx="7.6" ry="4.4" fill="#d21f2b" stroke="#0f172a99" stroke-width=".8"/><circle cy="4.4" r="4.3" fill="#fff"/><circle cy="4.4" r="3.2" fill="#e5262b"/>' + disque(2.6, 7.6, 1.6, '#fff') + bloque(-8.6, 12, 8, 7.8, 1, '#22b455') + trait('M-4.6 12 V19.8 M-8.6 15.9 H-.6', '#fff', 1.3) + bloque(.6, 11.6, 8, 8.4, 1, '#ffcf1f') + trait('M4.6 11.6 V20 M.6 15.8 H8.6', '#d21f2b', 1.3),
  camion: c => rect(-12, -19, 28, 45, '#0f172a47', 'rx="3"') + pneus(14.7, [-20, 1, 11]) + bloque(-14, -8, 28, 31, 1.8, '#e8edf3') + trait('M-14 -.4 H14 M-14 7.2 H14 M-14 14.8 H14', '#94a3b8', .9) + rect(-9, -11, 18, 4, '#334155') + bloque(-13, -23, 26, 13.4, 3.4, c) + verre('M-11 -16.6 Q0 -18.8 11 -16.6 L10.4 -20.4 Q0 -22.4 -10.4 -20.4 Z') + retros(-19) + grille(-4, -14.6, 8, 4) + phare(-11.5, -23.4, 5, 2.2) + phare(6.5, -23.4, 5, 2.2) + stop(-11.5, 20.8, 5, 2) + stop(6.5, 20.8, 5, 2),
  bus: c => boite(14, 23, c, 3.6) + verre('M-12 -16.4 Q0 -18 12 -16.4 L11.6 -21 Q0 -22.4 -11.6 -21 Z') + fenetre(-14, -13, 1.9, 32, .7) + fenetre(12.1, -13, 1.9, 32, .7) + rect(-9.6, -13, 19.2, 32, '#ffffff24', 'rx="2"') + grille(-7, -11, 14, 7) + grille(-7, 11, 14, 6) + retros(-21) + feux(14, 23),
  moto: c => rect(-4, -17, 11, 36, '#0f172a33', 'rx="5"') + roue(-22, 14, 5) + roue(9, 13, 5.6) + trait('M4.6 7 V17', '#cbd5e1', 2.6) + trait('M-6 9 L-6.4 2 M6 9 L6.4 2', '#111827', 4) + peint('M-3.4 -15.6 Q0 -18.4 3.4 -15.6 L5.8 -9 L4.8 0 L3.6 11 Q0 17.4 -3.6 11 L-4.8 0 L-5.8 -9 Z', c) + verre('M-3 -13.4 Q0 -16.4 3 -13.4 L2.2 -10.4 Q0 -11.6 -2.2 -10.4 Z') + trait('M-10.4 -9.6 Q0 -12.6 10.4 -9.6', '#1f2937', 2) + trait('M-10.6 -9.6 l-1.6 -2.6 M10.6 -9.6 l1.6 -2.6', '#1f2937', 1.4) + phare(-1.8, -17.6, 3.6, 2) + stop(-2, 15, 4, 1.6)
    + pilote(4.4, '#293241', casqueHaut(2, 5.6, '#fff'), -9.6, 8.2),
  scooter: c => rect(-5, -14, 14, 34, '#0f172a33', 'rx="5"') + roue(-20.5, 9, 4.4) + roue(12, 9, 4.8) + peint('M-3.6 -15.6 Q0 -18 3.6 -15.6 L7.6 -10.6 L6.4 -6.4 H-6.4 L-7.6 -10.6 Z', c) + rect(-5, -6.6, 10, 8, '#374151', 'rx="1.4"') + bloque(-6.4, 0, 12.8, 17, 4.6, c) + trait('M-10 -11.6 Q0 -13.6 10 -11.6', '#1f2937', 2) + trait('M-9.6 -12 l-1.4 -2.6 M9.6 -12 l1.4 -2.6', '#1f2937', 1.3) + phare(-2, -17, 4, 2) + stop(-2.4, 15.4, 4.8, 1.6)
    + pilote(5, '#64748b', casqueHaut(2.8, 5.3, '#fbbf24', '#0b1220'), -11.4, 7.8)
};
const BANDES = '<path d="M-5.5 -22 V22 M5.5 -22 V22" stroke="#fff" stroke-width="2.6" opacity=".9"/>';
const TAGS = { // dessinés dans un carré de 12, posé sur le capot
  aucun: '', etoile: '<path d="M0 -6 L1.8 -2 L6 -1.6 L2.8 1.2 L3.8 5.4 L0 3.2 L-3.8 5.4 L-2.8 1.2 L-6 -1.6 L-1.8 -2 Z" fill="#ffe14d" stroke="#0f172a" stroke-width=".8"/>',
  coeur: '<path d="M0 5.4 C-8 -.5 -5.2 -6 -2 -5 Q-.5 -4.6 0 -3 Q.5 -4.6 2 -5 C5.2 -6 8 -.5 0 5.4 Z" fill="#ff3b6b" stroke="#fff" stroke-width="1.1"/>',
  eclair: '<path d="M1.5 -6.5 L-4.5 1 H-.6 L-2 6.5 L4.5 -1.5 H.6 Z" fill="#ffe14d" stroke="#0f172a" stroke-width=".9"/>',
  damier: `<g stroke="#0f172a" stroke-width=".5">${[0, 1, 2, 3].flatMap(i => [0, 1, 2].map(j => rect(-7 + i * 3.5, -5 + j * 3.4, 3.5, 3.4, (i + j) % 2 ? '#fff' : '#111827'))).join('')}</g>`,
  flammes: '<path d="M-8 -6 H8 V-1 L6 5 L4 0 L1.8 7 L0 1 L-2 7 L-4 0 L-6 5 L-8 -1 Z" fill="#ff7a18"/><path d="M-6 -6 H6 L4 -1 L2 3 L0 -2 L-2 3 L-4 -1 Z" fill="#ffe14d"/>',
  graffiti: '<text y="4.4" font-size="11.5" font-weight="800" font-style="italic" text-anchor="middle" fill="#7cff6b" stroke="#0f172a" stroke-width="2.4" paint-order="stroke" transform="rotate(-10)">GO!</text>',
  // Dix de plus (24/12/2026)
  sourire: `<circle r="5.8" fill="#ffd92e" stroke="#0f172a" stroke-width=".9"/>${disque(-2, -1.6, 1, '#0f172a')}${disque(2, -1.6, 1, '#0f172a')}<path d="M-3.2 1.2 Q0 5.2 3.2 1.2" fill="none" stroke="#0f172a" stroke-width="1.2" stroke-linecap="round"/>`,
  fleur: `<g stroke="#0f172a" stroke-width=".6">${[0, 1, 2, 3, 4].map(i => `<ellipse cy="-3.8" rx="2.3" ry="2.7" fill="#fff" transform="rotate(${i * 72})"/>`).join('')}<circle r="2" fill="#ffb01f"/></g>`,
  patte: `<g fill="#fff" stroke="#0f172a" stroke-width=".6"><path d="M0 -.8 C2.6 -.8 4.6 2 4.2 4 C3.8 5.8 1.6 4.8 0 4.8 C-1.6 4.8 -3.8 5.8 -4.2 4 C-4.6 2 -2.6 -.8 0 -.8 Z"/><ellipse cx="-4.6" cy="-1.4" rx="1.4" ry="1.9"/><ellipse cx="-1.8" cy="-4.2" rx="1.5" ry="2"/><ellipse cx="1.8" cy="-4.2" rx="1.5" ry="2"/><ellipse cx="4.6" cy="-1.4" rx="1.4" ry="1.9"/></g>`,
  musique: '<g stroke="#fff" stroke-width="2.2" paint-order="stroke"><path d="M-3.4 4 V-4.4 L4.4 -6 V2.6 H3 V-2.8 L-2 -1.8 V4 Z" fill="#0f172a"/><ellipse cx="-4" cy="4" rx="2.2" ry="1.7" fill="#0f172a"/><ellipse cx="2.6" cy="2.6" rx="2.2" ry="1.7" fill="#0f172a"/></g>',
  numero: '<circle r="6" fill="#fff" stroke="#0f172a" stroke-width=".9"/><path d="M-2.8 -3.4 H2.8 L-.8 4.2" fill="none" stroke="#0f172a" stroke-width="2"/>',
  flocon: `<g stroke-linecap="round" fill="none">${[['#0f172a', 2.6], ['#d6f3ff', 1.3]].map(([c, e]) => `<g stroke="${c}" stroke-width="${e}">${[0, 60, 120].map(a => `<path d="M0 -5.6 V5.6 M-1.8 -5 L0 -3.2 L1.8 -5 M-1.8 5 L0 3.2 L1.8 5" transform="rotate(${a})"/>`).join('')}</g>`).join('')}</g>`,
  fantome: `<path d="M-4.8 5.6 V-1 C-4.8 -7.6 4.8 -7.6 4.8 -1 V5.6 L3.2 4 L1.6 5.6 L0 4 L-1.6 5.6 L-3.2 4 Z" fill="#fff" stroke="#0f172a" stroke-width=".9" stroke-linejoin="round"/>${disque(-1.8, -1.6, 1.1, '#0f172a')}${disque(1.8, -1.6, 1.1, '#0f172a')}`,
  crane: `<path d="M-2.6 5.4 V3.2 C-7.6 1 -6 -6 0 -6 C6 -6 7.6 1 2.6 3.2 V5.4 Z" fill="#fff" stroke="#0f172a" stroke-width=".9" stroke-linejoin="round"/>${disque(-2.2, -.8, 1.5, '#0f172a')}${disque(2.2, -.8, 1.5, '#0f172a')}<path d="M0 1 L-.8 2.4 H.8 Z M-.9 3.6 V5.2 M.9 3.6 V5.2" fill="#0f172a" stroke="#0f172a" stroke-width=".6"/>`,
  diamant: '<g stroke="#0f172a" stroke-width=".8" stroke-linejoin="round"><path d="M-3.6 -4.8 H3.6 L6.4 -1.4 L0 5.8 L-6.4 -1.4 Z" fill="#5fe0ff"/><path d="M-6.4 -1.4 H6.4 M-2.4 -1.4 L0 5.8 L2.4 -1.4 L0 -4.8 Z" fill="#d6f7ff" stroke-width=".5"/></g>',
  couronne: `<path d="M-6 4.6 L-6.4 -3.4 L-3 -.2 L0 -5.4 L3 -.2 L6.4 -3.4 L6 4.6 Z" fill="#ffd92e" stroke="#0f172a" stroke-width=".9" stroke-linejoin="round"/>${disque(-3, 2.4, .9, '#e30b17')}${disque(0, 2.4, .9, '#2f7df6')}${disque(3, 2.4, .9, '#e30b17')}`,
  // Dix de plus, le même jour
  soleil: `<g stroke="#0f172a" stroke-width=".6">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M-1.5 -3.6 L0 -6.4 L1.5 -3.6 Z" fill="#ff9d1c" transform="rotate(${a})"/>`).join('')}<circle r="3.7" fill="#ffd92e"/></g>`,
  lune: `<path d="M2.6 -5.8 A6 6 0 1 0 5.6 3 A5 5 0 0 1 2.6 -5.8 Z" fill="#ffeeb0" stroke="#0f172a" stroke-width=".9" stroke-linejoin="round"/><path d="M3.8 -3 L4.4 -1.4 L6 -.8 L4.4 -.2 L3.8 1.4 L3.2 -.2 L1.6 -.8 L3.2 -1.4 Z" fill="#fff" stroke="#0f172a" stroke-width=".4"/>`,
  trefle: `<g stroke="#fff" stroke-width="1.8" paint-order="stroke"><path d="M0 1 Q.4 4 2.4 6" fill="none" stroke="#fff" stroke-width="2.8"/><path d="M0 1 Q.4 4 2.4 6" fill="none" stroke="#0b6b2c" stroke-width="1.4"/>${[0, 90, 180, 270].map(a => `<path d="M0 0 C-5.4 -2.4 -3 -6.4 0 -4.4 C3 -6.4 5.4 -2.4 0 0 Z" fill="#12a045" transform="rotate(${a + 45})"/>`).join('')}</g>`,
  cible: disque(0, 0, 6.2, '#0f172a') + [[5.7, '#fff'], [4.3, '#e30b17'], [2.9, '#fff'], [1.5, '#e30b17']].map(([r, c]) => disque(0, 0, r, c)).join(''),
  de: `<g transform="rotate(12)"><rect x="-5" y="-5" width="10" height="10" rx="2.2" fill="#fff" stroke="#0f172a" stroke-width=".9"/>${[[-2.5, -2.5], [2.5, -2.5], [0, 0], [-2.5, 2.5], [2.5, 2.5]].map(([x, y]) => disque(x, y, 1.05, '#0f172a')).join('')}</g>`,
  pizza: `<path d="M-6 -4.2 Q0 -7.4 6 -4.2 L0 6.4 Z" fill="#ffc93c" stroke="#0f172a" stroke-width=".9" stroke-linejoin="round"/><path d="M-6 -4.2 Q0 -7.4 6 -4.2" fill="none" stroke="#b8652a" stroke-width="2" stroke-linecap="round"/>${disque(-1.9, -1.6, 1.3, '#d62828')}${disque(2, -2, 1.3, '#d62828')}${disque(0, 2, 1.2, '#d62828')}`,
  champignon: `<g stroke="#0f172a" stroke-width=".9" stroke-linejoin="round"><path d="M-3 0 H3 L3.4 4.4 Q0 6.6 -3.4 4.4 Z" fill="#fff1d6"/><path d="M-6.2 1 C-6.6 -8 6.6 -8 6.2 1 Q0 3 -6.2 1 Z" fill="#e02424"/></g>${disque(0, -3.4, 1.6, '#fff')}${disque(-3.8, -.9, 1.1, '#fff')}${disque(3.8, -.9, 1.1, '#fff')}`,
  manette: `<path d="M-3.6 -3.4 H3.6 C6.4 -3.4 7.4 4.6 5 4.8 C3.6 4.9 3 2.4 1.8 2.4 H-1.8 C-3 2.4 -3.6 4.9 -5 4.8 C-7.4 4.6 -6.4 -3.4 -3.6 -3.4 Z" fill="#273248" stroke="#fff" stroke-width=".9"/><path d="M-4.6 -.6 H-1.8 M-3.2 -2 V.8" stroke="#fff" stroke-width="1.1"/>${disque(2.3, -1.4, .85, '#ff3b6b')}${disque(4, 0, .85, '#5fe0ff')}${disque(2.5, .7, .7, '#ffe14d')}`,
  planete: `<g stroke="#0f172a" stroke-width=".7"><circle r="4.3" fill="#ff8a3d"/><path d="M-4 -1.4 Q0 .2 4 -1.4 M-3.7 1.8 Q0 3.4 3.7 1.8" fill="none" stroke="#c2410c"/><path d="M-3.9 1.3 C-9 4.4 -5.4 5 0 2 C5.6 -1 8.6 -5.2 3.9 -1.9" fill="none" stroke="#0f172a" stroke-width="2.2"/><path d="M-3.9 1.3 C-9 4.4 -5.4 5 0 2 C5.6 -1 8.6 -5.2 3.9 -1.9" fill="none" stroke="#ffe9a8" stroke-width="1.2"/></g>`,
  fusee: `<g stroke="#0f172a" stroke-width=".8" stroke-linejoin="round" transform="rotate(24)"><path d="M-1.6 3.4 L0 7 L1.6 3.4 Z" fill="#ffb01f"/><path d="M-2.6 0 L-5 3.8 L-2 3.4 Z M2.6 0 L5 3.8 L2 3.4 Z" fill="#e02424"/><path d="M0 -7 C3.6 -4 3.4 .6 2.2 3.6 H-2.2 C-3.4 .6 -3.6 -4 0 -7 Z" fill="#fff"/><path d="M0 -7 C1.4 -5.8 2.2 -4.6 2.6 -3.4 H-2.6 C-2.2 -4.6 -1.4 -5.8 0 -7 Z" fill="#e02424"/><circle cy="-.6" r="1.4" fill="#5fe0ff"/></g>`
};
const CLIGNOS = {
  rond: () => disque(0, 0, 3.4, '#ff9d00'), double: () => disque(0, -2.4, 2.6, '#ff9d00') + disque(0, 3, 2.6, '#ff9d00'),
  fleche: c => `<path d="M${-3.5 * c} -4.6 L${4.6 * c} 0 L${-3.5 * c} 4.6 Z" fill="#ff9d00" stroke="#0f172a" stroke-width=".8"/>`,
  etoile: () => '<path d="M0 -5 L1.5 -1.6 L5 -1.3 L2.3 1 L3.2 4.5 L0 2.6 L-3.2 4.5 L-2.3 1 L-5 -1.3 L-1.5 -1.6 Z" fill="#ff9d00" stroke="#0f172a" stroke-width=".7"/>',
  defilant: () => [0, 1, 2].map(i => `<rect class="defile" style="animation-delay:${i * .12}s" x="-2" y="${-6 + i * 4.2}" width="4" height="3.4" rx="1" fill="#ff9d00"/>`).join(''),
  barre: () => '<rect x="-1.8" y="-6" width="3.6" height="12" rx="1.8" fill="#ff9d00" stroke="#0f172a" stroke-width=".7"/>',
  losange: () => '<path d="M0 -5.4 L4 0 L0 5.4 L-4 0 Z" fill="#ff9d00" stroke="#0f172a" stroke-width=".7"/>',
  coeur: () => '<path d="M0 4.8 C-7 -.4 -4.6 -5.4 -1.8 -4.5 Q-.4 -4 0 -2.7 Q.4 -4 1.8 -4.5 C4.6 -5.4 7 -.4 0 4.8 Z" fill="#ff9d00" stroke="#0f172a" stroke-width=".7"/>',
  eclair: () => '<path d="M1.4 -6 L-4 .9 H-.6 L-1.8 6 L4 -1.4 H.6 Z" fill="#ff9d00" stroke="#0f172a" stroke-width=".7"/>',
  chevron: c => [0, 1].map(i => `<path class="defile" style="animation-delay:${i * .2}s" d="M${(-4 + i * 4) * c} -4.6 l${4 * c} 4.6 l${-4 * c} 4.6" fill="none" stroke="#ff9d00" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`).join(''),
  vague: () => [[-5, 1.7], [-1.6, 2.3], [2.8, 2.9]].map(([y, r], i) => `<circle class="defile" style="animation-delay:${i * .14}s" cy="${y}" r="${r}" fill="#ff9d00"/>`).join('')
};
const lumieres = (forme, cote, L, l, avant = 3 - L) => [avant, L - 3].map(y => `<g transform="translate(${cote * (l - 1)} ${y})">${CLIGNOS[forme](cote)}</g>`).join('');
const FIN = { moto: 7, scooter: 8, trottinette: 7 }; // demi-largeur des deux-roues
function habit(t) {
  const fin = t.forme in FIN;
  return FORMES[t.forme](t.couleur) + (t.tag === 'bandes' ? fin ? BANDES.replace(/5\.5/g, '2.5').replace(/22/g, '12') : t.forme === 'traineau' ? BANDES.replace(/-22/g, '-5') : BANDES : TAGS[t.tag] && `<g transform="translate(0 ${fin ? 13 : ['camion', 'traineau'].includes(t.forme) ? 17 : -16}) scale(${fin ? .8 : 1})">${TAGS[t.tag]}</g>`);
}
// Véhicule du garage, seul ; `cote` : côté du clignotant allumé (-1, 1), 0 sinon.
const tenue = (t, cote = 0) => habit(t) + (cote ? `<g class="cligno">${lumieres(t.cligno, cote, t.forme in FIN ? 19 : 23, FIN[t.forme] || 14, t.forme === 'traineau' ? -4 : undefined)}</g>` : '');

// Personnages vus de face : adulte, enfant avec cartable, mamie avec sa canne. Les pieds sont au point (0, 0).
const LOOKS = [
  { peau: '#f2c49b', poil: '#3b2417', haut: '#ea580c', bas: '#1e3a8a', ech: 1.2 },
  { peau: '#8d5a3b', poil: '#111827', haut: '#db2777', bas: '#334155', ech: 1.02, sac: '#facc15' },
  { peau: '#f6d3b3', poil: '#e5e7eb', haut: '#7c3aed', bas: '#475569', ech: 1.1, chignon: true, canne: true }
];
function personnage(k) {
  const jambe = (cls, x) => `<g class="${cls}"><path d="M${x - 2.6} 5 H${x + 2.6} L${x + 2} 17 H${x - 2} Z" fill="${k.bas}"/><path d="M${x - 2.2} 16 H${x + 2.2} L${x + 2.8} 18.8 Q${x} 19.8 ${x - 2.8} 18.8 Z" fill="#1f2937"/></g>`;
  const bras = (cls, x) => `<g class="arm ${cls}"><rect x="${x - 1.9}" y="-6" width="3.8" height="11" rx="1.9" fill="${k.haut}"/><circle cx="${x}" cy="5.8" r="1.7" fill="${k.peau}"/></g>`;
  return `<g transform="scale(${k.ech}) translate(0 -15)" stroke="#0f172a" stroke-width=".8"><ellipse cy="18.6" rx="9" ry="2.4" fill="#0004" stroke="none"/>
    ${jambe('leg l1', -2.9)}${jambe('leg l2', 2.9)}${k.sac ? `<rect x="-8.4" y="-7" width="16.8" height="14" rx="3.6" fill="${k.sac}"/>` : ''}
    ${bras('a1', -7.4)}${bras('a2', 7.4)}${k.canne ? '<path d="M9 18 V6 Q9 3 12 4" stroke="#78350f" stroke-width="1.8" fill="none"/>' : ''}
    <path d="M-2.2 -9 H2.2 V-6 H-2.2 Z" fill="${k.peau}" stroke="none"/><path d="M-6.6 -5 Q-5.6 -8 -2.4 -8 Q0 -6 2.4 -8 Q5.6 -8 6.6 -5 L5.6 8 Q0 9.4 -5.6 8 Z" fill="${k.haut}"/><path d="M-6.6 -5 Q-5.6 -8 -2.4 -8 Q0 -6 2.4 -8 Q5.6 -8 6.6 -5 L5.6 8 Q0 9.4 -5.6 8 Z" fill="url(#volume)" stroke="none"/><path d="M0 -6.8 V8" stroke="#0000003d" fill="none"/>
    ${k.chignon ? `<circle cy="-21.4" r="2.9" fill="${k.poil}"/>` : ''}<ellipse cy="-13.4" rx="4.9" ry="5.7" fill="${k.peau}"/><ellipse cy="-13.4" rx="4.9" ry="5.7" fill="url(#peau)" stroke="none"/>
    <path d="M-5.2 -12.4 Q-6.4 -20 0 -20 Q6.4 -20 5.2 -12.4 Q4.4 -16 2.2 -16.6 Q-2 -15.4 -4 -16.4 Q-4.8 -14.6 -5.2 -12.4 Z" fill="${k.poil}"/><g fill="#0f172a" stroke="none"><circle cx="-1.8" cy="-13" r=".75"/><circle cx="1.8" cy="-13" r=".75"/></g><path d="M-1.5 -10.2 Q0 -9.2 1.5 -10.2" fill="none" stroke="#7c2d12" stroke-width=".8"/></g>`;
}
const coche = (x, y) => `<g class="ok" transform="translate(${x} ${y})"><circle r="8.5" fill="#16a34a" stroke="#fff" stroke-width="1.5"/>${trait('M-4 0 l3 3 5 -6', '#fff', 2.4)}</g>`;

// Infractions : tête nue à la place du casque de la moto ; second passager sur la trottinette.
const CHEVEUX = disque(0, 2, 6.6, '#5b3420') + `<path d="M-4 -1 Q0 -4 4 -1 M-4.6 3 Q0 0 4.6 3" fill="none" stroke="#8a5a34" stroke-width="1.5"/>` + disque(-6.4, 2, 1.7, '#f2c49b') + disque(6.4, 2, 1.7, '#f2c49b');
const PASSAGER = `<g transform="translate(0 12)">${peint('M-7 -1 Q-6.4 -4.6 0 -4.8 Q6.4 -4.6 7 -1 Q6.4 5.4 0 6.4 Q-6.4 5.4 -7 -1 Z', '#e0407b')}${casqueHaut(1, 4.6, '#5b3420', '#8a5a34')}</g>`;
const PHARE = '<defs><linearGradient id="phare" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe98a" stop-opacity="0"/><stop offset=".25" stop-color="#ffe98a" stop-opacity=".5"/><stop offset="1" stop-color="#ffe98a" stop-opacity="0"/></linearGradient></defs>';
function vehicule(s, v) {
  if (v.type === 'pieton') {
    const look = LOOKS[Math.floor(graine(s.id)() * LOOKS.length)];
    return `<g class="veh ped" data-id="${v.id}"><rect x="-24" y="-44" width="48" height="56" fill="transparent"/>${personnage(look)}${coche(17, -32)}</g>`;
  }
  const [L, l] = GABARIT[v.type], virage = v.from in SENS && v.to in SENS && s.map !== 'rondpoint' ? (SENS[v.to] - SENS[v.from] + 4) % 4 : 2;
  const cote = v.sansCligno ? 0 : v.cote ? v.cote : v.from === 'arret' || v.from === 'bretelle' || virage === 3 ? -1 : virage === 1 ? 1 : 0;
  const clignotant = v.detresse ? `<g class="cligno">${[-1, 1].flatMap(k => [-L + 3, L - 3].map(y => disque(k * (l - 1), y, 3.6, '#ff9d00'))).join('')}</g>` : cote && v.tenue ? '' : cote ? `<g class="cligno">${[-L + 3, L - 3].map(y => disque(cote * (l - 1), y, 3.4, '#ff9d00')).join('')}</g>` : '';
  const fleche = v.type === 'voiture' && !(v.tenue?.forme in FIN) ? `<g transform="translate(0 5)">${trait(FLECHE[virage], '#0f172a66', 5.4)}${trait(FLECHE[virage], '#fff', 3)}</g>` : '';
  const zone = v.type === 'velo' ? [-13, -26, 44, 52] : v.type === 'trottinette' ? [-24, -26, 48, 52] : [-23, -L - 4, 46, 2 * L + 8];
  // Les faisceaux commencent après la ligne d'arrêt (9 devant le véhicule), pour ne pas la ternir.
  const phares = v.eteint ? '' : s.env === 'nuit' || ENV[s.env].sombre ? `<path d="M${7 - l} ${-L - 12} L${-l - 7} ${-L - 48} H${l + 7} L${l - 7} ${-L - 12} Z" fill="url(#phare)" pointer-events="none"/>` : '';
  return `<g class="veh" data-id="${v.id}">${rect(...zone, 'transparent')}${phares}${v.tenue ? tenue(v.tenue, cote) : CORPS[v.type](v)}${v.teteNue ? CHEVEUX : v.passager ? PASSAGER : ''}${fleche}${clignotant}${coche(0, -L + 2)}</g>`;
}

const tf = p => `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) rotate(${p[2].toFixed(1)}deg)`;

// Dessine la situation et rend les éléments des véhicules, par identifiant.
function dessiner(svg, s) {
  let e = ENV[s.env]; if (s.teinte) e = { ...e, sol: teinter(e.sol, s.teinte), bord: teinter(e.bord, s.teinte) };
  if (s.noel && !e.nom) e = { ...e, sol: neiger(e.sol, .8, s.env === 'nuit'), bord: neiger(e.bord, .45, s.env === 'nuit') };
  const d = decor(s, e);
  svg.innerHTML = rect(PRES, PRES, 800, 800, e.sol) + d.fond + routes(s, e) + d.dessus + panneaux(s) + (s.env === 'nuit' || e.sombre ? PHARE : '') + `<g id="layer">${s.v.map(v => vehicule(s, v)).join('')}</g>`;
  const els = {};
  for (const v of s.v) { els[v.id] = svg.querySelector(`#layer [data-id="${v.id}"]`); els[v.id].style.transform = tf(chemin(s, v)[0]); }
  return els;
}

root.Dessin = { dessiner, dehors, trace, trait, disque, noel, monde, nomMonde: score => { const m = monde(score); return m ? ENV[m.env].nom : ''; }, auto: nom => CORPS.voiture({ nom }), corps: (type, v) => CORPS[type](v), panneau: type => PANNEAUX[type] ? PANNEAUX[type]() : feuTricolore(type), personne: i => personnage(LOOKS[i]), arbre, sapin, maison, immeuble, TOITS, IMMEUBLES, graine, peint, bloque, casqueHaut, tenue, chemin, chemins, trajet, position, touche, tf, ligneY, GABARIT, LIGNES, rot, BRAS };
if (typeof module !== 'undefined') module.exports = root.Dessin;
})(typeof window !== 'undefined' ? window : globalThis);
