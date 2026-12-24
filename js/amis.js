/* Amis (24/12/2026) : une liste gardée sur le téléphone, un bouton INVITER, et l'invitation qui s'affiche dans le jeu de l'ami s'il est ouvert.
   On devient amis dans un salon, si les deux sont d'accord. Les deux téléphones y créent un secret commun (ECDH : le relais ne voit passer que les moitiés publiques).
   Ensuite, chaque paire d'amis a sa boîte sur le relais : son nom vient du secret, et tout y est chiffré et signé (AES-GCM). Un inconnu ne peut ni lire ni inviter.
   Sans ami, aucune liaison n'est ouverte. Mémoire : `quipasse_amis` [{ s: secret, nom }], `quipasse_moi` (identifiant du téléphone, au hasard). */
(() => {
const { $, S, lire, garder, note, vibrer, propre } = Jeu;
const C = window.isSecureContext && crypto.subtle, MAX = 20, LA = 30000, DUREE = 120000, ECART = 600000; // présence, durée d'une invitation, écart toléré entre deux horloges (ms)
const enc = new TextEncoder(), dec = new TextDecoder(), COURBE = { name: 'ECDH', namedCurve: 'P-256' };
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), octets = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const alea = () => hex(crypto.getRandomValues(new Uint8Array(8)));
const estPub = t => typeof t === 'string' && /^[A-Za-z0-9+/]{87}=$/.test(t);
const el = (nom, texte = '', cls = '') => Object.assign(document.createElement(nom), { textContent: texte, className: cls });

/* ---------- Mémoire ---------- */
function charger() {
  let l = null; try { l = JSON.parse(lire('amis')); } catch (e) {}
  return (Array.isArray(l) ? l : []).filter(a => a && /^[0-9a-f]{64}$/.test(a.s)).slice(0, MAX).map(a => ({ s: a.s, nom: propre(a.nom) || 'Ami' }));
}
let amis = charger();
const sauver = () => garder('amis', JSON.stringify(amis.map(({ s, nom }) => ({ s, nom }))));
let moi = lire('moi'); if (!/^[0-9a-f]{16}$/.test(moi || '')) garder('moi', moi = alea());
const vus = new Map(), statuts = new Map(); // par secret : dernier signe de vie { t, occupe } ; suite donnée à l'invitation

/* ---------- Boîtes chiffrées ---------- */
async function preparer(a) {
  if (a.cle) return a;
  const h = t => crypto.subtle.digest('SHA-256', enc.encode(a.s + t));
  a.cle = await C.importKey('raw', await h(':cle'), 'AES-GCM', false, ['encrypt', 'decrypt']); a.boite = hex(await h(':boite')).slice(0, 32);
  return a;
}
let liens = [], tour = 0;
// Les deux relais à la fois : si l'un tombe, ou n'est pas joignable d'un côté, l'autre suffit. Les doubles sont écartés à l'arrivée.
async function relier() {
  const t = ++tour; for (const l of liens.splice(0)) l.fermer();
  if (!C || !amis.length) return;
  await Promise.all(amis.map(preparer)); if (t !== tour) return;
  for (const serveur of ['A', 'B']) brancher(serveur, t);
}
function brancher(serveur, t) {
  const l = (window.QP_RELAIS || window.Relais).ouvrir({ serveur, boites: amis.map(a => a.boite), recu: (o, boite) => { if (t === tour) file = file.then(() => recu(o, boite)).catch(() => {}); },
    etat: e => { if (t !== tour) return; if (e === 'ouvert') setTimeout(() => tous({ t: 'l' })); else if (e === 'echec') { liens = liens.filter(x => x !== l); setTimeout(() => { if (t === tour) brancher(serveur, t); }, 20000); } } });
  liens.push(l);
}
async function dire(a, o) {
  await preparer(a);
  const iv = crypto.getRandomValues(new Uint8Array(12)), clair = enc.encode(JSON.stringify({ ...o, de: moi, k: alea(), h: Date.now(), nom: Jeu.pseudo() }));
  const c = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv }, a.cle, clair)), m = { c: b64([...iv, ...c]) };
  for (const l of liens) l.envoyer(m, a.boite);
}
const tous = o => { if (C) for (const a of amis) dire(a, o).catch(() => {}); };
let file = Promise.resolve(); const deja = new Set();
async function recu(o, boite) {
  const a = amis.find(x => x.boite === boite); if (!a || typeof o.c !== 'string') return;
  const b = octets(o.c), m = JSON.parse(dec.decode(await C.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, a.cle, b.slice(12))));
  if (m.de === moi || deja.has(m.k) || !(Math.abs(Date.now() - m.h) < ECART)) return;
  deja.add(m.k); if (deja.size > 300) deja.delete(deja.values().next().value);
  const nom = propre(m.nom); if (nom && nom !== a.nom) { a.nom = nom; sauver(); }
  if (m.t === 'b') vus.delete(a.s); else vus.set(a.s, { t: Date.now(), occupe: m.o === true });
  if (m.t === 'l') dire(a, { t: 'v', o: !libre() });                                             // « tu es là ? » → « oui »
  else if (m.t === 's' && typeof m.s === 'string') { lies.set(m.s, { e: 'ami' }); Jeu.duel.rafraichir(); }             // « dans ce salon, c'est moi »
  else if (m.t === 'i' && window.Relais.lireCode(m.code) === m.code) invite(a, m);
  else if (m.t === 'r' && m.code === QP.duel.etat.code) statuts.set(a.s, { oui: 'arrive !', non: 'a refusé', vu: 'a reçu l’invitation', joue: 'en partie, il la verra après' }[m.r] || '');
  else if (m.t === 'n' && invitation?.code === m.code) effacer();
  afficher();
}

