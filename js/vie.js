/* Un décor vivant (23/12/2026) : pluie, oiseaux, chien, conducteurs qui saluent ou klaxonnent. Seulement du décor : aucune règle, aucun trajet, aucun toucher n'en dépend.
   Rien en duel, ni hors d'une vraie partie (tutoriel, revue, validation d'une situation). */
(() => {
const { $, S, note, calme, rng } = Jeu, vue = $('svg'), NS = 'http://www.w3.org/2000/svg';
const enVille = ['ville', 'grandeville', 'plage', 'automne', 'nuit'], dehors = [...enVille, 'campagne', 'montagne', 'f1', 'f2', 'f3'];
const partie = () => S.phase === 'play' && S.seq && !S.duel && !S.essai && S.valid?.i == null;
let klaxonne = true;
const ajouter = (contenu, transform) => { const e = document.createElementNS(NS, 'g'); e.setAttribute('class', 'vie'); e.setAttribute('pointer-events', 'none'); if (transform) e.setAttribute('transform', transform); e.innerHTML = contenu; vue.append(e); return e; };

const CHIEN = '<g stroke="#0f172a" stroke-width=".8"><ellipse rx="5" ry="9" fill="#b9793f"/><circle cy="-11" r="4.6" fill="#b9793f"/><ellipse cx="-4.4" cy="-11" rx="1.8" ry="3.4" fill="#6b3f1d"/><ellipse cx="4.4" cy="-11" rx="1.8" ry="3.4" fill="#6b3f1d"/></g><circle cy="-15.4" r="1.2" fill="#0f172a"/><path class="queue" d="M0 8V15" stroke="#6b3f1d" stroke-width="2.4" stroke-linecap="round"/>';
const OISEAU = '<path class="ailes" d="M-9 3Q-5 -4 0 1Q5 -4 9 3" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/>';
// Le chien longe le trottoir de gauche, au sud, loin des panneaux et des piétons qui attendent (y > 350).
function chien() {
  const e = ajouter(CHIEN), pas = (y, a) => ({ transform: `translate(150px,${y}px) rotate(${a}deg)` });
  e.animate([{ ...pas(620, 0), offset: 0 }, { ...pas(365, 0), offset: .42 }, { ...pas(365, 0), offset: .55 }, { ...pas(365, 180), offset: .58 }, { ...pas(620, 180), offset: 1 }], { duration: 9000, delay: 600, fill: 'both' });
}
function oiseaux(droite) {
  const y = 20 + Math.random() * 300, e = ajouter([[0, 0], [-20, 13], [-22, -12]].map(([x, z]) => `<g transform="translate(${x} ${z})">${OISEAU}</g>`).join(''));
  const x = d => ({ transform: `translate(${d ? 520 : -120}px,${y + (d === droite ? -70 : 0)}px)` });
  e.animate([x(!droite), x(droite)], { duration: 5200, delay: 900, fill: 'both' });
}
// Une bulle au-dessus d'un véhicule resté à sa place de départ.
function bulle(v, texte) {
  const [x, y] = Dessin.chemin(S.cur, v)[0], l = 14 + texte.length * 8.5;
  const e = ajouter(`<g><rect x="${-l / 2}" y="-13" width="${l}" height="24" rx="12" fill="#fff" stroke="#0f172a" stroke-width="1.5"/><text y="4" text-anchor="middle" font-size="13" font-weight="800" fill="#0f172a">${texte}</text></g>`, `translate(${Math.max(60, Math.min(340, x)).toFixed(1)} ${(y - 38).toFixed(1)})`);
  e.firstElementChild.animate(calme.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.1)', offset: .2 }, { opacity: 1, transform: 'none', offset: .7 }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 900, fill: 'forwards' }).onfinish = () => e.remove();
}

Jeu.vie = {
  // Nouvelle situation : la pluie tombe par averses de cinq situations, une fois sur quatre ; à Noël, il neige à la place (jeu.js).
  montrer() {
    klaxonne = !partie(); const env = S.cur.env;
    $('stage').classList.toggle('pluie', !!partie() && !S.cur.noel && dehors.includes(env) && rng(S.seed + 97 * Math.floor(S.n / 5))() < .25);
    if (!partie() || calme.matches) return;
    if (enVille.includes(env) && S.cur.map === 'croix' && S.cur.piste !== 'S' && Math.random() < .35) chien();
    if (dehors.includes(env) && Math.random() < .3) oiseaux(Math.random() < .5);
  },
  // Le dernier passé remercie.
  saluer(v) { if (S.seq && !S.duel && !S.essai && S.valid?.i == null) bulle(v, v.type === 'pieton' ? 'Merci !' : ['Merci !', '👍', '👋'][Math.floor(Math.random() * 3)]); },
  // On traîne : un conducteur tiré au sort klaxonne, une seule fois ; le hasard évite de souffler la réponse.
  presser() {
    if (klaxonne || S.sTime > S.limit * .42) return;
    klaxonne = true; const l = S.cur.v.filter(v => !v.passe && !['pieton', 'velo', 'trottinette', 'tram'].includes(v.type)); if (l.length < 2) return;
    bulle(l[Math.floor(Math.random() * l.length)], 'TUT !'); note(392, 0, 0.09, 0.09, 'square'); note(494, 0, 0.09, 0.07, 'square');
  }
};
})();
