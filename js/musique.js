/* Musiques de fond (23/12/2026) : dix morceaux écrits pour le jeu et un air de Noël du domaine public (« Jingle Bells », J. Pierpont, 1857), fabriqués sur le téléphone. Aucun fichier son, donc rien à télécharger, et aucun droit d'auteur à payer.
   On les achète avec les pièces gagnées en jouant, de 100 à 1000. Écouter avant d'acheter est gratuit. Purement décoratif.
   Mémoire : `quipasse_musiques` { a: achetées, p: choisie }, `quipasse_son` et `quipasse_musique` : volumes de 0 à 100. */
(() => {
const { $, S, lire, garder, sons } = Jeu;

/* ---------- Partitions ----------
   Une mesure = 16 pas. Rythmes : x = frappe. Basse : 0 fondamentale, 3 tierce, 5 quinte, 7 septième, 8 octave. Arpège : rang de la note dans l'accord.
   Mélodie : degré dans la gamme (0 à 9, puis a = 10, b = 11…). Partout : « . » tient la note, « - » se tait.
   `plan` : 4 blocs de 4 mesures par instrument, 1 = joue. */
const MAJEUR = [0, 2, 4, 5, 7, 9, 11], MINEUR = [0, 2, 3, 5, 7, 8, 10], DORIEN = [0, 2, 3, 5, 7, 9, 10], HARMONIQUE = [0, 2, 3, 5, 7, 8, 11];
const MORCEAUX = [
  { id: 'vitesse', nom: 'Première vitesse', genre: 'Jeu vidéo rétro', prix: 100, coul: ['#ff4d6d', '#ffd166'], bpm: 132, ton: 60, gamme: MAJEUR, acc: 'C G Am F',
    k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xx', b: '0-0-8-0-0-0-8-5-', bt: { f: 'square', lp: 900, v: .16 },
    a: '0123012301230123', at: { f: 'triangle', v: .1, d: .09, oct: 1 },
    m: ['4.7.4.2.0.2.4---', '6.8.6.4.1.4.6---', '5.7.9.7.5.4.5---', '3.5.7.5.3.2.1---', '4.7.4.2.4.7.9---', '8.6.8.b.8.6.4---', '9.7.5.7.9.a.9---', 'a.9.8.7.8...4---'], mt: { f: 'square', v: .11, lp: 3800, oct: 0, echo: .2 }, plan: { m: '1101', a: '0111', k: '1111', s: '1101' } },
  { id: 'dimanche', nom: 'Dimanche au volant', genre: 'Lo-fi tranquille', prix: 200, coul: ['#e9a16b', '#6d4c8c'], bpm: 78, swing: .2, ton: 60, gamme: MAJEUR, acc: 'Fmaj7 Em7 Dm7 Cmaj7',
    k: 'x.....x...x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: '0.....0---5...7-', bt: { f: 'triangle', lp: 500, v: .3 }, n: 'x.......x.......', nt: { f: 'triangle', lp: 1100, v: .1, d: 1.1 },
    m: ['----9...7.4.....', '--4...7...6.....', '----5...4.2.....', '0.......--2.4...', '9...7...4...7...', '6.......4.2.4...', '5...4.2.1...2...', '4...............'], mt: { f: 'sine', v: .15, lp: 2200, oct: 0, echo: .35 }, vinyle: 1, plan: { m: '0110', k: '1111', s: '0111', n: '1111' } },
  { id: 'grelots', nom: 'Grelots en ville', genre: 'Noël', prix: 250, coul: ['#d21f2b', '#1f8a4c'], bpm: 168, ton: 55, gamme: MAJEUR, acc: 'G G G G C G A7 D7 G G G G C G D7 G',
    k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: '0-------5-------', bt: { f: 'triangle', lp: 700, v: .32 }, n: '----x-------x---', nt: { f: 'triangle', lp: 2200, v: .07, d: .16 },
    a: '0-1-2-1-0-1-2-1-', at: { f: 'sine', v: .05, d: .14, oct: 1, echo: .2 },
    m: ['2...2...2.......', '2...2...2.......', '2...4...0.....1.', '2...............', '3...3...3.....3.', '3...2...2...2.2.', '2...1...1...2...', '1.......4.......', '2...2...2.......', '2...2...2.......', '2...4...0.....1.', '2...............', '3...3...3.....3.', '3...2...2...2.2.', '4...4...3...1...', '0...........----'], mt: { f: 'sine', v: .2, oct: 1, d: .3, perc: 1, echo: .22 }, plan: { m: '1111', a: '0111', k: '0111', s: '0101', n: '1111' } },
  { id: 'plages', nom: 'Route des plages', genre: 'Tropical', prix: 300, coul: ['#19c5b5', '#ffd23f'], bpm: 104, ton: 55, gamme: MAJEUR, acc: 'G D Em C',
    k: 'x...x...x...x...', s: '...x..x....x..x.', h: '..x...x...x...x.', b: '0..0--5.0..0--8-', bt: { f: 'sine', lp: 800, v: .34 }, n: '..x...x...x...x.', nt: { f: 'triangle', lp: 2400, v: .08, d: .2 },
    m: ['7-9-b--b-c-b-9--', '8-6-4--4-6-8-6--', '9-7-5--5-7-9-7--', '7-5-3--3-5-7----', 'b-9-7--7-9-b-c--', '8-6-8--b-8-6----', '9-7-9--c-b-9-7--', '7-5-7--a-9-8----'], mt: { f: 'sine', v: .2, oct: 0, d: .22, perc: 1, echo: .25 }, plan: { m: '1011', k: '1111', s: '0111', n: '1111' } },
  { id: 'feuvert', nom: 'Feu vert', genre: 'Funk', prix: 400, coul: ['#2ee06f', '#0f5132'], bpm: 108, swing: .08, ton: 52, gamme: DORIEN, acc: 'Em7 A7 Em7 A7 Em7 A7 Cmaj7 B7',
    k: 'x..x..x...x.....', s: '....x..x.x..x...', h: 'x.xxx.x.x.xxx.x.', b: '0--0-78--0-05-7-', bt: { f: 'sawtooth', lp: 750, v: .24, env: 3 }, n: 'x-xx--x--xx-x--x', nt: { f: 'square', lp: 1700, v: .045, d: .07 },
    m: ['------7-9-7-5-7-', '6-----------5-6-', '7--7--9--7-5-4--', '3-------------3-', '4-7-9---b-9-7---', '8--8-6-----5-6--', '9---7---5---4---', '4---6---8-------'], mt: { f: 'sawtooth', v: .1, lp: 2300, oct: 1, echo: .15 }, plan: { m: '0101', k: '1111', s: '1111', n: '0111' } },
  { id: 'nuit', nom: 'Nuit en ville', genre: 'Hip-hop jazz', prix: 500, coul: ['#5b7cfa', '#141a3c'], bpm: 88, swing: .24, ton: 60, gamme: MAJEUR, acc: 'Dm9 G9 Cmaj9 A7',
    k: 'x..x......x..x..', s: '....x.......x...', h: 'x.x.x.xxx.x.x.x.', b: '0..0--5...8---7-', bt: { f: 'triangle', lp: 420, v: .34 }, n: 'x.........x.....', nt: { f: 'sine', lp: 1500, v: .1, d: .8 },
    m: ['--8...a.b.c...a.', 'b.......--d.c.b.', '9.......b...9...', '9.......--8.9...', 'a...8...5...8...', '6...8.9.b.......', '9...b.9.7...4...', '5.......--------'], mt: { f: 'sawtooth', v: .07, lp: 1200, oct: -1, vib: 1, echo: .3 }, vinyle: 1, plan: { m: '0101', k: '1111', s: '1111', n: '1111' } },
  { id: 'autoroute', nom: 'Autoroute 88', genre: 'Synthwave', prix: 600, coul: ['#ff2e97', '#4b1fa8'], bpm: 100, ton: 57, gamme: MINEUR, acc: 'Am F C G',
    k: 'x...x...x...x...', s: '....x.......x...', sg: 1, h: '..x...x...x...x.', b: '0-0-0-0-0-0-0-8-', bt: { f: 'sawtooth', lp: 700, v: .22, env: 2 }, n: 'x...............', nt: { f: 'sawtooth', lp: 1300, v: .035, lent: 1 }, pompe: 1,
    a: '0-2-1-3-2-4-3-1-', at: { f: 'sawtooth', v: .05, d: .16, lp: 2600, oct: 1, echo: .3 },
    m: ['4.......3.2.4...', '2.......0.2.3...', '4...6...7.6.4...', '3...4.3.1.......', '7.......6.4.7...', '9...7...5.......', '6...4...2...4...', '3.......1...6...'], mt: { f: 'sawtooth', v: .08, lp: 3000, oct: 1, vib: 1, det: 9, echo: .35 }, plan: { m: '0101', a: '1011', k: '0111', s: '0111', n: '1111' } },
  { id: 'rondpoint', nom: 'Rond-point', genre: 'Électro-swing', prix: 700, coul: ['#ffb703', '#6b2d0b'], bpm: 122, swing: .3, ton: 60, gamme: HARMONIQUE, acc: 'Cm Cm G7 Cm Fm Cm G7 Cm',
    k: 'x...x...x...x...', s: '....x.......x...', h: 'x..xx..xx..xx..x', b: '0---5---0---5---', bt: { f: 'triangle', lp: 700, v: .34 }, n: '--x---x---x---x-', nt: { f: 'square', lp: 1500, v: .04, d: .09 },
    m: ['4.4.7.4.2.4.2.0.', '4-4-7-9-7---4---', '6.6.8.6.4.3.1.6.', '7...4...2...0---', '3.5.7.5.a.9.7.5.', '4.7.9.7.4.2.0.2.', '1.3.6.8.a.8.6.3.', '7-7-7-----------'], mt: { f: 'square', v: .08, lp: 2000, oct: 1, vib: 1, echo: .12 }, plan: { m: '1011', k: '0111', s: '0111', n: '1111' } },
  { id: 'pointe', nom: 'Heure de pointe', genre: 'Drum and bass', prix: 800, coul: ['#ff6b1a', '#1b1b2f'], bpm: 172, ton: 53, gamme: MINEUR, acc: 'Fm Fm Db Eb',
    k: 'x.........x.....', s: '....x..x.x..x...', h: 'x.x.x.x.x.x.x.xx', b: '0.....0.--0...5.', bt: { f: 'sawtooth', lp: 420, v: .24, det: 14 }, n: 'x...............', nt: { f: 'sawtooth', lp: 1500, v: .032, lent: 1 }, pompe: 1,
    a: '0-1-2-3-4-3-2-1-', at: { f: 'triangle', v: .09, d: .12, oct: 1, echo: .4 },
    m: ['7.......9...7...', '4...........6...', '5.......7...9...', '8.......6.......', 'b.......9...7...', '9...........b...', 'c.......9...7...', '8...6...4.......'], mt: { f: 'square', v: .07, lp: 2600, oct: 0, vib: 1, echo: .4 }, plan: { m: '0101', a: '1011', k: '0111', s: '0111', n: '1111' } },
  { id: 'tunnel', nom: 'Tunnel', genre: 'Phonk', prix: 900, coul: ['#b5179e', '#0b0b12'], bpm: 130, ton: 54, gamme: MINEUR, acc: 'F#m F#m D E',
    k: 'x..x..x...x..x..', s: '....x.......x...', sg: 1, h: 'x.xxx.x.x.xxx.xx', b: '0..0..0---0..0--', bt: { f: 'sine', lp: 900, v: .5, sat: 1 }, n: 'x...............', nt: { f: 'sawtooth', lp: 700, v: .03, lent: 1 },
    m: ['7-7-9-7--a-9-7--', '7-7-9-7--4-6-7--', '5-5-9-7--a-9-7--', '6-6-8-6--b-9-8--', '7-7-9-7--a-9-b--', 'e-c-b-9--a-9-7--', '5-5-9-c--b-9-7--', '6-8-b-8--9-8-6--'], mt: { cloche: 1, v: .3, oct: 1, d: .16, echo: .15 }, plan: { m: '1111', k: '0111', s: '0101', n: '1111', b: '0111' } },
  { id: 'absolue', nom: 'Priorité absolue', genre: 'Épique', prix: 1000, coul: ['#ffd700', '#7a0019'], bpm: 72, ton: 62, gamme: MINEUR, acc: 'Dm Bb F C Dm Bb Gm A',
    k: 'x.....x.x...x.x.', kt: 1, s: '........x.......', sg: 1, h: 'x.x.x.x.x.x.xxxx', b: '0.......0...5...', bt: { f: 'sawtooth', lp: 380, v: .26, det: 8 }, n: 'x...............', nt: { f: 'sawtooth', lp: 1900, v: .045, lent: 1, det: 11 },
    a: '0-0-1-0-2-0-1-0-', at: { f: 'sawtooth', v: .055, d: .1, lp: 2100, oct: 0, echo: .12 }, gammes: { 7: HARMONIQUE },
    m: ['4.......2...4...', '5.......3...2...', '2.......4...6...', '3.......1.......', '7.......4...7...', '9...8.7.5.......', '7...5...3...5...', '4.......6.......'], mt: { f: 'sawtooth', v: .09, lp: 2400, oct: 0, det: 10, vib: 1, echo: .3 }, plan: { m: '0111', a: '1111', k: '0111', s: '0011', h: '0001', n: '1111' } }
];

/* ---------- Fabrication : une boucle de 16 mesures, calculée hors du temps réel, mesure par mesure (dix fois plus vite que d'un bloc) ---------- */
const TAUX = 32000, QUEUE = 2.5; // Hz ; secondes de résonance, repliées au début de la boucle
const NOTES = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const FORMES = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14] };
const lireAccord = t => { const [, n, f] = /^([A-G][#b]?)(.*)$/.exec(t); return { base: NOTES[n], notes: FORMES[f] }; };
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const dureeDe = m => 16 * 4 * 60 / m.bpm;
// Lit un rythme : [pas, signe, longueur en pas] pour chaque frappe ou note.
function lirePas(t) { const r = []; for (let i = 0; i < t.length; i++) if (t[i] !== '.' && t[i] !== '-') { let n = 1; while (t[i + n] === '.') n++; r.push([i, t[i], n]); } return r; }
// Hauteurs (midi) de la mélodie à la mesure `k` : sert aussi aux tests.
const melodie = (m, k) => lirePas(m.m[k % m.m.length]).map(([i, x, l]) => { const deg = parseInt(x, 16), g = m.gammes?.[k % 8] || m.gamme; return [i, m.ton + g[deg % 7] + 12 * Math.floor(deg / 7) + 12 * m.mt.oct, l]; });

const COURBE = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3.2));
// Rend la mesure `k` (0 à 15) et sa résonance.
function mesure(m, k) {
  const pas = 60 / m.bpm / 4, long = pas * 16;
  const c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil((long + QUEUE) * TAUX), TAUX);
  const gain = (v, vers) => { const g = c.createGain(); g.gain.value = v; g.connect(vers); return g; };
  const total = gain(1, c.destination), nappes = gain(1, total);
  // Écho calé sur le tempo.
  const echo = c.createDelay(2), filtreEcho = c.createBiquadFilter(); echo.delayTime.value = pas * 3; filtreEcho.frequency.value = 2600; echo.connect(filtreEcho); filtreEcho.connect(gain(.38, echo)); filtreEcho.connect(total);
  let g0 = 7 + k; const hasard = () => { g0 = Math.imul(g0, 1103515245) + 12345 | 0; return (g0 >>> 8) / 16777216; }; // toujours le même morceau
  const souffle = c.createBuffer(1, TAUX, TAUX), d = souffle.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = hasard() * 2 - 1;
  const temps = i => (i + (i % 2 ? m.swing || 0 : 0)) * pas;
  const onde = (t, duree, freq, forme, vers, det = 0) => { const o = c.createOscillator(); o.type = forme; o.frequency.setValueAtTime(freq, t); o.detune.value = det; o.connect(vers); o.start(t); o.stop(t + duree); return o; };
  const bruit = (t, duree, v, type, freq, q = .7, tenu = false) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = gain(0, total); s.buffer = souffle; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(v, t); if (!tenu) g.gain.exponentialRampToValueAtTime(.0008, t + duree); s.connect(f); f.connect(g); s.start(t, t % 1); s.stop(t + duree); };
  // Une note : attaque, tenue, chute ; filtre passe-bas, vibrato et écho au besoin.
  function jouer(t, duree, midi, o, vers = total) {
    const a = o.lent ? .12 : .006, bout = o.d ? a + o.d * 1.6 : duree + .25, g = gain(0, vers), f = c.createBiquadFilter(), l = o.lp || 6000;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v, t + a);
    if (o.d) g.gain.exponentialRampToValueAtTime(.0006, t + bout); else { g.gain.setTargetAtTime(o.v * .72, t + a, .12); g.gain.setTargetAtTime(0, t + Math.max(a, duree), .035); }
    f.Q.value = o.env ? 5 : .8; f.frequency.setValueAtTime(o.env ? l * o.env : l, t); if (o.env) f.frequency.exponentialRampToValueAtTime(l, t + .14); f.connect(g);
    if (o.echo) g.connect(gain(o.echo, echo));
    if (o.cloche) { f.type = 'bandpass'; f.frequency.setValueAtTime(hz(midi) * 1.6, t); f.Q.value = 1.2; onde(t, bout, hz(midi), 'square', f); onde(t, bout, hz(midi) * 1.504, 'square', f); return; }
    let entree = f; if (o.sat) { entree = c.createWaveShaper(); entree.curve = COURBE; entree.connect(f); }
    const os = (o.det ? [-o.det, o.det] : [0]).map(x => onde(t, bout, hz(midi), o.f, entree, x));
    if (o.perc) { const h = gain(0, g); h.gain.setValueAtTime(.35, t); h.gain.exponentialRampToValueAtTime(.001, t + .05); onde(t, .06, hz(midi) * 4, 'sine', h); }
    if (o.vib) { const lfo = c.createOscillator(), p = c.createGain(); lfo.frequency.value = 5.4; p.gain.setValueAtTime(0, t); p.gain.linearRampToValueAtTime(9, t + .35); lfo.connect(p); os.forEach(x => p.connect(x.detune)); lfo.start(t); lfo.stop(t + bout); }
  }
  const accords = m.acc.split(' ').map(lireAccord), joue = i => m[i] && (m.plan[i] || '1111')[k >> 2] === '1';
  const { base, notes } = accords[k % accords.length], haut = 48 + base + (base < 4 ? 12 : 0); // accords autour du do du milieu
  if (joue('k')) for (const [i] of lirePas(m.k)) {
    const t = temps(i), g = gain(0, total), o = onde(t, .45, m.kt ? 95 : 150, 'sine', g); o.frequency.exponentialRampToValueAtTime(m.kt ? 42 : 46, t + (m.kt ? .16 : .09)); g.gain.setValueAtTime(.62, t); g.gain.exponentialRampToValueAtTime(.001, t + (m.kt ? .42 : .26));
    if (m.pompe) { nappes.gain.setValueAtTime(.35, t); nappes.gain.linearRampToValueAtTime(1, t + pas * 3); }
  }
  if (joue('s')) for (const [i] of lirePas(m.s)) {
    const t = temps(i), fort = i % 8 === 4 || m.kt ? 1 : .35, g = gain(0, total); bruit(t, m.sg ? .28 : .16, .34 * fort, 'highpass', 1500); if (m.sg) bruit(t, .42, .1 * fort, 'bandpass', 900, .5);
    g.gain.setValueAtTime(.22 * fort, t); g.gain.exponentialRampToValueAtTime(.001, t + .11); onde(t, .12, 195, 'triangle', g);
  }
  if (joue('h')) for (const [i] of lirePas(m.h)) bruit(temps(i), i % 4 === 2 ? .07 : .035, i % 4 === 0 ? .075 : .05, 'highpass', 7500);
  if (joue('b')) for (const [i, x, l] of lirePas(m.b)) jouer(temps(i), l * pas * .92, 36 + (base > 7 ? base - 12 : base) + { 0: 0, 3: notes[1], 5: 7, 7: notes[3] ?? 10, 8: 12 }[x], m.bt);
  if (joue('n')) for (const [i, , l] of lirePas(m.n)) for (const q of notes) jouer(temps(i), l * pas * .97, haut + q, m.nt, nappes);
  if (joue('a')) for (const [i, x, l] of lirePas(m.a)) jouer(temps(i), l * pas, haut + notes[x % notes.length] + 12 * Math.floor(x / notes.length) + 12 * m.at.oct, m.at);
  if (joue('m')) for (const [i, note, l] of melodie(m, k)) jouer(temps(i), l * pas * .94, note, m.mt);
  if (m.vinyle) { bruit(0, long, .012, 'bandpass', 1800, .7, true); for (let i = 0; i < long * 5; i++) bruit(hasard() * (long - .1), .008, .09, 'highpass', 3000); }
  return new Promise((ok, non) => { c.oncomplete = e => ok(e.renderedBuffer); const p = c.startRendering(); p?.catch?.(non); });
}
// Assemble les mesures en boucle (la résonance de la fin revient au début), puis met tous les morceaux au même volume, sans saturer.
async function fabriquer(m) {
  const n = Math.round(dureeDe(m) * TAUX), son = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: TAUX }), pistes = [0, 1].map(i => son.getChannelData(i));
  for (let k = 0; k < 16; k += 4) for (const [i, brut] of (await Promise.all([0, 1, 2, 3].map(i => mesure(m, k + i)))).entries()) {
    const debut = Math.round((k + i) * n / 16);
    pistes.forEach((y, p) => { const x = brut.getChannelData(p); for (let j = 0; j < x.length; j++) y[(debut + j) % n] += x[j]; });
  }
  let somme = 0; for (const y of pistes) for (let j = 0; j < n; j++) somme += y[j] * y[j];
  const g = .13 / (Math.sqrt(somme / (2 * n)) || 1), doux = v => { const a = Math.abs(v); return a < .6 ? v : Math.sign(v) * (.6 + .3 * Math.tanh((a - .6) / .3)); };
  for (const y of pistes) for (let j = 0; j < n; j++) y[j] = doux(y[j] * g);
  return son;
}

