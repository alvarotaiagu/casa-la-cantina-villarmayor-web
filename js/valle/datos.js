/* ------------------------------------------------------------------
   El valle, ahora · lo puro: sin Three.js ni DOM. Lo usan la escena, el
   plan B y las pruebas por software en Node (scripts/valle-previa.mjs y
   scripts/valle-escena-falsa.mjs), así que la cámara, el relieve y el
   Camino que se comprueban son los mismos que se pintan.

   Marco (scripts/valle-comun.py): origen en el vértice del tejado de la
   casa, x = este, z = sur, y = cota real en metros, sin exagerar.
   Norte verdadero = −z.
   ------------------------------------------------------------------ */
export const RAD = Math.PI / 180;

/** Cotas (m) de una rejilla Uint16 en decímetros, fila 0 = norte. */
export function rejilla(caja, info, buf) {
  const [x0, z0, x1, z1] = caja;
  return { x0, z0, x1, z1, nx: info.nx, nz: info.nz, paso: info.paso, h: new Uint16Array(buf) };
}

export function bilineal(G, x, z) {
  let fx = (x - G.x0) / G.paso, fz = (z - G.z0) / G.paso;
  fx = Math.min(G.nx - 1.0001, Math.max(0, fx)); fz = Math.min(G.nz - 1.0001, Math.max(0, fz));
  const i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, o = j * G.nx + i, h = G.h;
  const p = h[o] * (1 - a) + h[o + 1] * a, q = h[o + G.nx] * (1 - a) + h[o + G.nx + 1] * a;
  return (p * (1 - b) + q * b) / 10;
}

/** La función de alturas de la caja y si un punto cae dentro. */
export function funcionAltura(G) {
  return {
    alturaEn: (x, z) => bilineal(G, x, z),
    dentro: (x, z) => x > G.x0 && x < G.x1 && z > G.z0 && z < G.z1,
  };
}

/** Vector unitario de un rumbo (° desde el norte, horario) y una elevación (°). */
export function direccion(rumbo, elev) {
  const a = rumbo * RAD, e = elev * RAD;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}
export const rumboDe = (dx, dz) => (Math.atan2(dx, -dz) / RAD + 360) % 360;

/* ---------- el Camino ---------- */
/** El Camino de data/valle.json: puntos cada `paso` m, con Grandas en el índice `grandas`. */
export function camino(meta) {
  const C = meta.camino, xz = C.xz, n = xz.length / 2;
  const x = i => xz[Math.max(0, Math.min(n - 1, i | 0)) * 2], z = i => xz[Math.max(0, Math.min(n - 1, i | 0)) * 2 + 1];
  /** punto con decimales (para que el peregrino no vaya a saltos) */
  const en = t => { t = Math.max(0, Math.min(n - 1, t)); const i = Math.min(n - 2, t | 0), f = t - i; return [x(i) + (x(i + 1) - x(i)) * f, z(i) + (z(i + 1) - z(i)) * f]; };
  /** rumbo del Camino en t, suavizado sobre ±`r` puntos (±250 m): la cámara no da bandazos en cada curva */
  const rumbo = (t, r = 25) => { const a = en(t - r), b = en(t + r); return rumboDe(b[0] - a[0], b[1] - a[1]); };
  /** dónde va el peregrino, en palabras: etapa y distancia a Grandas (km por el Camino) */
  const tramo = t => {
    const km = Math.abs(t - C.grandas) * C.paso / 1000;
    if (km < .15) return { etapa: 7, texto: 'En Grandas de Salime, entre las etapas 6 y 7' };
    return t < C.grandas
      ? { etapa: 6, texto: `Etapa 6, a ${fmtKm(km)} de Grandas` }
      : { etapa: 7, texto: `Etapa 7, a ${fmtKm(km)} de Grandas hacia A Fonsagrada` };
  };
  return { n, paso: C.paso, grandas: C.grandas, cercano: C.cercano, desvio: C.desvio, x, z, en, rumbo, tramo };
}

/* ---------- las poses de la cámara ---------- */
/** «El valle»: en órbita alrededor de `centro`, a `dist` m en horizontal, mirando a ese centro desde el rumbo opuesto. */
export function poseValle(rumbo, alturaEn, { centro = [1400, 700], dist = 5200, alto = 2300, hfov = 58 } = {}) {
  const d = direccion(rumbo, 0);
  const pos = [centro[0] - d[0] * dist, 0, centro[1] - d[2] * dist];
  const yc = alturaEn(centro[0], centro[1]);
  pos[1] = Math.max(alturaEn(pos[0], pos[2]) + 150, yc + alto);
  const v = [centro[0] - pos[0], yc - pos[1], centro[1] - pos[2]], h = Math.hypot(v[0], v[2]);
  return { pos, rumbo: rumboDe(v[0], v[2]), elev: Math.atan2(v[1], h) / RAD, alabeo: 0, hfov };
}

