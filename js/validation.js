/* Mode validation : ⚙️ de l'accueil, puis MODE VALIDATION, ouvert par un code. Partir d'un niveau ou d'un score, revoir chaque situation, montrer bombe et couronne.
   Le code évite les ouvertures par erreur : ce n'est pas une protection, il se lit dans la page. Rien ici n'entre dans les scores du joueur. */
(() => {
const { $, S, SC, lire, garder } = Jeu;
const CODE = 'FLO', NIVEAUX = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 21, 26, 31, 36, 41, 46, 51, 56, 100, 150, 200]; // 6, 11, 16… : nouveau décor
const TOUTES = [...SC, ...SUITE, ...EXPERT]; // les EXPERT ne servent qu'au défi du jour
let ouvert = false; // demandé une fois par ouverture du jeu

/* ---------- Écran ---------- */
function ouvrir() {
  Jeu.duel.quitter(); Jeu.stopper();
  S.phase = 'reglages'; S.valid = null;
  Jeu.ecran('validation');
  $('vCode').hidden = ouvert; $('vPanneau').hidden = !ouvert;
  $('vMot').value = $('vErr').textContent = '';
  $('validation').scrollTop = 0;
  if (ouvert) afficher();
}
$('oValid').onclick = $('vRegler').onclick = ouvrir;
$('vFermer').onclick = () => Jeu.accueil();
$('vCode').onsubmit = e => {
  e.preventDefault();
  if ($('vMot').value.trim().toUpperCase() !== CODE) { $('vErr').textContent = 'Ce n’est pas le bon code.'; $('vMot').select(); return; }
  ouvert = true; $('vMot').blur(); ouvrir();
};

/* ---------- Départ choisi ---------- */
const niveauDe = score => { let n = 1; while (n < Jeu.DERNIER && score >= Jeu.seuil(n)) n++; return n; };
const debutDe = niveau => niveau < 2 ? 0 : Jeu.seuil(niveau - 1);
const pastille = (txt, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.onclick = f; return b; };
const lirePoints = () => Math.min(999999, Math.max(0, Math.floor(+$('vPoints').value) || 0));
let vies = 3;
for (const n of NIVEAUX) $('vNiveaux').append(pastille(n, () => { $('vPoints').value = debutDe(n); choix(); }));
for (const p of [500, 1000, 5000]) $('vAjouts').append(pastille('+' + p, () => { $('vPoints').value = lirePoints() + p; choix(); }));
for (let n = 1; n <= 3; n++) $('vVies').append(pastille(n, () => { vies = n; choix(); }));
$('vPoints').oninput = choix;
function choix() {
  const score = lirePoints(), n = niveauDe(score);
  [...$('vNiveaux').children].forEach((b, i) => b.setAttribute('aria-pressed', NIVEAUX[i] === n));
  [...$('vVies').children].forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === vies));
  $('vResume').textContent = `Niveau ${n} · ${Jeu.limite(score).toFixed(1).replace('.', ',')} s pour choisir · ${n < Jeu.DERNIER ? `niveau suivant à ${Jeu.seuil(n)}` : 'dernier niveau'}${Dessin.nomMonde(score) && ` · décor : ${Dessin.nomMonde(score)}`}`;
}
const options = () => ({ fige: $('vFige').checked, infini: $('vInfini').checked, reponse: $('vReponse').checked });
function preparer(valid) {
  const score = lirePoints();
  Jeu.nouvellePartie(Jeu.hasard());
  Object.assign(S, { valid, score, niveau: niveauDe(score), lives: vies });
  $('app').classList.add('enValid');
}
$('vLancer').onclick = () => {
  preparer(options());
  S.seq = Jeu.serie(S.seed);
  S.n = 0; Jeu.placer(); // dès le niveau 3, la série commence aux situations moyennes et difficiles
  barre(); Jeu.suivante();
};

/* ---------- Revue des situations, une par une ---------- */
const avis = () => { try { return JSON.parse(lire('revue')) || {}; } catch (e) { return {}; } };
const noms = () => { const a = avis(); return { ok: TOUTES.filter(s => a[s.id] === 1), non: TOUTES.filter(s => a[s.id] === 0) }; };
function voir(i) {
  i = (i + TOUTES.length) % TOUTES.length;
  preparer({ ...options(), fige: true, infini: true, reponse: true, i });
  S.seq = null;
  barre(); Jeu.jouer(TOUTES[i]);
}
$('vVoir').onclick = () => voir($('vSituation').selectedIndex);
$('vReprendre').onclick = () => { const a = avis(), i = TOUTES.findIndex(s => a[s.id] == null); voir(Math.max(0, i)); };
function noter(v) { garder('revue', JSON.stringify({ ...avis(), [TOUTES[S.valid.i].id]: v })); voir(S.valid.i + 1); }
$('vOk').onclick = () => noter(1);
$('vNon').onclick = () => noter(0);
$('vAvant').onclick = () => voir(S.valid.i - 1);
$('vApres').onclick = () => voir(S.valid.i + 1);
$('vRapport').onclick = () => {
  const { ok, non } = noms(), ligne = s => `- ${s.id} (${s.tag}, ${s.src})`;
  $('vTexte').classList.remove('on');
  return Jeu.partager(`Qui passe ? Revue des situations : ${ok.length} bonnes, ${non.length} à revoir, ${TOUTES.length - ok.length - non.length} pas vues, sur ${TOUTES.length}.${non.length ? '\nÀ revoir :\n' + non.map(ligne).join('\n') : ''}`, $('vRapport'), $('vTexte'));
};