/* ---------- Lecture ---------- */
const deId = id => MORCEAUX.find(x => x.id === id);
function mes() { let m = null; try { m = JSON.parse(lire('musiques')); } catch (e) {} const a = Array.isArray(m?.a) ? m.a.filter(deId) : []; return { a, p: a.includes(m?.p) ? m.p : '' }; }
let rythme = 1, essai = null, enCours = '', source = null, volume = null, memoire = null; // `essai` : morceau écouté dans la boutique ; `memoire` : le dernier fabriqué
const tourner = () => { for (const e of [$('disqueBtn'), $('mqDisque')]) e.classList.toggle('tourne', !!enCours); };
function taire() { if (source) { try { source.stop(); } catch (e) {} source.disconnect(); source = null; } enCours = ''; tourner(); }
// Met la bonne musique, au bon volume. Appelée à chaque changement : premier toucher, réglage, achat, retour dans l'appli.
async function regler() {
  const ctx = sons.contexte(), id = essai ?? mes().p, fort = sons.volume('musique') / 100;
  if (!ctx || !id || document.hidden || sons.coupe() || !fort || !sons.volume('son')) return taire();
  if (!volume) { volume = ctx.createGain(); volume.connect(sons.sortie()); }
  volume.gain.setTargetAtTime(fort ** 1.6, ctx.currentTime, .03);
  if (enCours === id) return;
  taire(); enCours = id; tourner();
  try {
    if (memoire?.id !== id) memoire = { id, son: fabriquer(deId(id)) };
    const son = await memoire.son; if (enCours !== id || source) return;
    source = ctx.createBufferSource(); source.buffer = son; source.loop = true; source.playbackRate.value = rythme; source.connect(volume); source.start();
  } catch (e) { memoire = null; if (enCours === id) taire(); } // téléphone trop ancien : on joue sans musique
}
document.addEventListener('visibilitychange', regler);
// Mode « en feu » : la musique accélère.
function vitesse(feu) { rythme = feu ? 1.12 : 1; source?.playbackRate.setTargetAtTime(rythme, sons.contexte().currentTime, .2); }

