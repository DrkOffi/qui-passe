/* Mode validation : bouton ⚙️ de l'accueil, ouvert par un code. Partir d'un niveau ou d'un score, revoir chaque situation, montrer bombe et couronne.
   Le code évite les ouvertures par erreur : ce n'est pas une protection, il se lit dans la page. Rien ici n'entre dans les scores du joueur. */
(() => {
const { $, S, SC, lire, garder } = Jeu;
const CODE = 'FLO', NIVEAUX = 12;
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
$('reglages').onclick = $('vRegler').onclick = ouvrir;
$('vFermer').onclick = () => Jeu.accueil();
$('vCode').onsubmit = e => {
  e.preventDefault();
  if ($('vMot').value.trim().toUpperCase() !== CODE) { $('vErr').textContent = 'Ce n’est pas le bon code.'; $('vMot').select(); return; }
  ouvert = true; $('vMot').blur(); ouvrir();
};

/* ---------- Départ choisi ---------- */
const niveauDe = score => { let n = 1; while (score >= Jeu.seuil(n)) n++; return n; };
const debutDe = niveau => niveau < 2 ? 0 : Jeu.seuil(niveau - 1);
const pastille = (txt, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.onclick = f; return b; };
const lirePoints = () => Math.min(999999, Math.max(0, Math.floor(+$('vPoints').value) || 0));
let vies = 3;
for (let n = 1; n <= NIVEAUX; n++) $('vNiveaux').append(pastille(n, () => { $('vPoints').value = debutDe(n); choix(); }));
for (const p of [500, 1000, 5000]) $('vAjouts').append(pastille('+' + p, () => { $('vPoints').value = lirePoints() + p; choix(); }));
for (let n = 1; n <= 5; n++) $('vVies').append(pastille(n, () => { vies = n; choix(); }));
$('vPoints').oninput = choix;
function choix() {
  const score = lirePoints(), n = niveauDe(score);
  [...$('vNiveaux').children].forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === n));
  [...$('vVies').children].forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === vies));
  $('vResume').textContent = `Niveau ${n} · ${Jeu.limite(score).toFixed(1).replace('.', ',')} s pour choisir · niveau suivant à ${Jeu.seuil(n)}`;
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
  S.n = Math.min(S.niveau - 1, 5) * 3; // les premières situations sont les plus faciles : on les passe aux niveaux élevés
  barre(); Jeu.suivante();
};

/* ---------- Revue des situations, une par une ---------- */
const avis = () => { try { return JSON.parse(lire('revue')) || {}; } catch (e) { return {}; } };
const noms = () => { const a = avis(); return { ok: SC.filter(s => a[s.id] === 1), non: SC.filter(s => a[s.id] === 0) }; };
function voir(i) {
  i = (i + SC.length) % SC.length;
  preparer({ ...options(), fige: true, infini: true, reponse: true, i });
  S.seq = null;
  barre(); Jeu.jouer(SC[i]);
}
$('vVoir').onclick = () => voir($('vSituation').selectedIndex);
$('vReprendre').onclick = () => { const a = avis(), i = SC.findIndex(s => a[s.id] == null); voir(Math.max(0, i)); };
function noter(v) { garder('revue', JSON.stringify({ ...avis(), [SC[S.valid.i].id]: v })); voir(S.valid.i + 1); }
$('vOk').onclick = () => noter(1);
$('vNon').onclick = () => noter(0);
$('vAvant').onclick = () => voir(S.valid.i - 1);
$('vApres').onclick = () => voir(S.valid.i + 1);
$('vRapport').onclick = () => {
  const { ok, non } = noms(), ligne = s => `- ${s.id} (${s.tag}, ${s.src})`;
  $('vTexte').classList.remove('on');
  return Jeu.partager(`Qui passe ? Revue des situations : ${ok.length} bonnes, ${non.length} à revoir, ${SC.length - ok.length - non.length} pas vues, sur ${SC.length}.${non.length ? '\nÀ revoir :\n' + non.map(ligne).join('\n') : ''}`, $('vRapport'), $('vTexte'));
};

/* ---------- Barre pendant l'essai ---------- */
function barre() {
  const { i } = S.valid, revue = i != null, a = revue ? avis()[SC[i].id] : null;
  $('barreValid').classList.toggle('revue', revue);
  $('vNom').textContent = revue ? `${i + 1}/${SC.length} ${a === 1 ? '✅' : a === 0 ? '❌' : ''} ${SC[i].tag}` : 'ESSAI';
}
function ajouter(pts) {
  if (S.phase !== 'play' && S.phase !== 'anim') return;
  const bonus = Jeu.gagner(S, pts);
  Jeu.bandeau();
  if (bonus.length) { Jeu.annoncer(`NIVEAU ${S.niveau} !`, bonus.join('  ')); Jeu.sonNiveau(); }
}
$('vPlus').onclick = () => ajouter(500);
$('vMonter').onclick = () => ajouter(Jeu.seuil(S.niveau) - S.score);

/* ---------- Duel et remise à zéro ---------- */
$('vRobot').onclick = () => QP.duel.robot();
$('vBombe').onclick = () => QP.duel.apercu('defaite');
$('vCouronne').onclick = () => QP.duel.apercu('victoire');
// Deux touches pour effacer : la première prévient.
for (const [id, cles, txt] of [['vEffRevue', ['revue'], 'EFFACER LA REVUE'], ['vEffScores', ['scores', 'best', 'niveau', 'defi', 'serie', 'victoires', 'couronnes'], 'EFFACER MES SCORES']]) {
  $(id).textContent = txt;
  $(id).onclick = () => {
    if (!$(id).classList.contains('sur')) { $(id).classList.add('sur'); $(id).textContent = 'SÛR ? TOUCHE ENCORE'; return; }
    try { cles.forEach(c => localStorage.removeItem('quipasse_' + c)); } catch (e) {}
    afficher();
  };
}

for (const s of SC) $('vSituation').append(new Option(`${s.id} · ${s.tag}`));
function afficher() {
  const { ok, non } = noms();
  $('vBilan').textContent = `${ok.length} bonnes · ${non.length} à revoir · ${SC.length - ok.length - non.length} pas vues`;
  $('vEffRevue').classList.remove('sur'); $('vEffRevue').textContent = 'EFFACER LA REVUE';
  $('vEffScores').classList.remove('sur'); $('vEffScores').textContent = 'EFFACER MES SCORES';
  $('vRapport').textContent = 'COPIER LE RAPPORT'; $('vTexte').classList.remove('on');
  choix();
}
QP.validation = { ouvrir, voir, niveauDe };
})();