/** «El Camino»: detrás del peregrino (en el punto t), algo alta, mirando un poco por delante de él. */
export function poseCamino(cam, t, alturaEn, { atras = 900, alto = 430, delante = 300, hfov = 56 } = {}) {
  const r = cam.rumbo(t), d = direccion(r, 0), [px, pz] = cam.en(t), py = alturaEn(px, pz);
  const pos = [px - d[0] * atras, 0, pz - d[2] * atras];
  // por encima del peregrino y del monte que quede entre los dos (no se mete en la ladera)
  let suelo = alturaEn(pos[0], pos[2]);
  for (let k = .25; k < 1; k += .25) suelo = Math.max(suelo, alturaEn(px - d[0] * atras * k, pz - d[2] * atras * k));
  pos[1] = Math.max(py + alto, suelo + 140);
  const mira = [px + d[0] * delante, py, pz + d[2] * delante];
  const v = [mira[0] - pos[0], mira[1] - pos[1], mira[2] - pos[2]], h = Math.hypot(v[0], v[2]);
  return { pos, rumbo: rumboDe(v[0], v[2]), elev: Math.atan2(v[1], h) / RAD, alabeo: 0, hfov };
}

/** Campo vertical (°) para un aspecto: se mantiene el horizontal hasta 4:3; más estrecho (el móvil, 4:5), se recortan los lados. */
export function fovVertical(hfov, aspecto) {
  const asp = Math.max(aspecto, 4 / 3);
  return 2 * Math.atan(Math.tan(hfov * RAD / 2) / asp) / RAD;
}

/** Ejes de la cámara (adelante, derecha, arriba) para rumbo, elevación y alabeo. */
export function ejes(p) {
  const f = direccion(p.rumbo, p.elev);
  let r = [-f[2], 0, f[0]]; const lr = Math.hypot(r[0], r[2]) || 1; r = [r[0] / lr, 0, r[2] / lr];
  let u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  if (p.alabeo) {
    const c = Math.cos(p.alabeo * RAD), s = Math.sin(p.alabeo * RAD);
    const r2 = r.map((v, k) => v * c + u[k] * s), u2 = u.map((v, k) => -r[k] * s + v * c);
    r = r2; u = u2;
  }
  return { f, r, u };
}

/** Proyección a píxeles de un punto del mundo con una pose (la misma cuenta que Three.js con fov vertical). */
export function proyector(p, W, H) {
  const { f, r, u } = ejes(p), vf = fovVertical(p.hfov, W / H), K = (H / 2) / Math.tan(vf * RAD / 2);
  return (x, y, z) => {
    const d = [x - p.pos[0], y - p.pos[1], z - p.pos[2]], zc = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    if (zc <= 1) return null;
    return [W / 2 + (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / zc * K, H / 2 - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / zc * K, zc];
  };
}

/** ¿Se ve el punto (x, y, z) desde el ojo? Marcha por el relieve, con la curvatura. */
export function seVe(ojo, x, y, z, alturaEn, margen = 4) {
  const dx = x - ojo[0], dy = y - ojo[1], dz = z - ojo[2], L = Math.hypot(dx, dy, dz);
  const RE = 6371000 / (1 - 0.13);
  for (let t = 30; t < L - 60; t += Math.max(8, t * 0.015)) {
    const k = t / L, px = ojo[0] + dx * k, pz = ojo[2] + dz * k;
    if (alturaEn(px, pz) - (t * t) / (2 * RE) > ojo[1] + dy * k + margen) return false;
  }
  return true;
}

/** Interpola dos poses (rumbo por el camino corto). */
export function mezclaPose(a, b, t) {
  const l = (p, q) => p + (q - p) * t;
  const dr = ((b.rumbo - a.rumbo + 540) % 360) - 180;
  return { pos: a.pos.map((v, i) => l(v, b.pos[i])), rumbo: (a.rumbo + dr * t + 360) % 360, elev: l(a.elev, b.elev), alabeo: l(a.alabeo || 0, b.alabeo || 0), hfov: l(a.hfov, b.hfov) };
}

export const fmtKm = km => (km < 10 ? km.toFixed(1) : String(Math.round(km))).replace('.', ',') + ' km';
export const fmtM = m => String(Math.round(m)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' m';
