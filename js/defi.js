/* Défi du jour (23/12/2026) : 10 épreuves de plus en plus dures, les mêmes pour tous, un seul essai.
   Réussi si on les finit avec au moins une vie. Un joker par semaine, jamais reporté. Médaille de la semaine : 2, 4 ou 7 victoires d'affilée.
   Mémoire `quipasse_jours` : { faits: { numéro du jour: [1 réussi | 0 raté, bonnes réponses, points] }, cours: partie commencée }. */
(() => {
const { $, S, SC, lire, garder, rng, melange } = Jeu;
const EPREUVES = 10, MEDAILLES = [[7, 'or', '🥇'], [4, 'argent', '🥈'], [2, 'bronze', '🥉']];

/* ---------- Jours : numéro depuis 1970, semaine du lundi au dimanche ---------- */
const aujourdhui = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const rangDe = j => (j + 3) % 7, semaineDe = j => Math.floor((j + 3) / 7); // rang 0 : lundi

/* ---------- Les 10 épreuves ---------- */
const parId = Object.fromEntries([...SC, ...EXPERT].map(s => [s.id, s]));
const PIEGES = ['inter-1', 'pad-3', 'pad-5', 'finprio-1', 'clignotant-1', 'gauche-1', 'gauche-2', 'etroit-1', 'etroit-2', 'pente-1', 'obstacle-1'];
const USAGERS = ['sortie-1', 'pieton-1', 'pieton-5', 'velo-1', 'trottinette-1', 'bus-1', 'tram-1', 'secours-1', 'secours-2', 'giratoire-1', 'giratoire-2', 'insertion-1'];
const EXPERTS = ['pad-4', 'gauche-3', 'gauche-4', 'gauche-5', ...EXPERT.map(s => s.id)]; // trois ou quatre à classer
const DOSAGE = [[3, 4, 3], [3, 4, 3], [3, 3, 4], [3, 3, 4], [2, 3, 5], [2, 2, 6], [1, 2, 7]]; // du lundi au dimanche : pièges, usagers, experts
const DECORS = ['ville', 'campagne', 'montagne', 'plage', 'hiver', 'grandeville', 'automne', 'nuit'];
const BRAS = ['S', 'W', 'N', 'E'];
// Même carrefour vu d'un autre côté : tout tourne ensemble, la règle et l'ordre ne changent pas.
function tourner(s, q) {
  const b = x => BRAS.includes(x) ? BRAS[(BRAS.indexOf(x) + q) % 4] : x;
  const t = { ...s, signs: Object.fromEntries(Object.entries(s.signs).map(([k, v]) => [b(k), v])), v: s.v.map(v => ({ ...v })) };
  for (const k of ['arms', 'zebra']) if (s[k]) t[k] = s[k].map(b);
  if (s.piste) t.piste = b(s.piste);
  for (const v of t.v) for (const k of ['from', 'to', 'at', 'bras']) if (v[k]) v[k] = b(v[k]);
  return t;
}
const tournable = s => ['croix', 'rondpoint'].includes(s.map) && !s.rails;
function serie(jour) {
  const rang = rangDe(jour), semaine = rng(semaineDe(jour) * 977 + 5), r = rng(jour * 7919 + 13);
  // Chaque semaine rebat les trois paquets, chaque jour prend la suite : jamais deux fois la même situation deux jours de suite dans la semaine.
  const suite = [PIEGES, USAGERS, EXPERTS].flatMap((ids, p) => {
    const paquet = melange(ids, semaine), debut = DOSAGE.slice(0, rang).reduce((n, d) => n + d[p], 0);
    return Array.from({ length: DOSAGE[rang][p] }, (_, i) => parId[paquet[(debut + i) % paquet.length]]).sort((a, b) => a.v.length - b.v.length);
  });
  return suite.map(s => { const q = Math.floor(r() * 4), env = DECORS[Math.floor(r() * 8)]; return tournable(s) ? { ...tourner(s, q), env } : s; });
}
// Moins de temps à chaque épreuve, et un peu moins chaque jour de la semaine : de 9 s (lundi, 1re) à 5,4 s (dimanche, 10e).
const limite = () => 9 - 0.3 * Math.min(S.n, EPREUVES - 1) - 0.15 * rangDe(S.defi.jour);

/* ---------- Mémoire et bilan ---------- */
function memoire() {
  let m = null; try { m = JSON.parse(lire('jours')); } catch (e) {}
  const faits = {}; for (const [j, f] of Object.entries(m?.faits || {})) if (Number.isInteger(+j) && Array.isArray(f)) faits[j] = f;
  return { faits, cours: m?.cours?.j === aujourdhui() && !faits[m.cours.j] ? m.cours : null };
}
const medailleDe = n => MEDAILLES.find(([min]) => n >= min) || null;
// Rejoue tout l'historique : victoires d'affilée, joker, médailles. Un jour couvert par le joker ne compte pas comme une victoire.
function bilan(faits, auj) {
  const jours = Object.keys(faits).map(Number).filter(j => j <= auj), debut = Math.min(auj - rangDe(auj), ...jours);
  const b = { serie: 0, record: 0, joker: true, or: 0, argent: 0, bronze: 0, semaine: [], suite: 0, meilleure: 0 };
  const cloturer = () => { const m = medailleDe(b.meilleure); if (m) b[m[1]]++; };
  for (let j = debut - rangDe(debut); j <= auj; j++) {
    if (!rangDe(j)) { cloturer(); Object.assign(b, { joker: true, suite: 0, meilleure: 0, semaine: [] }); }
    const f = faits[j];
    if (f?.[0]) { b.serie++; b.suite++; b.semaine.push('gagne'); }
    else if (j === auj && !f) b.semaine.push('jour');
    else if (b.joker && b.serie) { b.joker = false; b.semaine.push('joker'); }
    else { b.serie = b.suite = 0; b.semaine.push(f ? 'rate' : 'vide'); }
    b.record = Math.max(b.record, b.serie); b.meilleure = Math.max(b.meilleure, b.suite);
  }
  cloturer();
  return b;
}

/* ---------- Partie ---------- */
function lancer(jour, cours = null) {
  Jeu.duel.quitter();
  const valid = S.valid;
  Jeu.nouvellePartie(jour);
  Object.assign(S, { defi: { jour }, seq: serie(jour), valid });
  $('app').classList.toggle('enValid', !!valid);
  if (cours) Object.assign(S, { n: cours.n, lives: cours.v, score: cours.s, streak: cours.k, reussies: cours.b });
  else noter(0);
  Jeu.suivante();
}
// Après chaque réponse : la partie reprend là si l'appli se ferme, et le résultat est acquis dès la dernière réponse.
function noter(n = S.n + 1) {
  if (S.valid) return;
  const m = memoire(), j = S.defi.jour;
  if (S.lives <= 0 || n >= EPREUVES) { m.faits[j] = [S.lives > 0 ? 1 : 0, S.reussies, S.score]; m.cours = null; }
  else m.cours = { j, n, v: S.lives, s: S.score, k: S.streak, b: S.reussies };
  garder('jours', JSON.stringify(m));
}

/* ---------- Écran : avant, après, et le lendemain ---------- */
const texte = (id, t) => { $(id).textContent = t; };
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
function afficher(b, { titre, sous, medaille = '', regle = false, action, partage = false }) {
  texte('jTitre', titre); texte('jSous', sous); texte('jMedaille', medaille);
  $('jSemaine').replaceChildren(...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((nom, i) => {
    const e = document.createElement('li'), etat = b.semaine[i] || 'futur', signe = { gagne: '✓', rate: '✕', joker: '🃏', vide: '–' }[etat] || '';
    e.className = etat; e.append(Object.assign(document.createElement('small'), { textContent: nom }), Object.assign(document.createElement('b'), { textContent: signe }));
    e.setAttribute('aria-label', ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'][i] + ' : ' + { gagne: 'réussi', rate: 'raté', joker: 'joker', vide: 'pas joué', jour: 'aujourd’hui', futur: 'à venir' }[etat]);
    return e;
  }));
  texte('jSerie', `🔥 ${pluriel(b.serie, 'victoire')} d’affilée${b.record > b.serie ? ` · record ${b.record}` : ''}`);
  texte('jJoker', b.joker ? '🃏 Joker de la semaine disponible' : '🃏 Joker de la semaine utilisé');
  $('jPaliers').replaceChildren(...[...MEDAILLES].reverse().map(([min, nom, signe]) => {
    const e = document.createElement('li'); e.classList.toggle('gagnee', b.meilleure >= min);
    e.append(Object.assign(document.createElement('b'), { textContent: signe }), Object.assign(document.createElement('span'), { textContent: `${min} d’affilée` }), Object.assign(document.createElement('small'), { textContent: b[nom] > 1 ? `gagnée ${b[nom]} fois` : b[nom] ? 'gagnée' : b.meilleure >= min ? 'dépassée' : 'pas encore' }));
    return e;
  }));
  $('jRegle').style.display = regle ? '' : 'none';
  if (regle) { const s = S.erreurs.at(-1); texte('jRegle', `À retenir : ${s.tag}. ${s.expl}`); }
  $('jGo').style.display = action ? '' : 'none'; texte('jGo', action || '');
  $('jPartager').style.display = partage ? '' : 'none'; texte('jPartager', 'PARTAGER'); $('jTexte').classList.remove('on');
  Jeu.ecran('jour'); $('jour').scrollTop = 0;
}
const bonnes = f => `${f[1]} sur ${EPREUVES} · ${f[2]} points`;
function ouvrir() {
  Jeu.duel.quitter(); Jeu.stopper();
  S.phase = 'jour'; S.valid = null; S.defi = null;
  const { faits, cours } = memoire(), j = aujourdhui(), f = faits[j], b = bilan(faits, j);
  $('jour').className = 'ov feuille';
  afficher(b, f ? { titre: f[0] ? 'DÉFI RÉUSSI !' : 'DÉFI RATÉ', sous: `${bonnes(f)}. Prochain défi demain.`, partage: true }
    : { titre: 'DÉFI DU JOUR', sous: cours ? `Tu en es à l’épreuve ${cours.n + 1} sur ${EPREUVES}, avec ${pluriel(cours.v, 'vie')}.` : '10 épreuves de plus en plus dures, 3 vies, un seul essai. Finis-les avec au moins une vie !', action: cours ? 'CONTINUER' : 'COMMENCER' });
}
function finir(gagne = S.lives > 0) {
  Jeu.stopper(); S.phase = 'over';
  const j = S.defi.jour, essai = !!S.valid, { faits } = memoire(), f = [gagne ? 1 : 0, S.reussies, S.score];
  const b = bilan(essai ? { ...faits, [j]: f } : faits, j), m = gagne && MEDAILLES.find(([min]) => b.suite === min && b.meilleure === min);
  resultat(b, f, m, essai);
}
function resultat(b, f, m, essai) {
  $('jour').className = 'ov feuille ' + (f[0] ? 'reussi' : 'rate');
  afficher(b, { titre: f[0] ? 'DÉFI RÉUSSI !' : 'DÉFI RATÉ', sous: `${bonnes(f)}.${S.pieces ? ` +${S.pieces} 🪙.` : ''}${essai ? ' Essai : rien n’est enregistré.' : ' Prochain défi demain.'}`, medaille: m ? `${m[2]} Médaille ${m[1] === 'or' ? 'd’or' : m[1] === 'argent' ? 'd’argent' : 'de bronze'} !` : '', regle: !f[0] && S.erreurs?.length > 0, partage: !essai });
  if (f[0]) { Jeu.sonNiveau(); Jeu.vibrer([60, 40, 60, 40, 200]); Jeu.confettis(); } else { Jeu.sonFin(); Jeu.vibrer(500); }
}
$('defiJour').onclick = ouvrir;
$('jGo').onclick = () => { const { faits, cours } = memoire(), j = aujourdhui(); if (faits[j]) return ouvrir(); Jeu.commencer(() => lancer(j, cours)); };
$('jFermer').onclick = () => S.valid ? QP.validation.ouvrir() : Jeu.accueil();
$('jPartager').onclick = () => {
  const { faits } = memoire(), j = aujourdhui(), f = faits[j], b = bilan(faits, j);
  if (f) return Jeu.partager(`${f[0] ? 'Défi du jour réussi' : 'Défi du jour raté'} sur « Qui passe ? » 🚦 ${f[1]}/${EPREUVES}, 🔥 ${pluriel(b.serie, 'victoire')} d’affilée. Et toi ?${Jeu.lienVers('jour')}`, $('jPartager'), $('jTexte'));
};
// Carte de l'accueil.
function carte() {
  const { faits, cours } = memoire(), j = aujourdhui(), f = faits[j], b = bilan(faits, j);
  texte('serie', b.serie);
  texte('jourTxt', f ? (f[0] ? 'Réussi ! Reviens demain' : 'Raté. Reviens demain') : cours ? `En cours : épreuve ${cours.n + 1} sur ${EPREUVES}` : b.serie ? 'Garde ta série : 10 épreuves' : '10 épreuves, une médaille');
}
// Mode validation : montre l'écran de fin avec une médaille, sans rien enregistrer.
function apercu(min) {
  S.valid = {}; S.erreurs = [];
  const j = aujourdhui(), lundi = j - rangDe(j), faits = Object.fromEntries(Array.from({ length: min }, (_, i) => [lundi + i, [1, 10, 4200]]));
  Jeu.stopper(); S.phase = 'over'; S.defi = null;
  resultat(bilan(faits, lundi + min - 1), [1, 10, 4200], MEDAILLES.find(m => m[0] === min), true);
}
Jeu.defi = { EPREUVES, limite, noter, finir, carte, lancer, apercu, aujourdhui, rangDe };
carte(); // l'accueil s'est affiché avant que ce fichier soit chargé
QP.defi = { serie, tourner, bilan, memoire, aujourdhui, ouvrir, lancer };
})();
