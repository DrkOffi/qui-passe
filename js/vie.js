/* Un décor vivant (23/12/2026) : pluie, oiseaux, chien, conducteurs qui saluent ou klaxonnent. Seulement du décor : aucune règle, aucun trajet n'en dépend.
   Rien en duel, ni hors d'une vraie partie (tutoriel, revue, validation d'une situation).
   Depuis le 24/12/2026, le décor réagit au doigt (chien, lampadaires, bonshommes de neige, arbres, parasols) et Zigzag s'y cache, environ une partie sur vingt. */
(() => {
const { $, S, note, bruit, calme, rng, lire, garder, vibrer } = Jeu, vue = $('svg'), NS = 'http://www.w3.org/2000/svg';
const enVille = ['ville', 'grandeville', 'plage', 'automne', 'nuit'], dehors = [...enVille, 'campagne', 'montagne', 'f1', 'f2', 'f3'];
const partie = () => S.phase === 'play' && S.seq && !S.duel && !S.essai && S.mode !== 'infraction' && S.valid?.i == null;
let klaxonne = true;
const ajouter = (contenu, transform) => { const e = document.createElementNS(NS, 'g'); e.setAttribute('class', 'vie'); e.setAttribute('pointer-events', 'none'); if (transform) e.setAttribute('transform', transform); e.innerHTML = contenu; vue.append(e); return e; };

const CHIEN = '<g stroke="#0f172a" stroke-width=".8"><ellipse rx="5" ry="9" fill="#b9793f"/><circle cy="-11" r="4.6" fill="#b9793f"/><ellipse cx="-4.4" cy="-11" rx="1.8" ry="3.4" fill="#6b3f1d"/><ellipse cx="4.4" cy="-11" rx="1.8" ry="3.4" fill="#6b3f1d"/></g><circle cy="-15.4" r="1.2" fill="#0f172a"/><path class="queue" d="M0 8V15" stroke="#6b3f1d" stroke-width="2.4" stroke-linecap="round"/>';
const OISEAU = '<path class="ailes" d="M-9 3Q-5 -4 0 1Q5 -4 9 3" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/>';
// Le chien longe le trottoir de gauche, au sud, loin des panneaux et des piétons qui attendent (y > 350).
function chien() {
  const e = ajouter(`<g class="corps">${CHIEN}</g><circle r="19" fill="transparent"/>`), pas = (y, a) => ({ transform: `translate(150px,${y}px) rotate(${a}deg)` });
  e.classList.add('jouet'); e.dataset.jouet = 'chien'; e.removeAttribute('pointer-events');
  vue.insertBefore(e, vue.querySelector('#layer')); // sous les véhicules : le doigt les trouve toujours d'abord
  e.animate([{ ...pas(620, 0), offset: 0 }, { ...pas(365, 0), offset: .42 }, { ...pas(365, 0), offset: .55 }, { ...pas(365, 180), offset: .58 }, { ...pas(620, 180), offset: 1 }], { duration: 9000, delay: 600, fill: 'both' });
}
function oiseaux(droite) {
  const y = 20 + Math.random() * 300, e = ajouter([[0, 0], [-20, 13], [-22, -12]].map(([x, z]) => `<g transform="translate(${x} ${z})">${OISEAU}</g>`).join(''));
  const x = d => ({ transform: `translate(${d ? 520 : -120}px,${y + (d === droite ? -70 : 0)}px)` });
  e.animate([x(!droite), x(droite)], { duration: 5200, delay: 900, fill: 'both' });
}
// Une bulle au-dessus d'un véhicule resté à sa place de départ, ou d'un point du décor.
const bulle = (v, texte) => { const [x, y] = Dessin.chemin(S.cur, v)[0]; bulleEn(x, y, texte); };
function bulleEn(x, y, texte) {
  const l = 14 + texte.length * 8.5;
  const e = ajouter(`<g><rect x="${-l / 2}" y="-13" width="${l}" height="24" rx="12" fill="#fff" stroke="#0f172a" stroke-width="1.5"/><text y="4" text-anchor="middle" font-size="13" font-weight="800" fill="#0f172a">${texte}</text></g>`, `translate(${Math.max(60, Math.min(340, x)).toFixed(1)} ${(y - 38).toFixed(1)})`);
  e.firstElementChild.animate(calme.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.1)', offset: .2 }, { opacity: 1, transform: 'none', offset: .7 }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 900, fill: 'forwards' }).onfinish = () => e.remove();
}

/* ---------- Le décor réagit au doigt : une animation, un petit son, rien d'autre ---------- */
const bouger = (e, images, duree) => { if (!calme.matches) e.animate(images, { duration: duree, easing: 'ease-in-out' }); };
const JOUETS = {
  chien(e) {
    const p = e.getBoundingClientRect(), m = vue.getScreenCTM().inverse(), x = p.left + p.width / 2, y = p.top + p.height / 2;
    bulleEn(m.a * x + m.e, m.d * y + m.f, 'WOUF !'); bouger(e.querySelector('.corps'), [{ transform: 'none' }, { transform: 'scale(1.35)' }, { transform: 'none' }, { transform: 'scale(1.25)' }, { transform: 'none' }], 420);
    for (const d of [0, 0.2]) { note(330, d, 0.11, 0.24, 'sawtooth', 150); note(620, d, 0.06, 0.1, 'square', 260); }
  },
  lampe(e) { const l = e.closest('.lampe'), a = l.classList.toggle('allumee'); note(a ? 1100 : 700, 0, 0.05, 0.14, 'square'); if (a) note(1650, 0.05, 0.16, 0.08, 'sine'); },
  // La tête roule par terre ; toucher encore la remet.
  neige(e) {
    const t = e.querySelector('.tete'), tombe = e.classList.toggle('sansTete'), x = +e.dataset.x, y = +e.dataset.y, pose = tombe ? 'translate(17px,17px) rotate(110deg)' : 'none', avant = getComputedStyle(t).transform;
    t.style.transformOrigin = `${x}px ${y - 6}px`; t.style.transform = pose;
    bouger(t, tombe ? [{ transform: 'none' }, { transform: 'translate(9px,-9px) rotate(50deg)', offset: .35 }, { transform: 'translate(15px,18px) rotate(95deg)', offset: .75 }, { transform: 'translate(16px,14px) rotate(102deg)', offset: .87 }, { transform: pose }] : [{ transform: avant }, { transform: 'translate(4px,-10px) rotate(10deg)' }, { transform: 'none' }], tombe ? 620 : 380);
    if (tombe) { note(700, 0, 0.32, 0.16, 'sine', 180); note(120, 0.42, 0.14, 0.3, 'sine', 60); } else { note(420, 0, 0.1, 0.14, 'sine', 760); note(900, 0.24, 0.06, 0.12, 'sine'); }
  },
  arbre(e) {
    bouger(e, [0, 7, -6, 4, -2, 0].map(a => ({ transform: `rotate(${a}deg) scale(${a ? 1.06 : 1})` })), 520); bruit(0.3, 0.12, 'bandpass', 2600, 900);
    if (calme.matches) return;
    const x = +e.dataset.x, y = +e.dataset.y, c = S.cur.noel || ['hiver', 'montagne'].includes(S.cur.env) ? '#ffffff' : S.cur.env === 'automne' ? '#e8842a' : '#7cc474';
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + Math.random(), f = ajouter(`<circle r="${2 + Math.random() * 1.6}" fill="${c}" stroke="#0f172a40" stroke-width=".5"/>`, `translate(${x} ${y})`); f.firstElementChild.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * 24}px,${Math.sin(a) * 20 + 9}px)`, opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' }).onfinish = () => f.remove(); }
  },
  parasol(e) { bouger(e, [{ transform: 'none' }, { transform: 'rotate(360deg) scale(1.15)' }, { transform: 'rotate(720deg)' }], 900); [660, 880, 990].forEach((f, i) => note(f, i * 0.07, 0.09, 0.1, 'sine')); }
};

/* ---------- Zigzag : un farceur à la casquette jaune, caché dans le décor d'environ une partie sur vingt (24/12/2026) ----------
   Partie normale et chrono. Il apparaît entre la 2e et la 5e situation, siffle, et change de cachette trois fois au plus. Trouvé : 500 pièces.
   Tirage fait au départ de la partie ; jamais annoncé d'avance, jamais vendu. */
const CHANCE = 1 / 20, PRIME = 500;
const ZIGZAG = '<g class="corps" stroke="#0f172a" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round"><ellipse cy=".8" rx="9" ry="2.3" fill="#0004" stroke="none"/>'
  + '<path d="M-5 -7 H-.5 L-.9 -1.6 H-4.8 Z M5 -7 H.5 L.9 -1.6 H4.8 Z" fill="#2b4a9b"/><path d="M-.6 -2.2 V.6 H-6.6 Q-6.8 -1.9 -4 -2.2 Z M.6 -2.2 V.6 H6.6 Q6.8 -1.9 4 -2.2 Z" fill="#ff3b6b"/><path d="M-6.4 .5 H-.8 M.8 .5 H6.4" stroke="#fff" stroke-width="1.1"/>'
  + '<circle cx="-9.2" cy="-6.6" r="1.9" fill="#ffd0a8"/><path d="M-5.6 -13 L-8.8 -8.4" stroke-width="4.6"/><path d="M-5.6 -13 L-8.7 -8.6" stroke="#7c3aed" stroke-width="3.1"/>'
  + '<g class="coucou"><path d="M5.6 -13 L11.6 -17.6" stroke-width="4.6"/><path d="M5.6 -13 L11.4 -17.4" stroke="#7c3aed" stroke-width="3.1"/><g transform="translate(2 2)"><path d="M10 -21.6 V-24.4 M11.6 -21.8 L12.4 -24.6 M12.4 -21 L14.8 -22.8" stroke-width="2.7"/><circle cx="11.2" cy="-21" r="2.3" fill="#ffd0a8"/><path d="M10 -21.6 V-24.4 M11.6 -21.8 L12.4 -24.6 M12.4 -21 L14.8 -22.8" stroke="#ffd0a8" stroke-width="1.4"/></g></g>'
  + '<path d="M-5.8 -14.4 Q0 -17 5.8 -14.4 L6.4 -6.2 Q0 -4.4 -6.4 -6.2 Z" fill="#7c3aed"/><path d="M-5.8 -14.4 Q0 -17 5.8 -14.4 L6.4 -6.2 Q0 -4.4 -6.4 -6.2 Z" fill="url(#volume)" stroke="none" opacity=".6"/><path d="M-4.9 -8.2 L-2.5 -11.2 L0 -8.2 L2.5 -11.2 L4.9 -8.2" fill="none" stroke="#ffd92e" stroke-width="2"/>'
  + '<circle cx="-7.4" cy="-20" r="1.8" fill="#ffd0a8"/><circle cx="7.4" cy="-20" r="1.8" fill="#ffd0a8"/><path d="M-7.6 -21.4 Q-7.8 -13 0 -13 Q7.8 -13 7.6 -21.4 Q7 -28.6 0 -28.6 Q-7 -28.6 -7.6 -21.4 Z" fill="#ffd0a8"/>'
  + '<path d="M-7.9 -20.4 L-8.2 -25 H8.2 L7.9 -20.4 L6.2 -23 L4.2 -21.6 L2.2 -23.4 L-.4 -21.4 L-2.6 -23.4 L-4.8 -21.4 L-6.2 -23 Z" fill="#5a2f16" stroke-width=".7"/>'
  + '<path d="M-8.4 -24.2 Q-8.4 -32.6 0 -32.6 Q8.4 -32.6 8.4 -24.2 Q0 -26.4 -8.4 -24.2 Z" fill="#ffd92e"/><path d="M-8.2 -25 Q0 -27.6 8.2 -25 L11.4 -22.9 Q10.6 -21.6 7.4 -22.9 Q0 -25 -7.4 -22.9 Q-8.6 -23.2 -8.2 -25 Z" fill="#7c3aed"/><path d="M-5 -30 Q-3 -31.6 -.6 -31.6" stroke="#fff" stroke-width="1.1" fill="none"/><path d="M-1.9 -30.2 H1.9 L-1.7 -27.2 H2" fill="none" stroke="#7c3aed" stroke-width="1.4"/><circle cy="-32.7" r="1.1" fill="#7c3aed"/>'
  + '<g stroke="none"><ellipse cx="-3" cy="-19.2" rx="1.75" ry="2.2" fill="#fff"/><ellipse cx="3" cy="-19.2" rx="1.75" ry="2.2" fill="#fff"/><circle cx="-2.6" cy="-19" r="1.35" fill="#0f172a"/><circle cx="3.4" cy="-19" r="1.35" fill="#0f172a"/><circle cx="-3.1" cy="-19.6" r=".5" fill="#fff"/><circle cx="2.9" cy="-19.6" r=".5" fill="#fff"/><ellipse cx="-5.3" cy="-16.6" rx="1.4" ry=".9" fill="#ff7a8a" opacity=".75"/><ellipse cx="5.3" cy="-16.6" rx="1.4" ry=".9" fill="#ff7a8a" opacity=".75"/></g><path d="M-2.6 -16.6 Q0 -15.9 2.6 -16.6 Q2 -14 0 -14 Q-2 -14 -2.6 -16.6 Z" fill="#7c1d2d" stroke-width=".7"/><path d="M-2.2 -16.3 Q0 -15.7 2.2 -16.3 L1.9 -15.6 Q0 -15.2 -1.9 -15.6 Z" fill="#fff" stroke="none"/></g>';
let zigzag = null; // { de : tour où il arrive, reste : cachettes, e : son dessin }
const ouvert = () => partie() && !S.defi && (!S.mode || S.mode === 'chrono');
function cacher() {
  const b = vue.viewBox.baseVal, vu = (x, y) => x > b.x + 22 && x < b.x + b.width - 22 && y > b.y + 44 && y < b.y + b.height - 26, libre = (x, y) => vu(x, y) && Dessin.dehors(S.cur, x, y - 14, 15);
  // Derrière un arbre si possible, la tête dépasse ; sinon debout dans un coin.
  const lieux = [...vue.querySelectorAll('[data-jouet=arbre]')].map(a => [+a.dataset.x, +a.dataset.y - 2, a]).filter(([x, y]) => libre(x, y));
  for (let i = 0; i < 80; i++) lieux.push([b.x + Math.random() * b.width, b.y + Math.random() * b.height, null]);
  for (const [x, y, arbre] of Jeu.melange(lieux, Math.random).sort((p, q) => !p[2] - !q[2])) {
    if (!libre(x, y)) continue;
    const e = ajouter(ZIGZAG + '<circle class="prise" cy="-18" r="21" fill="transparent"/>', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    e.classList.add('zigzag'); e.removeAttribute('pointer-events');
    if (arbre) arbre.before(e); else vue.insertBefore(e, vue.querySelector('#layer'));
    // Sa tête doit se voir : rien d'opaque posé dessus.
    const m = vue.getScreenCTM(), dessus = document.elementsFromPoint(m.a * x + m.e, m.d * (y - 24) + m.f).find(c => vue.contains(c) && c.getAttribute('fill') !== 'transparent');
    if (dessus?.closest('.zigzag')) return e;
    e.remove();
  }
  return null;
}
function trouver() {
  const e = zigzag.e; zigzag = null;
  if (!S.valid) garder('zigzag', (+lire('zigzag') || 0) + 1);
  Jeu.garage.gagner(PRIME);
  Jeu.annoncer('🎉 Zigzag trouvé !', `+${PRIME} 🪙`); vibrer([30, 40, 30, 40, 90]);
  [784, 988, 1175, 1568, 1976].forEach((f, i) => note(f, i * 0.08, 0.2, 0.18, 'square'));
  e.classList.remove('zigzag'); e.setAttribute('pointer-events', 'none');
  if (calme.matches) return e.remove();
  e.querySelector('.corps').animate([{ transform: 'none' }, { transform: 'translateY(-26px) rotate(-12deg)' }, { transform: 'none' }, { transform: 'translateY(-34px) rotate(14deg)' }, { transform: 'scale(0) rotate(180deg)' }], { duration: 1300, fill: 'forwards' }).onfinish = () => e.remove();
}

Jeu.vie = {
  CHANCE, zigzagLa: () => !!zigzag?.e?.isConnected,
  // Au départ d'une partie : viendra, viendra pas. `sur` : le faire venir tout de suite (mode validation).
  tirer(sur) { zigzag = sur || Math.random() < CHANCE ? { de: sur ? 1 : 2 + Math.floor(Math.random() * 4), reste: 3, e: null } : null; },
  // Un doigt sur le plateau, hors d'un véhicule. Zigzag d'abord, puis l'objet du décor sous le doigt.
  toucher(ev) {
    if (!S.cur || S.pause || !['play', 'anim'].includes(S.phase) && !S.essai) return false;
    const la = document.elementsFromPoint(ev.clientX, ev.clientY);
    if (zigzag && la.some(e => e.closest?.('.zigzag'))) { trouver(); return true; }
    const e = ev.target.closest('.jouet'); if (!e) return false;
    JOUETS[e.dataset.jouet](e); return true;
  },
  // Nouvelle situation : la pluie tombe par averses de cinq situations, une fois sur quatre ; à Noël, il neige à la place (jeu.js).
  montrer() {
    klaxonne = !partie(); const env = S.cur.env;
    $('stage').classList.toggle('pluie', !!partie() && !S.cur.noel && dehors.includes(env) && rng(S.seed + 97 * Math.floor(S.n / 5))() < .25);
    if (zigzag) zigzag.e = null;
    if (zigzag && ouvert() && S.tours >= zigzag.de) {
      if (zigzag.reste-- <= 0) zigzag = null;
      else if (zigzag.e = cacher()) { note(1250, 0.25, 0.16, 0.1, 'sine', 2100); note(2100, 0.45, 0.24, 0.1, 'sine', 1400); }
    }
    if (!partie() || calme.matches) return;
    if (enVille.includes(env) && S.cur.map === 'croix' && S.cur.piste !== 'S' && Math.random() < .35) chien();
    if (dehors.includes(env) && Math.random() < .3) oiseaux(Math.random() < .5);
  },
  // Le dernier passé remercie.
  saluer(v) { if (S.seq && S.mode !== 'chrono' && !S.duel && !S.essai && S.valid?.i == null) bulle(v, v.type === 'pieton' ? 'Merci !' : ['Merci !', '👍', '👋'][Math.floor(Math.random() * 3)]); },
  // On traîne : un conducteur tiré au sort klaxonne, une seule fois ; le hasard évite de souffler la réponse.
  presser() {
    if (klaxonne || S.mode || S.sTime > S.limit * .42) return;
    klaxonne = true; const l = S.cur.v.filter(v => !v.passe && !['pieton', 'velo', 'trottinette', 'tram'].includes(v.type)); if (l.length < 2) return;
    bulle(l[Math.floor(Math.random() * l.length)], 'TUT !'); note(392, 0, 0.09, 0.09, 'square'); note(494, 0, 0.09, 0.07, 'square');
  }
};
})();
