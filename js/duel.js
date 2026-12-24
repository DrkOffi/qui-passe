/* Défi en direct, de 2 à 4 téléphones : salon, échauffement, horloge commune, partie, mini-jeux, bombe, couronne, classement, revanche, robot.
   Chaque téléphone envoie tout son état deux fois par seconde à tous les autres : un message perdu ne casse rien.
   L'hôte (celui qui a créé le code) tient la liste des joueurs et fixe l'instant de départ ; une fois partis, personne ne dépend plus de lui.
   Le dernier en vie gagne. Chacun calcule le classement avec les mêmes instants de KO, donc le même partout. */
(() => {
const { $, S, calme, lire, garder, note, bruit, vibrer } = Jeu;
const R = window.QP_RELAIS || window.Relais, app = $('app'), now = () => performance.now();
const BATTEMENT = 500, PERDU = 5000, PARTI = 15000, ATTENTE = 600000, ACCORD = 60000, MESURES = 10, SUBITE = 180, MEME_INSTANT = 50; // SUBITE en s, le reste en ms
const PLACES = 4, VERSION = 2; // VERSION : celle des messages. Un téléphone resté à l'ancienne est prévenu.
const VIDE = { phase: null, role: null, code: null, moi: null, joueurs: [], resultat: null };
const neuf = () => ({ score: 0, lives: 3, niveau: 1, numero: 1, pret: false, ko: null, fin: false, abandon: false, revanche: false, parti: false, d: null, minis: [] });
const joueur = (id = '', nom = '', tenue = Jeu.garage.decoder()) => ({ id, nom, tenue, k: 0, vues: now(), ...neuf() });
let D = null; // état du défi (S.duel, QP.duel.etat) ; D.moi est l'un de D.joueurs
let P = null; // sa partie privée : relais, horloge, manche
const trouver = id => D.joueurs.find(j => j.id === id), autres = () => D.joueurs.filter(j => j !== D.moi), presents = () => autres().filter(j => !j.parti), enLice = () => D.joueurs.filter(j => !j.fin);
const aDeux = () => D.joueurs.length <= 2, muet = j => !j.parti && now() - j.vues > PERDU;
const nomDe = j => P.robot && j !== D.moi ? 'Le robot' : j.nom || (aDeux() ? 'Ton pote' : 'Joueur ' + (D.joueurs.indexOf(j) + 1));
const lesNoms = l => l.map(nomDe).join(', ').replace(/, ([^,]*)$/, ' et $1');
const el = (nom, texte = '', cls = '') => Object.assign(document.createElement(nom), { textContent: texte, className: cls });

/* ---------- Liaison ---------- */
function ouvrir({ code = null, hote = true, robot = null, id = null }) {
  if (!robot && !Jeu.pseudo()) return Jeu.demanderPseudo(() => ouvrir({ code, hote, id })); // les autres le verront dans le salon
  $('qr').hidden = $('robots').hidden = $('amis').hidden = true;
  Jeu.accueil(); // ferme aussi un défi précédent
  S.phase = 'duel';
  D = S.duel = { ...VIDE, phase: 'connexion', role: hote ? 'h' : 'i', code };
  P = { id: id || identifiant(), hote: null, admis: false, robot, graine: Jeu.hasard(), m: 0, k: Date.now() - 1.7e12, mesures: [], nMesures: 0, debut: now(), battement: now(), carte: '' };
  D.moi = joueur(P.id, robot ? '' : Jeu.pseudo(), Jeu.garage.tenue()); D.moi.pret = hote; D.joueurs = [D.moi];
  P.tic = setInterval(tic, BATTEMENT);
  if (!robot) { $('accueil').classList.add('duelOuvert'); $('duelMsg').textContent = ''; }
  if (!robot && !window.QP_RELAIS && navigator.onLine === false) return erreur('Tu es hors ligne. Vérifie ta connexion, ou entraîne-toi contre le robot.');
  veiller();
  brancher();
  afficherSalon();
}
function brancher() {
  const p = P, reglages = { recu: o => { if (P === p) recu(o); }, etat: e => { if (P === p) lien(e); } };
  if (D.code) Object.assign(reglages, { code: D.code, hote: D.role === 'h' });
  const relais = P.robot ? relaisRobot(reglages) : R.ouvrir(reglages);
  if (P === p) P.relais = relais; else relais.fermer();
}
function lien(e) {
  P.lien = e;
  if (e === 'ouvert') {
    P.dejaOuvert = true; for (const j of autres()) j.vues = Math.max(j.vues, now() - PERDU);
    if (D.role === 'h' && D.phase === 'connexion') { D.code = P.relais.code; D.phase = 'salon'; if (!P.robot) memoriserSalon(); }
    informer();
  } else if (e === 'echec') {
    if (['echauffement', 'decompte', 'partie'].includes(D.phase)) return arreter('Ta connexion est coupée');
    if (D.phase === 'fini') { P.parti = true; return revanche(); }
    if (!P.dejaOuvert) return erreur('Le relais ne répond pas. Vérifie ta connexion, ou entraîne-toi contre le robot.');
    const p = P; setTimeout(() => { if (P === p) brancher(); }, 1000); // salon déjà ouvert : on y revient avec le même code
  }
  afficherSalon();
}
// L'onglet peut être rechargé par le téléphone pendant que l'hôte envoie son code : il retrouvera son salon, et ses invités le reconnaîtront.
const memoriserSalon = () => { try { sessionStorage.setItem('quipasse_salon', JSON.stringify({ code: D.code, id: P.id, t: Date.now() })); } catch (e) {} };
const oublierSalon = () => { try { sessionStorage.removeItem('quipasse_salon'); } catch (e) {} if (/^#duel-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); };
const identifiant = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => (x % 36).toString(36)).join('');

/* ---------- Messages ---------- */
// t : 'e' état complet, 'p' mesure d'horloge, 'o' sa réponse, 'x' refus d'entrer, 'a' demande d'ami (js/amis.js). Seul l'hôte envoie `js`, la liste des joueurs.
function message() {
  const m = D.moi, o = { t: 'e', v: VERSION, id: P.id, k: ++P.k, m: P.m, nom: m.nom, te: Jeu.garage.coder(m.tenue), d: P.d ?? null, r: m.pret,
    s: m.score, l: m.lives, n: m.niveau, q: m.numero, mi: m.minis, ko: m.ko, f: m.fin, ab: m.abandon, rev: m.revanche };
  return D.role === 'h' ? { ...o, g: P.graine, ok: D.phase !== 'echauffement', js: D.joueurs.map(j => j.id) } : o;
}
function informer(plus) {
  if (!P || !P.relais || D.role === 'h' && D.joueurs.length < 2) return;
  copier();
  P.relais.envoyer({ ...message(), ...plus });
}
function copier() {
  if (!D.moi || D.moi.fin || D.phase !== 'partie') return;
  Object.assign(D.moi, { score: S.score, lives: S.lives, niveau: S.niveau, numero: S.n + 1 });
}
const entier = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const estId = x => typeof x === 'string' && /^[A-Za-z0-9]{8,20}$/.test(x);
function valide(o) {
  return entier(o.k, 1, 1e12) && entier(o.m, 0, 9999) && (o.d == null || entier(o.d, 0, 1e12)) && entier(o.s, 0, 9999999) && entier(o.l, 0, 3)
    && entier(o.n, 1, 9999) && entier(o.q, 1, 99999) && (o.ko == null || entier(o.ko, 0, 1e9))
    && Array.isArray(o.mi) && o.mi.length <= 9 && o.mi.every(x => x == null || entier(x, 0, 1e9))
    && (o.js === undefined || entier(o.g, 0, 1e9) && Array.isArray(o.js) && entier(o.js.length, 1, PLACES) && o.js.every(estId) && new Set(o.js).size === o.js.length);
}
function recu(o) {
  if (!o || !estId(o.id) || o.id === P.id) return;
  if (o.t === 'p' || o.t === 'o') {
    if (o.pour !== P.id) return;
    if (o.t === 'o') { if (o.id === P.hote) mesurer(o); }
    else if (D.role === 'h' && Number.isFinite(o.p) && trouver(o.id)) P.relais.envoyer({ t: 'o', id: P.id, pour: o.id, p: o.p, h: now() });
    return;
  }
  if (o.t === 'a') { if (o.pour === P.id && trouver(o.id)) Jeu.amis.message(o, trouver(o.id)); return; } // devenir amis
  const dehors = ['connexion', 'salon'].includes(D.phase);
  if (o.t === 'x') {
    if (D.role === 'i' && o.pour === P.id && !P.admis && dehors) erreur(o.c === 'encours' ? 'La partie a déjà commencé. Demande un nouveau code, ou crée le tien.' : 'Ce salon est complet : 4 joueurs au plus. Demande un nouveau code, ou crée le tien.');
    return;
  }
  if (o.t !== 'e') return;
  if (o.v !== VERSION) { if (dehors && !P.admis) ancienne(o); return; }
  if (!valide(o)) return;
  const vu = trouver(o.id);
  if (vu) { vu.vues = now(); if (o.k <= vu.k) return; }
  if (D.role === 'h') { if (!vu && !accueillir(o)) return; }
  else if (o.js) suivre(o);
  const j = P && trouver(o.id);
  if (!j) return;
  Object.assign(j, { k: o.k, vues: now(), nom: typeof o.nom === 'string' ? Jeu.propre(o.nom) : '', tenue: Jeu.garage.decoder(o.te) });
  if (o.m === P.m) lireEtat(j, o);
  avancer();
  if (P && o.x === true && trouver(o.id)) depart(j, o.lent === true);
  afficherSalon();
}
// Un téléphone resté à l'ancien jeu : les messages ne se comprennent pas, on le dit au lieu d'attendre pour rien.
function ancienne(o) {
  if (D.role === 'i') { if (o.pour === P.id) erreur('Ton pote a une ancienne version du jeu. Fermez et rouvrez le jeu tous les deux.'); }
  else if (o.k > 0 && !o.pour) $('duelMsg').textContent = 'Un pote a une ancienne version : il doit fermer et rouvrir le jeu.';
}
// Chez l'hôte : un nouveau venu.
function accueillir(o) {
  if (o.x === true) return false;
  if (D.phase !== 'salon' || D.joueurs.length >= PLACES) { P.relais.envoyer({ t: 'x', id: P.id, pour: o.id, c: D.phase === 'salon' ? 'plein' : 'encours' }); return false; }
  D.joueurs.push(joueur(o.id)); $('qr').hidden = $('amis').hidden = true; $('duelMsg').textContent = '';
  if (P.robot) { manche(1); return true; }
  [660, 880].forEach((f, i) => note(f, i * 0.09, 0.14, 0.18)); vibrer(40); informer();
  return true;
}
// Chez un invité : la liste de l'hôte, et le lancement d'une manche.
function suivre(o) {
  const dedans = o.js.includes(P.id), ranger = () => { D.joueurs = o.js.map(id => id === P.id ? D.moi : trouver(id) || joueur(id)); };
  if (!P.hote) { if (!dedans) return; P.hote = o.id; }
  if (o.id !== P.hote) return;
  P.admis = dedans;
  const dehors = ['connexion', 'salon'].includes(D.phase);
  if (dedans && o.m > P.m && (dehors || D.phase === 'fini' && D.moi.revanche)) { P.graine = o.g; ranger(); manche(o.m); }
  else if (dedans && !o.m && dehors) { const arrive = D.phase === 'connexion'; P.graine = o.g; D.phase = 'salon'; ranger(); if (arrive) { $('duelMsg').textContent = ''; note(880, 0, 0.14, 0.18); sonder(); } }
  else if (!dedans && o.m > P.m && D.phase === 'fini') { P.parti = true; revanche(); }
}
function lireEtat(j, o) {
  let touche = false;
  j.revanche = j.revanche || o.rev === true; j.d = o.d ?? null;
  o.mi.forEach((x, i) => { if (x != null) j.minis[i] ??= x; });
  if (D.phase === 'salon') { j.pret = o.r === true; return; }
  j.pret = j.pret || o.r === true;
  if (!j.fin) {
    touche = o.l < j.lives;
    Object.assign(j, { score: o.s, lives: o.l, niveau: o.n, numero: o.q });
    if (o.f === true) { Object.assign(j, { fin: true, ko: o.ko ?? null, abandon: o.ab === true }); if (o.ko != null && !aDeux() && D.phase === 'partie' && !D.moi.fin) Jeu.flotte(`💥 ${nomDe(j)} éliminé`); }
  }
  if (D.phase === 'echauffement') {
    if (j.id === P.hote && o.d != null) { if (P.d !== o.d) { P.d = o.d; compterEssai(); informer(); } if (o.ok === true && P.nMesures) demarrer(); }
    else if (D.role === 'h' && P.d != null && enLice().every(x => x === D.moi || x.d === P.d) && aTemps(now())) { demarrer(); informer(); } // tous ont confirmé l'instant de départ
  }
  if (D.phase === 'fini') revanche();
  if (P.vu) tableau();
  barre(); if (touche) secouer(j);
}
// Quelqu'un s'en va, ou ne donne plus de nouvelles. À deux, c'est fini ; à plusieurs, il est éliminé et les autres continuent.
function depart(j, lent) {
  if (['connexion', 'salon'].includes(D.phase)) {
    if (j.id === P.hote) return erreur(`${nomDe(j)} a fermé le salon. Demande un nouveau code, ou crée le tien.`);
    D.joueurs = D.joueurs.filter(x => x !== j); return afficherSalon();
  }
  const prep = D.phase !== 'partie' && D.phase !== 'fini';
  if (prep && lent) return arreter(LENT);
  if (D.phase !== 'fini' && !j.fin && (aDeux() || prep && (enLice().length < 3 || D.phase === 'echauffement' && j.id === P.hote))) { const nom = nomDe(j); j.parti = true; return arreter(P.lien === 'ouvert' ? nom + ' est parti' : 'Ta connexion est coupée'); }
  j.parti = true;
  if (D.phase === 'fini') return revanche();
  if (!j.fin) Object.assign(j, { fin: true, abandon: true, ko: prep ? 0 : Math.max(0, Math.round(j.vues - P.t0)) });
  barre(); if (P.vu) tableau(); avancer();
}

/* ---------- Horloge commune : chaque invité convertit l'heure de l'hôte dans la sienne ---------- */
const sonder = () => { if (P && P.hote && P.relais) P.relais.envoyer({ t: 'p', id: P.id, pour: P.hote, p: now() }); };
function mesurer(o) {
  const trajet = now() - o.p;
  if (!Number.isFinite(o.h) || !(trajet >= 0 && trajet < 5000)) return;
  P.mesures.push({ trajet, ecart: o.h + trajet / 2 - now() });
  if (P.mesures.length > 12) P.mesures.shift();
  if (++P.nMesures < MESURES) setTimeout(sonder, 60);
  caler();
}
function caler() {
  if (P.d == null) return;
  const t0 = P.d - (D.role === 'h' ? 0 : P.mesures.reduce((a, b) => b.trajet < a.trajet ? b : a).ecart);
  // En pleine partie, on ne recale que si une horloge s'est arrêtée (téléphone en veille).
  if (P.t0 != null && (D.phase === 'decompte' || Math.abs(t0 - P.t0) > 250) || D.phase === 'echauffement') P.t0 = t0;
}
function demarrer() { caler(); D.phase = 'decompte'; $('hint').textContent = ''; $('decompte').classList.add('on'); }

/* ---------- Déroulement ---------- */
function manche(m) {
  nettoyer(); Jeu.amis?.rappeler(); if (!P.robot) oublierSalon();
  D.joueurs = D.joueurs.filter(j => !j.parti); for (const j of D.joueurs) Object.assign(j, neuf(), { vues: now() });
  Object.assign(P, { m, d: null, t0: null, commence: now(), propose: 0, essais: 0, chiffre: null, essaiFini: false, visible: 0, parti: false, motif: '', mini: null, tombe: false, vu: false, compte: false });
  Object.assign(D, { phase: 'echauffement', resultat: null });
  P.graineM = P.graine + m * 7919;
  Jeu.nouvellePartie(P.graineM);
  app.classList.add('enDuel');
  $('pauseBtn').textContent = '✕'; $('pauseBtn').setAttribute('aria-label', 'Quitter le défi');
  const faciles = SC.filter(s => s.lvl <= 2 && s.mode !== 'choix');
  Object.assign(S, { phase: 'duel', essai: true, limit: 15, sTime: 15, seq: Jeu.serieDuel(P.graineM) });
  Jeu.montrer(faciles[Math.floor(Jeu.rng(P.graineM)() * faciles.length)]);
  $('hint').textContent = 'Échauffement : ça ne compte pas !';
  Jeu.bandeau(); barre(); veiller();
  Jeu.annoncer('ÉCHAUFFEMENT', 'Un essai pour rien, et c’est parti');
  informer(); sonder();
}
function essai(juste, ms) {
  S.essai = false;
  Jeu.flotte(juste ? 'BIEN JOUÉ !' : 'RATÉ !');
  if (!juste) $('hint').textContent = Jeu.bonneReponse(S.cur);
  Jeu.apres(juste ? Math.min(ms, 1200) : 1800, () => { P.essaiFini = true; $('hint').textContent = P.robot ? 'Prêt !' : `Prêt ! On attend ${aDeux() ? nomDe(autres()[0]) : 'les autres'}…`; avancer(); });
}
// L'accord vient de faire un aller-retour : il faut encore un demi-trajet pour l'annoncer aux invités, puis 3 s de décompte.
const aTemps = t => P.d - t >= 3000 + (t - P.propose) / 2;
const compterEssai = () => { if (++P.essais === 3) $('hint').textContent = 'Connexion lente : on cale le départ…'; };
function avancer() {
  if (!P || D.joueurs.length < 2 || ['connexion', 'salon'].includes(D.phase)) return;
  const { moi } = D, t = now();
  if (D.phase === 'echauffement') {
    if (D.role === 'h' && t - P.commence > ACCORD) return arreter(LENT, { lent: true });
    if (P.essaiFini && !moi.pret && (D.role === 'h' || P.nMesures >= MESURES)) { moi.pret = true; informer(); }
    // L'hôte fixe le départ ; sans confirmation de tous à temps, il le repousse, avec 1 s de marge en plus à chaque essai.
    if (D.role === 'h' && enLice().every(j => j.pret) && (P.d == null || !aTemps(t))) {
      P.propose = t; P.d = Math.round(t + Math.min(10000, 4000 + 1000 * P.essais)); compterEssai(); informer();
    }
  }
  if (D.phase === 'decompte') {
    const reste = P.t0 - t, chiffre = reste > 3000 ? 'PRÊT ?' : reste > 0 ? String(Math.ceil(reste / 1000)) : 'PARTEZ !';
    if (chiffre !== P.chiffre) {
      P.chiffre = $('decompte').textContent = chiffre;
      $('decompte').classList.toggle('mot', chiffre.length > 1);
      if (!calme.matches) $('decompte').animate([{ transform: 'scale(1.7)', opacity: 0.2 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: 'ease-out' });
      if (reste <= 0) { note(1047, 0, 0.5, 0.3, 'square'); vibrer(120); } else if (reste <= 3000) note(523, 0, 0.16, 0.25, 'square');
    }
    if (reste <= 0) partie();
  }
  if (D.phase === 'partie') {
    S.gTime = tempsJeu(t - P.t0) / 1000;
    if (S.gTime >= SUBITE && !S.mortSubite && !moi.fin) { S.mortSubite = true; Jeu.annoncer('MORT SUBITE !', 'Plus de bonus, de moins en moins de temps'); [330, 311, 294, 277].forEach((f, i) => note(f, i * 0.13, 0.2, 0.25, 'square')); vibrer([80, 60, 80, 60, 160]); }
    // Plus que moi en vie : j'arrête, et je le dis. Personne d'autre ne peut avoir vu la même chose.
    if (!moi.fin && enLice().length === 1) { copier(); moi.fin = true; S.phase = 'over'; Jeu.stopper(); informer(); }
    miniJeu(t - P.t0);
    if (!enLice().length) resoudre();
  }
  if (D.phase === 'fini') {
    for (const j of presents()) if (t - j.vues > PARTI) { j.parti = true; revanche(); }
    if (D.role === 'h' && moi.revanche && !P.parti && presents().length && presents().every(j => j.revanche)) manche(P.m + 1);
    return;
  }
  const la = presents(), silences = la.map(j => t - j.vues);
  if (la.length && Math.min(...silences) > PARTI) return arreter(P.lien === 'ouvert' ? la.length > 1 ? 'La connexion est perdue' : nomDe(la[0]) + ' est parti' : 'Ta connexion est coupée');
  if (!aDeux()) for (const [i, j] of la.entries()) if (silences[i] > PARTI + 1500) return depart(j); // lui s'est déjà arrêté tout seul, à 15 s
  const muets = la.filter(muet).map(j => j.id).join();
  if (muets !== (P.muets || '')) { P.muets = muets; barre(); }
}
function tic() {
  const t = now();
  if (t - P.battement > 3000 && ['connexion', 'salon'].includes(D.phase)) for (const j of D.joueurs) j.vues = t; // le téléphone sortait de veille : les autres sont peut-être toujours là
  P.battement = t;
  informer(); sonder(); Jeu.pas(); Jeu.amis?.tic();
  if (!P || !['connexion', 'salon'].includes(D.phase)) return;
  if (D.role === 'h') for (const j of autres()) if (t - j.vues > PARTI) depart(j); // il reviendra tout seul s'il est encore là
  const seul = D.joueurs.length < 2, hote = trouver(P.hote);
  if (seul ? t - P.debut > ATTENTE : hote && t - hote.vues > ATTENTE) return erreur('Personne n’est venu. Crée un nouveau code quand vous êtes prêts tous les deux.');
  afficherSalon();
}
function partie() {
  D.phase = 'partie'; S.n = 0;
  const p = P, m = P.m; setTimeout(() => { if (P === p && P.m === m) $('decompte').classList.remove('on'); }, 650);
  Jeu.suivante(); barre(); informer();
}
const limiteDuel = (score, sec) => sec < SUBITE ? Jeu.limite(score) : Math.max(1, Jeu.limite(score) - 0.5 * (1 + Math.floor((sec - SUBITE) / 30)));

/* ---------- Mini-jeux du défi (24/12/2026) : à chaque minute de jeu, tout s'arrête et le même mini-jeu s'ouvre chez tous ----------
   Réussi : une vie rendue, 3 au plus. Raté : rien. Plus aucun après la mort subite. Le chronomètre du match ne compte pas ces pauses.
   `minis[i]` : instant où le joueur a fini le i-ième, sur l'horloge commune. La reprise se calcule avec ceux de tous : la même partout. */
const REGLES = { minute: 60000, lire: 10000, butoir: 28000, duree: 31000, apres: 4000 };
function pauses() {
  const l = []; let debut = REGLES.minute;
  for (let i = 0; (i + 1) * REGLES.minute < SUBITE * 1000 && i < 2; i++) {
    const finis = D.joueurs.filter(j => !j.fin || j.minis[i] != null).map(j => j.minis[i]);
    const fin = debut + (finis.length && finis.every(x => x != null) ? Math.min(REGLES.duree, Math.max(0, ...finis.map(x => x - debut)) + REGLES.apres) : REGLES.duree);
    l.push({ debut, fin }); debut = fin + REGLES.minute;
  }
  return l;
}
const tempsJeu = T => pauses().reduce((t, p) => t - Math.max(0, Math.min(T, p.fin) - p.debut), T);
function miniJeu(T) {
  const { moi } = D, l = pauses(), i = l.findIndex(p => T >= p.debut && T < p.fin);
  if (P.mini && (i !== P.mini.i || moi.fin)) { P.mini.jeu.arreter(); P.mini = null; if (!moi.fin) { Jeu.ecran(null); Jeu.enchainer(); informer(); } }
  if (i < 0 || moi.fin) return;
  if (!P.mini) {
    Jeu.stopper(); Jeu.expliquer('');
    const cles = Jeu.melange(Jeu.manches.courts(), Jeu.rng(P.graineM));
    P.mini = { i, jeu: Jeu.manches.lancer(null, cles[i], { graine: P.graineM + i, rendu: () => { moi.minis[i] ??= Math.round(now() - P.t0); informer(); } }) };
  }
  const { jeu } = P.mini, depuis = T - l[i].debut;
  if (moi.minis[i] == null) { if (depuis >= REGLES.butoir) jeu.couper(); else if (depuis >= REGLES.lire) jeu.partir(); else jeu.dire(`J’AI COMPRIS (${Math.ceil((REGLES.lire - depuis) / 1000)})`); }
  else { const reste = enLice().filter(j => j.minis[i] == null); jeu.dire(reste.length ? P.robot ? 'LE ROBOT RÉFLÉCHIT…' : 'ON ATTEND LES AUTRES…' : `ON REPREND DANS ${Math.max(1, Math.ceil((l[i].fin - T) / 1000))}`, true); }
}

/* ---------- KO, classement, fin ---------- */
function ko(ms) {
  if (D.phase !== 'partie' || D.moi.fin) return;
  copier();
  Object.assign(D.moi, { fin: true, ko: Math.max(0, Math.round(now() - P.t0)) });
  P.visible = now() + ms;
  const p = P, m = P.m;
  if (enLice().length > 1) setTimeout(() => { if (P === p && P.m === m && D.phase === 'partie') tomber(); }, ms); // les autres jouent encore : bombe, puis on regarde la fin
  informer(); avancer();
}
function tomber() {
  P.tombe = true; compter('defaite'); S.phase = 'over'; S.essai = false; Jeu.stopper();
  const p = P, m = P.m; bombe(() => { if (P === p && P.m === m) { P.vu = true; ecranFin(); } });
}
// Place : 1 + le nombre de ceux qui ont tenu plus longtemps. Deux KO au même instant : même place.
const tenu = j => j.ko ?? Infinity, rang = j => 1 + D.joueurs.filter(x => tenu(x) > tenu(j) + MEME_INSTANT).length;
function resoudre() {
  terminer(rang(D.moi) > 1 ? 'defaite' : D.joueurs.filter(j => rang(j) === 1).length > 1 ? 'egalite' : 'victoire');
}
// Une seule fois par manche : le score au tableau, la série et les couronnes.
function compter(resultat) {
  if (P.compte) return; P.compte = true;
  if (S.n || S.score) Jeu.noterRecord(P.robot ? 'robot' : 'duel');
  if (P.robot) return;
  if (resultat === 'defaite') garder('victoires', 0);
  if (resultat === 'victoire') { garder('victoires', serieVictoires() + 1); garder('couronnes', (+lire('couronnes') || 0) + 1); }
}
function terminer(resultat) {
  D.phase = 'fini'; D.resultat = resultat; S.phase = 'over'; S.essai = false;
  Jeu.manches.arreter(); P.mini = null; compter(resultat);
  if (P.tombe) { if (P.vu) ecranFin(); return; } // la bombe est déjà tombée : l'écran se complète
  const p = P, m = P.m;
  setTimeout(() => {
    if (P !== p || P.m !== m) return;
    Jeu.stopper(); P.vu = true;
    if (resultat === 'defaite') bombe(ecranFin); else ecranFin();
  }, Math.max(0, P.visible - now()));
}
const serieVictoires = () => +lire('victoires') || 0;
// Défi arrêté sans vainqueur : plus de nouvelles, ou l'autre est parti avant le départ.
const LENT = 'La connexion est trop lente pour partir ensemble. Rapproche-toi du Wi-Fi et réessaie.';
function arreter(motif, plus) {
  copier();
  P.motif = motif;
  informer({ x: true, ...plus });
  P.relais.fermer(); P.parti = true; P.visible = 0;
  terminer('arret');
}
// Quitter pour de bon. En pleine partie, c'est un abandon.
function quitter() {
  if (!P) return;
  if (D.phase === 'partie') {
    if (!D.moi.fin) { copier(); Object.assign(D.moi, { fin: true, abandon: true, ko: Math.max(0, Math.round(now() - P.t0)) }); }
    if (D.moi.ko != null) compter('defaite');
  }
  if (P.dejaOuvert && !P.parti) informer({ x: true });
  fermer();
}
function fermer() {
  clearInterval(P.tic); Jeu.amis?.annuler();
  if (P.relais) P.relais.fermer();
  Jeu.manches.arreter();
  P = D = S.duel = null; S.essai = false;
  oublierSalon(); nettoyer(); dormir();
  app.classList.remove('enDuel');
  $('pauseBtn').textContent = '⏸'; $('pauseBtn').setAttribute('aria-label', 'Mettre en pause');
}
function sortie() {
  const enJeu = D.phase === 'partie';
  Jeu.textesPause('Quitter le défi ?', enJeu ? `Le temps continue de couler ! Si tu pars, ${P.robot ? 'le robot gagne' : aDeux() ? nomDe(autres()[0]) + ' gagne' : 'tu es éliminé'}.` : 'La partie n’a pas encore commencé.', 'CONTINUER', enJeu ? 'ABANDONNER' : 'ACCUEIL');
}
function abandonner() {
  if (D.phase !== 'partie') return Jeu.accueil();
  Jeu.stopper(); Jeu.ecran(null); S.phase = 'over';
  D.moi.abandon = true; ko(0);
}
// L'écran reste allumé pendant l'attente et le défi.
let veille = null;
const veiller = () => { try { navigator.wakeLock?.request('screen').then(v => { dormir(); veille = v; if (!P) dormir(); }, () => {}); } catch (e) {} };
const dormir = () => { if (veille) veille.release().catch(() => {}); veille = null; };

/* ---------- Salon, sur l'accueil ---------- */
const creer = () => ouvrir({});
function rejoindre(txt) {
  const { lireCode } = window.Relais, code = lireCode(txt) || lireCode(String(txt).replace(/\s/g, ''));
  if (code && !(D && D.role === 'h' && D.code === code)) { $('codeIn').value = code; return ouvrir({ code, hote: false }); }
  if (!code && Jeu.defier(txt)) return;
  if (!P) ouvrirPanneau();
  $('duelMsg').textContent = code ? 'C’est ton propre code : envoie-le à tes potes.' : 'Code invalide. Ce sont 4 lettres et chiffres, comme K7M2.';
}
function ouvrirPanneau() { if (!$('accueil').classList.contains('duelOuvert')) Jeu.accueil(); $('accueil').classList.add('duelOuvert'); $('duel').className = 'echec'; $('duelTitre').textContent = 'DÉFIE TES POTES'; $('duelInfo').textContent = 'Crée un salon, ou entre le code de ton pote.'; $('duelCreer').textContent = 'CRÉER UN SALON'; }
function erreur(txt) {
  const hote = D.role === 'h';
  fermer();
  $('duel').className = 'echec'; $('duelTitre').textContent = 'DÉFIE TES POTES'; $('duelInfo').textContent = txt;
  $('duelCreer').textContent = hote ? 'RÉESSAYER' : 'CRÉER MON SALON';
}
function afficherSalon() {
  if (!P || P.robot || !['connexion', 'salon'].includes(D.phase)) return;
  const hote = D.role === 'h', pret = D.phase === 'salon', l = D.joueurs, salle = pret && l.length > 1, coupe = P.dejaOuvert && P.lien !== 'ouvert', libres = PLACES - l.length;
  $('duel').className = salle ? 'salle' : hote ? 'attente' : 'cherche';
  $('duelTitre').textContent = salle ? 'LE SALON' : 'DÉFIE TES POTES';
  const code = hote && !pret ? '····' : D.code;
  if ($('duelCode').textContent !== code) $('duelCode').textContent = code;
  $('duelCopier').disabled = $('duelPartager').disabled = $('duelQr').disabled = $('duelAmis').disabled = !pret;
  const attendus = l.filter(j => !j.pret || j !== D.moi && muet(j)), chef = trouver(P.hote);
  $('duelInfo').textContent = coupe ? 'Connexion coupée, on la rétablit…'
    : salle ? hote ? attendus.length ? libres ? `Encore ${libres} place${libres > 1 ? 's' : ''} : envoie le code à tes potes.` : 'Le salon est complet !' : 'Tout le monde est prêt : à toi de lancer !'
      : chef && muet(chef) ? `${nomDe(chef)} revient, on l’attend…` : D.moi.pret ? attendus.length ? `On attend ${lesNoms(attendus)}…` : `C’est ${chef ? nomDe(chef) : 'l’hôte'} qui lance la partie.` : 'Dis que tu es prêt !'
    : hote ? pret ? 'Envoie ce code à tes potes : vous pouvez jouer de 2 à 4.' : 'On prépare ton salon…'
    : now() - P.debut > 4000 ? 'Ton pote n’est pas encore là. Dis-lui d’ouvrir le jeu : tu entreras tout seul.' : 'On cherche le salon…';
  const go = $('duelGo');
  go.disabled = hote && attendus.length > 0; go.classList.toggle('sec', !hote && D.moi.pret);
  go.textContent = hote ? attendus.length ? `ON ATTEND ${(attendus.length > 1 ? attendus.length + ' joueurs' : nomDe(attendus[0])).toUpperCase()}` : `LANCER À ${l.length}` : D.moi.pret ? 'PRÊT ✓ (ANNULER)' : 'JE SUIS PRÊT';
  // Les cartes ne sont refaites que si quelque chose change.
  const cartes = l.map((j, i) => [nomDe(j), Jeu.garage.coder(j.tenue), i === 0, j === D.moi, j !== D.moi && muet(j) ? '…' : i === 0 ? 'crée la partie' : j.pret ? '✓ prêt' : 'pas prêt', j.pret && !(j !== D.moi && muet(j)), salle && j !== D.moi ? Jeu.amis?.lienDe(j.id) : null]), signe = JSON.stringify([salle, cartes]);
  if (signe === P.carte) return;
  P.carte = signe;
  $('duelGens').replaceChildren(...Array.from({ length: PLACES }, (_, i) => {
    const j = l[i], li = el('li', '', j ? cartes[i][5] ? 'pret' : '' : 'vide');
    if (!j) { li.append(el('i', '+'), el('b', salle ? 'Place libre' : 'Libre')); return li; }
    const auto = el('i'); auto.innerHTML = Jeu.garage.image(j.tenue); // dessin de la maison : la tenue reçue a été triée dans les rayons du garage
    li.append(auto, el('b', (i ? '' : '👑 ') + cartes[i][0] + (j === D.moi ? ' (toi)' : '')), el('small', cartes[i][4] + (cartes[i][6] === 'ami' ? ' · 💜 ami' : '')));
    const lien = cartes[i][6], b = { aucun: ['+ AMI', () => Jeu.amis.demander(j.id)], envoi: ['DEMANDÉ…'], calcul: ['DEMANDÉ…'], recue: ['ACCEPTER L’AMI', () => Jeu.amis.accepter(j.id)] }[lien];
    if (b) { const e = el('button', b[0], lien); e.disabled = !b[1]; e.onclick = b[1]; li.append(e); }
    return li;
  }));
}
$('duelGo').onclick = () => {
  if (!P || D.phase !== 'salon') return;
  if (D.role === 'i') { D.moi.pret = !D.moi.pret; if (D.moi.pret) note(880, 0, 0.14, 0.18); informer(); return afficherSalon(); }
  if (D.joueurs.length > 1 && autres().every(j => j.pret && !muet(j))) manche(1); else afficherSalon();
};
async function copierCode() {
  try { await navigator.clipboard.writeText(D.code); $('duelCopier').textContent = 'COPIÉ ✓'; }
  catch (e) { getSelection().selectAllChildren($('duelCode')); $('duelCopier').textContent = 'CODE SÉLECTIONNÉ'; }
  setTimeout(() => { $('duelCopier').textContent = 'COPIER LE CODE'; }, 2000);
}
$('duelBtn').onclick = creer;
$('duelCreer').onclick = creer;
$('duelCopier').onclick = copierCode;
$('duelPartager').onclick = async () => {
  await Jeu.partager(`Je te défie sur « Qui passe ? » 🚦 Code : ${D.code}${Jeu.lienVers('duel-' + D.code)}`, $('duelPartager'), $('duelLien'));
  setTimeout(() => { $('duelPartager').textContent = 'PARTAGER'; }, 2000);
};
// QR code du lien : le pote le scanne avec l'appareil photo et entre dans le salon, sans rien taper.
$('duelQr').onclick = () => { $('qrDessin').innerHTML = window.QR.svg(Jeu.lienVers('duel-' + D.code).trim() || D.code) || ''; $('qrCode').textContent = D.code; $('qr').hidden = false; };
$('qrFermer').onclick = () => { $('qr').hidden = true; };
$('duelRejoindre').onclick = () => { $('codeIn').blur(); rejoindre($('codeIn').value); };
$('codeIn').onkeydown = e => { if (e.key === 'Enter') $('duelRejoindre').click(); };
$('duelRobot').onclick = () => { $('robots').hidden = false; };
$('robotsFermer').onclick = () => { $('robots').hidden = true; };
for (const b of document.querySelectorAll('#robots [data-niveau]')) b.onclick = () => ouvrir({ robot: b.dataset.niveau });
$('duelX').onclick = () => Jeu.accueil();

/* ---------- Barre des adversaires : une ligne à deux, une case chacun à trois ou quatre ---------- */
function barre() {
  const prep = D.phase === 'echauffement' || D.phase === 'decompte', b = $('adversaire'), l = autres(), a = l[0];
  if (!a) return;
  b.classList.toggle('plusieurs', l.length > 1);
  if (l.length > 1) {
    b.classList.remove('coupe');
    $('aPlus').replaceChildren(...l.map(j => { const c = el('div', '', j.fin && j.ko != null ? 'hors' : ''); c.append(el('span', nomDe(j)), el('b', j.fin && j.ko != null ? '💥 éliminé' : muet(j) ? 'coupé…' : prep ? j.pret ? 'Prêt !' : 's’échauffe…' : `${Jeu.coeurs(j.lives)} ${j.score}`)); return c; }));
    return;
  }
  const perdu = muet(a);
  b.classList.toggle('coupe', perdu);
  $('aNom').textContent = P.robot ? `🤖 Robot ${ROBOTS[P.robot].nom}` : '😎 ' + nomDe(a);
  $('aVies').textContent = prep ? '' : Jeu.coeurs(a.lives);
  $('aNiveau').textContent = prep ? '' : `Niv. ${a.niveau} · n° ${a.numero}`;
  $('aScore').textContent = perdu ? P.lien === 'ouvert' ? `Connexion de ${nomDe(a)} perdue…` : 'Ta connexion est coupée…' : prep ? a.pret ? 'Prêt !' : 's’échauffe…' : a.score;
}
function secouer(j) {
  note(300, 0, 0.18, 0.14, 'square', 140);
  (aDeux() ? $('adversaire') : $('aPlus').children[autres().indexOf(j)])?.animate(calme.matches ? [{ background: '#e5262b' }, {}] : [0, -9, 8, -6, 5, -2, 0].map(x => ({ transform: `translateX(${x}px)`, background: '#b3202a' })), { duration: 450 });
}

/* ---------- Écran de fin. À trois ou quatre, l'éliminé y suit la fin en direct ---------- */
const TITRES = { victoire: 'VICTOIRE !', defaite: 'PERDU !', egalite: 'ÉGALITÉ !', arret: 'DÉFI ARRÊTÉ' };
const eme = n => n === 1 ? '1er' : n + 'e';
function ecranFin() {
  const enCours = D.phase === 'partie', r = enCours ? 'defaite' : D.resultat, { moi } = D, deux = aDeux(), autre = autres()[0], lui = nomDe(autre), n = D.joueurs.length;
  const raison = { victoire: !deux ? 'Tu es le dernier en vie !' : autre.abandon ? lui + ' a abandonné' : lui + ' n’a plus de vies', defaite: !deux ? enCours ? 'Éliminé ! La partie continue…' : `Tu finis ${eme(rang(moi))} sur ${n}` : moi.abandon ? 'Tu as abandonné' : 'Tu n’as plus de vies', egalite: 'KO au même instant !', arret: P.motif }[r];
  $('over').className = `ov duelFin ${r}${deux ? '' : ' plusieurs'}${enCours ? ' suite' : ''}`;
  Jeu.ecran('over');
  $('choix').classList.remove('on');
  $('overTitre').textContent = TITRES[r];
  $('oSous').textContent = raison;
  $('oMoi').textContent = moi.score; $('oLui').textContent = autre.score; $('oLuiNom').textContent = lui;
  $('oMoiPlus').textContent = `Niveau ${moi.niveau} · n° ${moi.numero}`; $('oLuiPlus').textContent = `Niveau ${autre.niveau} · n° ${autre.numero}`;
  $('oRegle').innerHTML = '';
  if (r === 'defaite') { if (P.fendu !== P.m) { P.fendu = P.m; fissurer(); } if (!moi.abandon) Jeu.regleRatee(); }
  const suite = serieVictoires(), total = +lire('couronnes') || 0;
  $('oCouronnes').textContent = '';
  if (r === 'victoire' && !P.robot) for (const c of suite > 5 ? ['👑 × ' + suite] : Array(suite).fill('👑')) $('oCouronnes').append(el('span', c));
  $('oSerie').textContent = enCours ? '' : P.robot ? 'Entraînement : ne compte pas dans tes couronnes'
    : r === 'victoire' ? `${suite > 1 ? suite + ' victoires de suite' : 'Première de la série'} · ${total} couronne${total > 1 ? 's' : ''} au total`
    : r === 'defaite' ? 'Ta série repart à zéro' + (total ? ` · ${total} couronne${total > 1 ? 's' : ''} au total` : '') : 'Ta série ne change pas';
  tableau(); revanche();
  if (r === 'victoire') couronner();
}
// Classement à trois ou quatre : place, véhicule, pseudo, score. En direct tant que la partie dure.
function tableau() {
  if (aDeux()) return;
  const enCours = D.phase === 'partie';
  $('oTable').replaceChildren(...[...D.joueurs].sort((a, b) => rang(a) - rang(b) || b.score - a.score).map(j => {
    const vif = enCours && !j.fin, li = el('li', '', (j === D.moi ? 'moi ' : '') + (vif ? 'vif' : '')), auto = el('i'), qui = el('span'), n = rang(j);
    auto.innerHTML = Jeu.garage.image(j.tenue);
    qui.append(el('b', nomDe(j) + (j === D.moi ? ' (toi)' : '')), el('small', vif ? muet(j) ? 'connexion perdue…' : P.mini || pauses().some(p => now() - P.t0 >= p.debut && now() - P.t0 < p.fin) ? '🎲 mini-jeu' : Jeu.coeurs(j.lives) : D.resultat === 'arret' ? '' : j.ko == null ? 'dernier en vie' : j.abandon ? 'a quitté la partie' : `a tenu ${Jeu.duree(tempsJeu(j.ko) / 1000)}`));
    li.append(el('em', D.resultat === 'arret' ? '–' : vif ? '▶' : n === 1 ? '👑' : eme(n)), auto, qui, el('strong', String(j.score))); return li;
  }));
}
// L'écran du perdant reste fendu.
function fissurer() {
  let d = '';
  for (let i = 0; i < 13; i++) {
    let a = i / 13 * 2 * Math.PI + alea(-0.15, 0.15), x = 200, y = 330, l = 26;
    d += 'M200 330';
    for (let j = 0; j < 9; j++, l *= 1.32) { a += alea(-0.24, 0.24); x += l * Math.cos(a); y += l * Math.sin(a); d += ` L${x.toFixed()} ${y.toFixed()}`; if (j === 3) d += ` l${(l * Math.cos(a + 0.9)).toFixed()} ${(l * Math.sin(a + 0.9)).toFixed()} M${x.toFixed()} ${y.toFixed()}`; }
  }
  $('fissures').innerHTML = `<path d="${d}" fill="none" stroke="#0009" stroke-width="5"/><path d="${d}" fill="none" stroke="#ffd9c0" stroke-width="1.4" opacity=".5"/>`;
}
function revanche() {
  if (D.phase !== 'fini') return;
  const { moi } = D, b = $('revanche'), la = presents(), chef = D.role === 'h' ? moi : trouver(P.hote), ferme = P.fermeture = P.parti || !la.length || !chef || chef.parti;
  b.disabled = !ferme && moi.revanche;
  b.textContent = ferme ? 'NOUVEAU DÉFI' : 'REVANCHE';
  const veulent = la.filter(j => j.revanche), partis = autres().filter(j => j.parti);
  b.classList.toggle('appel', veulent.length > 0 && !moi.revanche && !ferme);
  $('oAttente').textContent = ferme ? D.resultat === 'arret' || !partis.length ? '' : `${lesNoms(partis)} ${partis.length > 1 ? 'sont partis' : 'est parti'}` : moi.revanche ? `On attend ${P.robot ? 'le robot' : lesNoms(la.filter(j => !j.revanche)) || 'le départ'}…`
    : veulent.length ? `${lesNoms(veulent)} ${veulent.length > 1 ? 'veulent leur' : 'veut sa'} revanche !` : '';
}
$('revanche').onclick = () => {
  if (P.fermeture) return P.robot ? ouvrir({ robot: P.robot }) : creer();
  D.moi.revanche = true; revanche(); informer(); avancer();
};

/* ---------- Particules : feu, fumée, éclats, confettis ---------- */
const toile = $('feu'), encre = toile.getContext('2d');
let grains = [], tourne = false, avant = 0;
const lueur = (...couleurs) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); couleurs.forEach((k, i) => g.addColorStop(i / (couleurs.length - 1), k)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c; };
const FEU = lueur('#fffbe0', '#ffd24a', '#ff7a18cc', '#c81e1e55', '#c81e1e00'), FUMEE = lueur('#2b2530e6', '#2b2530a0', '#2b253000');
const alea = (a, b) => a + Math.random() * (b - a);
function semer(n, grain) {
  for (let i = 0; i < n; i++) grains.push({ x: 0, y: 0, vx: 0, vy: 0, g: 0, frein: 0, r: 5, dr: 0, rot: alea(0, 6), vr: alea(-9, 9), age: 0, vie: 1, ...grain(i) });
  if (tourne) return;
  const d = Math.min(2, devicePixelRatio || 1);
  toile.width = app.clientWidth * d; toile.height = app.clientHeight * d;
  tourne = true; avant = now(); requestAnimationFrame(animer);
}
function confettis() {
  if (calme.matches) return;
  const l = app.clientWidth, h = app.clientHeight, couleurs = ['#ffcf1f', '#ff5a5f', '#2ee06f', '#38bdf8', '#c084fc', '#fff'];
  const papier = i => ({ fete: true, frein: 1.3, g: 420, r: alea(4, 8), c: couleurs[i % 6], ruban: alea(5, 12), vie: alea(2, 3.8) });
  for (const cote of [0, 1]) semer(75, i => ({ ...papier(i), x: cote * l, y: h * 0.55, vx: (cote ? -1 : 1) * alea(80, 900), vy: -alea(350, 1300) }));
  semer(70, i => ({ ...papier(i), x: alea(0, l), y: -20, vy: alea(20, 220), g: 130, age: -alea(0.3, 1.8) }));
}
function animer() {
  const t = now(), dt = Math.min(0.05, (t - avant) / 1000), d = toile.width / app.clientWidth; avant = t;
  encre.setTransform(d, 0, 0, d, 0, 0); encre.clearRect(0, 0, app.clientWidth, app.clientHeight);
  grains = grains.filter(p => (p.age += dt) < p.vie && (!p.fete || S.phase === 'over'));
  for (const p of grains) {
    if (p.age < 0) continue;
    const f = Math.exp(-p.frein * dt), k = p.age / p.vie;
    p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.dr * dt; p.rot += p.vr * dt;
    encre.save();
    encre.translate(p.x, p.y);
    encre.globalAlpha = Math.min(1, (1 - k) * 1.8);
    if (p.image) { if (p.image === FEU) encre.globalCompositeOperation = 'lighter'; encre.drawImage(p.image, -p.r, -p.r, 2 * p.r, 2 * p.r); }
    else if (p.onde) { encre.strokeStyle = p.c; encre.lineWidth = 22 * (1 - k); encre.beginPath(); encre.arc(0, 0, p.r, 0, 7); encre.stroke(); }
    else { encre.rotate(p.rot); encre.scale(1, p.ruban ? Math.cos(p.age * p.ruban) : 1); encre.fillStyle = p.c; encre.fillRect(-p.r, -p.r * 0.6, 2 * p.r, 1.2 * p.r); }
    encre.restore();
  }
  if (grains.length) requestAnimationFrame(animer); else { tourne = false; encre.clearRect(0, 0, app.clientWidth, app.clientHeight); }
}
function nettoyer() { grains = []; $('bombe').classList.remove('on'); }

/* ---------- Bombe chez le perdant ---------- */
function bombe(suite) {
  const boite = $('bombe'), dessin = $('bombeDessin'), meche = $('meche'), etincelle = $('etincelle'), { apres } = Jeu;
  Jeu.ecran(null); $('choix').classList.remove('on');
  boite.classList.add('on');
  dessin.style.visibility = 'visible';
  if (calme.matches) {
    boite.animate([{ opacity: 0 }, { opacity: 1 }], 300);
    bruit(1, 0.2, 'highpass', 5000, 7000, 0);
    return apres(1200, () => { sonExplosion(); suite(); });
  }
  const longueur = meche.getTotalLength(), BRULE = 700, BOUM = 2500;
  meche.style.strokeDasharray = longueur; meche.style.strokeDashoffset = 0;
  // Chute, rebond, puis la mèche brûle pendant que la bombe enfle.
  note(1500, 0, 0.5, 0.18, 'sine', 170);
  dessin.animate([{ transform: 'translateY(-110vh) rotate(-25deg)', easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translateY(0) scale(1.18,.8)', offset: 0.5, easing: 'ease-out' },
    { transform: 'translateY(-46px) rotate(5deg)', offset: 0.7, easing: 'ease-in' }, { transform: 'translateY(0) scale(1.07,.93)', offset: 0.88 }, { transform: 'none' }], { duration: 950 });
  apres(475, () => { note(85, 0, 0.35, 0.6, 'sine', 35); vibrer(80); secousse(7, 260); });
  apres(BRULE, () => {
    bruit((BOUM - BRULE) / 1000, 0.22, 'highpass', 4500, 7500, 0);
    [0, 420, 780, 1070, 1300, 1470, 1600, 1700].forEach((ms, i) => note(700 + i * 90, ms / 1000, 0.06, 0.22, 'square'));
    dessin.animate(Array.from({ length: 41 }, (_, i) => ({ transform: `translateX(${(i % 2 ? 1 : -1) * i * 0.14}px) scale(${1 + 0.2 * (i / 40) ** 2 + (i % 5 ? 0 : 0.025)})` })), { duration: BOUM - BRULE, fill: 'forwards' });
    $('rouge').animate([{ opacity: 0 }, { opacity: 0.15, offset: 0.4 }, { opacity: 0.8 }], { duration: BOUM - BRULE, fill: 'forwards' });
  });
  const debut = now(), p = P, m = P.m;
  (function bruler() {
    if (P !== p || P.m !== m || dessin.style.visibility === 'hidden') return;
    const k = Math.min(1, Math.max(0, (now() - debut - BRULE) / (BOUM - BRULE))), q = meche.getPointAtLength(longueur * (1 - k));
    meche.style.strokeDashoffset = longueur * k;
    etincelle.setAttribute('transform', `translate(${q.x} ${q.y}) rotate(${now() / 3 % 360}) scale(${alea(0.8, 1.3)})`);
    const e = etincelle.getBoundingClientRect(), a = app.getBoundingClientRect();
    if (k > 0) semer(3, () => ({ x: e.left - a.left + e.width / 2, y: e.top - a.top + e.height / 2, vx: alea(-170, 170), vy: alea(-260, 60), g: 500, r: alea(1, 2.6), c: ['#fff7c2', '#ffd24a', '#ff8a2a'][Math.floor(alea(0, 3))], vie: alea(0.2, 0.55) }));
    requestAnimationFrame(bruler);
  })();
  apres(BOUM, () => { dessin.style.visibility = 'hidden'; exploser(); });
  apres(BOUM + 750, suite);
}
function sonExplosion() {
  bruit(2.8, 1, 'lowpass', 6500, 45, 1.8); bruit(0.25, 0.9, 'highpass', 900, 300, 1.5);
  note(115, 0, 2, 0.95, 'sine', 20); note(58, 0.08, 1.8, 0.6, 'triangle', 24);
  vibrer([500, 80, 300, 60, 200]);
}
function secousse(force, duration) {
  app.animate([0, 1, -0.9, 0.8, -0.7, 0.55, -0.4, 0.28, -0.15, 0].map((x, i) => ({ transform: `translate(${x * force}px,${(i % 2 ? -0.6 : 0.6) * x * force}px) rotate(${x * force / 14}deg)` })), { duration });
}
function exploser() {
  const x = app.clientWidth / 2, y = app.clientHeight / 2, L = Math.max(x, y), part = (v0, v1) => { const a = alea(0, 2 * Math.PI), v = alea(v0, v1); return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v }; };
  sonExplosion(); secousse(26, 1000);
  $('eclair').animate([{ opacity: 1 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], 520);
  semer(34, () => ({ ...part(60, L * 1.1), image: FUMEE, r: alea(40, 90), dr: 130, frein: 2.2, age: -alea(0.05, 0.3), vie: alea(0.7, 1.4) }));
  semer(80, () => ({ ...part(40, L * 2.6), image: FEU, r: alea(40, 110), dr: 90, frein: 3.4, age: -alea(0, 0.12), vie: alea(0.45, 1.05) }));
  semer(3, i => ({ x, y, onde: true, c: ['#fff', '#ffd24a', '#ff7a18'][i], r: 20, dr: L * 2.4, age: -i * 0.09, vie: 0.65 }));
  semer(130, i => ({ ...part(200, L * 3.4), g: 900, frein: 1.1, r: alea(2.5, 8), c: ['#ff3b30', '#ff9f1c', '#ffd24a', '#1f2937', '#475569'][i % 5], vie: alea(0.7, 1.7) }));
}

/* ---------- Couronne chez le gagnant ---------- */
function couronner() {
  const { apres } = Jeu, POSE = calme.matches ? 0 : 720;
  if (calme.matches) $('couronne').animate([{ opacity: 0 }, { opacity: 1 }], 500);
  else {
    note(500, 0, 0.65, 0.12, 'sine', 1300);
    $('couronne').animate([{ transform: 'translateY(-75vh) rotate(-30deg)', easing: 'cubic-bezier(.45,0,.9,.7)' }, { transform: 'translateY(0) scale(1.15,.82)', offset: 0.55, easing: 'ease-out' },
      { transform: 'translateY(-26px) rotate(4deg)', offset: 0.75, easing: 'ease-in' }, { transform: 'none' }], { duration: 1300 });
  }
  apres(POSE, () => {
    [[523, 0], [523, 0.13], [523, 0.26], [698, 0.39], [880, 0.62], [784, 0.78], [880, 0.94]].forEach(([f, t], i) => { note(f, t, i < 3 ? 0.12 : 0.3, 0.24, 'square'); note(f / 2, t, 0.3, 0.2); });
    [698, 880, 1047, 1397].forEach(f => note(f, 1.12, 1.1, 0.16, 'triangle'));
    vibrer([60, 40, 60, 40, 200]);
    confettis();
  });
  [...$('oCouronnes').children].forEach((c, i) => {
    if (calme.matches) return;
    c.animate([{ transform: 'translateY(-60px) scale(0)', opacity: 0 }, { transform: 'translateY(0) scale(1.5)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 1000 + i * 170, fill: 'backwards' });
    apres(1250 + i * 170, () => note(1175 * 1.12 ** i, 0, 0.25, 0.14, 'sine'));
  });
}

/* ---------- Robot : un faux relais qui parle comme un invité ---------- */
// Trois niveaux (24/12/2026). reflexion : médiane en s ; ecart : dispersion ; erreur : part d'erreurs ; mini : part de mini-jeux réussis.
const ROBOTS = { facile: { nom: 'facile', reflexion: 4.5, ecart: 0.4, erreur: 0.38, mini: 0.35 }, moyen: { nom: 'moyen', reflexion: 3, ecart: 0.4, erreur: 0.17, mini: 0.6 }, expert: { nom: 'expert', reflexion: 1.8, ecart: 0.3, erreur: 0.05, mini: 0.9 } };
const GESTE = 0.9, CARTE = 4.5; // s par animation et par carte
function joueRobot(b, sec, r = ROBOTS.moyen) { // tire le prochain choix : durée et réussite
  const limite = limiteDuel(b.score, sec), gauss = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const duree = r.reflexion * Math.exp(r.ecart * gauss);
  return { duree: Math.min(duree, limite), reste: limite - duree, juste: duree < limite && Math.random() > r.erreur };
}
// Applique ce choix. Rend les secondes perdues avant la situation suivante.
function noterRobot(b, choix, sec) {
  b.numero++;
  if (choix.juste) { Jeu.gagner(b, Jeu.points(++b.streak, choix.reste)); return GESTE; }
  b.streak = 0;
  b.lives--;
  return CARTE;
}
function relaisRobot({ recu, etat }) {
  const id = 'ROBOT' + identifiant().slice(0, 8), r = ROBOTS[P.robot];
  let b = null, k = 0, ferme = false, envoi = 0;
  const parler = () => {
    if (ferme) return;
    envoi = now();
    const j = b || joueur();
    recu({ t: 'e', v: VERSION, id, k: ++k, m: b ? b.m : 0, d: b ? b.d : null, r: j.pret, s: j.score, l: j.lives, n: j.niveau, q: j.numero, mi: j.minis, ko: j.ko, f: j.fin, rev: j.revanche });
  };
  const minuterie = setInterval(() => {
    const t = now();
    let neuf = t - envoi > BATTEMENT;
    if (b && !b.pret && t > b.pretA) neuf = b.pret = true;
    if (b && b.revancheA && t > b.revancheA && !b.revanche) neuf = b.revanche = true;
    if (b && b.t0 != null && !b.fin) {
      const T = t - b.t0, i = pauses().findIndex(p => T >= p.debut && T < p.fin);
      if (i >= 0 && b.minis[i] == null) { // il joue aussi le mini-jeu, en 6 à 14 s
        if (b.mini?.i !== i) b.mini = { i, a: T + alea(6000, 14000) };
        if (T >= b.mini.a) { b.minis[i] = Math.round(T); if (Math.random() < r.mini) b.lives = Math.min(3, b.lives + 1); neuf = true; }
      }
      while (!b.fin && tempsJeu(T) >= b.a * 1000) {
        const suite = noterRobot(b, b.choix, b.a);
        neuf = true;
        if (b.lives <= 0) { b.fin = true; b.ko = Math.round(T); break; }
        b.choix = joueRobot(b, b.a + suite, r); b.a += suite + b.choix.duree;
      }
    }
    if (neuf) parler();
  }, 100);
  setTimeout(() => { if (!ferme) { etat('ouvert'); parler(); } }, 0);
  return {
    code: null, hote: true, fermer() { ferme = true; clearInterval(minuterie); },
    envoyer(o) {
      if (ferme || o.t !== 'e' || !o.m) return false;
      if (!b || o.m !== b.m) b = { ...joueur(), m: o.m, streak: 0, t0: null, pretA: now() + alea(1500, 4000) };
      if (o.d != null && o.d !== b.d) { b.d = o.d; setTimeout(parler, 20); }
      if (o.d != null && o.ok && b.t0 == null) { b.t0 = o.d; b.choix = joueRobot(b, 0, r); b.a = b.choix.duree; }
      if (o.ko != null && !b.fin) { b.fin = true; setTimeout(parler, 20); }
      if (o.rev && !b.revancheA) b.revancheA = now() + 700;
      return true;
    }
  };
}

/* ---------- Démarrage ---------- */
Jeu.duel = { rafraichir: () => afficherSalon(), salon: () => P && P.relais && !P.robot ? { id: P.id, code: D.code, ouvert: D.phase === 'salon', joueurs: autres(), envoyer: o => P.relais.envoyer({ ...o, id: P.id }) } : null, quitter, avancer, informer, essai, ko, sortie, abandonner, limite: () => limiteDuel(S.score, tempsJeu(now() - P.t0) / 1000) };
// Mode validation : montre la fin d'un défi sans jouer. Rien n'est gardé.
function apercu(resultat) {
  quitter(); Jeu.nouvellePartie(0); Jeu.stopper();
  P = { robot: 'moyen', m: 0, t0: 0, parti: true, motif: '', relais: null, compte: true };
  const moi = { ...joueur('moi'), score: 6200, niveau: 3 }, lui = { ...joueur('robot'), score: 5900, niveau: 3 };
  D = S.duel = { ...VIDE, phase: 'fini', role: 'h', resultat, moi, joueurs: [moi, lui] };
  S.phase = 'over'; S.erreurs = [window.SC[0]]; app.classList.add('enDuel');
  if (resultat === 'defaite') bombe(ecranFin); else ecranFin();
}
Jeu.confettis = confettis;
QP.duel = { apercu, creer, rejoindre, robot: (niveau = 'moyen') => ouvrir({ robot: niveau }), get etat() { return D || VIDE; }, get depart() { return P ? P.t0 : null; }, limite: limiteDuel, joueRobot, noterRobot, joueur, ROBOTS, REGLES, pauses: () => pauses(), rang: j => rang(j) };
const libre = () => !P || ['connexion', 'salon'].includes(D.phase) && D.joueurs.length < 2;
const lienOuvert = () => { if (/^#duel-/i.test(location.hash) && libre()) { rejoindre(location.hash); return true; } };
addEventListener('hashchange', lienOuvert);
// Un salon qu'on a créé n'est pas quitté : le téléphone peut décharger la page pendant qu'on envoie le code.
addEventListener('pagehide', () => { if (P && !(D.role === 'h' && ['connexion', 'salon'].includes(D.phase))) quitter(); });
addEventListener('pageshow', e => { if (e.persisted && !P) Jeu.accueil(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && P) { veiller(); P.mesures = P.mesures.slice(-1); tic(); } });
if (!lienOuvert()) try {
  const s = JSON.parse(sessionStorage.getItem('quipasse_salon'));
  if (s && Date.now() - s.t < ATTENTE && window.Relais.lireCode(s.code) === s.code) ouvrir({ code: s.code, id: estId(s.id) ? s.id : null });
} catch (e) {}
})();
