// Vista previa POR SOFTWARE de «El valle, ahora» (agente Dentro y Valle): marcha de rayos en Node sobre el mismo
// relieve (img/valle3d/alturas-*.bin), con la misma cámara que la escena (js/valle/datos.js: poseValle, poseCamino,
// proyector, fovVertical) y la misma luz (sol.js + luz.js). Sin WebGL ni navegador (regla de WEBS NEGOCIOS/CLAUDE.md).
// La ortofoto se lee de ref/valle-prueba/orto-<e|m>.rgb (RGB crudo; lo saca scripts/valle-orto-crudo.py porque Node
// no lee WebP); si no está, el terreno va en verde plano. Encima, el Camino (amarillo), el desvío a pie (blanco a
// trazos), la casa (un cuadrado azul) y un aspa por lugar rotulado que se ve. NO es el aspecto final: sin bordes de
// maqueta, sin rótulos de texto, sin el modelo de la casa.
//
// Uso (desde la carpeta de la web):
//   node scripts/valle-previa.mjs salida.png [vista=valle|camino] [rumbo=118] [t=<punto del Camino>] [formato=800x450] [movil] [hora=HH:MM] [fecha=AAAA-MM-DD]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = f => import(pathToFileURL(path.join(R, f)).href);
const D = await imp('js/valle/datos.js');
const S = await imp('js/valle/sol.js');
const { luz } = await imp('js/valle/luz.js');