/* ---------- Le disque et la boutique ---------- */
const disque = ([a, b]) => `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" fill="#0b0d14" stroke="#ffffff40" stroke-width="1.5"/><g fill="none" stroke="#ffffff1f" stroke-width="1.2"><circle r="43"/><circle r="38"/><circle r="33"/><circle r="28"/></g><path d="M0 0L-20 -43A48 48 0 0 1 8 -47ZM0 0L20 43A48 48 0 0 1 -8 47Z" fill="#ffffff26"/><circle r="20" fill="${a}"/><path d="M0 -20A20 20 0 0 1 0 20Z" fill="${b}"/><circle r="3.6" fill="#f8fafc"/></svg>`;
const ecrire = x => x.toLocaleString('fr-FR'), NEUTRE = ['#ffcf1f', '#e5262b'];
let vu = '', message = '';
function ouvrir() { Jeu.duel?.quitter(); Jeu.stopper(); S.phase = 'musiques'; S.valid = null; vu = mes().p; message = ''; Jeu.ecran('musiques'); $('mqListe').scrollTop = 0; afficher(); }
function choisir(id) {
  vu = id; message = ''; const g = mes();
  if (!id || g.a.includes(id)) { garder('musiques', JSON.stringify({ a: g.a, p: id })); essai = null; } else essai = id;
  regler(); const y = $('mqListe').scrollTop; afficher(); $('mqListe').scrollTop = y; $('mqListe').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest' }); // le bouton ACHETER vient de réduire la liste
}
function afficher() {
  const { a, p } = mes(), solde = QP.garage.pieces(), m = deId(vu), aMoi = !m || a.includes(vu), manque = m ? m.prix - solde : 0;
  $('mqPieces').textContent = `🪙 ${ecrire(solde)}`; $('mqDisque').innerHTML = disque(m?.coul || NEUTRE); $('mqTitre').textContent = m?.nom || 'Sans musique'; $('mqGenre').textContent = m?.genre || 'Seulement les bruits du jeu';
  $('mqListe').replaceChildren(...[null, ...MORCEAUX].map(x => {
    const b = document.createElement('button'), id = x?.id || ''; b.dataset.id = id; b.setAttribute('aria-pressed', id === vu); b.innerHTML = disque(x?.coul || ['#64748b', '#475569']) + '<span></span><small></small>';
    b.children[1].textContent = x?.nom || 'Sans musique'; b.children[2].textContent = id === p ? '✓ choisie' : !x || a.includes(id) ? 'à toi' : `🪙 ${ecrire(x.prix)}`;
    b.onclick = () => choisir(id); return b;
  }));
  $('mqAcheter').style.display = aMoi ? 'none' : ''; $('mqAcheter').disabled = !aMoi && manque > 0; $('mqAcheter').textContent = aMoi ? '' : manque > 0 ? `MANQUE ${ecrire(manque)} 🪙` : `ACHETER ${ecrire(m.prix)} 🪙`;
  const silence = sons.coupe() || !sons.volume('son') || !sons.volume('musique');
  $('mqMessage').textContent = message || (m && silence ? '🔇 Son coupé : remets-le avec ⚙️ sur l’accueil.' : aMoi ? 'Touche un disque pour l’écouter.' : 'Écoute gratuite : achète ce disque pour jouer avec.'); tourner();
}
$('mqAcheter').onclick = () => {
  const g = mes(), m = deId(vu); if (!m || g.a.includes(vu) || QP.garage.pieces() < m.prix) return afficher();
  Jeu.garage.donner(-m.prix); garder('musiques', JSON.stringify({ a: [...g.a, vu], p: vu })); essai = null; message = `${m.nom} : c’est à toi !`; Jeu.sonNiveau(); Jeu.vibrer([40, 40, 80]); regler(); afficher();
};
$('disqueBtn').innerHTML = disque(NEUTRE); $('disqueBtn').onclick = $('oDisque').onclick = ouvrir;
$('mqFermer').onclick = () => Jeu.accueil();

// `ecran` : appelée à chaque changement d'écran ; hors de la boutique, l'écoute d'essai s'arrête.
Jeu.musique = { regler, vitesse, ecran: id => { if (id !== 'musiques' && essai) { essai = null; regler(); } } };
QP.musique = { ouvrir, MORCEAUX, fabriquer, melodie, lirePas, lireAccord, dureeDe, mes, etat: () => ({ enCours, joue: !!source, gain: volume?.gain.value ?? 0, rythme }) };
})();