/* ---------- Barre pendant l'essai ---------- */
function barre() {
  const { i } = S.valid, revue = i != null, a = revue ? avis()[TOUTES[i].id] : null;
  $('barreValid').classList.toggle('revue', revue);
  $('vNom').textContent = revue ? `${i + 1}/${TOUTES.length} ${a === 1 ? '✅' : a === 0 ? '❌' : ''} ${TOUTES[i].tag}` : 'ESSAI';
}
function ajouter(pts) {
  if (S.phase !== 'play' && S.phase !== 'anim') return;
  if (S.mode) { Jeu.stopper(); return Jeu.enchainer(); } // infractions : passer à la suivante
  const bonus = Jeu.gagner(S, pts);
  Jeu.bandeau();
  if (bonus.length) { Jeu.annoncer(`NIVEAU ${S.niveau} !`, bonus.join('  ')); Jeu.sonNiveau(); }
}
$('vPlus').onclick = () => ajouter(500);
$('vMonter').onclick = () => ajouter(Jeu.seuil(S.niveau) - S.score);

/* ---------- Défi du jour, duel et remise à zéro ---------- */
['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].forEach((nom, i) => $('vJours').append(pastille(nom, () => {
  S.valid = options(); const j = Jeu.defi.aujourdhui(); Jeu.defi.lancer(j - Jeu.defi.rangDe(j) + i); barre(); // rien n'est enregistré
})));
for (const [cle, jeu] of Object.entries(Jeu.manches.JEUX)) $('vManches').append(pastille(jeu.titre, () => { preparer({ ...options(), infini: true }); S.erreurs = []; Jeu.manches.lancer(ouvrir, cle); }));
for (const [n, , nom] of [...Jeu.defi.MEDAILLES].reverse()) $('vMedailles').append(pastille(nom, () => Jeu.defi.apercu(n)));
$('vPieces').onclick = () => { Jeu.garage.donner(50000); $('vPieces').textContent = `+50 000 🪙 (${QP.garage.pieces().toLocaleString('fr-FR')})`; };
// Toutes les infractions, l'une après l'autre, temps arrêté ; et une partie où Zigzag est là dès la première situation.
$('vInfractions').onclick = () => { preparer({ fige: true, infini: true, reponse: true }); S.score = 0; S.mode = 'infraction'; S.seq = [...INFRACTIONS.FAITES, ...QP.modes.calculees()]; barre(); Jeu.suivante(); };
$('vZigzag').onclick = () => { preparer({ ...options(), fige: true, infini: true }); S.seq = Jeu.serie(S.seed); Jeu.vie.tirer(true); barre(); Jeu.suivante(); };
$('vRobot').onclick = () => QP.duel.robot();
$('vBombe').onclick = () => QP.duel.apercu('defaite');
$('vCouronne').onclick = () => QP.duel.apercu('victoire');
// Deux touches pour effacer : la première prévient.
for (const [id, cles, txt] of [['vEffRevue', ['revue'], 'EFFACER LA REVUE'], ['vEffScores', ['scores', 'best', 'niveau', 'victoires', 'couronnes', 'arevoir', 'chrono', 'infraction', 'zigzag'], 'EFFACER MES SCORES'], ['vEffPseudo', ['pseudo'], 'EFFACER LE PSEUDO'], ['vEffGarage', ['pieces', 'garage', 'musiques'], 'VIDER LE GARAGE'], ['vEffDefi', ['jours', 'defi', 'serie'], 'REMETTRE LE DÉFI À ZÉRO']]) {
  $(id).textContent = txt;
  $(id).onclick = () => {
    if (!$(id).classList.contains('sur')) { $(id).classList.add('sur'); $(id).textContent = 'SÛR ? TOUCHE ENCORE'; return; }
    try { cles.forEach(c => localStorage.removeItem('quipasse_' + c)); } catch (e) {}
    Jeu.musique.regler();
    afficher();
  };
}

for (const s of TOUTES) $('vSituation').append(new Option(`${s.id} · ${s.tag}${s.dif ? ` · ${Jeu.DIFS[s.dif]}` : ''}`));
function afficher() {
  const { ok, non } = noms();
  $('vBilan').textContent = `${ok.length} bonnes · ${non.length} à revoir · ${TOUTES.length - ok.length - non.length} pas vues`;
  $('vEffRevue').classList.remove('sur'); $('vEffRevue').textContent = 'EFFACER LA REVUE';
  $('vEffScores').classList.remove('sur'); $('vEffScores').textContent = 'EFFACER MES SCORES';
  $('vEffGarage').classList.remove('sur'); $('vEffGarage').textContent = 'VIDER LE GARAGE'; $('vPieces').textContent = '+50 000 🪙';
  $('vEffDefi').classList.remove('sur'); $('vEffDefi').textContent = 'REMETTRE LE DÉFI À ZÉRO';
  $('vRapport').textContent = 'COPIER LE RAPPORT'; $('vTexte').classList.remove('on');
  choix();
}
QP.validation = { ouvrir, voir, niveauDe };
})();
