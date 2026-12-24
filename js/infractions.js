/* « Trouve l'infraction » (24/12/2026) : une scène tourne en boucle, un seul conducteur est en tort.
   Deux familles : FAITES, dessinées ici, chacune avec son article ; et les situations du jeu à deux véhicules, où celui qui devait attendre part quand même.
   Toutes restent à faire valider par un moniteur diplômé. Écran, film et réponses : modes.js. */
(function (root) {
const D = root.Dessin || require('./dessin.js'), { trace, rot, BRAS } = D;
// Un véhicule qui roule : ses points, sa vitesse constante (unités par ms). À l'arrêt : `gare`.
const roule = (id, nom, pts, vit = 0.1, plus = {}) => ({ id, nom, type: 'voiture', pts: trace(...pts[0], ...pts.slice(1)), vit, ...plus });
const gare = (id, nom, pose, plus = {}) => ({ id, nom, type: 'voiture', pose, ...plus });
const attend = (id, nom, bras, plus) => gare(id, nom, [...rot([220, 292], BRAS[bras]), BRAS[bras]], plus); // arrêté à sa ligne
const engin = (forme, couleur) => ({ tenue: { forme, couleur, tag: 'aucun', cligno: 'rond' } });
const feuxNS = { S: 'vert', N: 'vert', E: 'rouge', W: 'rouge' }, cedez4 = { N: 'cedez', E: 'cedez', S: 'cedez', W: 'cedez' };

// `ms` : durée du film avant l'arrêt sur image. `order` : le fautif, seul.
const FAITES = [
  { id: 'i-ligne', tag: 'Ligne continue', map: 'route', axe: 'continue', env: 'campagne', signs: {}, order: ['B'], ms: 2300, src: 'R412-19',
    v: [roule('A', 'bleue', [[220, 300], [220, -200]], 0.05), roule('B', 'jaune', [[220, 410], [220, 380], [220, 330, 180, 340, 180, 290], [180, -200]], 0.1), roule('C', 'verte', [[180, -130], [180, 600]], 0.05)],
    bref: 'Ligne continue : on ne la franchit pas.', expl: 'La jaune double en franchissant la ligne continue. C’est interdit, même si la voie d’en face semble libre.' },
  { id: 'i-double', tag: 'Interdiction de dépasser', map: 'route', env: 'montagne', signs: {}, poses: [['doublerInterdit', 272, 330]], order: ['B'], ms: 2300, src: 'Panneau B3',
    v: [roule('A', 'bleue', [[220, 260], [220, -200]], 0.05), roule('B', 'jaune', [[220, 390], [220, 360], [220, 310, 180, 320, 180, 270], [180, -200]], 0.1), roule('C', 'verte', [[220, 500], [220, -200]], 0.05)],
    bref: 'Ce panneau interdit de doubler.', expl: 'Deux voitures côte à côte, celle de gauche en rouge : dépassement interdit. La jaune double quand même la bleue.' },
  { id: 'i-sens', tag: 'Sens interdit', map: 'croix', env: 'ville', signs: feuxNS, poses: [['sensInterdit', 268, 128]], order: ['B'], ms: 2300, src: 'Panneau B1 et R412-28',
    v: [roule('B', 'jaune', [[220, 330], [220, -200]], 0.1), roule('A', 'bleue', [[180, -80], [180, 600]], 0.03), attend('C', 'verte', 'W'), attend('D', 'violette', 'E')],
    bref: 'Rond rouge, barre blanche : sens interdit.', expl: 'La jaune a le feu vert, mais la rue d’en face est en sens interdit : elle ne peut pas y entrer. Elle devait tourner.' },
  { id: 'i-tourne', tag: 'Interdiction de tourner', map: 'croix', env: 'grandeville', signs: feuxNS, poses: [['gaucheInterdite', 302, 287]], order: ['B'], ms: 2400, src: 'Panneau B2a',
    v: [roule('B', 'jaune', [[220, 350], [220, 240], [220, 207, 193, 180, 160, 180], [-200, 180]], 0.08, { from: 'S', to: 'W' }), gare('A', 'bleue', [180, 60, 180]), attend('C', 'verte', 'W'), attend('D', 'violette', 'E')],
    bref: 'Flèche barrée : on ne tourne pas à gauche.', expl: 'Le panneau à flèche barrée interdit de tourner à gauche au prochain carrefour. La jaune tourne quand même.' },
  { id: 'i-gauche', tag: 'Rouler à droite', map: 'route', env: 'ville', signs: {}, order: ['B'], ms: 2400, src: 'R412-9',
    v: [roule('A', 'bleue', [[220, 460], [220, -200]], 0.055), roule('B', 'jaune', [[180, 430], [180, -200]], 0.085), roule('C', 'verte', [[180, -60], [180, 600]], 0.055)],
    bref: 'On roule à droite, sauf pour doubler.', expl: 'La jaune roule sur la partie gauche de la chaussée, face à la verte. En marche normale, on reste près du bord droit.' },
  { id: 'i-anneau', tag: 'Sens giratoire', map: 'rondpoint', annonce: 'giratoire', env: 'grandeville', signs: cedez4, order: ['B'], ms: 2000, src: 'R412-28 et R110-2',
    v: [{ id: 'A', nom: 'bleue', type: 'voiture', pts: arc(10, 100), vit: 0.05 }, { id: 'B', nom: 'jaune', type: 'voiture', pts: arc(-30, -170), vit: 0.075 }, gare('C', 'verte', [220, 322, 0])],
    bref: 'Rond-point : on entre par la droite.', expl: 'La jaune tourne à l’envers dans le rond-point. En France, on y entre par la droite et on laisse l’îlot central à sa gauche.' },
  { id: 'i-piste', tag: 'Piste cyclable', map: 'croix', env: 'ville', signs: feuxNS, piste: 'S', order: ['B'], ms: 2300, src: 'R417-11',
    v: [roule('A', 'bleue', [[220, 440], [220, -200]], 0.13), gare('B', 'jaune', [251, 330, 0], { detresse: true }), roule('C', 'vélo', [[251, 480], [251, 385]], 0.05, { type: 'velo' }), attend('D', 'verte', 'E')],
    bref: 'La piste cyclable n’est pas un parking.', expl: 'La jaune est arrêtée sur la piste cyclable. Même deux minutes avec les feux de détresse, c’est interdit : le vélo est bloqué.' },
  { id: 'i-passage', tag: 'Passage piéton', map: 'route', env: 'grandeville', signs: { S: 'pieton', N: 'pieton' }, zebra: ['milieu'], order: ['B'], ms: 1900, src: 'R417-11',
    v: [{ id: 'P', nom: 'piéton', type: 'pieton', bras: 'milieu', pose: [254, 200, 0] }, gare('B', 'jaune', [220, 200, 0], { detresse: true }), roule('A', 'bleue', [[180, -20], [180, 128]], 0.08)],
    bref: 'Jamais garé sur un passage piéton.', expl: 'La jaune est arrêtée sur le passage piéton : le piéton ne peut plus traverser et les autres ne le voient pas.' },
  { id: 'i-trottoir', tag: 'Trottoir', map: 'route', env: 'ville', signs: {}, order: ['B'], ms: 2300, src: 'R417-11',
    v: [roule('A', 'bleue', [[220, 470], [220, -200]], 0.13), gare('B', 'jaune', [253, 215, 0]), { id: 'P', nom: 'piéton', type: 'pieton', bras: 'milieu', pts: trace(254, 90, [254, 172]), vit: 0.04 }, roule('C', 'verte', [[180, 20], [180, 600]], 0.1)],
    bref: 'Le trottoir est pour les piétons.', expl: 'La jaune est garée sur le trottoir : le piéton doit descendre sur la route. C’est un stationnement très gênant.' },
  { id: 'i-distance', tag: 'Distances de sécurité', map: 'route', env: 'campagne', signs: {}, order: ['B'], ms: 2300, src: 'R412-12',
    v: [roule('A', 'bleue', [[220, 300], [220, -200]], 0.1), roule('B', 'jaune', [[220, 351], [220, -200]], 0.1), roule('C', 'verte', [[220, 540], [220, -200]], 0.1), roule('D', 'violette', [[180, 0], [180, 600]], 0.1)],
    bref: 'Deux secondes avec celui de devant.', expl: 'La jaune colle la bleue. Il faut garder au moins deux secondes d’écart pour pouvoir s’arrêter si elle freine.' },
  { id: 'i-nuit', tag: 'Feux la nuit', map: 'route', env: 'nuit', signs: {}, order: ['B'], ms: 2400, src: 'R416-4',
    v: [roule('A', 'bleue', [[220, 330], [220, -200]], 0.09), roule('B', 'jaune', [[180, -20], [180, 600]], 0.09, { eteint: true }), roule('C', 'verte', [[220, 520], [220, -200]], 0.09)],
    bref: 'La nuit, on allume ses feux.', expl: 'La jaune roule sans feux dans la nuit : personne ne la voit arriver. La nuit, ou quand on voit mal, les feux sont obligatoires.' },
  { id: 'i-cligno', tag: 'Clignotant', map: 'croix', env: 'automne', signs: feuxNS, order: ['B'], ms: 2300, src: 'R412-10',
    v: [roule('A', 'bleue', [[220, 330], [220, 250], [220, 233, 233, 220, 250, 220], [600, 220]], 0.055, { from: 'S', to: 'E' }), { ...roule('B', 'jaune', [[180, 50], [180, 150], [180, 167, 167, 180, 150, 180], [-200, 180]], 0.062, { from: 'N', to: 'W' }), sansCligno: true }, attend('C', 'verte', 'W')],
    bref: 'Tu tournes ? Tu mets ton clignotant.', expl: 'La jaune tourne sans clignotant. La bleue, elle, prévient les autres. On signale toujours un changement de direction.' },
  { id: 'i-tracteur', tag: 'Autoroute', map: 'insertion', env: 'campagne', signs: {}, order: ['B'], ms: 2400, src: 'R421-2',
    v: [roule('A', 'bleue', [[140, 440], [140, -200]], 0.13), roule('B', 'tracteur', [[180, 230], [180, -200]], 0.03, { type: 'tracteur' }), roule('C', 'verte', [[180, 440], [180, -200]], 0.055)],
    bref: 'Pas de tracteur sur l’autoroute.', expl: 'Le tracteur n’a pas le droit de rouler sur l’autoroute : il est bien trop lent. Piétons, vélos et cyclomoteurs non plus.' },
  { id: 'i-recule', tag: 'Autoroute', map: 'insertion', env: 'montagne', signs: {}, order: ['B'], ms: 2300, src: 'R421-6',
    v: [roule('A', 'bleue', [[140, 380], [140, -200]], 0.12), roule('B', 'jaune', [[180, 70], [180, 195]], 0.055, { recule: true }), roule('C', 'verte', [[180, 470], [180, 290]], 0.08)],
    bref: 'Autoroute : jamais de marche arrière.', expl: 'La jaune recule sur l’autoroute. Sortie ratée ? On continue jusqu’à la suivante : marche arrière et demi-tour sont interdits.' },
  { id: 'i-bloque', tag: 'Carrefour bouché', map: 'croix', env: 'grandeville', signs: { N: 'prio', S: 'prio', E: 'cedez', W: 'cedez' }, order: ['B'], ms: 2300, src: 'R415-2',
    v: [gare('A', 'bleue', [220, 72, 0]), gare('C', 'verte', [220, 124, 0]), roule('B', 'jaune', [[220, 330], [220, 188]], 0.075), attend('D', 'violette', 'E')],
    bref: 'Ça bouche ? On n’entre pas.', expl: 'La jaune s’engage alors que ça n’avance plus devant : elle reste coincée au milieu du carrefour. Même prioritaire, on attend avant.' },
  { id: 'i-casque', tag: 'Casque', map: 'route', env: 'plage', signs: {}, order: ['B'], ms: 2300, src: 'R431-1',
    v: [roule('A', 'moto bleue', [[220, 460], [220, -200]], 0.08, engin('moto', '#2f7df6')), roule('B', 'moto rouge', [[180, -20], [180, 600]], 0.08, { ...engin('moto', '#e5262b'), teteNue: true }), roule('C', 'verte', [[220, 260], [220, -200]], 0.08)],
    bref: 'À moto, casque obligatoire.', expl: 'Le conducteur de la moto rouge roule tête nue. Le casque homologué est obligatoire, même pour un petit trajet.' },
  { id: 'i-duo', tag: 'Trottinette', map: 'croix', env: 'ville', signs: feuxNS, piste: 'S', order: ['B'], ms: 2300, src: 'R412-43-3',
    v: [roule('A', 'bleue', [[220, 230], [220, -200]], 0.07), roule('B', 'trottinette à deux', [[251, 460], [251, -200]], 0.055, { type: 'trottinette', passager: true }), roule('C', 'autre trottinette', [[251, 270], [251, -200]], 0.055, { type: 'trottinette' }), roule('D', 'verte', [[180, 60], [180, 600]], 0.1)],
    bref: 'Trottinette : une seule personne.', expl: 'Ils sont deux sur la même trottinette. Un engin de ce type ne transporte que son conducteur.' },
  { id: 'i-arretbus', tag: 'Arrêt de bus', map: 'route', arret: 'S', env: 'grandeville', signs: {}, order: ['B'], ms: 2300, src: 'R417-10',
    v: [gare('B', 'jaune', [256, 190, 0]), roule('A', 'bus', [[220, 470], [220, 305]], 0.075, { type: 'bus' }), roule('C', 'bleue', [[180, 0], [180, 600]], 0.1)],
    bref: 'L’arrêt de bus reste libre.', expl: 'La jaune est garée à l’arrêt de bus. Le bus ne peut plus s’y ranger : il bloque la route et les passagers montent au milieu.' },
  { id: 'i-file', tag: 'Voie réservée', map: 'croix', env: 'ville', signs: { S: 'rouge', N: 'rouge', E: 'vert', W: 'vert' }, piste: 'S', order: ['B'], ms: 2200, src: 'R412-7',
    v: [attend('A', 'bleue', 'S'), gare('C', 'verte', [220, 346, 0]), roule('B', 'scooter', [[251, 480], [251, 352]], 0.075, engin('scooter', '#e5262b')), gare('D', 'vélo', [251, 287, 0], { type: 'velo' })],
    bref: 'Piste cyclable : pas pour les scooters.', expl: 'Le scooter remonte la file par la piste cyclable. Cette voie est réservée : un véhicule à moteur n’y roule pas.' }
];
// Morceau de l'anneau, de l'angle a à l'angle b (en degrés, sens de circulation croissant).
function arc(a, b) { const n = 30; return Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [200 + 61 * Math.cos(t), 200 - 61 * Math.sin(t)]; }); }

