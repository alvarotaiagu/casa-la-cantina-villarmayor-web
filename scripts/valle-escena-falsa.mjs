// «El valle, ahora» en Node con un renderer FALSO (agente Dentro y Valle): ejecuta js/valle/escena.js de verdad
// (terreno, bordes, Camino, desvío, peregrino, casa, cielo, luces, rótulos, gesto, modos, hora, desmontar) sin WebGL
// ni navegador. Cambia solo WebGLRenderer y TextureLoader de Three.js por unos de mentira (gancho de módulos de Node)
// y pone un DOM mínimo. Caza errores de ejecución y comprueba la lógica; NO dice cómo se ve.
// Uso: node scripts/valle-escena-falsa.mjs        (sale con código 1 si algo falla)
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tresURL = pathToFileURL(path.join(R, 'js/vendor/three.module.min.js')).href;
let fallos = 0, bien = 0;
const ok = (c, msg) => { if (c) { bien++; console.log('  ok   ' + msg); } else { fallos++; console.log('  MAL  ' + msg); } };

const falso = `export * from '${tresURL}';
import * as T from '${tresURL}';
export class WebGLRenderer {
  constructor() { this.domElement = globalThis.document.createElement('canvas'); this.shadowMap = { enabled: false, autoUpdate: true, needsUpdate: false };
    this.capabilities = { getMaxAnisotropy: () => 8 }; this.toneMappingExposure = 1; this.pr = 1; }
  setPixelRatio(p) { this.pr = p; } setSize() {}
  render(e, c) { globalThis.__pintados = (globalThis.__pintados || 0) + 1; if (this.shadowMap.needsUpdate) { globalThis.__sombras.push(globalThis.__escena && globalThis.__luz ? globalThis.__luz() : 1); this.shadowMap.needsUpdate = false; } e.updateMatrixWorld(); c.updateMatrixWorld(); globalThis.__ultimaCamara = c; globalThis.__escena = e; }
  async compileAsync() {} initTexture() {} dispose() { this.muerto = true; }
}
export class TextureLoader { load(url, ok) { const t = new T.Texture(); t.userData.url = url; setTimeout(() => ok(t), 0); return t; } }`;
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(esp, ctx, sig) {
  if (esp.endsWith('three.module.min.js') && ctx.parentURL && ctx.parentURL.includes('/js/valle/')) return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(falso)}), shortCircuit: true };
  return sig(esp, ctx);
}`));

class Lista { constructor() { this.s = new Set(); } add(...c) { c.forEach(x => this.s.add(x)); } remove(...c) { c.forEach(x => this.s.delete(x)); } contains(c) { return this.s.has(c); } toggle(c, f) { const v = f ?? !this.s.has(c); v ? this.s.add(c) : this.s.delete(c); return v; } }
class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.classList = new Lista(); this.style = { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } }; this.dataset = {}; this.attrs = {}; this.oy = {}; this.parent = null; this.clientWidth = 1200; this.clientHeight = 675; this.offsetWidth = tag === 'b' ? 96 : 0; this._t = ''; this.width = 300; this.height = 150; }
  set className(c) { this.classList = new Lista(); c.split(/\s+/).filter(Boolean).forEach(x => this.classList.add(x)); } get className() { return [...this.classList.s].join(' '); }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k]; }
  append(...n) { n.forEach(x => { x.parent = this; this.children.push(x); }); } prepend(...n) { n.forEach(x => { x.parent = this; this.children.unshift(x); }); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }
  get firstChild() { return this.children[0] || null; }
  querySelector(sel) { const t = sel.toUpperCase(); const busca = n => { for (const c of n.children) { if (c.tagName === t) return c; const r = busca(c); if (r) return r; } return null; }; return busca(this); }
  set innerHTML(h) { this.children = []; for (const m of h.matchAll(/<(b|small)><\/\1>/g)) this.append(new El(m[1])); }
  set textContent(t) { this._t = t; if (t === '') this.children = []; } get textContent() { return this._t; }
  addEventListener(tipo, f) { (this.oy[tipo] ||= []).push(f); } removeEventListener() {}
  disparar(tipo, ev) { (this.oy[tipo] || []).forEach(f => f({ preventDefault() {}, button: 0, pointerType: 'mouse', ...ev })); }
  setPointerCapture() {} releasePointerCapture() {}
  getContext() { return new Proxy({}, { get: (o, k) => (k in o ? o[k] : (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {})), set: (o, k, v) => { o[k] = v; return true; } }); }
}
let colaRaf = [], tRaf = 0;
globalThis.__sombras = [];
Object.assign(globalThis, {
  window: globalThis, devicePixelRatio: 1, location: { search: '' },
  document: { createElement: t => new El(t), createElementNS: (_, t) => new El(t), hidden: false, addEventListener() {}, removeEventListener() {} },
  requestAnimationFrame: f => { colaRaf.push(f); return colaRaf.length; }, cancelAnimationFrame() {},
  ResizeObserver: class { constructor(f) { this.f = f; } observe() { this.f([]); } disconnect() {} },
  IntersectionObserver: class { constructor(f) { this.f = f; } observe() { this.f([{ isIntersecting: true }]); } disconnect() {} },
  fetch: async u => { const f = fileURLToPath(u.split('?')[0]); const b = fs.readFileSync(f); return { ok: true, status: 200, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; },
});
const correr = (n = 1, dt = 16.7) => { for (let i = 0; i < n; i++) { const q = colaRaf; colaRaf = []; tRaf += dt; q.forEach(f => f(tRaf)); if (!colaRaf.length) return i + 1; } return n; };

const D = await import(pathToFileURL(path.join(R, 'js/valle/datos.js')).href);
const { crearEscena } = await import(pathToFileURL(path.join(R, 'js/valle/escena.js')).href);
const meta = JSON.parse(fs.readFileSync(path.join(R, 'data/valle.json'), 'utf8'));
const cam = D.camino(meta);

for (const movil of [false, true]) {
  console.log(movil ? 'Móvil (malla y ortofoto chicas)' : 'Escritorio');
  const lienzo = new El('div'), rot = new El('div');
  const vistas = [];
  let gestos = 0;
  const t0 = Date.now();
  const api = await crearEscena({ lienzo, rotulosEl: rot, meta, base: pathToFileURL(path.join(R, 'img/valle3d')).href + '/', version: '1', movil, ligera: false, reducido: false,
    dia: { y: 2026, m: 12, d: 17 }, minuto: 12 * 60, t0: cam.cercano.i, on: { cambio: e => vistas.push({ pos: e.pose.pos.slice(), rumbo: e.pose.rumbo, modo: e.modo, t: e.t }), gesto: () => gestos++ } });
  ok(!!api && lienzo.children.some(c => c.tagName === 'CANVAS'), `monta el lienzo (${Date.now() - t0} ms)`);
  const esc = globalThis.__escena;
  const mallas = []; esc.traverse(o => { if (o.isMesh) mallas.push(o); });
  const verts = mallas.reduce((s, m) => s + m.geometry.attributes.position.count, 0);
  ok(mallas.length >= 8 && verts < (movil ? 120e3 : 420e3), `${mallas.length} mallas, ${Math.round(verts / 1000)} mil vértices`);
  const sol = esc.children.find(o => o.isDirectionalLight);
  globalThis.__luz = () => sol.position.clone().sub(sol.target.position).normalize().y;
  // la cámara empieza en «El valle», por encima del monte
  correr(3);
  const vis = () => rot.children.filter(c => c.classList.contains('cv-visible')).map(c => c.querySelector('b').textContent);
  const v0 = vis();
  ok(v0.includes('Casa La Cantina') && v0.includes('Grandas de Salime'), `rótulos de inicio: ${v0.join(', ')}`);
  ok(v0.includes('Camino Primitivo'), 'el peregrino tiene su rótulo');
  ok(sol.castShadow && globalThis.__luz() > .07, `12:00 del 17 de diciembre: sol con sombra (${(Math.asin(globalThis.__luz()) / D.RAD).toFixed(1)}° de altura)`);
  // la regla de la sombra: cada vez que se rehace, la luz está en su sitio nuevo; sin sombra por debajo de ~4°
  api.hora(8 * 60 + 50); correr(2);
  ok(!sol.castShadow, `08:50 (sol muy bajo o bajo el horizonte): sin sombra (${(Math.asin(globalThis.__luz()) / D.RAD).toFixed(1)}°)`);
  api.hora(22 * 60); correr(2);
  ok(!sol.castShadow || sol.intensity < .6, `22:00: sin sombra del sol (intensidad ${sol.intensity.toFixed(2)})`);
  const nS = globalThis.__sombras.length;
  correr(5);
  ok(globalThis.__sombras.length === nS, 'sin cambiar la hora no se rehace la sombra');
  api.hora(12 * 60); correr(2);
  // el gesto: arrastrar gira la órbita
  const canvas = api.canvas, r0 = vistas.at(-1).rumbo;
  canvas.disparar('pointerdown', { clientX: 600, clientY: 300, pointerId: 1 });
  for (let i = 1; i <= 5; i++) canvas.disparar('pointermove', { clientX: 600 - i * 40, clientY: 300, pointerId: 1 });
  canvas.disparar('pointerup', { pointerId: 1 });
  const nInercia = correr(400);
  const giro = ((vistas.at(-1).rumbo - r0 + 540) % 360) - 180;
  ok(Math.abs(giro) > 20 && gestos > 0 && nInercia < 400, `arrastrar 200 px gira la órbita ${giro.toFixed(0)}° (para en ${nInercia} cuadros)`);
  ok(!vistas.some(v => v.pos[1] < api.alturaEn(v.pos[0], v.pos[2]) + 100), 'orbitando, siempre por encima del monte');
  // «El Camino»: la cámara baja detrás del peregrino
  vistas.length = 0;
  api.modo('camino'); const nC = correr(400);
  const fin = vistas.at(-1), [px, pz] = cam.en(cam.cercano.i);
  const dPer = Math.hypot(fin.pos[0] - px, fin.pos[2] - pz);
  ok(nC < 400 && fin.modo === 'camino' && dPer > 600 && dPer < 1100, `«El Camino» en ${nC} cuadros: la cámara a ${dPer.toFixed(0)} m del peregrino`);
  ok(!vistas.some(v => v.pos[1] < api.alturaEn(v.pos[0], v.pos[2]) + 100), 'al bajar no atraviesa el monte');
  // recorrer el Camino de punta a punta: la cámara le sigue y nunca se mete en el monte
  vistas.length = 0;
  let bajo = 0, maxLejos = 0;
  for (let t = 0; t < cam.n; t += 40) {
    api.paso(t); correr(30);
    const v = vistas.at(-1), [x, z] = cam.en(t);
    if (v.pos[1] < api.alturaEn(v.pos[0], v.pos[2]) + 100) bajo++;
    maxLejos = Math.max(maxLejos, Math.hypot(v.pos[0] - x, v.pos[2] - z));
  }
  ok(!bajo, `recorrer los ${(cam.n * cam.paso / 1000).toFixed(1)} km: la cámara nunca en el monte (${bajo} veces)`);
  ok(maxLejos < 1700, `y nunca lejos del peregrino (máx. ${maxLejos.toFixed(0)} m tras 30 cuadros)`);
  // en «El Camino» arrastrar gira alrededor del peregrino; mover el Camino vuelve detrás
  api.paso(cam.cercano.i); correr(200);
  canvas.disparar('pointerdown', { clientX: 600, clientY: 300, pointerId: 2 });
  for (let i = 1; i <= 6; i++) canvas.disparar('pointermove', { clientX: 600 + i * 50, clientY: 300, pointerId: 2, pointerType: 'touch' });
  canvas.disparar('pointerup', { pointerId: 2 }); correr(400);
  const g2 = vistas.at(-1);
  ok(Math.hypot(g2.pos[0] - px, g2.pos[2] - pz) > 300, 'en «El Camino», arrastrar gira alrededor del peregrino');
  // volver al valle
  vistas.length = 0; api.modo('valle'); const nV = correr(400);
  ok(nV < 400 && vistas.at(-1).modo === 'valle' && !vistas.some(v => v.pos[1] < api.alturaEn(v.pos[0], v.pos[2]) + 100), `vuelve a «El valle» en ${nV} cuadros sin tocar el monte`);
  const antes = colaRaf.length; correr(3);
  ok(colaRaf.length === 0 && antes === 0, 'en reposo no pide más cuadros');
  api.desmontar();
  ok(!lienzo.children.some(c => c.tagName === 'CANVAS') && rot.children.length === 0, 'desmontar quita el lienzo y los rótulos');
}
// lo puro: el texto del tramo
ok(/Etapa 6/.test(cam.tramo(100).texto) && /Etapa 7/.test(cam.tramo(cam.n - 1).texto) && /Grandas/.test(cam.tramo(cam.grandas).texto), 'los textos de etapa (6 antes de Grandas, 7 después)');
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
