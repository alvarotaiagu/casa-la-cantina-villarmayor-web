/* ------------------------------------------------------------------
   Casa La Cantina · portada-comun.js (agente Web)
   Lo que comparten las dos portadas (A «El tejado» y B «Vuelve a su sitio»)
   y quien las carga. Mismo sistema que Casa Nayala y Cabañas Huma, sin nada
   de densidad (PLIEGO §5, 2026-12-17: el mando solo cambia de portada).
   - Solo se descarga la portada que se ve (PORTADAS, abajo) y su hoja
     (<link id="css-portada">). Cada una exporta montar(seccion) → desmontar().
   - Las ayudas de abajo las pueden usar las portadas: las medidas de la vista
     (el alto no se rehace con la barra del móvil), curvas, progreso, la
     matrix3d de la placa, el sol y `recursos()`: cada portada pide por aquí
     sus bucles, oyentes, observadores y temporizadores, y `liberar()` los
     suelta todos (lo mide verificar.mjs con inventario()).
   - El mando de la reunión (no viaja al cliente): solo con ?revision; la
     elección vive en la URL (?revision&portada=b), nunca en localStorage.
     Lo quita scripts/quitar-portada.mjs por sus marcas.
   ------------------------------------------------------------------ */

/* ---------- la vista: el alto no cambia con la barra del móvil ---------- */
export const vista = { ancho: innerWidth, alto: innerHeight };
const avisos = new Set();
addEventListener('resize', () => {
  // la barra del navegador del móvil cambia solo el alto y poco: no se rehace nada
  if (innerWidth === vista.ancho && Math.abs(innerHeight - vista.alto) < 160) return;
  vista.ancho = innerWidth; vista.alto = innerHeight;
  const h = document.documentElement.style;
  h.setProperty('--alto', vista.alto + 'px');
  h.setProperty('--h1', (vista.alto / 100) + 'px');
  avisos.forEach(f => f(vista));
});

export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const suave = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lineal = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const mezcla = (a, b, t) => a + (b - a) * t;

/** progreso 0..1 de una sección alta con escena fija dentro */
export function progreso(seccion) {
  const r = seccion.getBoundingClientRect();
  const recorrido = seccion.offsetHeight - vista.alto;
  return recorrido > 0 ? Math.min(1, Math.max(0, -r.top / recorrido)) : 0;
}

/** matriz 3x3 que lleva el cuadrado unidad (0,0)(1,0)(1,1)(0,1) a cuatro puntos */
function cuadradoA(p) {
  const [x0, y0] = p[0], [x1, y1] = p[1], [x2, y2] = p[2], [x3, y3] = p[3];
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
/** matrix3d de CSS que pone un elemento de w × h (origen arriba a la izquierda) sobre 4 esquinas
    (arriba izq., arriba der., abajo der., abajo izq.) en px de su contenedor */
export function matriz(w, h, esquinas) {
  const m = cuadradoA(esquinas);
  const a = [m[0] / w, m[1] / h, m[2], m[3] / w, m[4] / h, m[5], m[6] / w, m[7] / h, m[8]];
  return `matrix3d(${a[0]},${a[3]},0,${a[6]},${a[1]},${a[4]},0,${a[7]},0,0,1,0,${a[2]},${a[5]},0,${a[8]})`;
}

/** altura del sol (grados) en un sitio y momento: fórmula de la NOAA simplificada, ±0,5° */
export function sol(fecha, lat, lon) {
  const rad = Math.PI / 180;
  const d = fecha.getTime() / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = ((gmst * 15 + lon) * rad) - ra;
  const la = lat * rad;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  return { altura: alt / rad };
}

/* ---------- registro de recursos de una portada ---------- */
const vivos = new Set();          // todas las portadas montadas (debería haber una)
export function recursos(nombre) {
  const r = {
    nombre, rafs: new Set(), oyentes: [], observadores: [], cambios: [], temporizadores: new Set(), vivo: true,
    /** pide un fotograma; si la portada ya se desmontó, no hace nada */
    raf(f) {
      if (!r.vivo) return 0;
      const id = requestAnimationFrame(t => { r.rafs.delete(id); if (r.vivo) f(t); });
      r.rafs.add(id); return id;
    },
    on(obj, ev, f, op) { obj.addEventListener(ev, f, op); r.oyentes.push([obj, ev, f, op]); },
    observar(obs) { r.observadores.push(obs); return obs; },
    alCambiar(f) { avisos.add(f); r.cambios.push(f); },
    espera(f, ms) { const id = setTimeout(() => { r.temporizadores.delete(id); if (r.vivo) f(); }, ms); r.temporizadores.add(id); return id; },
    /** pinta con rAF solo mientras `el` se ve (un fotograma por cada scroll o gesto, no en bucle continuo) */
    bucle(el, pinta) {
      let visible = false, pedido = 0;
      const vuelta = () => { pedido = 0; if (visible) pinta(); };
      const pide = () => { if (visible && !pedido) pedido = r.raf(vuelta); };
      r.observar(new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) pide(); })).observe(el);
      r.on(window, 'scroll', pide, { passive: true });
      return pide;
    },
    liberar() {
      r.vivo = false;
      r.rafs.forEach(id => cancelAnimationFrame(id)); r.rafs.clear();
      r.temporizadores.forEach(id => clearTimeout(id)); r.temporizadores.clear();
      r.oyentes.forEach(([o, ev, f, op]) => o.removeEventListener(ev, f, op)); r.oyentes = [];
      r.observadores.forEach(o => o.disconnect()); r.observadores = [];
      r.cambios.forEach(f => avisos.delete(f)); r.cambios = [];
      vivos.delete(r);
    },
    /** lo que sigue vivo (para verificar.mjs) */
    cuenta() { return { rafs: r.rafs.size, oyentes: r.oyentes.length, observadores: r.observadores.length, cambios: r.cambios.length, temporizadores: r.temporizadores.size }; },
  };
  vivos.add(r);
  return r;
}
/** lo que siguen teniendo vivo todas las portadas montadas: { a: {...}, b: {...} } */
export function inventario() {
  const o = {};
  vivos.forEach(r => { o[r.nombre] = r.cuenta(); });
  return o;
}

