/* ------------------------------------------------------------------
   El valle, ahora · la luz según la altura del sol: cielo, niebla y luces.
   La comparten la escena 3D, el plan B 2D y la vista previa por software,
   así que los tres cuentan la misma hora con los mismos colores.
   Colores en sRGB (se pasan a Three con SRGBColorSpace). Sin Three.js.
   ------------------------------------------------------------------ */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// alt: altura del sol (°). cen/hor: cielo arriba y en el horizonte; halo: alrededor del sol; sol: luz directa (i, su
// intensidad); hc/hs/hi: luz de cielo, de suelo y su intensidad; noche: estrellas (0-1); exp: exposición.
// Pensada para el valle del Navia: día de cielo limpio azul cobalto, atardecer frío con un filo cálido.
const TABLA = [
  { alt: -18, cen: '#05080f', hor: '#0d1626', halo: '#0d1626', sol: '#9db0d8', i: 0, hc: '#2c3e63', hs: '#08090c', hi: .6, noche: 1, exp: 1.05 },
  { alt: -9, cen: '#0c1631', hor: '#263553', halo: '#5a4a6a', sol: '#9db0d8', i: 0, hc: '#3c4c78', hs: '#0d0e12', hi: .62, noche: .85, exp: 1 },
  { alt: -3, cen: '#1d2d58', hor: '#6f6684', halo: '#d98c62', sol: '#ff9466', i: .25, hc: '#6676a3', hs: '#191513', hi: .62, noche: .4, exp: .95 },
  { alt: 2, cen: '#365786', hor: '#e2ab82', halo: '#ffba78', sol: '#ffab6c', i: 1.4, hc: '#93a8c6', hs: '#3a2f24', hi: .75, noche: .04, exp: .9 },
  { alt: 8, cen: '#456fa8', hor: '#e3d6c3', halo: '#ffdcaa', sol: '#ffd6a6', i: 2.3, hc: '#aabfd8', hs: '#4a4032', hi: .9, noche: 0, exp: .85 },
  { alt: 20, cen: '#3b6cb0', hor: '#cfdfeb', halo: '#fff2d8', sol: '#fff1e0', i: 2.9, hc: '#bacfe5', hs: '#56503f', hi: 1, noche: 0, exp: .8 },
  { alt: 55, cen: '#3168b6', hor: '#c6daee', halo: '#ffffff', sol: '#fffaf2', i: 3.2, hc: '#c3d6eb', hs: '#5c5644', hi: 1.05, noche: 0, exp: .78 },
].map(k => ({ ...k, cen: hex(k.cen), hor: hex(k.hor), halo: hex(k.halo), sol: hex(k.sol), hc: hex(k.hc), hs: hex(k.hs) }));

const mezcla = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);

/** Luz para una altura del sol (°): colores RGB 0-1 (sRGB) y números. */
export function luz(alt) {
  let i = 0;
  while (i < TABLA.length - 2 && alt > TABLA[i + 1].alt) i++;
  const a = TABLA[i], b = TABLA[i + 1];
  const f = Math.min(1, Math.max(0, (alt - a.alt) / (b.alt - a.alt)));
  const n = (x, y) => x + (y - x) * f;
  return {
    cen: mezcla(a.cen, b.cen, f), hor: mezcla(a.hor, b.hor, f), halo: mezcla(a.halo, b.halo, f),
    sol: mezcla(a.sol, b.sol, f), i: n(a.i, b.i), hc: mezcla(a.hc, b.hc, f), hs: mezcla(a.hs, b.hs, f),
    hi: n(a.hi, b.hi), noche: n(a.noche, b.noche), exp: n(a.exp, b.exp),
  };
}

export const css = c => `rgb(${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(' ')})`;
