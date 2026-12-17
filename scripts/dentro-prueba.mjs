// «La casa por dentro» en Node, SIN navegador ni WebGL (agente Dentro y Valle). Ejecuta de verdad js/dentro/escena.js
// y js/dentro/modelo.js (con Three.js de verdad: geometrías, cámara, rayos) cambiando solo WebGLRenderer por uno de
// mentira (gancho de módulos de Node) y poniendo un DOM mínimo. Comprueba:
//   1. el modelo (data/dentro.json): cada estancia y cada pieza con deducido o inventado y su razón; que abre una foto
//      que existe en index.html (data-foto de Web); que las estancias caben en la casa y no se pisan; los muebles,
//      dentro de una estancia de su planta;
//   2. que CADA estancia responde al toque en su parada (en tres tamaños) y abre sus fotos con CANTINA.abrirFoto;
//      que sus rótulos (botones) también; que tocar lo rayado no abre nada; que tocar la casa cerrada levanta la tapa;
//   3. que arrastrar a los lados gira y no abre; que el remate sube antes que la tapa; que en reposo no se pinta;
//   4. arranque.js: con ?sin-3d o sin WebGL avisa con cantina:sin-3d { quien: 'dentro' } y deja la figura escondida.
// NO dice cómo se ve: eso, la vista previa por software (scripts/dentro-previa.mjs) y el Chrome de Álvaro.
// Uso: node scripts/dentro-prueba.mjs [--todo]        (sale con código 1 si algo falla)
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tresURL = pathToFileURL(path.join(R, 'js/vendor/three.module.min.js')).href;
const D = JSON.parse(fs.readFileSync(path.join(R, 'data/dentro.json'), 'utf8'));
let fallos = 0, bien = 0;
const ok = (c, msg) => { if (c) { bien++; if (process.argv.includes('--todo')) console.log('  ok   ' + msg); } else { fallos++; console.log('  MAL  ' + msg); } return c; };
const titulo = t => console.log('\n· ' + t);

