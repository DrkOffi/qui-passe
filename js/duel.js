/* Duel en direct : salon, échauffement, horloge commune, partie, bombe, couronne, revanche, robot.
   Chaque téléphone envoie tout son état deux fois par seconde : un message perdu ne casse rien.
   Le premier KO sur l'horloge commune perd ; chacun calcule le résultat avec les deux mêmes KO, donc le même des deux côtés. */
(() => {
const { $, S, calme, lire, garder, note, bruit, vibrer } = Jeu;
const R = window.QP_RELAIS || window.Relais, app = $('app'), now = () => performance.now();
const BATTEMENT = 500, PERDU = 5000, PARTI = 15000, ATTENTE = 600000, ACCORD = 60000, MESURES = 10, SUBITE = 180, MEME_INSTANT = 50; // SUBITE en s, le reste en ms
const VIDE = { phase: null, role: null, code: null, moi: null, autre: null, resultat: null };
const joueur = () => ({ score: 0, lives: 3, niveau: 1, numero: 1, pret: false, ko: null, fin: false, abandon: false, revanche: false });
let D = null; // état du duel (S.duel, QP.duel.etat)
let P = null; // sa partie privée : relais, horloge, manche

/* ---------- Liaison ---------- */
function ouvrir({ code = null, hote = true, robot = false }) {
  $('qr').hidden = true;
  Jeu.accueil(); // ferme aussi un duel précédent
  S.phase = 'duel';
  D = S.duel = { ...VIDE, phase: 'connexion', role: hote ? 'h' : 'i', code };
  P = { id: identifiant(), autre: null, robot, graine: Jeu.hasard(), m: 0, k: 0, kVu: 0, mesures: [], nMesures: 0, debut: now(), vues: now() };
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
    P.dejaOuvert = true; P.vues = Math.max(P.vues, now() - PERDU);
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
// L'onglet peut être rechargé par le téléphone pendant que l'hôte envoie son code : il retrouvera son salon.
const memoriserSalon = () => { try { sessionStorage.setItem('quipasse_salon', JSON.stringify({ code: D.code, t: Date.now() })); } catch (e) {} };
const oublierSalon = () => { try { sessionStorage.removeItem('quipasse_salon'); } catch (e) {} if (/^#duel-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); };
const identifiant = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => (x % 36).toString(36)).join('');

/* ---------- Messages ---------- */
// t : 'e' état complet, 'p' mesure d'horloge, 'o' sa réponse, 'x' salon plein.
function message() {
  const m = D.moi || joueur();
  return { t: 'e', id: P.id, pour: P.autre, k: ++P.k, m: P.m, g: P.graine, d: P.d ?? null, ok: D.phase !== 'echauffement', r: m.pret,
    s: m.score, l: m.lives, n: m.niveau, q: m.numero, ko: m.ko, f: m.fin, ab: m.abandon, rev: m.revanche };
}
function informer(plus) {
  if (!P || !P.relais || D.role === 'h' && !P.autre) return;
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
  return entier(o.k, 1, 1e9) && entier(o.m, 0, 9999) && entier(o.g, 0, 1e9) && (o.d == null || entier(o.d, 0, 1e12)) && entier(o.s, 0, 9999999) && entier(o.l, 0, 5)
    && entier(o.n, 1, 9999) && entier(o.q, 1, 99999) && (o.ko == null || entier(o.ko, 0, 1e9));
}
function recu(o) {
  if (!o || !estId(o.id) || o.id === P.id || o.pour != null && !estId(o.pour)) return;
  if (!P.autre) {
    if (D.role === 'h') {
      if (D.phase !== 'salon' || o.t !== 'e' || o.pour || o.x) return;
      P.autre = o.id; P.vues = now(); oublierSalon();
      return manche(1);
    }
    if (o.pour !== P.id) return;
    if (o.t === 'x') return erreur('Ce duel a déjà deux joueurs. Demande un nouveau code, ou crée le tien.');
    if (o.t !== 'e' || !valide(o) || o.m < 1) return;
    P.autre = o.id; P.graine = o.g; oublierSalon();
    manche(o.m);
  } else if (o.id !== P.autre) {
    if (D.role === 'h' && o.t === 'e') P.relais.envoyer({ t: 'x', id: P.id, pour: o.id });
    return;
  }
  P.vues = now();
  if (o.pour !== P.id) return;
  if (o.t === 'p' && Number.isFinite(o.p)) return P.relais.envoyer({ t: 'o', id: P.id, pour: P.autre, p: o.p, h: now() });
  if (o.t === 'o') return mesurer(o);
  if (o.t !== 'e' || !valide(o) || o.k <= P.kVu) return;
  P.kVu = o.k;
  if (o.m === P.m + 1 && D.phase === 'fini' && D.moi.revanche) manche(o.m); // l'autre a déjà lancé la revanche
  if (o.m === P.m) lireEtat(o);
  avancer();
  if (P && o.x === true) { P.parti = true; if (D.phase === 'fini') revanche(); else arreter(o.lent === true ? LENT : 'Ton pote est parti'); }
}
function lireEtat(o) {
  const a = D.autre;
  a.pret = a.pret || o.r === true; a.revanche = a.revanche || o.rev === true;
  if (!a.fin) {
    if (o.l < a.lives) secouer();
    Object.assign(a, { score: o.s, lives: o.l, niveau: o.n, numero: o.q });
    if (o.f === true) Object.assign(a, { fin: true, ko: o.ko, abandon: o.ab === true });
  }
  if (D.phase === 'echauffement' && o.d != null) {
    if (D.role === 'i') { if (P.d !== o.d) { P.d = o.d; compterEssai(); informer(); } if (o.ok === true && P.nMesures) demarrer(); }
    else if (o.d === P.d && aTemps(now())) { demarrer(); informer(); } // l'invité a confirmé l'instant de départ
  }
  if (D.phase === 'fini') revanche();
  barre();
}

/* ---------- Horloge commune : l'invité convertit l'heure de l'hôte dans la sienne ---------- */
const sonder = () => { if (P && P.autre && P.relais && D.role === 'i') P.relais.envoyer({ t: 'p', id: P.id, pour: P.autre, p: now() }); };
function mesurer(o) {
  const trajet = now() - o.p;
  if (D.role !== 'i' || !Number.isFinite(o.h) || !(trajet >= 0 && trajet < 5000)) return;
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
  nettoyer();
  Object.assign(P, { m, d: null, t0: null, commence: now(), propose: 0, essais: 0, chiffre: null, essaiFini: false, visible: 0, parti: false, motif: '' });
  Object.assign(D, { phase: 'echauffement', resultat: null, moi: joueur(), autre: joueur() });
  const graine = P.graine + m * 7919;
  Jeu.nouvellePartie(graine);
  app.classList.add('enDuel');
  $('pauseBtn').textContent = '✕'; $('pauseBtn').setAttribute('aria-label', 'Quitter le duel');
  const faciles = SC.filter(s => s.lvl <= 2 && s.mode !== 'choix');
  Object.assign(S, { phase: 'duel', essai: true, limit: 15, sTime: 15, seq: Jeu.serieDuel(graine) });
  Jeu.montrer(faciles[Math.floor(Jeu.rng(graine)() * faciles.length)]);
  $('hint').textContent = 'Échauffement : ça ne compte pas !';
  Jeu.bandeau(); barre(); veiller();
  Jeu.annoncer('ÉCHAUFFEMENT', 'Un essai pour rien, et c’est parti');
  informer(); sonder();
}
function essai(juste, ms) {
  S.essai = false;
  Jeu.flotte(juste ? 'BIEN JOUÉ !' : 'RATÉ !');
  if (!juste) $('hint').textContent = Jeu.bonneReponse(S.cur);
  Jeu.apres(juste ? Math.min(ms, 1200) : 1800, () => { P.essaiFini = true; $('hint').textContent = P.robot ? 'Prêt !' : 'Prêt ! On attend ton pote…'; avancer(); });
}
// L'accord vient de faire un aller-retour : il faut encore un demi-trajet pour l'annoncer à l'invité, puis 3 s de décompte.
const aTemps = t => P.d - t >= 3000 + (t - P.propose) / 2;
const compterEssai = () => { if (++P.essais === 3) $('hint').textContent = 'Connexion lente : on cale le départ…'; };
function avancer() {
  if (!P || !P.autre) return;
  const { moi, autre } = D, t = now();
  if (D.phase === 'echauffement') {
    if (D.role === 'h' && t - P.commence > ACCORD) return arreter(LENT, { lent: true });
    if (P.essaiFini && !moi.pret && (D.role === 'h' || P.nMesures >= MESURES)) { moi.pret = true; informer(); }
    // L'hôte fixe le départ ; sans confirmation à temps, il le repousse, avec 1 s de marge en plus à chaque essai.
    if (D.role === 'h' && moi.pret && autre.pret && (P.d == null || !aTemps(t))) {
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
    S.gTime = (t - P.t0) / 1000;
    if (S.gTime >= SUBITE && !S.mortSubite && !moi.fin) { S.mortSubite = true; Jeu.annoncer('MORT SUBITE !', 'Plus de bonus, de moins en moins de temps'); [330, 311, 294, 277].forEach((f, i) => note(f, i * 0.13, 0.2, 0.25, 'square')); vibrer([80, 60, 80, 60, 160]); }
    if (autre.ko != null && !moi.fin) { copier(); moi.fin = true; S.phase = 'over'; Jeu.stopper(); informer(); }
    if (moi.fin && autre.fin) resoudre();
  }
  const silence = t - P.vues;
  if (D.phase === 'fini') {
    if (silence > PARTI && !P.parti) { P.parti = true; revanche(); }
    if (moi.revanche && autre.revanche && !P.parti) manche(P.m + 1);
    return;
  }
  if (silence > PARTI) return arreter(P.lien === 'ouvert' ? 'Ton pote est parti' : 'Ta connexion est coupée');
  if (silence > PERDU !== !!P.muet) { P.muet = silence > PERDU; barre(); }
}
function tic() {
  informer(); sonder(); Jeu.pas();
  if (!P || P.autre) return;
  if (now() - P.debut > ATTENTE) return erreur('Personne n’est venu. Crée un nouveau code quand vous êtes prêts tous les deux.');
  afficherSalon();
}
function partie() {
  D.phase = 'partie'; S.n = 0;
  const p = P, m = P.m; setTimeout(() => { if (P === p && P.m === m) $('decompte').classList.remove('on'); }, 650);
  Jeu.suivante(); barre(); informer();
}
const limiteDuel = (score, sec) => sec < SUBITE ? Jeu.limite(score) : Math.max(1, Jeu.limite(score) - 0.5 * (1 + Math.floor((sec - SUBITE) / 30)));
function ko(ms) {
  if (D.phase !== 'partie' || D.moi.fin) return;
  copier();
  Object.assign(D.moi, { fin: true, ko: Math.max(0, Math.round(now() - P.t0)) });
  P.visible = now() + ms;
  informer(); avancer();
}
function resoudre() {
  const a = D.moi.ko, b = D.autre.ko;
  terminer(a == null ? b == null ? 'egalite' : 'victoire' : b == null ? 'defaite' : Math.abs(a - b) <= MEME_INSTANT ? 'egalite' : a < b ? 'defaite' : 'victoire');
}
function terminer(resultat) {
  D.phase = 'fini'; D.resultat = resultat; S.phase = 'over'; S.essai = false;
  if (S.n || S.score) Jeu.noterRecord(P.robot ? 'robot' : 'duel');
  if (!P.robot && resultat === 'defaite') garder('victoires', 0);
  if (!P.robot && resultat === 'victoire') { garder('victoires', serieVictoires() + 1); garder('couronnes', (+lire('couronnes') || 0) + 1); }
  const p = P, m = P.m;
  setTimeout(() => {
    if (P !== p || P.m !== m) return;
    Jeu.stopper();
    if (resultat === 'defaite') bombe(ecranFin); else ecranFin();
  }, Math.max(0, P.visible - now()));
}
const serieVictoires = () => +lire('victoires') || 0;
// Duel arrêté sans vainqueur : plus de nouvelles, ou l'autre est parti avant le départ.
const LENT = 'La connexion est trop lente pour partir ensemble. Rapproche-toi du Wi-Fi et réessaie.';
function arreter(motif, plus) {
  copier();
  P.motif = motif;
  informer({ x: true, ...plus });
  P.relais.fermer(); P.parti = true; P.visible = 0;
  terminer('arret');
}
// Quitter pour de bon. En pleine partie, c'est un abandon : l'autre gagne.
function quitter() {
  if (!P) return;
  if (D.phase === 'partie') {
    if (!D.moi.fin) { copier(); Object.assign(D.moi, { fin: true, abandon: true, ko: Math.max(0, Math.round(now() - P.t0)) }); Jeu.noterRecord(P.robot ? 'robot' : 'duel'); }
    if (D.moi.ko != null && !P.robot) garder('victoires', 0);
  }
  if (P.autre) informer({ x: true });
  fermer();
}
function fermer() {
  clearInterval(P.tic);
  if (P.relais) P.relais.fermer();
  P = D = S.duel = null; S.essai = false;
  oublierSalon(); nettoyer(); dormir();
  app.classList.remove('enDuel');
  $('pauseBtn').textContent = '⏸'; $('pauseBtn').setAttribute('aria-label', 'Mettre en pause');
}
function sortie() {
  const enJeu = D.phase === 'partie';
  Jeu.textesPause('Quitter le duel ?', enJeu ? `Le temps continue de couler ! Si tu pars, ${P.robot ? 'le robot' : 'ton pote'} gagne.` : 'La partie n’a pas encore commencé.', 'CONTINUER', enJeu ? 'ABANDONNER' : 'ACCUEIL');
}
function abandonner() {
  if (D.phase !== 'partie') return Jeu.accueil();
  Jeu.stopper(); Jeu.ecran(null); S.phase = 'over';
  D.moi.abandon = true; ko(0);
}
// L'écran reste allumé pendant l'attente et le duel.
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
  $('duelMsg').textContent = code ? 'C’est ton propre code : envoie-le à ton pote.' : 'Code invalide. Ce sont 4 lettres et chiffres, comme K7M2.';
}
function ouvrirPanneau() { if (!$('accueil').classList.contains('duelOuvert')) Jeu.accueil(); $('accueil').classList.add('duelOuvert'); $('duel').className = 'echec'; $('duelInfo').textContent = 'Crée un duel, ou entre le code de ton pote.'; $('duelCreer').textContent = 'CRÉER UN DUEL'; }
function erreur(txt) {
  const hote = D.role === 'h';
  fermer();
  $('duel').className = 'echec'; $('duelInfo').textContent = txt;
  $('duelCreer').textContent = hote ? 'RÉESSAYER' : 'CRÉER MON DUEL';
}
function afficherSalon() {
  if (!P || P.autre || P.robot) return;
  const attend = now() - P.debut > 4000, coupe = P.dejaOuvert && P.lien !== 'ouvert';
  $('duel').className = D.role === 'h' ? 'attente' : 'cherche';
  const pret = D.phase === 'salon', code = D.role === 'h' && !pret ? '····' : D.code;
  if ($('duelCode').textContent !== code) $('duelCode').textContent = code;
  $('duelCopier').disabled = $('duelPartager').disabled = $('duelQr').disabled = !pret;
  $('duelInfo').textContent = coupe ? 'Connexion coupée, on la rétablit…' : D.role === 'h' ? pret ? 'Envoie ce code à ton pote. Dès qu’il l’entre, ça démarre tout seul.' : 'On prépare ton duel…'
    : attend ? 'Ton pote n’est pas encore là. Dis-lui d’ouvrir le jeu : ça démarrera tout seul.' : 'On cherche ton pote…';
}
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
// QR code du lien : le pote le scanne avec l'appareil photo et rejoint le duel, sans rien taper.
$('duelQr').onclick = () => { $('qrDessin').innerHTML = window.QR.svg(Jeu.lienVers('duel-' + D.code).trim() || D.code) || ''; $('qrCode').textContent = D.code; $('qr').hidden = false; };
$('qrFermer').onclick = () => { $('qr').hidden = true; };
$('duelRejoindre').onclick = () => { $('codeIn').blur(); rejoindre($('codeIn').value); };
$('codeIn').onkeydown = e => { if (e.key === 'Enter') $('duelRejoindre').click(); };
$('duelRobot').onclick = () => ouvrir({ robot: true });
$('duelX').onclick = () => Jeu.accueil();

/* ---------- Barre adverse ---------- */
function barre() {
  const a = D.autre, prep = D.phase === 'echauffement' || D.phase === 'decompte', b = $('adversaire');
  b.classList.toggle('coupe', !!P.muet);
  $('aNom').textContent = P.robot ? '🤖 Le robot' : '😎 Ton pote';
  $('aVies').textContent = prep ? '' : Jeu.coeurs(a.lives);
  $('aNiveau').textContent = prep ? '' : `Niv. ${a.niveau} · n° ${a.numero}`;
  $('aScore').textContent = P.muet ? P.lien === 'ouvert' ? 'Connexion de ton pote perdue…' : 'Ta connexion est coupée…' : prep ? a.pret ? 'Prêt !' : 's’échauffe…' : a.score;
}
function secouer() {
  note(300, 0, 0.18, 0.14, 'square', 140);
  $('adversaire').animate(calme.matches ? [{ background: '#e5262b' }, {}] : [0, -9, 8, -6, 5, -2, 0].map(x => ({ transform: `translateX(${x}px)`, background: '#b3202a' })), { duration: 450 });
}

/* ---------- Écran de fin ---------- */
const TITRES = { victoire: 'VICTOIRE !', defaite: 'PERDU !', egalite: 'ÉGALITÉ !', arret: 'DUEL ARRÊTÉ' };
function ecranFin() {
  const r = D.resultat, { moi, autre } = D, lui = P.robot ? 'Le robot' : 'Ton pote';
  const raison = { victoire: autre.abandon ? lui + ' a abandonné' : lui + ' n’a plus de vies', defaite: moi.abandon ? 'Tu as abandonné' : 'Tu n’as plus de vies', egalite: 'KO au même instant !', arret: P.motif }[r];
  $('over').className = 'ov duelFin ' + r;
  Jeu.ecran('over');
  $('choix').classList.remove('on');
  $('overTitre').textContent = TITRES[r];
  $('oSous').textContent = raison;
  $('oMoi').textContent = moi.score; $('oLui').textContent = autre.score; $('oLuiNom').textContent = lui;
  $('oMoiPlus').textContent = `Niveau ${moi.niveau} · n° ${moi.numero}`; $('oLuiPlus').textContent = `Niveau ${autre.niveau} · n° ${autre.numero}`;
  $('oRegle').innerHTML = '';
  if (r === 'defaite') { fissurer(); if (!moi.abandon) Jeu.regleRatee(); }
  const n = serieVictoires(), total = +lire('couronnes') || 0;
  $('oCouronnes').textContent = '';
  if (r === 'victoire' && !P.robot) for (const c of n > 5 ? ['👑 × ' + n] : Array(n).fill('👑')) $('oCouronnes').append(Object.assign(document.createElement('span'), { textContent: c }));
  $('oSerie').textContent = P.robot ? 'Entraînement : ne compte pas dans tes couronnes'
    : r === 'victoire' ? `${n > 1 ? n + ' victoires de suite' : 'Première de la série'} · ${total} couronne${total > 1 ? 's' : ''} au total`
    : r === 'defaite' ? 'Ta série repart à zéro' + (total ? ` · ${total} couronne${total > 1 ? 's' : ''} au total` : '') : 'Ta série ne change pas';
  revanche();
  if (r === 'victoire') couronner();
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
  const { moi, autre } = D, b = $('revanche'), lui = P.robot ? 'le robot' : 'ton pote';
  b.disabled = P.parti || moi.revanche;
  b.textContent = P.parti ? D.resultat === 'arret' ? 'NOUVEAU DUEL' : 'TON POTE EST PARTI' : 'REVANCHE';
  if (P.parti && D.resultat === 'arret') b.disabled = false;
  b.classList.toggle('appel', autre.revanche && !moi.revanche && !P.parti);
  $('oAttente').textContent = P.parti ? '' : moi.revanche ? `On attend ${lui}…` : autre.revanche ? 'Ton pote veut sa revanche !' : '';
}
$('revanche').onclick = () => {
  if (P.parti) return creer();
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

/* ---------- Robot : un faux relais qui parle comme un invité, et joue comme un joueur moyen ---------- */
const ROBOT = { reflexion: 3, ecart: 0.4, erreur: 0.17, geste: 0.9, carte: 4.5 }; // médiane en s, dispersion, part d'erreurs, s par animation et par carte
function joueRobot(b, sec) { // tire le prochain choix : durée et réussite
  const limite = limiteDuel(b.score, sec), gauss = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const duree = ROBOT.reflexion * Math.exp(ROBOT.ecart * gauss);
  return { duree: Math.min(duree, limite), reste: limite - duree, juste: duree < limite && Math.random() > ROBOT.erreur };
}
// Applique ce choix. Rend les secondes perdues avant la situation suivante.
function noterRobot(b, choix, sec) {
  b.numero++;
  if (choix.juste) { Jeu.gagner(b, Jeu.points(++b.streak, choix.reste)); return ROBOT.geste; }
  b.streak = 0;
  b.lives--;
  return ROBOT.carte;
}
function relaisRobot({ recu, etat }) {
  const id = 'ROBOT' + identifiant().slice(0, 8);
  let b = null, hote = null, k = 0, ferme = false, envoi = 0;
  const parler = () => {
    if (ferme) return;
    envoi = now();
    const j = b || joueur();
    recu({ t: 'e', id, pour: hote, k: ++k, m: b ? b.m : 0, g: 0, d: b ? b.d : null, r: j.pret, s: j.score, l: j.lives, n: j.niveau, q: j.numero, ko: j.ko, f: j.fin, rev: j.revanche });
  };
  const minuterie = setInterval(() => {
    const t = now();
    let neuf = t - envoi > BATTEMENT;
    if (b && !b.pret && t > b.pretA) neuf = b.pret = true;
    if (b && b.revancheA && t > b.revancheA && !b.revanche) neuf = b.revanche = true;
    while (b && b.t0 != null && !b.fin && t >= b.t0 + b.a * 1000) {
      const suite = noterRobot(b, b.choix, b.a);
      neuf = true;
      if (b.lives <= 0) { b.fin = true; b.ko = Math.round(b.a * 1000); break; }
      b.choix = joueRobot(b, b.a + suite); b.a += suite + b.choix.duree;
    }
    if (neuf) parler();
  }, 100);
  setTimeout(() => { if (!ferme) { etat('ouvert'); parler(); } }, 0);
  return {
    code: null, hote: true, fermer() { ferme = true; clearInterval(minuterie); },
    envoyer(o) {
      if (ferme || o.t !== 'e') return false;
      hote = o.id;
      if (!b || o.m !== b.m) b = { ...joueur(), m: o.m, streak: 0, d: null, t0: null, pretA: now() + alea(1500, 4000) };
      if (o.d != null && o.d !== b.d) { b.d = o.d; setTimeout(parler, 20); }
      if (o.d != null && o.ok && b.t0 == null) { b.t0 = o.d; b.choix = joueRobot(b, 0); b.a = b.choix.duree; }
      if (o.ko != null && !b.fin) { b.fin = true; setTimeout(parler, 20); }
      if (o.rev && !b.revancheA) b.revancheA = now() + 700;
      return true;
    }
  };
}

/* ---------- Démarrage ---------- */
Jeu.duel = { quitter, avancer, informer, essai, ko, sortie, abandonner, limite: () => limiteDuel(S.score, (now() - P.t0) / 1000) };
// Mode validation : montre la fin d'un duel sans jouer. Rien n'est gardé.
function apercu(resultat) {
  quitter(); Jeu.nouvellePartie(0); Jeu.stopper();
  D = S.duel = { ...VIDE, phase: 'fini', role: 'h', resultat, moi: { ...joueur(), score: 6200, niveau: 3 }, autre: { ...joueur(), score: 5900, niveau: 3 } };
  P = { robot: true, m: 0, parti: true, motif: '', autre: null, relais: null };
  S.phase = 'over'; S.erreurs = [window.SC[0]]; app.classList.add('enDuel');
  if (resultat === 'defaite') bombe(ecranFin); else ecranFin();
}
Jeu.confettis = confettis;
QP.duel = { apercu, creer, rejoindre, robot: () => ouvrir({ robot: true }), get etat() { return D || VIDE; }, get depart() { return P ? P.t0 : null; }, limite: limiteDuel, joueRobot, noterRobot, joueur };
const libre = () => !P || !P.autre;
const lienOuvert = () => { if (/^#duel-/i.test(location.hash) && libre()) { rejoindre(location.hash); return true; } };
addEventListener('hashchange', lienOuvert);
// Un salon en attente n'est pas quitté : le téléphone peut décharger la page pendant qu'on envoie le code.
addEventListener('pagehide', () => { if (P && P.autre) quitter(); });
addEventListener('pageshow', e => { if (e.persisted && !P) Jeu.accueil(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && P) { veiller(); P.mesures = P.mesures.slice(-1); tic(); } });
if (!lienOuvert()) try {
  const s = JSON.parse(sessionStorage.getItem('quipasse_salon'));
  if (s && Date.now() - s.t < ATTENTE && window.Relais.lireCode(s.code) === s.code) ouvrir({ code: s.code });
} catch (e) {}
})();