/* ---------- cargar la portada que se ve ---------- */
const PORTADAS = {
  a: () => import('./portada-a.js'), // solo-portada-a
  b: () => import('./portada-b.js'), // solo-portada-b
};
const raiz = document.documentElement;
let seccion = null, respaldo = '', desmontar = null, turno = 0;

// la hoja de la portada ya está puesta (y es la que dice el href, no la anterior)
const cssListo = l => new Promise(ok => {
  if (!l) return ok();
  if (l.sheet && l.sheet.href && l.sheet.href.endsWith(l.getAttribute('href'))) return ok();
  const fin = () => ok();
  l.addEventListener('load', fin, { once: true }); l.addEventListener('error', fin, { once: true }); setTimeout(fin, 4000);
});
/** sin portada (no existe, falla al montar o tarda): se queda el respaldo del HTML, a la vista */
function fallo(n, e) {
  if (seccion && !seccion.querySelector('.portada-reserva')) seccion.innerHTML = respaldo;
  raiz.classList.add('portada-fallo');
  console.warn(`[portada] la ${n.toUpperCase()} no se ha podido montar; queda el respaldo.`, e && e.message ? e.message : e);
  dispatchEvent(new CustomEvent('cantina:portada', { detail: { portada: null, fallo: n } }));
}
async function montarPortada(n) {
  const mio = ++turno;
  let mod;
  try { mod = await PORTADAS[n](); } catch (e) { if (mio === turno) fallo(n, e); return; }
  if (mio !== turno) return;
  await cssListo(document.getElementById('css-portada'));
  if (mio !== turno) return;
  try {
    seccion.innerHTML = '';
    raiz.classList.remove('portada-fallo');
    const d = mod.montar(seccion);
    desmontar = typeof d === 'function' ? d : null;
  } catch (e) { fallo(n, e); return; }
  raiz.dataset.portada = n;
  dispatchEvent(new CustomEvent('cantina:portada', { detail: { portada: n } }));
}
function quitarPortada() {
  if (desmontar) { try { desmontar(); } catch (e) { console.warn('[portada] desmontar:', e); } }
  desmontar = null;
}

// MANDO DE PORTADA (no viaja al cliente: lo quita scripts/quitar-portada.mjs)
function ponerEnUrl(k, v) {
  const q = new URLSearchParams(location.search);
  if (v) q.set(k, v); else q.delete(k);
  history.replaceState(null, '', '?' + q.toString().replace(/=(?=&|$)/g, '') + location.hash);
}
function marcarMando() {
  document.querySelectorAll('#mando [data-portada]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.portada === raiz.dataset.portada)));
}
async function cambiarPortada(n) {
  if (n === raiz.dataset.portada || !PORTADAS[n]) return;
  quitarPortada();
  raiz.dataset.portada = n;
  marcarMando();
  ponerEnUrl('portada', n === 'b' ? 'b' : null);
  const l = document.getElementById('css-portada');
  if (l) l.href = `css/portada-${n}.css`;
  seccion.innerHTML = respaldo;
  if (scrollY < seccion.offsetHeight + innerHeight) scrollTo(0, 0);
  await montarPortada(n);
}
function mando() {
  const m = document.getElementById('mando');
  if (!m || !raiz.classList.contains('revision')) return;
  m.hidden = false;
  marcarMando();
  m.querySelectorAll('[data-portada]').forEach(b => b.addEventListener('click', () => cambiarPortada(b.dataset.portada)));
  return cambiarPortada;
}
// /MANDO DE PORTADA

/** lo llama main.js una vez: monta la portada que diga <html data-portada> (la pone el <head>) */
export function arrancar() {
  seccion = document.getElementById('portada');
  if (!seccion || arrancar.hecho) return {};
  arrancar.hecho = true;
  respaldo = seccion.innerHTML;
  const n = PORTADAS[raiz.dataset.portada] ? raiz.dataset.portada : Object.keys(PORTADAS)[0];
  // si en 8 s no hay portada, el respaldo se ve (la portada que llegue tarde lo sustituye igual)
  setTimeout(() => { if (!desmontar && !raiz.classList.contains('portada-fallo') && seccion.querySelector('.portada-reserva')) raiz.classList.add('portada-fallo'); }, 8000);
  montarPortada(n);
  const api = { inventario, actual: () => raiz.dataset.portada, quitar: quitarPortada };
  api.cambiar = mando(); // solo-mando-portada
  return api;
}
