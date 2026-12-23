/* Mini-jeux en images (23/12/2026) : une image d'abord, la question dessous, puis les réponses au bouton « J'AI COMPRIS ». Même règle que manches.js : jamais de vie perdue.
   `src` : article du Code de la route qui donne la réponse. À faire valider par un moniteur. */
(() => {
const { S, SC, note, melange } = Jeu, { alea, piocher, animer, chrono, jauge, bouton, svg } = Jeu.manches.outils;
const { corps, panneau, personne } = Dessin;

/* ---------- Dessin : repère 360 x 170 ---------- */
const g = (x, y, contenu, angle = 0, ech = 1) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${ech})">${contenu}</g>`;
const txt = (x, y, t, taille = 20, c = '#fff') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${taille}" font-weight="800" fill="${c}"${c === '#ffcf1f' ? ' stroke="#101a33" stroke-width="5" paint-order="stroke"' : ''}>${t}</text>`;
const boite = (x, y, l, h, c, r = 0, plus = '') => `<rect x="${x}" y="${y}" width="${l}" height="${h}" rx="${r}" fill="${c}" ${plus}/>`;
const fond = c => boite(0, 0, 360, 170, c);
const trait = (d, c, w, plus = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" ${plus}/>`;
// Route vue du dessus : on roule vers la droite sur la voie du bas. `axe` : pointillés, continue ou rien.
const route = (axe = 'pointille', sol = '#8fbf6a') => fond(sol) + boite(0, 40, 360, 92, '#4a5160') + boite(0, 36, 360, 4, '#e8e4da') + boite(0, 132, 360, 4, '#e8e4da') + (axe ? trait('M0 86H360', '#fff', 3.5, axe === 'continue' ? '' : 'stroke-dasharray="16 14" stroke-linecap="butt"') : '');
const rue = axe => route(axe, '#dccfb8') + [[6, 0], [74, 0], [214, 0], [290, 0], [6, 142], [128, 142], [250, 142]].map(([x, y], i) => boite(x, y, 60, 28, ['#c96f4a', '#8a97ab', '#d9a441'][i % 3], 4)).join('');
const autoroute = (bau = true) => fond('#8fbf6a') + boite(0, 14, 360, 126, '#4a5160') + trait('M0 18H360', '#fff', 3) + trait('M0 58H360', '#fff', 3, 'stroke-dasharray="16 14" stroke-linecap="butt"') + trait('M0 98H360', '#fff', 3.5, bau ? 'stroke-dasharray="46 14" stroke-linecap="butt"' : '');
const croisement = () => fond('#dccfb8') + boite(0, 40, 360, 92, '#4a5160') + boite(134, 0, 92, 170, '#4a5160');
const auto = (x, y, nom = 'bleue', a = 90, e = 1) => g(x, y, corps('voiture', { nom }), a, e), usager = (type, x, y, a = 90, e = 1) => g(x, y, corps(type, { nom: 'bleue' }), a, e);
const moto = (x, y, a = 90, e = 1) => g(x, y, Dessin.tenue({ forme: 'moto', couleur: '#e5262b', tag: 'aucun', cligno: 'rond' }), a, e);
const camion = (x, y, a = 90, e = 1.3) => g(x, y, Dessin.tenue({ forme: 'camion', couleur: '#17936b', tag: 'aucun', cligno: 'rond' }), a, e);
const qui = (i, x, y, e = 1) => g(x, y, personne(i), 0, e), signe = (type, x, y, e = 1.6) => g(x, y, panneau(type), 0, e);
const zebre = x => [0, 1, 2, 3, 4].map(i => boite(x, 43 + i * 18, 34, 10, '#fff', 1)).join('');
const limite = (x, y, n, r = 26) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#e5262b" stroke-width="${r / 4}"/>` + txt(x, y + r * .32, n, n > 99 ? r * .82 : r, '#111827');
const pluie = () => trait(Array.from({ length: 34 }, (_, i) => `M${(i * 53) % 372} ${(i * 37) % 160}l-5 13`).join(' '), '#cfe6ff', 2, 'opacity=".75"');
const bulle = (x, y, t, l = 120) => boite(x - l / 2, y - 18, l, 30, '#fff', 15) + txt(x, y + 3, t, 15, '#111827');
const cligno = (x, y) => `<circle class="cligno" cx="${x}" cy="${y}" r="5" fill="#ff9d00"/>`;
const mesure = (x0, x1, y, t, c = '#ffcf1f') => trait(`M${x0} ${y}H${x1} M${x0} ${y - 6}V${y + 6} M${x1} ${y - 6}V${y + 6}`, c, 3) + (t ? txt((x0 + x1) / 2, y - 8, t, 18, c) : '');
// Habitacle vu du dessus : quatre places, `tetes` : [place 0 à 3, couleur, ceinture, enfant]. Avant à gauche (0, 1), arrière à droite (2, 3).
const habitacle = tetes => fond('#25356a') + boite(40, 14, 280, 142, '#2f7df6', 40) + boite(84, 28, 204, 114, '#17233b', 22) + [[130, 58], [130, 112], [222, 58], [222, 112]].map(([x, y], i) => {
  const t = tetes.find(q => q[0] === i); let h = boite(x - 26, y - 24, 56, 48, '#8a97ab', 12);
  if (t) { const r = t[3] ? 11 : 15; h += boite(x - 12, y - (t[3] ? 13 : 19), 24, t[3] ? 26 : 38, t[1], 11) + `<circle cx="${x + 4}" cy="${y}" r="${r}" fill="#f0c39e"/><path d="M${x + 4} ${y - r}a${r} ${r} 0 0 1 0 ${2 * r}z" fill="#3b2417"/>` + (t[2] ? trait(`M${x - 14} ${y - 18}L${x + 2} ${y + 20}`, '#ffcf1f', 5) : ''); }
  return h;
}).join('') + `<circle cx="96" cy="112" r="13" fill="none" stroke="#e2e8f0" stroke-width="4"/>`;
const casque = (x, y, attache) => g(x, y, `<path d="M-38 12a38 38 0 0 1 76 0v16h-76z" fill="#e5262b" stroke="#0f172a" stroke-width="2"/><path d="M-4 -6h40v20h-40z" fill="#17233b"/>` + (attache ? trait('M-26 28Q0 58 26 28', '#ffcf1f', 5) : trait('M-26 28L-34 54 M26 28L38 52', '#ffcf1f', 5)));
const gants = (x, y) => [-18, 18].map(d => g(x + d, y, `<path d="M-11 22V-4q0-5 4-5t4 5v-10q0-4 3-4t3 4v10-8q0-4 3-4t3 4v22q0 8-6 8z" fill="#334155" stroke="#e2e8f0" stroke-width="2"/>`)).join('');
const train = x => g(x, 86, boite(-70, -17, 140, 34, '#7c3aed', 8) + [-50, -18, 14, 46].map(d => boite(d - 8, -10, 20, 20, '#dbeafe', 3)).join(''), 90);
const rails = (x, leve = 0) => trait(`M${x - 13} 0V170 M${x + 13} 0V170`, '#cbd5e1', 4) + trait(Array.from({ length: 10 }, (_, i) => `M${x - 20} ${8 + i * 18}h40`).join(' '), '#7c5a3a', 5) + g(x - 40, 134, boite(-4, -4, 8, 8, '#111827') + g(0, 0, [0, 1, 2, 3, 4].map(i => boite(i * 19, -4, 19, 8, i % 2 ? '#fff' : '#e5262b')).join(''), -90 + leve));

/* ---------- Questions : [clé, titre, question, image, réponses (la bonne d'abord), explication, src] ---------- */
const QUESTIONS = [
  ['ceinture', 'La ceinture derrière', 'Ce passager arrière ne s’est pas attaché. A-t-il le droit ?', () => habitacle([[1, '#6d33d6', 1], [0, '#17936b', 1], [2, '#e5262b', 0]]), ['Non, tout le monde s’attache', 'Oui, à l’arrière c’est au choix', 'Oui, en ville seulement'], 'Devant comme derrière, la ceinture est obligatoire dès que le siège en a une.', 'R. 412-1'],
  ['devant', 'Un enfant devant', 'Il a 8 ans et la banquette arrière est libre. Peut-il monter devant ?', () => habitacle([[1, '#6d33d6', 1], [0, '#ffcf1f', 1, 1]]), ['Non, pas avant 10 ans', 'Oui, avec sa ceinture', 'Oui, pour un petit trajet'], 'Avant 10 ans, un enfant voyage derrière, sauf rares exceptions (bébé dos à la route, pas de place arrière…).', 'R. 412-3'],
  ['casque', 'Le casque', 'Le casque est posé sur la tête, mais pas attaché. Est-ce permis ?', () => fond('#25356a') + casque(110, 74, false) + moto(250, 90, 60, 2.2), ['Non, il doit être attaché', 'Oui, il est sur la tête', 'Oui, sous 50 km/h'], 'Un casque non attaché s’envole au premier choc : c’est interdit, et cela coûte 3 points.', 'R. 431-1'],
  ['gants', 'Les gants', 'En scooter, en plein été, faut-il des gants ?', () => fond('#e0a13a') + '<circle cx="318" cy="36" r="22" fill="#fff3b0"/>' + gants(110, 86) + g(238, 88, Dessin.tenue({ forme: 'scooter', couleur: '#17936b', tag: 'aucun', cligno: 'rond' }), 60, 2.2), ['Oui, toute l’année', 'Non, seulement l’hiver', 'Non, seulement à moto'], 'Moto ou scooter, conducteur ou passager : les gants homologués sont toujours obligatoires.', 'R. 431-1-2'],
  ['casquevelo', 'Le casque à vélo', 'À vélo, jusqu’à quel âge le casque est-il obligatoire ?', () => rue() + zebre(286) + usager('velo', 130, 110, 90, 1.7) + casque(228, 78, true), ['Avant 12 ans', 'Avant 8 ans', 'Avant 18 ans'], 'Obligatoire avant 12 ans, conducteur ou passager. Après, il reste très conseillé.', 'R. 431-1-3'],
  ['trottiage', 'L’âge pour la trottinette', 'À partir de quel âge peut-on conduire une trottinette électrique ?', () => rue() + usager('trottinette', 180, 108, 90, 2.4), ['14 ans', '10 ans', '16 ans'], 'Il faut avoir au moins 14 ans.', 'R. 412-43-3'],
  ['trottiroute', 'Où rouler en trottinette ?', 'Rue limitée à 50, pas de piste cyclable. Où roules-tu ?', () => rue() + limite(320, 78, 50, 22) + usager('trottinette', 90, 110, 90, 1.8) + txt(180, 98, '?', 46, '#ffcf1f'), ['Sur la route', 'Sur le trottoir', 'Je n’ai pas le droit de rouler'], 'Sans piste cyclable, la trottinette va sur les routes limitées à 50 km/h ou moins. Le trottoir est pour les piétons, sauf si la mairie l’autorise.', 'R. 412-43-1'],
  ['trottinuit', 'Trottinette la nuit', 'La nuit, que faut-il porter en trottinette électrique ?', () => fond('#101a33') + boite(0, 40, 360, 92, '#333a4a') + '<path d="M196 104L340 60V148Z" fill="#ffe98a55"/><circle cx="40" cy="24" r="13" fill="#e8ecf6"/>' + usager('trottinette', 170, 104, 90, 2), ['Un gilet ou un équipement réfléchissant', 'Rien de spécial', 'Seulement un sac clair'], 'La nuit, ou quand on y voit mal, il faut un gilet de haute visibilité ou un équipement rétro-réfléchissant.', 'R. 412-43-3'],
  ['pluieauto', 'Autoroute sous la pluie', 'Limite habituelle : 130. Et quand il pleut ?', () => autoroute() + auto(120, 78, 'bleue') + auto(270, 38, 'jaune') + pluie() + limite(200, 118, 130), ['110 km/h', '130 km/h', '90 km/h'], 'Sous la pluie, 130 devient 110 : il faut plus de distance pour s’arrêter.', 'R. 413-2'],
  ['voierapide', 'Voie rapide sous la pluie', 'Deux chaussées séparées, limite 110. Et quand il pleut ?', () => fond('#8fbf6a') + boite(0, 8, 360, 66, '#4a5160') + boite(0, 98, 360, 66, '#4a5160') + trait('M0 41H360 M0 131H360', '#fff', 3, 'stroke-dasharray="16 14"') + auto(110, 148) + auto(240, 24, 'jaune', -90) + pluie() + limite(306, 86, 110), ['100 km/h', '110 km/h', '80 km/h'], 'Sous la pluie, 110 devient 100 sur les routes à deux chaussées séparées.', 'R. 413-2'],
  ['jeune', 'Jeune conducteur', 'Permis probatoire, temps sec, autoroute à 130. Ta limite ?', () => autoroute() + auto(130, 78, 'bleue', 90, 1.4) + `<circle cx="80" cy="78" r="15" fill="#fff"/>` + txt(80, 86, 'A', 22, '#e5262b') + limite(270, 118, 130), ['110 km/h', '130 km/h', '100 km/h'], 'En permis probatoire, 130 devient 110, même par beau temps.', 'R. 413-5'],
  ['brouillard', 'Brouillard épais', 'Tu ne vois pas à 50 mètres. Quelle vitesse au plus ?', () => autoroute() + auto(80, 78) + '<defs><linearGradient id="brume"><stop offset=".25" stop-color="#e5e7eb" stop-opacity=".1"/><stop offset=".6" stop-color="#e5e7eb"/></linearGradient></defs>' + boite(0, 0, 360, 170, 'url(#brume)') + mesure(106, 200, 78, '50 m', '#101a33'), ['50 km/h', '80 km/h', '90 km/h'], 'Moins de 50 m de visibilité : 50 km/h partout, même sur l’autoroute.', 'R. 413-4'],
  ['feupluie', 'Les feux arrière de brouillard', 'Il pleut très fort. Peux-tu allumer les feux arrière de brouillard ?', () => route() + auto(210, 108, 'bleue', 90, 1.7) + '<circle cx="160" cy="94" r="17" fill="#ff2a2a88"/><circle cx="160" cy="94" r="7" fill="#ff2a2a"/>' + pluie(), ['Non, jamais sous la pluie', 'Oui, on me voit mieux', 'Oui, sur autoroute seulement'], 'Sous la pluie, ils éblouissent ceux qui suivent. Ils servent au brouillard et à la neige, rien d’autre.', 'R. 416-7'],
  ['klaxon', 'Le klaxon', 'En ville, celui de devant traîne au feu vert. Tu klaxonnes ?', () => rue() + auto(230, 108, 'jaune', 90, 1.2) + auto(110, 108, 'bleue', 90, 1.2) + g(316, 74, panneau('vert')) + bulle(120, 64, 'TUT TUT ?'), ['Non, seulement en cas de danger', 'Oui, un petit coup', 'Oui, mais pas la nuit'], 'En ville, le klaxon ne sert qu’en cas de danger immédiat.', 'R. 416-1'],
  ['panne', 'La panne', 'Arrêt d’urgence au bord de la route. Que fais-tu avant de sortir ?', () => route() + auto(210, 112, 'jaune', 90, 1.4) + cligno(182, 94) + cligno(182, 130) + cligno(238, 94) + cligno(238, 130) + txt(90, 122, '?', 46, '#ffcf1f'), ['J’enfile le gilet', 'Je pose le triangle', 'J’ouvre le capot'], 'Le gilet d’abord, il doit être à portée de main. Ensuite seulement le triangle.', 'R. 416-19'],
  ['veloville', 'Doubler un vélo en ville', 'En ville, combien laisser entre toi et le vélo ?', () => rue() + usager('velo', 200, 118, 90, 1.5) + auto(180, 62, 'bleue', 90, 1.2) + trait('M196 82V102', '#ffcf1f', 5) + txt(222, 98, '?', 22, '#ffcf1f'), ['1 mètre', '50 centimètres', '3 mètres'], 'En ville, au moins 1 mètre sur le côté.', 'R. 414-4'],
  ['velochamp', 'Doubler un vélo à la campagne', 'Hors de la ville, combien laisser entre toi et le vélo ?', () => route() + [40, 120, 210, 300].map(x => `<circle cx="${x}" cy="16" r="13" fill="#3f8a3a"/>`).join('') + usager('velo', 200, 118, 90, 1.5) + auto(180, 60, 'jaune', 90, 1.2) + trait('M196 80V102', '#ffcf1f', 5) + txt(222, 98, '?', 22, '#ffcf1f'), ['1,50 mètre', '1 mètre', '50 centimètres'], 'Hors agglomération, au moins 1,50 mètre : on roule plus vite, l’air déporte le cycliste.', 'R. 414-4'],
  ['lignevelo', 'Ligne continue et vélo', 'Pour doubler ce vélo, peux-tu mordre sur la ligne continue ?', () => route('continue') + usager('velo', 220, 114, 90, 1.6) + auto(90, 108, 'bleue', 90, 1.2) + trait('M124 100Q170 76 214 78', '#ffcf1f', 4, 'stroke-dasharray="7 9"'), ['Oui, si je peux le faire sans danger', 'Non, jamais', 'Oui, sans regarder en face'], 'C’est l’exception : on peut chevaucher la ligne pour un vélo ou une trottinette, si rien n’arrive et en laissant la distance.', 'R. 412-19'],
  ['ligne', 'La ligne continue', 'Franchir une ligne continue : combien de points en moins ?', () => route('continue') + auto(150, 86, 'jaune', 64, 1.3) + auto(320, 108, 'bleue'), ['3 points', '1 point', '6 points'], 'Franchir coûte 3 points. Rouler dessus, sans la franchir, en coûte 1.', 'R. 412-19'],
  ['orange', 'Le feu orange', 'Le feu passe à l’orange et tu as la place de t’arrêter. Que fais-tu ?', () => croisement() + auto(66, 108, 'bleue', 90, 1.2) + g(116, 150, panneau('orange'), 0, 1) + trait('M126 88V130', '#fff', 4), ['Je m’arrête', 'J’accélère', 'Je passe sans accélérer'], 'Orange veut dire arrêt, sauf si on ne peut plus s’arrêter sans danger.', 'R. 412-31'],
  ['bouchon', 'Le carrefour bouché', 'Ton feu est vert, mais ça bouchonne de l’autre côté. Tu avances ?', () => croisement() + auto(84, 108, 'bleue') + auto(256, 108, 'jaune') + auto(312, 108, 'violette') + auto(206, 108, 'verte') + g(118, 152, panneau('vert')), ['Non, j’attends que ça se dégage', 'Oui, mon feu est vert', 'Oui, en serrant la voiture de devant'], 'Même au vert, on n’entre pas si on risque de rester bloqué au milieu.', 'R. 415-2'],
  ['etredouble', 'On te double', 'La voiture jaune te dépasse. Que fais-tu ?', () => route() + auto(210, 112) + auto(140, 62, 'jaune') + trait('M170 62H250', '#ffcf1f', 4, 'stroke-dasharray="7 9"'), ['Je serre à droite sans accélérer', 'J’accélère un peu', 'Je me décale vers le milieu'], 'On serre à droite et on n’accélère surtout pas : accélérer coûte 2 points.', 'R. 414-16'],
  ['barriere', 'Le passage à niveau', 'Le train est passé, la barrière remonte. Tu y vas ?', () => route('continue') + rails(214, 40) + auto(100, 108, 'bleue', 90, 1.2), ['Non, j’attends qu’elle soit ouverte', 'Oui, le train est passé', 'Oui, en baissant la vitre'], 'Pendant que la barrière monte ou descend, on ne passe pas : un deuxième train peut arriver.', 'R. 422-3'],
  ['rails', 'Bouchon après les rails', 'La barrière est ouverte, mais ça bouchonne après. Tu avances ?', () => route('continue') + rails(190, 0) + auto(96, 108) + auto(246, 108, 'jaune') + auto(304, 108, 'violette'), ['Non, je reste avant les rails', 'Oui, la barrière est ouverte', 'Oui, je m’arrête sur les rails'], 'On ne s’engage jamais si on risque de rester bloqué sur la voie ferrée.', 'R. 422-3'],
  ['bau', 'La bande d’arrêt d’urgence', 'Gros bouchon, ta sortie est tout près. Tu prends la bande de droite ?', () => autoroute() + [40, 104, 168, 232, 296].map((x, i) => auto(x, 38, ['jaune', 'verte'][i % 2]) + (i === 1 ? '' : auto(x, 78, ['violette', 'jaune'][i % 2]))).join('') + auto(104, 78, 'bleue') + trait('M130 92Q170 120 240 120', '#ffcf1f', 4, 'stroke-dasharray="7 9"') + txt(280, 128, '?', 28, '#ffcf1f'), ['Non, elle est réservée aux urgences', 'Oui, pour quelques mètres', 'Oui, en roulant doucement'], 'Rouler sur la bande d’arrêt d’urgence est interdit : les secours en ont besoin.', 'R. 412-8'],
  ['corridor', 'Un véhicule en détresse', 'Des feux de détresse sur le bord. Que fais-tu ?', () => autoroute() + auto(80, 78) + auto(270, 118, 'jaune') + cligno(248, 106) + cligno(248, 130) + cligno(292, 106) + cligno(292, 130) + qui(0, 318, 124, .9), ['Je ralentis et je change de voie', 'Je garde ma voie et ma vitesse', 'Je klaxonne en passant'], 'On ralentit et on s’écarte d’une voie si on peut. Sinon, on s’éloigne le plus possible.', 'R. 412-11-1'],
  ['busarret', 'Le bus repart', 'En ville, le bus met son clignotant pour quitter l’arrêt. Tu fais quoi ?', () => rue() + usager('bus', 230, 112, 90, 1.15) + cligno(184, 94) + cligno(276, 94) + auto(90, 108), ['Je le laisse partir', 'Je le double vite', 'Je klaxonne'], 'En ville, on ralentit, et on s’arrête s’il le faut, pour laisser repartir un bus.', 'R. 412-11'],
  ['cinqmetres', 'Avant le passage piéton', 'À quelle distance avant le passage piéton peux-tu t’arrêter ?', () => rue() + zebre(250) + auto(110, 116, 'bleue', 90, 1.2) + mesure(142, 246, 104, '?') + qui(1, 268, 32, .8), ['Au moins 5 mètres', 'Juste avant les bandes', 'Au moins 2 mètres'], 'Garé trop près, tu caches le piéton. Il faut laisser 5 mètres libres avant les bandes.', 'R. 417-11'],
  ['handicap', 'La place réservée', 'Place handicapée libre, tu en as pour deux minutes. Tu t’y mets ?', () => fond('#4a5160') + [30, 130, 230].map(x => trait(`M${x} 10V130 M${x + 100} 10V130`, '#fff', 4)).join('') + boite(134, 10, 92, 120, '#2f6fe4') + txt(180, 94, '♿', 60) + auto(80, 70, 'jaune', 0, 1.6) + auto(280, 70, 'violette', 0, 1.6) + auto(180, 146, 'bleue', 0, .9), ['Non, même deux minutes', 'Oui, si je reste au volant', 'Oui, s’il n’y a personne'], 'Même un simple arrêt y est très gênant. Quelqu’un peut en avoir besoin à tout moment.', 'R. 417-11'],
  ['cinquante', 'Traverser à pied', 'Le passage piéton est à 30 mètres. Peux-tu traverser ici ?', () => rue() + zebre(290) + qui(0, 70, 156, 1.1) + trait('M70 122V48', '#ffcf1f', 4, 'stroke-dasharray="7 9"') + mesure(84, 288, 104, '30 m'), ['Non, je vais jusqu’au passage', 'Oui, si je cours', 'Oui, si je lève la main'], 'S’il y a un passage à moins de 50 mètres, il faut le prendre.', 'R. 412-37'],
  ['sixpoints', 'Laisser passer un piéton', 'Ne pas laisser passer un piéton engagé, c’est combien de points ?', () => rue() + zebre(210) + qui(1, 228, 92, 1.3) + auto(110, 108, 'bleue', 90, 1.3), ['6 points', '3 points', '1 point'], '6 points, la moitié du permis. Et on s’arrête aussi pour celui qui montre qu’il veut traverser.', 'R. 415-11'],
  ['ecouteur', 'Un seul écouteur', 'Au volant, un seul écouteur dans l’oreille. As-tu le droit ?', () => fond('#25356a') + `<circle cx="180" cy="84" r="56" fill="#f0c39e"/><path d="M124 80a56 56 0 0 1 112 0q-30-26-56-26t-56 26z" fill="#3b2417"/><circle cx="160" cy="88" r="5"/><circle cx="200" cy="88" r="5"/><path d="M164 112q16 10 32 0" stroke="#111827" stroke-width="4" fill="none"/><ellipse cx="236" cy="90" rx="9" ry="14" fill="#e5ae84"/><circle cx="240" cy="92" r="8" fill="#fff" stroke="#64748b"/>` + boite(237, 98, 7, 24, '#fff', 3) + txt(290, 70, '♪', 34, '#ffcf1f') + txt(316, 104, '♫', 28, '#ffcf1f'), ['Non, ni un ni deux', 'Oui, un seul suffit pour entendre', 'Oui, pour téléphoner'], 'Rien dans les oreilles en conduisant : cela coûte 3 points, comme le téléphone en main.', 'R. 412-6-1'],
  ['rencontre', 'La zone de rencontre', 'Tu entres dans cette zone. Qui est prioritaire ?', () => rue('') + g(56, 86, panneau('rencontre'), 0, 2.2) + auto(150, 108) + qui(0, 220, 96, 1.1) + qui(2, 262, 118, 1.1) + usager('velo', 320, 64, -90, 1.2), ['Les piétons', 'Les voitures', 'Le premier arrivé'], 'Zone de rencontre : les piétons marchent sur la chaussée et passent avant tout le monde. 20 km/h au plus.', 'R. 110-2'],
  ['contresens', 'Un vélo en face', 'Rue à sens unique, limitée à 30. Ce vélo en face a-t-il le droit ?', () => rue('') + trait('M36 108H76 M66 98l10 10-10 10', '#ffffff99', 5) + auto(140, 108) + usager('velo', 270, 66, -90, 1.7) + limite(326, 108, 30, 20), ['Oui, sauf panneau contraire', 'Non, c’est un sens unique', 'Oui, sur le trottoir'], 'À 30 km/h ou moins, les vélos et trottinettes roulent dans les deux sens, sauf décision contraire.', 'R. 412-28-1'],
  ['joint', 'Le joint d’hier', 'Il a fumé du cannabis, le test salivaire est positif. Peut-il conduire ?', () => fond('#25356a') + auto(262, 92, 'jaune', 90, 2) + boite(56, 40, 110, 92, '#e2e8f0', 12) + txt(111, 72, 'TEST', 20, '#111827') + boite(70, 86, 82, 32, '#e5262b', 8) + txt(111, 108, 'POSITIF', 16), ['Non, aucune trace n’est permise', 'Oui, s’il se sent bien', 'Oui, après une nuit de sommeil'], 'Pour les stupéfiants, pas de seuil : un test positif suffit. Jusqu’à 3 ans de prison et 9 000 € d’amende.', 'L. 235-1'],
  ['camions', 'Deux camions qui se suivent', 'Hors ville, quelle distance entre deux poids lourds ?', () => route() + camion(70, 108) + camion(290, 108) + mesure(104, 256, 108, '?'), ['50 mètres', '10 mètres', '20 mètres'], 'Plus de 3,5 tonnes ou de 7 mètres : au moins 50 mètres entre eux, hors agglomération.', 'R. 412-12'],
  ['stopvide', 'Le STOP désert', 'STOP, personne à droite, personne à gauche. Que fais-tu ?', () => croisement() + auto(76, 108, 'bleue', 90, 1.2) + signe('stop', 112, 150, 1.2) + trait('M126 88V130', '#fff', 7), ['Je m’arrête quand même', 'Je ralentis et je passe', 'Je passe, la voie est libre'], 'Au STOP, on marque toujours l’arrêt, même la nuit, même sans personne. Sinon : 4 points.', 'R. 415-6'],
  ['demitour', 'La sortie ratée', 'Tu as raté ta sortie d’autoroute. Que fais-tu ?', () => autoroute() + '<path d="M60 140L150 98H230L130 170H40Z" fill="#4a5160"/>' + auto(270, 78) + g(90, 40, boite(-52, -17, 104, 34, '#2f6fe4', 5) + txt(0, 7, 'SORTIE 12', 16)), ['Je continue jusqu’à la suivante', 'Je recule sur le bord', 'Je fais demi-tour'], 'Ni demi-tour ni marche arrière sur l’autoroute, jamais : 4 points.', 'R. 421-6'],
  ['sirene', 'La sirène', 'Ton feu est vert, une ambulance arrive avec sa sirène. Qui passe ?', () => croisement() + auto(84, 108) + g(118, 152, panneau('vert')) + usager('ambulance', 180, 28, 180, 1.2) + bulle(270, 30, 'PIN-PON !', 100), ['L’ambulance', 'Moi, mon feu est vert', 'Le premier arrivé'], 'Sirène et gyrophare : on cède le passage, quel que soit le feu.', 'R. 415-12'],
  ['virage', 'Doubler dans un virage', 'Tu ne vois rien après le virage. Peux-tu doubler le tracteur ?', () => fond('#8fbf6a') + trait('M-10 116H170Q270 116 270 -10', '#4a5160', 84, 'stroke-linecap="butt"') + trait('M-10 116H170Q270 116 270 -10', '#fff', 3, 'stroke-dasharray="14 12" stroke-linecap="butt"') + [180, 206, 160, 196].map((x, i) => `<circle cx="${x}" cy="${[20, 44, 46, 8][i]}" r="17" fill="#3f8a3a"/>`).join('') + usager('tracteur', 130, 138) + auto(56, 138), ['Non, j’attends d’y voir', 'Oui, il roule lentement', 'Oui, en klaxonnant'], 'Sans voir assez loin (virage, haut de côte), on ne double pas une voiture ni un tracteur.', 'R. 414-11'],
  ['agglo', 'L’entrée de la ville', 'Panneau d’entrée de ville, aucune autre indication. Quelle limite ?', () => rue() + auto(80, 108) + g(230, 82, boite(-66, -24, 132, 48, '#fff', 5, 'stroke="#e5262b" stroke-width="6"') + txt(0, 8, 'BELLEVILLE', 18, '#111827')), ['50 km/h', '30 km/h', '70 km/h'], 'En agglomération, c’est 50 km/h, sauf panneau différent.', 'R. 413-3'],
  ['campagne', 'La petite route', 'Route de campagne à une voie par sens. Quelle limite par temps sec ?', () => route() + [30, 96, 170, 250, 326].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 154 : 18}" r="14" fill="#3f8a3a"/>`).join('') + auto(150, 108) + auto(260, 64, 'jaune', -90), ['80 km/h', '90 km/h', '110 km/h'], 'Sans panneau, c’est 80 km/h.', 'R. 413-2'],
  ['quitter', 'Quitter sa place', 'Tu quittes ta place de stationnement. Le clignotant ?', () => rue() + auto(70, 118, 'violette') + auto(290, 118, 'jaune') + auto(176, 114, 'bleue', 74) + auto(60, 62, 'verte', -90) + trait('M204 104Q240 92 262 90', '#ffcf1f', 4, 'stroke-dasharray="7 9"'), ['Oui, obligatoire', 'Non, je regarde seulement', 'Oui, seulement s’il y a du monde'], 'On prévient toujours avant de se remettre dans la circulation.', 'R. 412-10'],
  ['adroite', 'Il tourne à gauche', 'Le jaune, arrêté, attend pour tourner à gauche. Tu as la place : par où passer ?', () => route() + boite(206, 0, 46, 42, '#c9b48a') + auto(190, 98, 'jaune', 72) + cligno(206, 80) + cligno(166, 92) + auto(60, 110) + trait('M96 118Q180 128 290 116', '#ffcf1f', 4, 'stroke-dasharray="7 9"') + trait('M200 66Q222 60 228 24', '#fff', 3, 'stroke-dasharray="5 7"'), ['Par la droite', 'Par la gauche', 'Je klaxonne pour qu’il avance'], 'On double à gauche, sauf celui qui a mis son clignotant à gauche : celui-là se passe par la droite.', 'R. 414-6']
];
const VRAI = [
  ['quelstop', 'Trouve le panneau', 'Lequel t’oblige à t’arrêter, même s’il n’y a personne ?', 'stop', 'Le STOP, seul panneau à huit côtés : on le reconnaît même couvert de neige.', 'R. 415-6'],
  ['quelprio', 'Trouve la priorité', 'Lequel te dit que tu as la priorité à tous les carrefours ?', 'prio', 'Le losange jaune : route prioritaire, jusqu’au losange barré.', 'R. 415-5'],
  ['queldroite', 'Priorité à droite', 'Lequel annonce que tu dois céder à ceux qui viennent de droite ?', 'droite', 'La croix dans le triangle : au prochain carrefour, priorité à droite.', 'R. 415-5'],
  ['quelcede', 'Céder sans s’arrêter', 'Lequel te demande de céder, sans arrêt obligatoire ?', 'cedez', 'Le triangle pointe en bas : on cède, et on ne s’arrête que s’il le faut.', 'R. 415-7']
];

/* ---------- Moteur des questions ---------- */
// `fini` colore la bonne réponse ; une mauvaise reste visible en rouge, les autres s'effacent.
function repondre(zone, fini, choix, bon, expl, images = false, secondes = 15) {
  const grille = document.createElement('div'); grille.className = images ? 'cartes' : 'reponses'; let fin = false;
  const clore = (r, t) => { fin = true; [...grille.children].forEach((b, i) => b.classList.add(choix[i] === bon ? 'ok' : 'reste')); fini(r, t); };
  for (const c of choix) {
    const b = bouton(images ? '' : c.replace(/ (?=[?!:;])/g, '\u00a0'), () => { if (fin) return; if (c !== bon) b.classList.add('non'); else note(840, 0, 0.12, 0.16); clore(c === bon ? 1 : -1, (c === bon ? 'Bien vu ! ' : '') + expl); }, '');
    if (images) { b.append(svg('-26 -26 52 52', panneau(c))); b.setAttribute('aria-label', c); }
    grille.append(b);
  }
  zone.append(grille);
  chrono(secondes, () => !fin, () => clore(-1, 'Temps écoulé. ' + expl));
}
// Les nombres restent dans l'ordre, les phrases sont mélangées.
const ranger = l => l.every(t => /^\d|^Avant \d/.test(t)) ? [...l].sort((a, b) => parseFloat(a.replace(/\D*([\d]+),?(\d*).*/, '$1.$2')) - parseFloat(b.replace(/\D*([\d]+),?(\d*).*/, '$1.$2'))) : melange([...l], Math.random);
const JEUX = {};
for (const [cle, titre, but, dessin, rep, expl, src] of QUESTIONS) JEUX[cle] = { titre, but, src, image: dessin, reste: true, chrono: 15, bon: rep[0], jouer: (z, f) => repondre(z, f, ranger(rep), rep[0], expl) };
for (const [cle, titre, but, bon, expl, src] of VRAI) JEUX[cle] = { titre, but, src, chrono: 15, bon, image: () => croisement() + auto(76, 108, 'bleue', 90, 1.3) + g(110, 150, boite(-16, -16, 32, 32, '#fff', 6) + txt(0, 9, '?', 26, '#e5262b'), 0, 1.1), reste: true, jouer: (z, f) => repondre(z, f, melange([bon, ...melange(['stop', 'prio', 'droite', 'cedez', 'finprio', 'inter'].filter(x => x !== bon), Math.random).slice(0, 3)], Math.random), bon, expl, true) };

/* ---------- Mémoire : l'image d'abord, la question ensuite ---------- */
const NOMS = { bleue: 'La bleue', jaune: 'La jaune', verte: 'La verte', violette: 'La violette' };
function memoire(genre) {
  return (zone, fini) => {
    const coul = melange(Object.keys(NOMS), Math.random), absent = coul[3], n = piocher([2, 3, 4]);
    const places = [[60, 108], [150, 108], [236, 108]], pietons = [[96, 34], [200, 34], [300, 34], [250, 160]];
    const scene = genre === 'panneau' ? piocher(['stop', 'cedez', 'prio', 'droite']) : null;
    const vue = svg('0 0 360 170', genre === 'panneau' ? croisement() + auto(76, 108, coul[0], 90, 1.2) + auto(180, 26, coul[1], 180) + auto(300, 62, coul[2], -90) + signe(scene, 112, 148, 1.15)
      : rue() + places.map(([x, y], i) => auto(x, y, coul[i], 90)).join('') + (genre === 'pietons' ? pietons.slice(0, n).map(([x, y], i) => qui(i % 3, x, y, .85)).join('') : usager('velo', 316, 112, 90, 1.2)));
    zone.append(vue);
    let pret = false;
    animer(t => {
      jauge(1 - t / 4);
      if (t < 4 || pret) return pret;
      pret = true; vue.remove(); jauge(1);
      const q = document.createElement('p'); q.className = 'question'; zone.append(q);
      if (genre === 'pietons') { q.textContent = 'Combien de piétons as-tu vus ?'; repondre(zone, fini, ['2', '3', '4'], String(n), `Il y avait ${n} piétons. En ville, on les cherche du regard avant qu’ils ne traversent.`); }
      else if (genre === 'couleur') { q.textContent = 'Quelle voiture n’était PAS sur l’image ?'; repondre(zone, fini, melange(coul.map(c => NOMS[c]), Math.random).slice(0), NOMS[absent], `${NOMS[absent]} n’y était pas. Un bon conducteur sait toujours qui l’entoure.`); }
      else { q.textContent = 'Quel panneau y avait-il au carrefour ?'; repondre(zone, fini, melange(['stop', 'cedez', 'prio', 'droite'], Math.random), scene, 'Un panneau se lit en un coup d’œil : il décide de ta priorité au carrefour.', true); }
      return true;
    });
  };
}
const oeil = () => fond('#25356a') + '<path d="M60 86Q180 -22 300 86Q180 194 60 86Z" fill="#fff"/><circle cx="180" cy="86" r="42" fill="#2f7df6"/><circle cx="180" cy="86" r="20" fill="#0b1226"/><circle cx="194" cy="72" r="8" fill="#fff"/>';
for (const [cle, titre, genre, signe1] of [['memopietons', 'Regarde bien : la rue', 'pietons', 'Compte bien tout le monde, surtout à pied.'], ['memocouleur', 'Regarde bien : les voitures', 'couleur', 'Retiens les couleurs des voitures.'], ['memopanneau', 'Regarde bien : le carrefour', 'panneau', 'Retiens ce que tu vois au bord de la route.']])
  JEUX[cle] = { titre, but: 'Retiens l’image : une question suit.', image: oeil, chrono: 15, jouer: memoire(genre), etapes: [['👀', 'L’image reste 4 secondes.'], ['🧠', signe1], ['⏱️', 'Puis tu as 15 secondes pour répondre.']] };

/* ---------- À toucher dans l'image ---------- */
function toucher(zone, fini, contenu, reussi, rate) {
  const vue = svg('0 0 360 170', contenu); zone.append(vue); let fin = false; const total = vue.querySelectorAll('[data-ok]').length; let faits = 0;
  const clore = (r, t) => { fin = true; vue.querySelectorAll('[data-ok]').forEach(e => e.classList.add('ok')); fini(r, t); };
  vue.addEventListener('pointerdown', e => {
    const c = e.target.closest('[data-ok],[data-non]'); if (!c || fin || c.classList.contains('ok')) return;
    if ('non' in c.dataset) { c.classList.add('non'); return clore(-1, c.dataset.non); }
    c.classList.add('ok'); note(840, 0, 0.12, 0.16); if (++faits === total) clore(1, reussi);
  });
  chrono(15, () => !fin, () => clore(-1, 'Temps écoulé. ' + rate));
}
const cible = (x, y, l, h, contenu, attr) => `<g class="cible" ${attr} transform="translate(${x} ${y})">${boite(-l / 2, -h / 2, l, h, 'transparent', 10, 'class="cadreCible"')}${contenu}</g>`;
const solParking = rue('') + zebre(96) + boite(150, 108, 210, 24, '#3f8f5f') + trait('M150 108H360', '#fff', 2) + trait('M10 108H90', '#fff', 2) + trait('M10 108V132 M90 108V132', '#fff', 2);
const malGares = attr => solParking + cible(50, 118, 66, 50, auto(0, 0, 'jaune', 90, .95), attr ? 'data-non="La jaune est sur une vraie place : elle ne gêne personne. Il fallait toucher la bleue et la violette."' : '') + cible(113, 74, 62, 60, auto(0, 0, 'bleue', 90, 1), attr ? 'data-ok' : '') + cible(250, 118, 66, 50, auto(0, 0, 'violette', 90, .95), attr ? 'data-ok' : '') + g(330, 120, corps('velo', {}), 90, .8);
JEUX.malgares = { titre: 'Les mal garés', but: 'Touche les deux voitures mal garées.', src: 'R. 417-11', chrono: 15, image: () => malGares(false), jouer: (z, f) => toucher(z, f, malGares(true), 'Bien vu : l’arrêt est interdit sur un passage piéton et sur une piste cyclable.', 'La bleue est sur le passage piéton, la violette sur la piste cyclable.') };
const botte = g(0, 0, '<path d="M-14 -24h18v26l20 8q6 3 5 12h-43z" fill="#7c4a2d" stroke="#0f172a" stroke-width="2"/>'), lunettes = '<circle cx="-15" r="13" fill="#17233b" stroke="#e2e8f0" stroke-width="3"/><circle cx="15" r="13" fill="#17233b" stroke="#e2e8f0" stroke-width="3"/>';
const equipement = attr => fond('#25356a') + cible(56, 85, 88, 120, g(0, -8, casque(0, 0, true), 0, .85), attr ? 'data-ok' : '') + cible(146, 85, 82, 120, gants(0, 0), attr ? 'data-ok' : '') + cible(232, 85, 76, 120, botte, attr ? 'data-non="Les bottes protègent, mais la loi impose le casque attaché et les gants."' : '') + cible(314, 85, 76, 120, lunettes, attr ? 'data-non="Les lunettes de soleil sont au choix. La loi impose le casque attaché et les gants."' : '');
JEUX.equipement = { titre: 'Prêt pour la moto ?', but: 'Touche les deux équipements imposés par la loi.', src: 'R. 431-1 et R. 431-1-2', chrono: 15, image: () => equipement(false), jouer: (z, f) => toucher(z, f, equipement(true), 'Casque homologué et attaché, gants homologués. Blouson et bottes sont très conseillés.', 'Il fallait le casque et les gants.') };

/* ---------- La remontée de files ---------- */
const DUREE = 12, etatJeu = {}; // `etatJeu` : lu par les tests
const vueFiles = (ecart, moto1, voitures) => boite(0, 0, 320, 230, '#4a5160') + voitures.map(([x, y, c]) => auto(x, y, c, 0, 1.25)).join('') + g(moto1, 170, Dessin.tenue({ forme: 'moto', couleur: '#e5262b', tag: 'aucun', cligno: 'rond' }), 0, 1.1);
function files(zone, fini) {
  const cadre = document.createElement('div'), vue = svg('0 0 320 230'), info = document.createElement('p'); cadre.className = 'cadre';
  let x = 160, v = 50, fin = false, defile = 0, arret = 0, choc = 0; const debutArret = alea(4, 6), sens = piocher([-1, 1]);
  Object.assign(etatJeu, { jeu: 'files', x: 160, stop: false, viser: n => { x = n; } });
  const lent = bouton('PASSER À 30', () => { if (v === 30) return; v = 30; lent.disabled = true; info.textContent = '30 km/h : continue doucement.'; note(330, 0, 0.12, 0.14); });
  const suivre = e => { const r = vue.getBoundingClientRect(); x = Math.min(300, Math.max(20, (e.clientX - r.left) / r.width * 320)); };
  vue.addEventListener('pointerdown', suivre); vue.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') suivre(e); });
  info.textContent = '50 km/h : glisse la moto entre les deux files.'; cadre.append(vue); zone.append(cadre, info, lent);
  animer((t, dt) => {
    if (fin) return true;
    const bouge = Math.max(0, t - 2), c = 160 + 34 * Math.sin(bouge * .8) * sens, // deux secondes tout droit, le temps de poser le doigt
      stop = t > debutArret, lignes = [-150, -60, 30, 120, 210, 300];
    defile = (defile + v * 2.1 * dt) % 90;
    vue.innerHTML = vueFiles(c, x, lignes.flatMap((y, i) => [[c - 52, y + defile, ['bleue', 'verte', 'violette'][i % 3]], [c + 52, y + defile + 30, ['jaune', 'violette', 'bleue'][i % 3]]])) + (stop ? boite(8, 8, 120, 30, '#e5262b', 8) + txt(68, 29, 'FILE ARRÊTÉE', 14) : '');
    etatJeu.x = c; etatJeu.stop = stop; jauge(1 - t / DUREE);
    if (stop && v > 30) { arret += dt; info.textContent = 'La file de gauche s’arrête : ralentis !'; if (arret > 3) { fin = true; fini(-1, 'Quand une des deux files est arrêtée, la moto ne doit pas dépasser 30 km/h.'); return true; } }
    choc = Math.abs(x - c) > 27 && t > 1.2 ? choc + dt : 0;
    if (choc > .25) { fin = true; fini(-1, 'Touché ! Entre les files, il faut assez de place de chaque côté.'); return true; }
    if (t >= DUREE) { fin = true; fini(1, 'Bien roulé : 50 km/h au plus, 30 si une file est arrêtée, et seulement entre les deux files les plus à gauche.'); return true; }
  });
  lent.addEventListener('pointerdown', () => { if (!etatJeu.stop) { info.textContent = 'Tu ralentis en avance, c’est prudent.'; } });
}
JEUX.files = { titre: 'La remontée de files', but: 'Glisse la moto entre les deux files, et ralentis si l’une s’arrête.', src: 'R. 412-11-3', chrono: DUREE, jouer: files, image: () => `<g transform="translate(20 -30)">${vueFiles(0, 160, [[108, 40, 'bleue'], [108, 130, 'verte'], [212, 70, 'jaune'], [212, 160, 'violette']])}</g>`, etapes: [
  ['🏍️', 'Autoroute bouchée : la moto passe entre les deux files de gauche.'], ['👆', 'Fais-la glisser avec ton doigt, sans toucher les voitures.'], ['🛑', 'Une file s’arrête ? Touche PASSER À 30 en moins de 3 secondes.']] };

/* ---------- Les deux secondes ---------- */
function distance(zone, fini) {
  const cadre = document.createElement('div'), vue = svg('0 0 360 170'), info = document.createElement('p'); cadre.className = 'cadre';
  let v = 14, devant = 14, cibleV = 14, d = 40, pres = 0, loin = 0, appui = false, parti = false, fin = false, prochain = 3, sol = 0; // m/s et mètres, d : de pare-chocs à pare-chocs
  const b = bouton('ROULER (garde appuyé)', () => { appui = true; }); const lacher = () => { appui = false; };
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, lacher);
  Object.assign(etatJeu, { jeu: 'distance', s: 3, appuyer: n => { appui = n; } });
  info.textContent = 'Garde la barre verte.'; cadre.append(vue); zone.append(cadre, info, b);
  animer((t, dt) => {
    if (fin) return true;
    if (t > prochain) { cibleV = piocher([9, 12, 16, 19].filter(n => Math.abs(n - cibleV) > 2)); prochain = t + alea(2.2, 3.4); }
    devant += Math.sign(cibleV - devant) * Math.min(Math.abs(cibleV - devant), 4 * dt);
    parti ||= appui || t > 2.5; if (parti) v = Math.max(6, Math.min(24, v + (appui ? 5 : -4.5) * dt)); d += (devant - v) * dt; sol = (sol + v * 3 * dt) % 30;
    const s = d / v, k = 2.7, ok = s >= 2; etatJeu.s = s; jauge(1 - t / DUREE);
    vue.innerHTML = fond('#8fbf6a') + boite(0, 40, 360, 92, '#4a5160') + trait(`M${-sol} 86H400`, '#fff', 3, 'stroke-dasharray="16 14" stroke-linecap="butt"') + auto(40, 108) + auto(40 + 46 + Math.max(0, d) * k, 108, 'jaune') + (devant - cibleV > .3 ? `<circle cx="${61 + d * k}" cy="98" r="5" fill="#ff2a2a"/><circle cx="${61 + d * k}" cy="118" r="5" fill="#ff2a2a"/>` : '') + mesure(63, 63 + 2 * v * k, 152, '', ok ? '#16a34a' : '#e5262b') + txt(180, 28, `${s.toFixed(1).replace('.', ',')} s d’écart`, 20, '#101a33');
    pres = ok ? 0 : pres + dt; loin = s > 5 ? loin + dt : 0;
    info.textContent = ok ? s > 5 ? 'Tu traînes : tu gênes derrière.' : 'Parfait, garde cet écart.' : 'Trop près : lâche !';
    if (d <= 0 || pres > 1.6) { fin = true; fini(-1, 'Trop près : il freine et tu lui rentres dedans. Compte au moins deux secondes entre toi et lui.'); return true; }
    if (loin > 3) { fin = true; fini(0, 'Aucun danger, mais bien plus de deux secondes : tu traînes.'); return true; }
    if (t >= DUREE) { fin = true; fini(1, 'Deux secondes, à toutes les vitesses : plus tu vas vite, plus la distance est longue.'); return true; }
  });
}
JEUX.distance = { titre: 'Les deux secondes', but: 'Garde deux secondes avec la voiture de devant.', src: 'R. 412-12', chrono: DUREE, jouer: distance, image: () => route() + auto(70, 108) + auto(270, 108, 'jaune') + mesure(96, 244, 108, '2 secondes'), etapes: [
  ['👆', 'Garde le doigt appuyé pour rouler, lâche pour ralentir.'], ['🟢', 'La barre verte : tu as au moins deux secondes.'], ['🔴', 'Barre rouge : trop près, lâche tout de suite.']] };

/* ---------- Images des premiers mini-jeux ---------- */
const { JEUX: TOUS, tete, TETES } = Jeu.manches;
const visage = (i, x) => g(x, 40, tete(TETES[i][1], TETES[i][2]).replace('<svg ', '<svg width="72" height="67" '));
Object.assign(TOUS.soiree, { image: () => fond('#241a52') + [0, 3, 1, 7].map((k, i) => visage(k, 14 + i * 84)).join('') + ['0,30', '0,30', '0,62', '0,10'].map((t, i) => txt(50 + i * 84, 138, t, 20, '#ffcf1f')).join('') });
Object.assign(TOUS.nuit, { image: () => fond('#101a33') + '<circle cx="300" cy="40" r="22" fill="#e8ecf6"/><circle cx="292" cy="34" r="20" fill="#101a33"/>' + txt(96, 98, '1 h', 60) + boite(0, 132, 360, 38, '#333a4a') + auto(260, 138, 'bleue', 90, 1.4) });
Object.assign(TOUS.yeux, { image: () => route() + auto(80, 108, 'bleue', 90, 1.4) + '<circle cx="270" cy="106" r="15" fill="#e5262b" stroke="#fff" stroke-width="3"/>' + trait('M270 40V84', '#fff', 3, 'stroke-dasharray="5 8"') });
Object.assign(TOUS.telephone, { image: () => croisement() + auto(90, 108) + auto(180, 26, 'jaune', 180) + g(286, 84, boite(-32, -56, 64, 112, '#0b1226', 12, 'stroke="#fff" stroke-width="3"') + boite(-24, -40, 48, 34, '#fff', 6) + txt(0, -16, '💬', 22)) });
Object.assign(TOUS, JEUX);
QP.manche.jeux = Object.keys(TOUS); QP.manche.etat = etatJeu; QP.manche.questions = [...QUESTIONS.map(q => q[0]), ...VRAI.map(q => q[0])];
})();