/* ---------- Devenir amis, dans un salon ---------- */
// Par joueur du salon : e = 'envoi' (demandé), 'recue' (il demande), 'calcul', 'ami'.
const lies = new Map();
const salon = () => Jeu.duel?.salon?.() || null;
async function demander(id) {
  if (!C || lies.has(id)) return;
  if (amis.length >= MAX) { $('duelMsg').textContent = `${MAX} amis au plus : retires-en un d’abord.`; return; }
  const x = { e: 'envoi', depuis: Date.now() }; lies.set(id, x); Jeu.duel.rafraichir();
  x.paire = await C.generateKey(COURBE, false, ['deriveBits']); x.pk = b64(await C.exportKey('raw', x.paire.publicKey));
  tic();
}
async function secret(paire, pk) { return hex(await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', octets(pk), COURBE, false, []) }, paire.privateKey, 256)); }
function adopter(s, nom) {
  if (!amis.some(a => a.s === s)) amis.push({ s, nom: propre(nom) || 'Ami' });
  sauver(); relier(); note(660, 0, 0.12, 0.16); note(990, 0.1, 0.2, 0.16); vibrer(40);
}
async function accepter(id) {
  const x = lies.get(id), s = salon(), j = s?.joueurs.find(j => j.id === id); if (!C || !j || x?.e !== 'recue' || amis.length >= MAX) return;
  x.e = 'calcul';
  try {
    const paire = await C.generateKey(COURBE, false, ['deriveBits']), cle = await secret(paire, x.autre);
    x.reponse = { t: 'a', pour: id, pk: b64(await C.exportKey('raw', paire.publicKey)), ref: x.autre }; x.e = 'ami';
    salon()?.envoyer(x.reponse); adopter(cle, j.nom);
  } catch (e) { lies.delete(id); }
  Jeu.duel.rafraichir();
}
// Message 'a' reçu dans le salon, d'un joueur présent. Sans `ref` : une demande. Avec : la réponse à la mienne.
async function message(o, j) {
  if (!C || !estPub(o.pk)) return;
  const x = lies.get(j.id);
  if (o.ref !== undefined) {
    if (x?.e !== 'envoi' || !x.pk || o.ref !== x.pk) return;
    x.e = 'calcul'; try { const cle = await secret(x.paire, o.pk); x.e = 'ami'; adopter(cle, j.nom); } catch (e) { lies.delete(j.id); }
  } else if (x?.e === 'ami') { if (x.autre === o.pk && x.reponse) salon()?.envoyer(x.reponse); return; } // ma réponse s'était perdue
  else if (x?.e === 'envoi') { if (salon()?.id < j.id) return; Object.assign(x, { e: 'recue', autre: o.pk }); return accepter(j.id); } // chacun a demandé l'autre : c'est oui
  else if (!x) { lies.set(j.id, { e: 'recue', autre: o.pk }); note(880, 0, 0.12, 0.16); }
  else if (x.e === 'recue') x.autre = o.pk;
  Jeu.duel.rafraichir();
}
// Deux fois par seconde pendant un défi.
let annonce = 0;
function tic() {
  const s = salon(); if (!s) return;
  for (const j of s.joueurs) { const x = lies.get(j.id); if (x?.e === 'envoi' && x.pk) s.envoyer({ t: 'a', pour: j.id, pk: x.pk }); }
  if (s.ouvert && Date.now() - annonce > 3000) { annonce = Date.now(); tous({ t: 's', s: s.id }); }
}
const lienDe = id => C ? lies.get(id)?.e || 'aucun' : null;

/* ---------- Inviter ---------- */
let coches = null; // invitations envoyées pour ce salon : { code, a: Set de secrets }
async function inviter(a) {
  const s = salon(); if (!s?.ouvert) return;
  if (coches?.code !== s.code) { coches = { code: s.code, a: new Set() }; statuts.clear(); }
  coches.a.add(a.s); statuts.set(a.s, 'invitation envoyée…'); afficher();
  const o = { t: 'i', code: s.code };
  await dire(a, o).catch(() => {});
  for (const ms of [1500, 4000]) setTimeout(() => { if (statuts.get(a.s) === 'invitation envoyée…' && salon()?.code === s.code) dire(a, o).catch(() => {}); }, ms);
  setTimeout(() => { if (statuts.get(a.s) === 'invitation envoyée…') { statuts.set(a.s, 'son jeu est fermé'); afficher(); } }, 7000);
}
// Le salon se ferme, ou la partie part : les invitations restées sans réponse s'effacent chez les amis.
function rappeler() {
  if (coches) for (const a of amis) if (coches.a.has(a.s)) dire(a, { t: 'n', code: coches.code }).catch(() => {});
  coches = null; statuts.clear(); $('amis').hidden = true;
}
function annuler() { rappeler(); lies.clear(); annonce = 0; }

/* ---------- Être invité ---------- */
const ECRANS = ['accueil', 'over', 'garage', 'modes', 'musiques', 'scores', 'jour', 'options'];
function libre() {
  const e = QP.duel.etat;
  return ECRANS.includes(S.phase) ? !e.phase || e.phase === 'fini' : S.phase === 'duel' && ['connexion', 'salon'].includes(e.phase) && e.joueurs.length < 2;
}
let invitation = null; const refus = new Set(); // invitation reçue : { a, code, t, montree }
function invite(a, m) {
  if (m.code === QP.duel.etat.code || refus.has(a.s + m.code)) return;
  if (invitation?.code !== m.code) invitation = { a, code: m.code, t: Date.now(), montree: false };
  dire(a, { t: 'r', code: m.code, r: libre() ? 'vu' : 'joue' }); montrer();
}
function montrer() {
  if (!invitation) return;
  if (Date.now() - invitation.t > DUREE) return effacer();
  const ok = libre(); $('invitation').hidden = !ok; // en partie, elle attend la fin
  if (!ok || invitation.montree) return;
  invitation.montree = true; $('iNom').textContent = `${invitation.a.nom} te défie !`;
  [660, 880, 1175].forEach((f, i) => note(f, i * 0.12, 0.18, 0.2, 'square')); vibrer([60, 40, 60]);
}
function effacer() { invitation = null; $('invitation').hidden = true; }
$('iOui').onclick = () => { const i = invitation; if (!i) return; effacer(); dire(i.a, { t: 'r', code: i.code, r: 'oui' }); QP.duel.rejoindre(i.code); };
$('iNon').onclick = () => { const i = invitation; if (!i) return; effacer(); refus.add(i.a.s + i.code); dire(i.a, { t: 'r', code: i.code, r: 'non' }); };

/* ---------- Liste ---------- */
const enLigne = a => Date.now() - (vus.get(a.s)?.t || 0) < LA;
let aRetirer = null, dessin = '';
function afficher() {
  const n = amis.filter(enLigne).length; $('duelAmis').textContent = n ? `👥 INVITER (${n})` : '👥 INVITER';
  if ($('amis').hidden) return;
  const l = [...amis].sort((a, b) => enLigne(b) - enLigne(a) || a.nom.localeCompare(b.nom, 'fr')), signe = JSON.stringify([aRetirer, l.map(a => [a.s, a.nom, enLigne(a), vus.get(a.s)?.occupe, statuts.get(a.s)])]);
  if (signe === dessin) return; dessin = signe;
  $('amisAide').textContent = !C ? 'La liste d’amis marche seulement sur le lien sécurisé du jeu (https).' : amis.length ? 'L’invitation s’affiche dans son jeu, s’il est ouvert. Sinon, utilise PARTAGER.' : 'Pas encore d’ami. Envoie ton code à un pote : quand il est dans ton salon, touche « + AMI » sous son nom.';
  $('amisListe').replaceChildren(...l.map(a => {
    const li = el('li', '', enLigne(a) ? 'la' : ''), qui = el('div'), st = statuts.get(a.s);
    if (aRetirer === a.s) {
      const oui = el('button', 'RETIRER', 'non'), non = el('button', 'GARDER'); qui.append(el('b', `Retirer ${a.nom} ?`));
      oui.onclick = () => { amis = amis.filter(x => x.s !== a.s); vus.delete(a.s); aRetirer = null; sauver(); relier(); afficher(); }; non.onclick = () => { aRetirer = null; afficher(); };
      li.append(qui, non, oui); return li;
    }
    const b = el('button', 'INVITER'), x = el('button', '✕', 'x'); x.setAttribute('aria-label', `Retirer ${a.nom}`);
    qui.append(el('b', a.nom), el('small', st || (enLigne(a) ? vus.get(a.s).occupe ? 'en partie' : 'en ligne' : 'pas en ligne')));
    b.disabled = st === 'invitation envoyée…' || st === 'arrive !'; b.onclick = () => inviter(a); x.onclick = () => { aRetirer = a.s; afficher(); };
    li.append(qui, b, x); return li;
  }));
}
$('duelAmis').onclick = () => { $('amis').hidden = false; aRetirer = null; dessin = ''; tous({ t: 'l' }); afficher(); };
$('amisFermer').onclick = () => { $('amis').hidden = true; };

let battement = 0;
setInterval(() => { montrer(); if (!amis.length || document.hidden) return; if (++battement % 10 === 0) tous({ t: 'l' }); afficher(); }, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) tous({ t: 'b' }); else if (amis.length && liens.length < 2) relier(); else tous({ t: 'l' }); });
Jeu.amis = { message, tic, lienDe, demander, accepter, rappeler, annuler };
QP.amis = { get liste() { return amis.map(a => a.nom); }, get enLigne() { return amis.filter(enLigne).map(a => a.nom); }, get invitation() { return invitation && !$('invitation').hidden ? invitation.code : null; }, statut: nom => statuts.get(amis.find(a => a.nom === nom)?.s), inviter: nom => inviter(amis.find(a => a.nom === nom)) };
setTimeout(relier); // une fois tous les fichiers chargés
})();
