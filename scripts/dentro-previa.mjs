// Vista previa POR SOFTWARE de «La casa por dentro» (agente Dentro y Valle): monta la escena de verdad
// (js/dentro/escena.js con Three.js y un WebGLRenderer de mentira) y la pinta trazando rayos con THREE.Raycaster,
// con la misma cámara, el mismo plano de corte y la misma luz (sol fijo + cielo), con sombra arrojada.
// Sin WebGL ni navegador (regla de WEBS NEGOCIOS/CLAUDE.md). NO es el aspecto final: sin suavizado, sin la losa
// oscura del corte, lo transparente se salta, y los rótulos van como cuadraditos azules (donde caen los botones).
// Uso: node scripts/dentro-previa.mjs salida.png [parada=0|1|2] [giro=0] [formato=480x270] [movil]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tresURL = pathToFileURL(path.join(R, 'js/vendor/three.module.min.js')).href;
const args = Object.fromEntries(process.argv.slice(3).map(a => { const i = a.indexOf('='); return i < 0 ? [a, true] : [a.slice(0, i), a.slice(i + 1)]; }));
const salida = process.argv[2];
if (!salida) { console.error('Uso: node scripts/dentro-previa.mjs salida.png [parada=0|1|2] [giro=0] [formato=480x270] [movil]'); process.exit(2); }
const [W, H] = String(args.formato || '480x270').split('x').map(Number);

const falso = `export * from '${tresURL}';
export class WebGLRenderer {
  constructor() { this.domElement = globalThis.document.createElement('canvas'); this.shadowMap = { enabled: true, autoUpdate: false, needsUpdate: false }; this.capabilities = { getMaxAnisotropy: () => 8 }; }
  setClearColor() {} setPixelRatio() {} setSize() {} compile() {}
  render(e, c) { e.updateMatrixWorld(); c.updateMatrixWorld(); globalThis.__escena = e; globalThis.__camara = c; }
  dispose() {}
}`;
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(esp, ctx, sig) {
  if (esp.endsWith('three.module.min.js') && ctx.parentURL && ctx.parentURL.includes('/js/dentro/')) return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(falso)}), shortCircuit: true };
  return sig(esp, ctx);
}`));
class El {
  constructor(t) { this.tagName = t.toUpperCase(); this.children = []; this.classList = { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, toggle(c, f) { f ? this.s.add(c) : this.s.delete(c); }, contains(c) { return this.s.has(c); } }; this.style = {}; this.dataset = {}; this.attrs = {}; }
  get clientWidth() { return W; } get clientHeight() { return H; }
  setAttribute(k, v) { this.attrs[k] = v; } append(...n) { this.children.push(...n); } prepend(...n) { this.children.unshift(...n); } remove() {}
  after() {} replaceChildren(...n) { this.children = n; }
  addEventListener() {} getContext() { return new Proxy({}, { get: () => () => {}, set: () => true }); }
}
const raf = [];
Object.assign(globalThis, {
  document: { createElement: t => new El(t), hidden: false, addEventListener() {}, removeEventListener() {} }, window: globalThis, location: { search: '' }, devicePixelRatio: 1,
  requestAnimationFrame: f => { raf.push(f); return raf.length; }, cancelAnimationFrame() {},
  ResizeObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} },
});
const THREE = await import(tresURL);
const D = JSON.parse(fs.readFileSync(path.join(R, 'data/dentro.json'), 'utf8'));
const { crearEscena, PARADAS } = await import(pathToFileURL(path.join(R, 'js/dentro/escena.js')).href);
const lienzo = new El('div'), rot = new El('div');
const E = crearEscena({ lienzo, rotulosEl: rot, D, movil: !!args.movil, ligera: false, reducido: true });
E.ir(+(args.parada || 0)); if (args.giro) E.girar(+args.giro);
let n = 0; while (raf.length && n < 400) { raf.shift()(1000 + n * 16); n++; }
const escena = globalThis.__escena, cam = globalThis.__camara;
const sol = []; escena.traverse(o => { if (o.isDirectionalLight) sol.push(o); });
const dirSol = sol[0].position.clone().sub(sol[0].target.position).normalize();
const plano = E.M.plano, cortables = new Set(E.M.cortables.map(c => c.mesh));
const objetos = []; escena.traverse(o => { if (o.isMesh && o.visible) objetos.push(o); });
const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
const valido = g => {
  const m = g.object.material;
  if (m.transparent && m.opacity < .3) return false;
  if (m.clippingPlanes && m.clippingPlanes.length && g.point.y > plano.constant) return false;
  return !g.object.isSprite;
};
const lin = c => { const o = new THREE.Color(c); return [o.r, o.g, o.b]; };
const CIELO = lin('#CFE0EA'), SUELO = lin('#8E8A80'), LUZ = lin('#FFF4E2');
const px = Buffer.alloc(W * H * 3);
const srgb = v => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055)); };
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  nd.set((i + .5) / W * 2 - 1, -((j + .5) / H) * 2 + 1);
  ray.setFromCamera(nd, cam);
  const g = ray.intersectObjects(objetos, false).find(valido);
  let col;
  if (!g) { const t = j / H; col = [.62 + .2 * t, .72 + .15 * t, .8 + .08 * t].map(v => v * .9); }
  else {
    const m = g.object.material, base = m.map ? lin('#C9CCC6') : [m.color.r, m.color.g, m.color.b];
    if (m.isMeshBasicMaterial) col = base;
    else {
      const nrm = g.face.normal.clone().transformDirection(g.object.matrixWorld);
      if (nrm.dot(ray.ray.direction) > 0) nrm.negate();
      const nl = Math.max(0, nrm.dot(dirSol));
      let som = 1;
      if (nl > 0) { const r2 = new THREE.Raycaster(g.point.clone().addScaledVector(nrm, .02), dirSol); if (r2.intersectObjects(objetos, false).some(valido)) som = 0; }
      const w = .5 * nrm.y + .5;
      col = base.map((v, k) => v * ((SUELO[k] * (1 - w) + CIELO[k] * w) * 1.5 + LUZ[k] * 2.1 * nl * som) / Math.PI * 1.1);
    }
  }
  const o = (j * W + i) * 3; px[o] = srgb(col[0]); px[o + 1] = srgb(col[1]); px[o + 2] = srgb(col[2]);
}
// los rótulos visibles: un cuadradito azul donde cae cada botón
const visibles = rot.children.filter(b => b.classList.contains('cd-visible'));
for (const b of visibles) {
  const m = /translate3d\(([-\d.]+)px, ([-\d.]+)px/.exec(b.style.transform || ''); if (!m) continue;
  const x0 = Math.round(+m[1]), y0 = Math.round(+m[2]);
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const o = (y * W + x) * 3; px[o] = 0; px[o + 1] = 108; px[o + 2] = 149; }
}
console.log(JSON.stringify({ parada: PARADAS[E.parada()].nombre, camara: cam.position.toArray().map(v => +v.toFixed(1)), rotulos: visibles.map(b => b.textContent) }));
const crcT = new Int32Array(256).map((_, k) => { let c = k; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const trozo = (t2, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t2, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
const raw = Buffer.alloc((W * 3 + 1) * H); for (let j = 0; j < H; j++) px.copy(raw, j * (W * 3 + 1) + 1, j * W * 3, (j + 1) * W * 3);
fs.mkdirSync(path.dirname(path.resolve(salida)), { recursive: true });
fs.writeFileSync(salida, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ih), trozo('IDAT', zlib.deflateSync(raw)), trozo('IEND', Buffer.alloc(0))]));