/* ---------- Situations du jeu : les deux partent, celui qui devait attendre est en tort ---------- */
const SAUF = ['obstacle-1', 'pieton-3', 'pieton-4'], ALLURE = 0.55;
const le = v => v.type === 'ambulance' ? 'le SAMU' : v.type === 'pompiers' ? 'les pompiers' : /^(autre|a|e|i|o|u)/i.test(v.nom) ? 'l’' + v.nom : ['voiture', 'trottinette'].includes(v.type) && v.nom !== 'scooter' ? 'la ' + v.nom : 'le ' + v.nom;
const majuscule = t => t[0].toUpperCase() + t.slice(1);
// Décalage de départ le plus court qui les amène l'un contre l'autre ; on arrête l'image juste avant le choc. null : ils ne se gênent pas.
function rencontre(s, fautif) {
  const c = Object.fromEntries(s.v.map(v => [v.id, D.trajet(v, D.chemin(s, v), ALLURE)])), autre = s.v.find(v => v !== fautif), marge = autre.type === 'pieton' ? 14 : 5;
  const loin = (x, ms) => { const p = D.position(x, ms); return Math.hypot(p[0] - x.pts[0][0], p[1] - x.pts[0][1]); };
  for (let d = 0; d <= 2400; d += 100) for (const dep of d ? [d, -d] : [0]) {
    const a = ms => ms - Math.max(0, -dep), f = ms => ms - Math.max(0, dep); // dep > 0 : le fautif part après
    for (let ms = 0; ms < 5000; ms += 40) if (D.touche(fautif, D.position(c[fautif.id], f(ms)), autre, D.position(c[autre.id], a(ms)), marge)) {
      if (loin(c[fautif.id], f(ms)) > 40 && loin(c[autre.id], a(ms)) > (autre.type === 'pieton' ? 12 : 25)) return { ms, dep: { [fautif.id]: Math.max(0, dep), [autre.id]: Math.max(0, -dep) } };
      break;
    }
  }
  return null;
}
function calculees(liste) {
  return liste.filter(s => s.v.length === 2 && s.mode !== 'choix' && !SAUF.includes(s.id)).flatMap(s => {
    const f = s.v.find(v => v.id === s.order[1]), film = f.type !== 'pieton' && rencontre(s, f);
    return film ? [{ ...s, order: [f.id], ...film, calcule: true, expl: `${majuscule(le(f))} devai${f.type === 'pompiers' ? 'en' : ''}t attendre. ${s.expl}` }] : [];
  });
}
root.INFRACTIONS = { FAITES, ALLURE, le, majuscule, calculees };
if (typeof module !== 'undefined') module.exports = root.INFRACTIONS;
})(typeof window !== 'undefined' ? window : globalThis);