const falso = `export * from '${tresURL}';
export class WebGLRenderer {
  constructor() { this.domElement = globalThis.document.createElement('canvas'); this.shadowMap = { enabled: false, autoUpdate: true, needsUpdate: false, type: 0 };
    this.capabilities = { getMaxAnisotropy: () => 8 }; this.pr = 1; this.localClippingEnabled = false; }
  setClearColor() {} setPixelRatio(p) { this.pr = p; } setSize() {} compile() {}
  render(e, c) { globalThis.__pintados = (globalThis.__pintados || 0) + 1; if (this.shadowMap.needsUpdate) { globalThis.__sombras = (globalThis.__sombras || 0) + 1; this.shadowMap.needsUpdate = false; } e.updateMatrixWorld(); c.updateMatrixWorld(); globalThis.__camara = c; }
  dispose() {}
}`;
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(esp, ctx, sig) {
  if (esp.endsWith('three.module.min.js') && ctx.parentURL && ctx.parentURL.includes('/js/dentro/')) return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(falso)}), shortCircuit: true };
  return sig(esp, ctx);
}`));

/* ---------- un DOM mínimo ---------- */
class Lista { constructor() { this.s = new Set(); } add(...c) { c.forEach(x => this.s.add(x)); } remove(...c) { c.forEach(x => this.s.delete(x)); } contains(c) { return this.s.has(c); } toggle(c, f) { const v = f ?? !this.s.has(c); v ? this.s.add(c) : this.s.delete(c); return v; } }
class Emisor {
  constructor() { this.oy = {}; }
  addEventListener(t, f) { (this.oy[t] ||= []).push(f); } removeEventListener(t, f) { this.oy[t] = (this.oy[t] || []).filter(g => g !== f); }
  dispatchEvent(e) { for (const f of [...(this.oy[e.type] || [])]) f.call(this, e); return true; }
  emitir(t, e = {}) { this.dispatchEvent({ type: t, preventDefault() {}, ...e }); }
}
let TAM = [1200, 675];
class El extends Emisor {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.classList = new Lista(); this.style = { setProperty() {} }; this.dataset = {}; this.attrs = {}; this.parentElement = null; this.hidden = false; this.disabled = false; this.textContent = ''; this.consultas = {}; this.tabIndex = 0; }
  get clientWidth() { return TAM[0]; } get clientHeight() { return TAM[1]; }
  set className(c) { this.classList = new Lista(); c.split(/\s+/).filter(Boolean).forEach(x => this.classList.add(x)); } get className() { return [...this.classList.s].join(' '); }
  set innerHTML(h) { this._html = h; } get innerHTML() { return this._html; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; }
  append(...n) { n.forEach(x => { if (typeof x === 'object') { x.parentElement = this; this.children.push(x); } }); } prepend(...n) { n.forEach(x => { x.parentElement = this; this.children.unshift(x); }); }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(c => c !== this); }
  querySelector(sel) { if (sel === 'canvas') return this.todos().find(e => e.tagName === 'CANVAS') || null; return (this.consultas[sel] ||= Object.assign(new El('div'), { sel })); }
  querySelectorAll(sel) { if (sel === '[data-parada]') return (this.consultas[sel] ||= [0, 1, 2].map(i => Object.assign(new El('button'), { dataset: { parada: String(i) } }))); return []; }
  todos() { return this.children.flatMap(c => [c, ...c.todos()]); }
  getContext(t) { if (t === '2d') return new Proxy({}, { get: () => () => {}, set: () => true }); return globalThis.__webgl ? { getExtension: () => ({ loseContext() {} }) } : null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: TAM[0], height: TAM[1] }; }
  setPointerCapture() {} click() { this.emitir('click'); }
}
const raf = [];
const doc = new Emisor();
Object.assign(doc, { hidden: false, documentElement: new El('html'), createElement: t => new El(t), createTextNode: t => ({ t }), getElementById: () => null });
const abiertas = [];
Object.assign(globalThis, {
  document: doc, window: globalThis, location: { search: '' }, innerWidth: 1440, devicePixelRatio: 1,
  matchMedia: q => ({ matches: false, media: q }),
  requestAnimationFrame: f => { raf.push(f); return raf.length; }, cancelAnimationFrame() {},
  ResizeObserver: class { constructor(f) { this.f = f; } observe() {} disconnect() {} },
  IntersectionObserver: class { constructor(f) { this.f = f; } observe(el) { queueMicrotask(() => this.f([{ isIntersecting: true, target: el }])); } disconnect() {} },
  fetch: async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(D)) }),
  CANTINA: { abrirFoto: (nombre, desde) => { abiertas.push(nombre); return true; } },
  CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o && o.detail; } },
});
Object.defineProperty(globalThis, 'navigator', { value: { connection: { saveData: false } }, configurable: true, writable: true });
const fotogramas = (max = 600) => { let t = 1000, n = 0; while (raf.length && n < max) { const f = raf.shift(); t += 16; f(t); n++; } return n; };

/* ================================================================== */
titulo('1 · el modelo (data/dentro.json)');
const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const fotosWeb = [...html.matchAll(/data-foto="([^"]+)"/g)].map(m => m[1]);
const C = D.medidas.cubo, A = D.medidas.anexo;
const enCasa = r => (r[0] >= C.x0 && r[2] <= C.x1 && r[1] >= C.z0 && r[3] <= C.z1) || (r[0] >= A.x0 && r[2] <= A.x1 && r[1] >= A.z0 && r[3] <= A.z1);
for (const e of D.estancias) {
  ok((e.deducido === true) !== (e.inventado === true) && typeof e.razon === 'string' && e.razon.length > 30, `${e.id}: deducida o inventada, con su razón`);
  ok(fotosWeb.some(f => f === e.foto || f.startsWith(e.foto + '-')), `${e.id}: abre «${e.foto}», que está en la galería de Web`);
  if (e.planta !== 'fuera') ok(enCasa(e.rect) && e.rect[2] > e.rect[0] && e.rect[3] > e.rect[1], `${e.id}: ${JSON.stringify(e.rect)} dentro del cubo o del anexo`);
}
for (const s of D.sinFotos) ok((s.deducido || s.inventado) && s.razon, `${s.id} (sin fotos): con su razón`);
for (const h of D.huecos) ok((h.deducido || h.inventado) && h.razon, `hueco ${h.muro} ${h.tipo}: con su razón`);
for (const m of D.muebles) ok((m.deducido || m.inventado) && m.razon, `${m.tipo} (${m.planta}): con su razón`);
for (const d of D.deducciones) ok((d.deducido || d.inventado) && d.razon, `«${d.que.slice(0, 36)}…»: con su razón`);
for (const k of ['cubo', 'anexo', 'alero', 'cumbrera', 'altillo', 'explanada', 'camino']) ok(D.medidas.razones[k], `medida ${k}: con su razón`);
{
  const rs = [...D.estancias, ...D.sinFotos].filter(e => e.planta === 'baja').map(e => ({ id: e.id, r: e.rect }));
  const pisan = [];
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i].r, b = rs[j].r, w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (w > .02 && h > .02) pisan.push(`${rs[i].id}/${rs[j].id}`);
  }
  ok(!pisan.length, 'las estancias de la planta baja no se pisan' + (pisan.length ? ': ' + pisan.join(', ') : ''));
  const fueraDe = D.muebles.filter(m => {
    const cx = (m.rect[0] + m.rect[2]) / 2, cz = (m.rect[1] + m.rect[3]) / 2;
    return ![...D.estancias, ...D.sinFotos].some(e => e.planta === m.planta && cx >= e.rect[0] && cx <= e.rect[2] && cz >= e.rect[1] && cz <= e.rect[3]);
  });
  ok(!fueraDe.length, `los ${D.muebles.length} muebles caen en una estancia de su planta` + (fueraDe.length ? ': ' + fueraDe.map(m => m.tipo).join(', ') : ''));
}

/* ================================================================== */
const { crearEscena, PARADAS } = await import(pathToFileURL(path.join(R, 'js/dentro/escena.js')).href);
for (const [nombre, tam, movil] of [['1200 × 675', [1200, 675], false], ['1280 × 720', [1280, 720], false], ['390 × 488, móvil (4:5)', [390, 488], true]]) {
  titulo(`2 · toques, ${nombre}`);
  TAM = tam;
  const lienzo = new El('div'), rot = new El('div');
  const paradas = [], toques = [];
  const E = crearEscena({ lienzo, rotulosEl: rot, D, movil, ligera: false, reducido: false, on: { parada: n => paradas.push(n), toque: t => toques.push(t) } });
  fotogramas();
  const cv = E.canvas;
  const tocar = (x, y) => { const e = { button: 0, pointerId: 3, pointerType: 'touch', clientX: x, clientY: y }; cv.emitir('pointerdown', e); cv.emitir('pointerup', e); fotogramas(); };
  ok(E.parada() === 0 && !rot.children.some(b => b.classList.contains('cd-visible')), 'empieza cerrada y sin rótulos');
  // tocar la casa cerrada (el centro del tejado) levanta la tapa
  { const C0 = E.camara; const [x, y] = (() => { const v = E.M.remate.getWorldPosition(new (E.M.raiz.position.constructor)()).project(C0); return [(v.x + 1) / 2 * TAM[0], (1 - v.y) / 2 * TAM[1] + 30]; })();
    abiertas.length = 0; tocar(x, y);
    ok(E.parada() === 1 && !abiertas.length, `tocar el tejado cerrado lo levanta (parada ${E.parada()})`); }
  // el remate sube antes que la tapa
  E.ir(0); fotogramas(); E.ir(2);
  const traza = [];
  for (let k = 0; k < 140 && raf.length; k++) { raf.shift()(1000 + k * 16); traza.push([E.M.remate.position.y - D.medidas.cumbrera, E.M.tapa.position.y - D.medidas.alero]); }
  const kR = traza.findIndex(p => p[0] > .3), kT = traza.findIndex(p => p[1] > .3);
  ok(kR >= 0 && (kT < 0 || kR < kT), `el remate sube primero (fotograma ${kR}) y la tapa después (fotograma ${kT})`);
  fotogramas();
  for (const n of [1, 2]) {
    E.ir(n); fotogramas();
    const par = PARADAS[n];
    for (const id of par.ver) {
      const e = D.estancias.find(x => x.id === id);
      const [x, y, z] = E.proyectar(id);
      const dentro = x > 4 && x < TAM[0] - 4 && y > 4 && y < TAM[1] - 4 && z < 1;
      ok(dentro, `${par.nombre}: ${id} cae en pantalla (${x.toFixed(0)}, ${y.toFixed(0)})`);
      abiertas.length = 0; tocar(x, y);
      ok(abiertas.length === 1 && abiertas[0] === e.foto, `${par.nombre}: tocar ${id} abre «${e.foto}»${abiertas.length ? ` (abrió ${abiertas.join(', ')})` : ' (no abrió nada)'}`);
      const b = rot.children.find(c => c.dataset.estancia === id);
      ok(b && b.classList.contains('cd-visible'), `${par.nombre}: el rótulo de ${id} se ve`);
      abiertas.length = 0; b && b.click();
      ok(abiertas[0] === e.foto, `${par.nombre}: el rótulo de ${id} abre sus fotos`);
    }
    const ocultos = rot.children.filter(c => c.classList.contains('cd-visible') && !par.ver.includes(c.dataset.estancia));
    ok(!ocultos.length, `${par.nombre}: solo los rótulos de esa parada`);
  }
  // lo rayado: no abre nada y lo dice
  {
    const [x, y] = E.proyectar('armario'); abiertas.length = 0; toques.length = 0; tocar(x, y);
    ok(!abiertas.length && toques.some(t => t.estancia.sinFotos), 'tocar lo rayado (sin fotos) no abre nada y avisa');
  }
  // arrastrar a los lados gira y no abre
  {
    const az0 = E.camara.position.clone(); abiertas.length = 0;
    const [x, y] = E.proyectar('salon');
    cv.emitir('pointerdown', { button: 0, pointerId: 4, clientX: x, clientY: y });
    for (let k = 1; k <= 6; k++) cv.emitir('pointermove', { pointerId: 4, clientX: x + k * 30, clientY: y + 1 });
    cv.emitir('pointerup', { pointerId: 4, clientX: x + 180, clientY: y + 1 }); fotogramas();
    ok(!abiertas.length && E.camara.position.distanceTo(az0) > 1, `arrastrar gira la casa (${E.camara.position.distanceTo(az0).toFixed(1)} m) sin abrir fotos`);
  }
  const n0 = globalThis.__pintados; fotogramas(); fotogramas();
  ok(globalThis.__pintados === n0 && !raf.length, 'en reposo no pinta');
  ok([...E.camara.position.toArray()].every(Number.isFinite), 'la cámara sin NaN');
  E.desmontar();
}

/* ================================================================== */
titulo('4 · arranque.js: sin 3D');
for (const [caso, search, webgl] of [['?sin-3d', '?sin-3d', true], ['sin WebGL', '', false]]) {
  globalThis.location = { search }; globalThis.__webgl = webgl;
  const fig = new El('figure'); fig.hidden = true;
  doc.getElementById = id => (id === 'dentro' ? fig : null);
  const avisos = []; const f = e => avisos.push(e.detail); doc.addEventListener('cantina:sin-3d', f);
  const m = await import(pathToFileURL(path.join(R, 'js/dentro/arranque.js')).href + '?caso=' + caso.replace(/\W/g, ''));
  ok(fig.hidden && avisos.length === 1 && avisos[0].quien === 'dentro', `${caso}: figura escondida y aviso cantina:sin-3d (${avisos.map(a => a.motivo).join(', ')})`);
  ok(m.arrancar(fig) === null, `${caso}: no se monta dos veces`);
  doc.removeEventListener('cantina:sin-3d', f);
}
{
  globalThis.location = { search: '' }; globalThis.__webgl = true; TAM = [1200, 675];
  const fig = new El('figure'); fig.hidden = true;
  doc.getElementById = id => (id === 'dentro' ? fig : null);
  await import(pathToFileURL(path.join(R, 'js/dentro/arranque.js')).href + '?caso=con3d');
  for (let k = 0; k < 200 && fig.dataset.estado !== '3d'; k++) await new Promise(r => setTimeout(r, 5));
  ok(!fig.hidden && fig.dataset.estado === '3d', `con WebGL: monta la casa (estado ${fig.dataset.estado})`);
  const bs = fig.querySelectorAll('[data-parada]');
  bs[2].click(); fotogramas();
  ok(fig.dataset.parada === 'baja' && bs[2].getAttribute('aria-pressed') === 'true', 'el botón «Planta baja» abre la casa');
  ok(fig.querySelector('.cd-que ul').children.length >= D.estancias.length, 'la lista de lo deducido y lo inventado, del JSON');
}
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