const args = Object.fromEntries(process.argv.slice(3).map(a => { const i = a.indexOf('='); return i < 0 ? [a, true] : [a.slice(0, i), a.slice(i + 1)]; }));
const salida = process.argv[2];
if (!salida) { console.error('Uso: node scripts/valle-previa.mjs salida.png [vista=valle|camino] [rumbo=118] [t=…] [formato=800x450] [movil] [hora=HH:MM] [fecha=AAAA-MM-DD]'); process.exit(2); }
const [W, H] = String(args.formato || '800x450').split('x').map(Number);
const meta = JSON.parse(fs.readFileSync(path.join(R, 'data/valle.json'), 'utf8'));
const k = args.movil ? 'm' : 'e';
const ab = f => { const b = fs.readFileSync(path.join(R, 'img/valle3d', f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const G = D.rejilla(meta.caja, meta[k], ab(meta[k].bin));
const { alturaEn, dentro } = D.funcionAltura(G);
const cam = D.camino(meta);
const t = args.t != null ? +args.t : cam.cercano.i;

// la ortofoto cruda (si está)
const fOrto = path.join(R, 'ref/valle-prueba', `orto-${k}.rgb`), fDim = fOrto + '.json';
const orto = fs.existsSync(fOrto) ? { px: fs.readFileSync(fOrto), ...JSON.parse(fs.readFileSync(fDim, 'utf8')) } : null;
const albedo = (x, z) => {
  if (!orto) return [.42, .5, .3];
  const u = Math.min(orto.w - 1, Math.max(0, Math.floor((x - G.x0) / (G.x1 - G.x0) * orto.w)));
  const v = Math.min(orto.h - 1, Math.max(0, Math.floor((z - G.z0) / (G.z1 - G.z0) * orto.h)));
  const o = (v * orto.w + u) * 3; return [orto.px[o] / 255, orto.px[o + 1] / 255, orto.px[o + 2] / 255];
};

const opts = args.movil ? { dist: 6000, alto: 2600 } : { dist: 5200, alto: 2300 };
const pose = args.vista === 'camino' ? D.poseCamino(cam, t, alturaEn) : D.poseValle(+(args.rumbo ?? 118), alturaEn, opts);
const q = new URLSearchParams(); if (args.hora) q.set('hora', args.hora); if (args.fecha) q.set('fecha', args.fecha);
const A = S.ahora(q), inst = S.instante(A.dia, A.minuto), so = S.sol(inst), L = luz(so.alt);
const lin = v => v.map(x => (x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)));
const dirL = D.direccion(so.az, so.alt), I = so.alt > 0 ? L.i : 0, colL = lin(L.sol), hc = lin(L.hc), hs = lin(L.hs), hemi = L.hi * 1.8;
const CIELO_A = lin(L.cen), CIELO_B = lin(L.hor);

const { f, r, u } = D.ejes(pose), vf = D.fovVertical(pose.hfov, W / H), K = (H / 2) / Math.tan(vf * D.RAD / 2);
const e = pose.pos;
const enSombra = (x, y, z) => { if (dirL[1] < .07) return false; for (let s = 6; s < 14000; s *= 1.06) { const px = x + dirL[0] * s, pz = z + dirL[2] * s; if (!dentro(px, pz)) return false; if (alturaEn(px, pz) > y + dirL[1] * s + 1) return true; } return false; };
const px = Buffer.alloc(W * H * 3);
const srgb = v => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055)); };
const prof = new Float32Array(W * H).fill(Infinity);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const a = (i + .5 - W / 2) / K, b = -(j + .5 - H / 2) / K;
  let d = [f[0] + r[0] * a + u[0] * b, f[1] + r[1] * a + u[1] * b, f[2] + r[2] * a + u[2] * b]; const ld = Math.hypot(...d); d = d.map(v => v / ld);
  let hit = null, tA = 2, entro = false;
  for (let tt = 2; tt < 60000; tt += Math.max(tt < 400 ? 2 : 4, tt * .004)) {
    const x = e[0] + d[0] * tt, y = e[1] + d[1] * tt, z = e[2] + d[2] * tt;
    if (!dentro(x, z)) { if (entro) break; tA = tt; continue; }
    entro = true;
    if (d[1] > 0 && y > 1400) break;
    if (y <= alturaEn(x, z)) {
      let p = tA, qq = tt;
      for (let n = 0; n < 14; n++) { const m = (p + qq) / 2; if (e[1] + d[1] * m <= alturaEn(e[0] + d[0] * m, e[2] + d[2] * m)) qq = m; else p = m; }
      hit = [e[0] + d[0] * qq, e[1] + d[1] * qq, e[2] + d[2] * qq, qq]; break;
    }
    tA = tt;
  }
  let col;
  if (!hit) { const g = Math.min(1, Math.max(0, .5 + b * 1.2)); col = [0, 1, 2].map(c => CIELO_B[c] + (CIELO_A[c] - CIELO_B[c]) * g); }
  else {
    const [x, y, z, tt] = hit, h = 10;
    prof[j * W + i] = tt;
    const n0 = [-(alturaEn(x + h, z) - alturaEn(x - h, z)) / (2 * h), 1, -(alturaEn(x, z + h) - alturaEn(x, z - h)) / (2 * h)], ln = Math.hypot(...n0), n = n0.map(v => v / ln);
    const nl = Math.max(0, n[0] * dirL[0] + n[1] * dirL[1] + n[2] * dirL[2]);
    const som = I > 0 && nl > 0 && enSombra(x, y + .5, z) ? 0 : 1, w = .5 * n[1] + .5;
    const alb = lin(albedo(x, z));
    col = [0, 1, 2].map(c => alb[c] * ((hs[c] * (1 - w) + hc[c] * w) * hemi + colL[c] * I * nl * som) / Math.PI);
    const g = 1 - Math.exp(-tt * 4e-5);
    col = col.map((v, c) => v + (CIELO_B[c] * .9 - v) * g * g);
  }
  const o = (j * W + i) * 3; px[o] = srgb(col[0] * L.exp / .8); px[o + 1] = srgb(col[1] * L.exp / .8); px[o + 2] = srgb(col[2] * L.exp / .8);
}
// encima: el Camino, el desvío, la casa y los lugares (con la misma prueba de «se ve» que los rótulos)
const pr = D.proyector(pose, W, H);
const punto = (x, y, z, rgb, rr = 1) => {
  const p = pr(x, y, z); if (!p) return;
  const i0 = Math.round(p[0]), j0 = Math.round(p[1]);
  for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) {
    const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= W || j >= H) continue;
    if (prof[j * W + i] < p[2] - 25) continue;           // tapado por el monte
    const o = (j * W + i) * 3; px[o] = rgb[0]; px[o + 1] = rgb[1]; px[o + 2] = rgb[2];
  }
};
const XZ = meta.camino.xz;
for (let i = 0; i < XZ.length / 2; i++) punto(XZ[i * 2], alturaEn(XZ[i * 2], XZ[i * 2 + 1]) + 3, XZ[i * 2 + 1], [242, 195, 61]);
const DV = cam.desvio ? cam.desvio.xz : [];
for (let i = 0; i < DV.length / 2; i++) if ((i % 6) < 3) punto(DV[i * 2], alturaEn(DV[i * 2], DV[i * 2 + 1]) + 3, DV[i * 2 + 1], [242, 244, 241]);
punto(0, alturaEn(0, 0) + 20, 0, [0, 132, 180], 4);
const [pxp, pzp] = cam.en(t); punto(pxp, alturaEn(pxp, pzp) + 60, pzp, [0, 132, 180], 3);
const marcas = [];
for (const l of meta.lugares) {
  const y = alturaEn(l.x, l.z) + 20, p = pr(l.x, y, l.z);
  if (!p || p[0] < 0 || p[0] >= W || p[1] < 0 || p[1] >= H) continue;
  const ve = D.seVe(pose.pos, l.x, y, l.z, alturaEn, 12);
  marcas.push({ nombre: l.nombre, x: Math.round(p[0]), y: Math.round(p[1]), seVe: ve });
  if (ve) for (let dd = -4; dd <= 4; dd++) for (const [ix, iy] of [[p[0] + dd, p[1] + dd], [p[0] + dd, p[1] - dd]]) {
    const xx = Math.round(ix), yy = Math.round(iy); if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const o = (yy * W + xx) * 3; px[o] = 255; px[o + 1] = 255; px[o + 2] = 255;
  }
}
console.log(JSON.stringify({ vista: args.vista || 'valle', orto: !!orto, pose: { pos: pose.pos.map(v => +v.toFixed(0)), rumbo: +pose.rumbo.toFixed(1), elev: +pose.elev.toFixed(1), hfov: pose.hfov },
  sol: { az: +so.az.toFixed(1), alt: +so.alt.toFixed(1) }, hora: S.hhmm(A.minuto), t, tramo: cam.tramo(t).texto, lugares: marcas.filter(m => m.seVe).map(m => m.nombre) }));
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const trozo = (t2, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t2, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
const raw = Buffer.alloc((W * 3 + 1) * H); for (let j = 0; j < H; j++) px.copy(raw, j * (W * 3 + 1) + 1, j * W * 3, (j + 1) * W * 3);
fs.writeFileSync(salida, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ih), trozo('IDAT', zlib.deflateSync(raw)), trozo('IEND', Buffer.alloc(0))]));
