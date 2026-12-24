/* Liaison en direct entre 2 à 4 téléphones, par un relais MQTT public (WebSocket sécurisé), sans bibliothèque.
   Relais.ouvrir({ code, recu, etat }) : sans code, crée un salon ; avec un code, le rejoint
   (ou le reprend en tant qu'hôte, avec hote: true).
   Rend { code, hote, envoyer(objet), fermer() }. etat reçoit 'connexion' | 'ouvert' | 'coupe' | 'echec'.
   Un code mal formé lève une erreur. Le code d'un nouveau salon n'est définitif qu'à l'état 'ouvert'.
   L'hôte parle sur un sujet, les invités sur un autre ; un invité écoute les deux, donc il s'entend aussi lui-même : à l'appelant de s'ignorer.
   Relais.ouvrir({ serveur, boites, recu, etat }) : liaison entre amis (js/amis.js). Écoute toutes ses boîtes ; envoyer(objet, boite), recu(objet, boite).
   Le relais est public : ce qui arrive n'est jamais sûr. Rien de personnel n'y passe, sauf le pseudo choisi par le joueur. */
(function (root) {
const SERVEURS = { A: 'wss://broker.emqx.io:8084/mqtt', B: 'wss://broker.hivemq.com:8884/mqtt' };
const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', TAILLE = 4, MAX = 1000;
const PING = 3000, SILENCE = 8000, INSISTER = 25000; // en ms
const enc = new TextEncoder(), dec = new TextDecoder();

const hasard = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => LETTRES[x % LETTRES.length]).join('');
const texte = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function paquet(type, corps) {
  const taille = []; let n = corps.length;
  do { let o = n % 128; n = Math.floor(n / 128); taille.push(n ? o | 128 : o); } while (n);
  return new Uint8Array([type, ...taille, ...corps]);
}
// Un code court : 4 caractères au hasard, avec au moins un chiffre et une lettre (23/12/2026). Le premier dit le serveur. Rend null s'il est mal formé.
const serveurDe = code => LETTRES.indexOf(code[0]) % 2 ? 'B' : 'A';
function nouveauCode(serveur) { let c; do c = hasard(TAILLE); while (lireCode(c) !== c || serveurDe(c) !== serveur); return c; }
function lireCode(txt) {
  const t = String(txt || '').toUpperCase(), code = `((?=[A-Z]*[0-9])(?=[0-9]*[A-Z])[${LETTRES}]{${TAILLE}})(?![A-Z0-9])`;
  const m = new RegExp('DUEL-' + code).exec(t) || [...t.matchAll(new RegExp('(?<![A-Z0-9])' + code, 'g'))].pop(); // le lien d'abord, sinon le dernier mot possible
  return m ? m[1] : null;
}

function ouvrir({ code = null, hote: reprise = false, recu, etat = () => {}, boites = null, serveur: choisi = 'A' }) {
  const hote = code == null || reprise === true;
  if (code != null && lireCode(code) !== code) throw new Error('code de duel mal formé');
  const moi = hote ? 'h' : 'i', autre = hote ? 'i' : 'h', client = 'qp' + hasard(16);
  const salon = { code, hote, envoyer, fermer };
  let ws, serveur = code ? serveurDe(code) : choisi, codeFixe = code != null || !!boites, ferme = false, ouvert = false, dejaOuvert = false, essais = 0, tampon = new Uint8Array(0), ping, garde, vu = 0, coupeA = 0;
  const sujet = role => `quipasse/v1/${salon.code}/${role}`;
  const boiteA = b => `quipasse/v1/amis/${b}`, ecoutes = () => boites ? boites.map(boiteA) : hote ? [sujet(autre)] : [sujet(autre), sujet(moi)];
  const brut = p => { if (ws && ws.readyState === 1) ws.send(p); };

  function connecter() {
    if (ferme) return;
    etat('connexion');
    if (!codeFixe) salon.code = nouveauCode(serveur);
    const ici = ws = new WebSocket(SERVEURS[serveur], 'mqtt');
    ici.binaryType = 'arraybuffer'; tampon = new Uint8Array(0);
    garde = setTimeout(perdu, 6000);
    ici.onopen = () => brut(paquet(0x10, [...texte('MQTT'), 4, 2, 0, 20, ...texte(client)]));
    ici.onmessage = e => { if (ici === ws) lire(new Uint8Array(e.data)); };
    ici.onclose = () => { if (ici === ws) perdu(); };
  }
  // Sans attendre onclose : sur un réseau mort, le navigateur peut mettre une minute à le dire.
  function perdu() {
    const vieux = ws; ws = null;
    clearTimeout(garde); clearInterval(ping);
    if (vieux) vieux.close();
    if (ferme) return;
    if (ouvert) { ouvert = false; essais = 0; coupeA = Date.now(); etat('coupe'); if (ferme) return; }
    if (++essais > 5 && !(dejaOuvert && Date.now() - coupeA < INSISTER)) { fermer(); etat('echec'); return; }
    if (!codeFixe) serveur = serveur === 'A' ? 'B' : 'A'; // l'hôte essaie l'autre serveur ; l'invité suit le code
    setTimeout(connecter, Math.min(300 * 2 ** essais, 3000));
  }
  function lire(octets) {
    vu = Date.now();
    const t = new Uint8Array(tampon.length + octets.length); t.set(tampon); t.set(octets, tampon.length); tampon = t;
    while (!ferme && tampon.length > 1) {
      let n = 0, mult = 1, i = 1, o;
      do { if (i >= tampon.length) return; o = tampon[i++]; n += (o & 127) * mult; mult *= 128; } while (o & 128 && i < 5);
      if (tampon.length < i + n) return;
      const type = tampon[0] >> 4, garde1 = tampon[0] & 1, corps = tampon.slice(i, i + n); tampon = tampon.slice(i + n);
      if (type === 2) { if (corps[1]) return perdu(); brut(paquet(0x82, [0, 1, ...ecoutes().flatMap(s => [...texte(s), 0])])); }
      else if (type === 9) {
        if (corps.slice(2).some(x => x & 128)) return perdu();
        clearTimeout(garde); ouvert = dejaOuvert = codeFixe = true; essais = 0;
        ping = setInterval(() => Date.now() - vu > SILENCE ? perdu() : brut(new Uint8Array([0xC0, 0])), PING);
        etat('ouvert');
      } else if (type === 3 && !garde1) { // garde1 : vieux message conservé par le relais, ignoré
        const l = (corps[0] << 8) + corps[1]; let objet;
        if (corps.length - l - 2 > MAX) continue;
        try { objet = JSON.parse(dec.decode(corps.slice(2 + l))); } catch (e) { continue; }
        if (objet && typeof objet === 'object' && !Array.isArray(objet)) recu(objet, boites ? dec.decode(corps.slice(2, 2 + l)).split('/').pop() : undefined);
      }
    }
  }
  function envoyer(objet, boite) {
    if (!ouvert) return false;
    brut(paquet(0x30, [...texte(boites ? boiteA(boite) : sujet(moi)), ...enc.encode(JSON.stringify(objet))]));
    return true;
  }
  function fermer() {
    if (ferme) return;
    ferme = true; ouvert = false; clearTimeout(garde); clearInterval(ping);
    brut(new Uint8Array([0xE0, 0])); if (ws) ws.close();
  }
  connecter();
  return salon;
}
root.Relais = { ouvrir, lireCode, serveurDe, SERVEURS };
if (typeof module !== 'undefined') module.exports = root.Relais;
})(typeof window !== 'undefined' ? window : globalThis);
