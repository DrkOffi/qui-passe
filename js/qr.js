/* QR code d'un lien, sans bibliothèque : version 4 (33 x 33), correction L, 78 caractères au plus.
   QR.matrice(texte) rend 33 lignes de 0 et de 1 ; QR.svg(texte) le dessin, avec sa marge blanche ; null si le texte est trop long. */
(function (root) {
const N = 33, DONNEES = 80, CORRECTION = 20;
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const fois = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
function corriger(mots) { // reste de la division de Reed-Solomon
  let g = [1]; for (let i = 0; i < CORRECTION; i++) { const h = [...g, 0]; g.forEach((c, k) => { h[k + 1] ^= fois(c, EXP[i]); }); g = h; }
  const r = [...mots, ...Array(CORRECTION).fill(0)];
  for (let i = 0; i < mots.length; i++) { const c = r[i]; if (c) g.forEach((x, k) => { r[i + k] ^= fois(x, c); }); }
  return r.slice(mots.length);
}
const MASQUES = [(y, x) => (y + x) % 2, y => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => ((y >> 1) + Math.floor(x / 3)) % 2, (y, x) => y * x % 2 + y * x % 3, (y, x) => (y * x % 2 + y * x % 3) % 2, (y, x) => ((y + x) % 2 + y * x % 3) % 2];
function dessiner(mots, masque) {
  const m = Array.from({ length: N }, () => Array(N).fill(null));
  const carre = (y, x, r, f) => { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (m[y + i] && y + i >= 0 && x + j >= 0 && x + j < N) m[y + i][x + j] = f(Math.max(Math.abs(i), Math.abs(j))) ? 1 : 0; };
  for (const [y, x] of [[3, 3], [3, N - 4], [N - 4, 3]]) carre(y, x, 4, d => d !== 2 && d !== 4);
  carre(26, 26, 2, d => d !== 1);
  for (let i = 8; i < N - 8; i++) m[6][i] = m[i][6] = 1 - i % 2;
  let f = (8 | masque) << 10; for (let i = 14; i > 9; i--) if (f >> i & 1) f ^= 0x537 << i - 10;
  f = ((8 | masque) << 10 | f) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const b = f >> i & 1;
    m[i < 6 ? i : i < 8 ? i + 1 : N - 15 + i][8] = b;
    m[8][i < 8 ? N - 1 - i : i < 9 ? 7 : 14 - i] = b;
  }
  m[N - 8][8] = 1;
  let k = 0;
  for (let c = N - 1, monte = true; c > 0; c -= 2, monte = !monte) {
    if (c === 6) c--;
    for (let i = 0; i < N; i++) for (const x of [c, c - 1]) {
      const y = monte ? N - 1 - i : i; if (m[y][x] !== null) continue;
      const b = k < mots.length * 8 ? mots[k >> 3] >> 7 - k % 8 & 1 : 0; k++;
      m[y][x] = b ^ (MASQUES[masque](y, x) ? 0 : 1);
    }
  }
  return m;
}
// Moins il y a de longues suites de la même couleur, plus il se lit facilement.
const suites = m => [m, m.map((_, i) => m.map(l => l[i]))].reduce((n, t) => n + t.reduce((s, l) => s + (l.join('').match(/0{5,}|1{5,}/g) || []).reduce((q, x) => q + x.length - 2, 0), 0), 0);
function matrice(texte, masque) {
  const o = [...new TextEncoder().encode(texte)]; if (o.length > DONNEES - 2) return null;
  const mots = []; [4, o.length >> 4, o.length & 15, ...o.flatMap(x => [x >> 4, x & 15]), 0].forEach((q, i) => { if (i % 2) mots[i >> 1] |= q; else mots.push(q << 4); });
  for (let i = 0; mots.length < DONNEES; i++) mots.push(i % 2 ? 0x11 : 0xec);
  const tout = [...mots, ...corriger(mots)];
  return masque != null ? dessiner(tout, masque) : MASQUES.map((_, i) => dessiner(tout, i)).sort((a, b) => suites(a) - suites(b))[0];
}
function svg(texte) {
  const m = matrice(texte); if (!m) return null;
  return `<svg viewBox="-4 -4 ${N + 8} ${N + 8}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect x="-4" y="-4" width="${N + 8}" height="${N + 8}" fill="#fff"/><path fill="#000" d="${m.map((l, y) => l.map((b, x) => b ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
}
root.QR = { matrice, svg };
if (typeof module !== 'undefined') module.exports = root.QR;
})(typeof window !== 'undefined' ? window : globalThis);
