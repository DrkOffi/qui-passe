/* Garage et pièces (23/12/2026). 100 pièces tous les 1000 points, gagnées en jouant, jamais vendues contre de l'argent.
   Purement décoratif : ni point, ni vie, ni temps en plus. Le véhicule choisi remplace la voiture bleue des situations, dans la même taille : règles et trajets ne changent pas.
   Mémoire : `quipasse_pieces`, `quipasse_garage` { a: objets achetés, p: objets portés }. */
(() => {
const { $, S, SC, lire, garder, note } = Jeu;
const PAR_1000 = 100;
// Le 24/12/2026 : 29 couleurs, 27 tags, 11 clignotants. Ni jaune ni violet ; les verts sont fluo, menthe, kaki ou forêt : les autres voitures sont jaune, vert moyen et violette.
const RAYONS = {
  forme: { nom: 'Véhicules', objets: [['citadine', 'Citadine', 0], ['trottinette', 'Trottinette', 1500], ['scooter', 'Scooter', 2000], ['traineau', 'Traîneau', 1000], ['sport', 'Sportive', 10000], ['moto', 'Moto', 4000], ['cabriolet', 'Cabriolet', 5000], ['pickup', 'Pick-up', 6000], ['van', 'Van', 7000], ['camion', 'Camion', 8000], ['bus', 'Bus', 9000]] },
  couleur: { nom: 'Couleurs', objets: [['#2f7df6', 'Bleu', 0], ['#5dff2e', 'Vert fluo', 3000], ['#17702f', 'Vert forêt', 3000], ['#e02424', 'Rouge', 3000], ['#ff7a1a', 'Orange', 3000], ['#ff5fa8', 'Rose', 3000], ['#14b8c4', 'Turquoise', 4000], ['#f1f5f9', 'Blanc', 5000], ['#232a3a', 'Noir', 5000], ['#d4a017', 'Or', 15000],
    ['#8fd3ff', 'Ciel', 3500], ['#ff8577', 'Corail', 3500], ['#1e3a8a', 'Marine', 4000], ['#d9c3a0', 'Sable', 4000], ['#6b3f22', 'Chocolat', 4500], ['#7f1d2d', 'Bordeaux', 5500], ['#e6199b', 'Fuchsia', 6000], ['#0f5e6e', 'Pétrole', 7000], ['#a9b4c4', 'Argent', 9000], ['#b8652a', 'Cuivre', 11000],
    ['#9df5cf', 'Menthe', 3500], ['#73783a', 'Kaki', 3500], ['#ffc08a', 'Abricot', 4000], ['#6b7280', 'Gris', 4000], ['#ffc9de', 'Dragée', 4500], ['#cbbcff', 'Lavande', 4500], ['#a8432a', 'Brique', 5000], ['#19e0ff', 'Cyan', 6000], ['#b0003a', 'Rubis', 8000]] },
  tag: { nom: 'Tags', objets: [['aucun', 'Aucun', 0], ['bandes', 'Bandes', 4000], ['etoile', 'Étoile', 4000], ['coeur', 'Cœur', 4000], ['eclair', 'Éclair', 6000], ['damier', 'Damier', 8000], ['flammes', 'Flammes', 10000], ['graffiti', 'Graffiti', 12000],
    ['sourire', 'Sourire', 3000], ['fleur', 'Fleur', 3000], ['patte', 'Patte', 3500], ['musique', 'Musique', 5000], ['numero', 'Numéro 7', 5000], ['flocon', 'Flocon', 5500], ['fantome', 'Fantôme', 7000], ['crane', 'Crâne', 9000], ['diamant', 'Diamant', 11000], ['couronne', 'Couronne', 14000],
    ['soleil', 'Soleil', 3000], ['lune', 'Lune', 3500], ['trefle', 'Trèfle', 3500], ['cible', 'Cible', 4500], ['de', 'Dé', 5000], ['pizza', 'Pizza', 6000], ['champignon', 'Champignon', 6500], ['manette', 'Manette', 8000], ['planete', 'Planète', 10000], ['fusee', 'Fusée', 13000]] },
  cligno: { nom: 'Clignotants', objets: [['rond', 'Ronds', 0], ['double', 'Doubles', 4000], ['fleche', 'Flèches', 4000], ['etoile', 'Étoiles', 6000], ['defilant', 'Défilants', 10000],
    ['barre', 'Barres', 3000], ['losange', 'Losanges', 3500], ['coeur', 'Cœurs', 5000], ['eclair', 'Éclairs', 7000], ['chevron', 'Chevrons', 9000], ['vague', 'Vagues', 12000]] }
};
for (const r of Object.values(RAYONS)) r.objets.sort((a, b) => a[2] - b[2]); // du moins cher au plus cher
const ecrire = n => n.toLocaleString('fr-FR'); // 10 000
const DEPART = { forme: 'citadine', couleur: '#2f7df6', tag: 'aucun', cligno: 'rond' };
const objet = (rayon, id) => RAYONS[rayon].objets.find(o => o[0] === id);

/* ---------- Mémoire ---------- */
const pieces = () => { const n = Math.floor(+lire('pieces')); return Number.isFinite(n) && n > 0 ? n : 0; };
function garage() {
  let m = null; try { m = JSON.parse(lire('garage')); } catch (e) {}
  const a = new Set(Array.isArray(m?.a) ? m.a : []), p = { ...DEPART };
  const aMoi = (r, id) => { const o = objet(r, id); return !!o && (!o[2] || a.has(r + ':' + id)); };
  for (const r in RAYONS) if (aMoi(r, m?.p?.[r])) p[r] = m.p[r];
  return { a, p, aMoi };
}
const sauver = ({ a, p }) => garder('garage', JSON.stringify({ a: [...a], p }));
const origine = p => Object.keys(DEPART).every(r => p[r] === DEPART[r]);

/* ---------- Pendant la partie ---------- */
// Trottinette électrique : en agglomération seulement, et sur la piste cyclable s'il y en a une (R. 412-43-1). Ailleurs, on reprend la citadine.
const enVille = s => ['ville', 'grandeville', 'nuit'].includes(s.env) && s.map !== 'insertion' && !s.piste;
// La bleue devient « la tienne », dans le dessin et dans les textes. Rien ne change avec la voiture d'origine.
function habiller(s) {
  if (S.mode === 'infraction') return s; // personne n'accuse ta voiture à tort
  const { p } = garage(), v = s.v.find(x => x.type === 'voiture' && x.nom === 'bleue');
  if (p.forme === 'trottinette' && !enVille(s)) p.forme = 'citadine';
  if (!v || origine(p) || S.phase === 'tuto' || S.valid?.i != null) return s;
  v.tenue = p; v.nom = 'la tienne';
  for (const k of ['expl', 'bref']) if (s[k]) s[k] = s[k].replace(/\b([Ll])a bleue\b/g, '$1a tienne');
  return s;
}
// Pièces des milliers franchis entre deux scores.
function crediter(avant, apres) {
  const n = PAR_1000 * (Math.floor(apres / 1000) - Math.floor(avant / 1000));
  if (n <= 0 || S.valid) return;
  garder('pieces', pieces() + n); S.pieces = (S.pieces || 0) + n;
  [1319, 1760].forEach((f, i) => note(f, 0.3 + i * 0.08, 0.14, 0.14, 'square'));
  const e = document.createElement('i'); e.className = 'gain'; e.textContent = `+${n} 🪙`; $('stage').append(e);
  e.animate(Jeu.calme.matches ? [{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none', offset: 0.15 }, { opacity: 1, transform: 'none', offset: 0.8 }, { opacity: 0, transform: 'translateY(-14px)' }], 1500).onfinish = () => e.remove();
}

/* ---------- Écran ---------- */
let rayon = 'forme', essai = null, message = '';
const image = (p, vb = '-25 -29 50 58') => `<svg viewBox="${vb}" aria-hidden="true">${Dessin.tenue(p, 1)}</svg>`;
function ouvrir() { Jeu.duel.quitter(); Jeu.stopper(); S.phase = 'garage'; S.valid = null; essai = garage().p; message = ''; Jeu.ecran('garage'); $('garage').scrollTop = 0; afficher(); }
function afficher() {
  const g = garage(), solde = pieces(), id = essai[rayon], o = objet(rayon, id), aMoi = g.aMoi(rayon, id), porte = g.p[rayon] === id;
  $('gPieces').textContent = `🪙 ${ecrire(solde)}`;
  $('gVue').innerHTML = `<svg viewBox="-90 -48 180 96" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ton véhicule"><rect x="-90" y="-48" width="180" height="96" fill="#7fb069"/><rect x="-90" y="-34" width="180" height="68" fill="#4a5160"/><path d="M-90 0H90" stroke="#fff" stroke-width="2.4" stroke-dasharray="12 9" transform="translate(0 -27)"/><g transform="rotate(90) scale(1.35)">${Dessin.tenue(essai, 1)}</g></svg>`;
  $('gRayons').replaceChildren(...Object.entries(RAYONS).map(([r, { nom }]) => { const b = document.createElement('button'); b.textContent = nom; b.setAttribute('aria-pressed', r === rayon); b.onclick = () => { rayon = r; essai = garage().p; message = ''; afficher(); }; return b; }));
  $('gObjets').replaceChildren(...RAYONS[rayon].objets.map(([x, nom, prix]) => {
    const b = document.createElement('button'), moi = g.aMoi(rayon, x);
    b.setAttribute('aria-pressed', x === id); b.dataset.id = x;
    b.innerHTML = image({ ...essai, [rayon]: x }, rayon === 'cligno' ? '-3 -34 26 26' : undefined) + '<span></span><small></small>';
    b.children[1].textContent = nom; b.children[2].textContent = g.p[rayon] === x ? '✓ choisi' : moi ? 'à toi' : `🪙 ${ecrire(prix)}`;
    b.onclick = () => { essai = { ...essai, [rayon]: x }; message = ''; if (garage().aMoi(rayon, x)) porter(); afficher(); };
    return b;
  }));
  const manque = o[2] - solde;
  $('gAcheter').style.display = aMoi ? 'none' : ''; $('gAcheter').disabled = !aMoi && manque > 0;
  $('gAcheter').textContent = aMoi ? '' : manque > 0 ? `MANQUE ${ecrire(manque)} 🪙` : `ACHETER ${ecrire(o[2])} 🪙`;
  $('gMessage').textContent = message || (rayon === 'forme' && id === 'trottinette' ? 'En ville seulement (R. 412‑43‑1) : ailleurs, tu reprends ta voiture.' : porte ? `${o[1]} : c’est ton choix.` : rayon === 'cligno' ? 'Toujours orange : c’est la loi (R. 313-14).' : `${PAR_1000} 🪙 gagnées tous les 1000 points.`);
}
function porter() { const g = garage(); g.p[rayon] = essai[rayon]; sauver(g); }
$('gAcheter').onclick = () => {
  const g = garage(), id = essai[rayon], o = objet(rayon, id), solde = pieces();
  if (g.aMoi(rayon, id) || solde < o[2]) return afficher();
  garder('pieces', solde - o[2]); g.a.add(rayon + ':' + id); g.p[rayon] = id; sauver(g);
  message = `${o[1]} : c’est à toi !`; Jeu.sonNiveau(); Jeu.vibrer([40, 40, 80]); afficher();
};
$('garageBtn').onclick = $('gSolde').onclick = ouvrir;
$('gFermer').onclick = () => Jeu.accueil();
const carte = () => { $('gSolde').textContent = `🪙 ${ecrire(pieces())}`; $('gSolde').setAttribute('aria-label', `${pieces()} pièces, ouvrir le garage`); };

// Tenue envoyée aux potes pendant un défi : quatre rangs dans les rayons. Ce qui arrive est trié : tout ce qui n'existe pas redevient d'origine.
const coder = p => Object.keys(RAYONS).map(r => Math.max(0, RAYONS[r].objets.findIndex(o => o[0] === p[r])));
const decoder = t => Object.fromEntries(Object.keys(RAYONS).map((r, i) => [r, (Array.isArray(t) && Number.isInteger(t[i]) && RAYONS[r].objets[t[i]] || [DEPART[r]])[0]]));

Jeu.garage = { habiller, crediter, carte, coder, decoder, image, tenue: () => garage().p, donner: n => garder('pieces', pieces() + n),
  // Pièces d'un mode de jeu ou de Zigzag : comptées dans le bilan de la partie ; rien en mode validation.
  gagner(n) { if (S.valid) return; garder('pieces', pieces() + n); S.pieces = (S.pieces || 0) + n; } };
carte();
QP.garage = { ouvrir, pieces, garage, habiller, RAYONS };
})();
