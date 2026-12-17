/* ------------------------------------------------------------------
   Casa La Cantina · main.js (agente Web)
   La página: datos de config.js, cabecera y menú, la portada elegida
   (js/portada-comun.js: A o B, cada una con montar(seccion) → desmontar()),
   cookies, galería por estancias y visor por NOMBRE (window.CANTINA.abrirFoto,
   que usa también «La casa por dentro»), distancias (data/distancias.json, del
   agente Dentro y Valle), mapa bajo clic, el cierre del pie y el foco con el
   pico del tejado.
   Scroll nativo, sin GSAP ni Lenis. Con movimiento reducido se apaga el
   movimiento, no el contenido.
   Contrato con Portada, Dentro y Valle: eventos cantina:portada,
   cantina:cabecera y cantina:sin-3d; window.CANTINA_CONFIG; window.CANTINA.
   ------------------------------------------------------------------ */
import { arrancar } from './portada-comun.js';

const raiz = document.documentElement;
const C = window.CANTINA_CONFIG || {};
const CANTINA = (window.CANTINA = window.CANTINA || {});
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
const leer = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const json = url => fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
const num = (n, d = 0) => Number(n).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dato = k => k.split('.').reduce((o, p) => (o == null ? o : o[p]), C);

/* ---------- 1. los datos (config.js manda; null = «por confirmar», se queda lo del HTML) ---------- */
$$('[data-dato]').forEach(el => { const v = dato(el.dataset.dato); if (v != null && typeof v !== 'object' && typeof v !== 'boolean') { el.textContent = v; el.classList.remove('por-confirmar'); } });
$$('[data-dato-href]').forEach(el => { const v = dato(el.dataset.datoHref); if (v != null) el.href = (el.dataset.prefijo || '') + v; });
$$('[data-dato-num]').forEach(el => { const v = dato(el.dataset.datoNum); if (Number.isFinite(v)) el.textContent = num(v); });

/* ---------- 2. sin 3D: ?sin-3d, ahorro de datos o un navegador sin WebGL (Dentro y Valle lo leen) ---------- */
{
  const q = new URLSearchParams(location.search);
  const sin = q.has('sin-3d') || !!(navigator.connection && navigator.connection.saveData) || !('WebGLRenderingContext' in window);
  CANTINA.sin3d = sin;
  raiz.classList.toggle('sin-3d', sin);
  if (sin) raiz.classList.add('dentro-sin-3d');
  // Dentro y Valle avisan con cantina:sin-3d (en document o en window) cuando se quedan sin 3D
  const alAviso = e => { const quien = e.detail && e.detail.quien; if (!quien || quien === 'dentro') raiz.classList.add('dentro-sin-3d'); };
  document.addEventListener('cantina:sin-3d', alAviso);
  addEventListener('cantina:sin-3d', alAviso);
}

/* ---------- 3. cabecera: el tono lo pide la portada; sólida en cuanto la portada se va ---------- */
const cab = $('#cab');
let tonoPortada = 'clara';
const ponerTono = () => cab.classList.toggle('oscura', tonoPortada === 'oscura' && !cab.classList.contains('solida'));
addEventListener('cantina:cabecera', e => {
  const d = e.detail;
  tonoPortada = (typeof d === 'string' ? d : d && (d.tono || (d.oscura ? 'oscura' : 'clara'))) === 'oscura' ? 'oscura' : 'clara';
  ponerTono();
});
new IntersectionObserver(es => {
  const e = es[es.length - 1];
  // sólida en cuanto el final de la portada entra por abajo: desde ahí la escena fija deja de estarlo y sube,
  // y su texto pasaría por debajo de una cabecera transparente (se montaba con la marca)
  // (4 px de margen abajo: con movimiento reducido la portada mide justo una pantalla y su final ya toca el borde)
  cab.classList.toggle('solida', e.isIntersecting || e.boundingClientRect.top < 0);
  ponerTono();
}, { rootMargin: '0px 0px -4px 0px' }).observe($('#fin-portada'));

/* ---------- 4. menú móvil ---------- */
const menu = $('#menu'), botonMenu = $('#menu-boton');
function cerrarMenu() { menu.classList.remove('abierto'); botonMenu.setAttribute('aria-expanded', 'false'); raiz.classList.remove('menu-abierto'); }
botonMenu.addEventListener('click', () => {
  const abrir = !menu.classList.contains('abierto');
  menu.classList.toggle('abierto', abrir);
  raiz.classList.toggle('menu-abierto', abrir);
  botonMenu.setAttribute('aria-expanded', String(abrir));
  if (abrir) menu.querySelector('a')?.focus();
});
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('abierto')) { cerrarMenu(); botonMenu.focus(); } });
/* Ir a una sección. Lo que se cruza por el camino puede crecer mientras se baja (el valle rellena su
   texto al acercarse, los 3D montan su barra), y el destino se corre. Cuando el desplazamiento se
   para, si el destino no quedó arriba, se corrige una vez. Si la persona toca o mueve la rueda, nada. */
function irA(t) {
  const modo = reducido ? 'auto' : 'smooth';
  t.scrollIntoView({ behavior: modo });
  let ultimo = NaN, quietos = 0, n = 0, cancelado = false;
  const cancela = () => { cancelado = true; };
  const opts = { once: true, passive: true };
  addEventListener('wheel', cancela, opts); addEventListener('touchstart', cancela, opts); addEventListener('keydown', cancela, { once: true });
  const fin = () => { removeEventListener('wheel', cancela); removeEventListener('touchstart', cancela); removeEventListener('keydown', cancela); };
  const mira = () => {
    if (cancelado) return fin();
    quietos = Math.abs(scrollY - ultimo) < 1 ? quietos + 1 : 0; ultimo = scrollY;
    if (quietos >= 6) {
      const margen = parseFloat(getComputedStyle(t).scrollMarginTop) || 0;
      if (Math.abs(t.getBoundingClientRect().top - margen) > 4) t.scrollIntoView({ behavior: modo });
      return fin();
    }
    if (++n < 240) requestAnimationFrame(mira); else fin();
  };
  requestAnimationFrame(mira);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href').slice(1), t = id && document.getElementById(id);
  if (!t || a.closest('.estancias-indice')) return;
  e.preventDefault();
  cerrarMenu();
  irA(t);
  history.replaceState(null, '', location.search + '#' + id);
  if (t.tabIndex < 0 && !/^(A|BUTTON|INPUT|SELECT)$/.test(t.tagName)) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
});

/* ---------- 5. la portada: solo se carga la elegida (su CSS y su JS) ---------- */
CANTINA.portadas = arrancar();

/* ---------- 6. cookies (la única cosa que se guarda: que has visto el aviso) ---------- */
const avisoC = $('#cookies');
if (!leer('cantina-cookies-vistas')) {
  avisoC.hidden = false; raiz.classList.add('cookies-abiertas');
  // el mando de revisión se coloca encima del aviso: su alto real, también si cambia (giro, letra)
  const alto = () => raiz.style.setProperty('--cookies-alto', avisoC.offsetHeight + 'px');
  alto(); if ('ResizeObserver' in window) new ResizeObserver(alto).observe(avisoC);
}
$('#cookies-ok').addEventListener('click', () => { avisoC.hidden = true; raiz.classList.remove('cookies-abiertas'); guardar('cantina-cookies-vistas', '1'); });

/* ---------- 7. galería: el índice marca la estancia que se ve ---------- */
const enlacesE = $$('[data-estancia]');
const indice = $('.estancias-indice');
const verEst = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  enlacesE.forEach(a => { const si = a.dataset.estancia === e.target.id; a.classList.toggle('es-actual', si); if (si) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  const activo = enlacesE.find(a => a.dataset.estancia === e.target.id);
  if (activo && indice && indice.scrollWidth > indice.clientWidth) indice.scrollTo({ left: activo.offsetLeft - 16, behavior: reducido ? 'auto' : 'smooth' });
}), { rootMargin: '-40% 0px -55% 0px' });
$$('.estancia').forEach(a => verEst.observe(a));
enlacesE.forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const t = document.getElementById(a.dataset.estancia);
  if (t) t.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth' });
}));
// el índice desborda en el móvil: solo entonces es enfocable (PLIEGO §5)
function indiceEnfocable() {
  if (!indice) return;
  const desborda = indice.scrollWidth > indice.clientWidth + 2;
  if (desborda) { indice.tabIndex = 0; indice.setAttribute('role', 'group'); } else { indice.removeAttribute('tabindex'); indice.removeAttribute('role'); }
}
indiceEnfocable();
if (indice) new ResizeObserver(indiceEnfocable).observe(indice);

/* ---------- 8. visor: abre por NOMBRE; la serie es la de la galería, en el mismo orden ---------- */
const visor = $('#visor'), vImg = $('#visor-img'), vPie = $('#visor-pie'), vCuenta = $('#visor-cuenta');
const serie = $$('[data-foto]').map(b => {
  const img = b.querySelector('img');
  return { nombre: b.dataset.foto, alt: img.alt, peque: img.getAttribute('src'), grande: b.dataset.grande || img.getAttribute('src'), w: +b.dataset.gw || +img.getAttribute('width'), h: +b.dataset.gh || +img.getAttribute('height'), boton: b };
});
let vi = 0, origen = null;
function mostrar(i) {
  vi = (i + serie.length) % serie.length;
  const f = serie[vi];
  // a su tamaño: el CSS solo la encoge si no cabe (nunca se amplía)
  vImg.width = f.w; vImg.height = f.h;
  vImg.style.maxWidth = `min(100%, ${f.w}px)`;
  vImg.alt = f.alt; vImg.dataset.nombre = f.nombre;
  // primero la pequeña (ya en caché) y la grande al cargar: en el móvil no se queda la anterior a la vista
  vImg.src = f.peque;
  if (f.grande !== f.peque) { const pre = new Image(); pre.onload = () => { if (vImg.dataset.nombre === f.nombre) vImg.src = pre.src; }; pre.src = f.grande; }
  vPie.textContent = f.alt;
  vCuenta.textContent = `${vi + 1} de ${serie.length}`;
}
const llano = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
const ALIAS = {
  bano: 'banos', banos: 'banos', aseo: 'banos', ducha: 'banos', 'cuarto-de-bano': 'banos', lavadora: 'banos-2',
  comedor: 'salon', 'salon-comedor': 'salon', sala: 'salon', estufa: 'salon', escalera: 'salon-1', sofa: 'salon-3', 'sofa-cama': 'salon-3', bicicleta: 'salon-3',
  matrimonio: 'dormitorio', 'dormitorio-de-matrimonio': 'dormitorio', habitacion: 'dormitorio', cuarto: 'dormitorio',
  buhardilla: 'altillo', bajocubierta: 'altillo', desvan: 'altillo', 'planta-alta': 'altillo', arriba: 'altillo', barandilla: 'altillo-2',
  exterior: 'fuera', fachada: 'fuera-1', casa: 'fuera-1', jardin: 'fuera', finca: 'fuera-2', patio: 'fuera', barbacoa: 'fuera-2', mesa: 'fuera-2', anexo: 'fuera-2', camino: 'fuera-3',
};
/** abre el visor en la foto `nombre` ('cocina-2') o en la primera de una estancia ('cocina', 'baño', 'salón'…);
    al cerrar, el foco vuelve a `desde` (o al elemento que lo tenía). Devuelve false si no hay fotos de eso. */
function abrirFoto(nombre, desde) {
  if (desde && !(desde instanceof Element)) desde = desde.boton instanceof Element ? desde.boton : null;
  const n = llano(nombre);
  const buscar = k => { let i = serie.findIndex(f => f.nombre === k); if (i < 0) i = serie.findIndex(f => f.nombre.startsWith(k + '-')); return i; };
  let i = buscar(n);
  if (i < 0 && ALIAS[n]) i = buscar(ALIAS[n]);
  if (i < 0) return false;
  origen = desde || document.activeElement || null;
  mostrar(i);
  if (!visor.open) visor.showModal();
  $('#visor-cerrar').focus();
  return true;
}
CANTINA.abrirFoto = abrirFoto;
CANTINA.estancias = () => [...new Set(serie.map(f => f.nombre.replace(/-\d+$/, '')))];
serie.forEach(f => f.boton.addEventListener('click', () => abrirFoto(f.nombre, f.boton)));
$('#visor-ant').addEventListener('click', () => mostrar(vi - 1));
$('#visor-sig').addEventListener('click', () => mostrar(vi + 1));
$('#visor-cerrar').addEventListener('click', () => visor.close());
visor.addEventListener('close', () => { if (origen && origen.focus) origen.focus(); });
visor.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') mostrar(vi - 1); if (e.key === 'ArrowRight') mostrar(vi + 1); });
visor.addEventListener('click', e => { if (e.target === visor) visor.close(); });
let x0 = null;
visor.addEventListener('pointerdown', e => { x0 = e.clientX; });
visor.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 60 && e.pointerType !== 'mouse') mostrar(vi + (e.clientX < x0 ? 1 : -1)); x0 = null; });

/* ---------- 9. alrededor: data/distancias.json (OSRM, de Dentro y Valle); si no está, el estado vacío ---------- */
const TIPOS = {
  pueblo: 'Pueblos', patrimonio: 'Patrimonio', agua: 'El embalse', camino: 'El Camino', costa: 'La costa', ciudad: 'Ciudades', aeropuerto: 'Aeropuerto',
};
const TIPO_UNO = { pueblo: 'Pueblo', patrimonio: 'Patrimonio', agua: 'Embalse y presa', camino: 'Camino de Santiago', costa: 'Costa', ciudad: 'Ciudad', aeropuerto: 'Aeropuerto' };
const regla = $('#regla'), filtros = $('#filtros');
function pintarDistancias(d) {
  const sitios = (d && Array.isArray(d.sitios) ? d.sitios : [])
    .filter(s => s && s.nombre && Number.isFinite(+s.minutos) && Number.isFinite(+s.km))
    .map(s => ({ ...s, tipo: TIPOS[s.tipo] ? s.tipo : 'pueblo', minutos: +s.minutos, km: +s.km }))
    .sort((a, b) => a.minutos - b.minutos);
  if (sitios.length < 2) return false;
  const desde = d.desde && typeof d.desde === 'object' && Number.isFinite(+d.desde.lat) ? d.desde : { lat: C.lat, lon: C.lon };
  const max = Math.max(...sitios.map(s => s.minutos));
  regla.style.setProperty('--max', String(max));
  regla.innerHTML = sitios.map((s, i) => {
    const ruta = Number.isFinite(+s.lat) && Number.isFinite(+s.lon)
      ? `https://www.google.com/maps/dir/?api=1&origin=${+desde.lat},${+desde.lon}&destination=${+s.lat},${+s.lon}&travelmode=driving` : '';
    const aPie = s.aPie && Number.isFinite(+s.aPie.km)
      ? `<p>A pie desde la puerta: ${num(+s.aPie.km, 1)} km por camino${Number.isFinite(+s.aPie.minutos) ? `, unos ${Math.round(+s.aPie.minutos)} minutos` : ''} (OpenStreetMap).</p>` : '';
    const camino = s.tipo === 'camino' || /camino/i.test(s.nombre)
      ? '<p>Su web y Turismo Asturias ponen la casa a 1 km de la última etapa asturiana del Camino Primitivo.</p>' : '';
    const nota = s.nota && s.tipo !== 'camino' ? `<p>${esc(s.nota)}</p>` : '';
    const h = Math.floor(s.minutos / 60), m = Math.round(s.minutos % 60);
    const tiempo = h ? `${h} h${m ? ` ${m}` : ''}` : `${Math.max(1, m)} min`;
    return `<li class="sitio" data-tipo="${esc(s.tipo)}" style="--min: ${s.minutos}; --i: ${i}">
      <button type="button" aria-expanded="false" aria-controls="sitio-${i}">
        <span class="sitio-nombre">${esc(s.nombre)}<span class="sitio-tipo">${esc(TIPO_UNO[s.tipo])}</span></span>
        <span class="sitio-barra" aria-hidden="true"></span>
        <span class="sitio-min">${tiempo}<small>${num(s.km, s.km < 10 ? 1 : 0)} km</small></span>
      </button>
      <div class="sitio-detalle" id="sitio-${i}" hidden>
        <p>${num(s.km, s.km < 10 ? 1 : 0)} km por carretera desde la casa, unos ${Math.round(s.minutos)} minutos en coche.</p>${aPie}${camino}${nota}
        ${ruta ? `<p><a class="enlace" href="${ruta}" target="_blank" rel="noopener">Cómo llegar, en Google Maps</a></p>` : ''}
      </div></li>`;
  }).join('');
  // filtros: solo los tipos que hay
  const hay = Object.keys(TIPOS).filter(t => sitios.some(s => s.tipo === t));
  if (hay.length > 1) {
    filtros.innerHTML = `<button type="button" class="filtro" data-filtro="" aria-pressed="true">Todo</button>` +
      hay.map(t => `<button type="button" class="filtro" data-filtro="${t}" aria-pressed="false">${TIPOS[t]}</button>`).join('');
    filtros.hidden = false;
  }
  raiz.classList.add('distancias-medidas');
  return true;
}
filtros.addEventListener('click', e => {
  const b = e.target.closest('.filtro'); if (!b) return;
  const t = b.dataset.filtro;
  $$('.filtro', filtros).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  $$('.sitio', regla).forEach(li => { li.hidden = !!t && li.dataset.tipo !== t; });
});
regla.addEventListener('click', e => {
  const b = e.target.closest('.sitio > button'); if (!b) return;
  const abrir = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(abrir));
  document.getElementById(b.getAttribute('aria-controls')).hidden = !abrir;
});
json('data/distancias.json').then(d => {
  if (!pintarDistancias(d)) return;
  // las barras crecen al entrar en pantalla (con movimiento reducido ya están)
  new IntersectionObserver((es, io) => { if (es.some(x => x.isIntersecting)) { regla.classList.remove('por-entrar'); io.disconnect(); } }, { threshold: 0.15 }).observe(regla);
}).catch(() => { /* sin datos todavía: queda el estado vacío del HTML */ regla.classList.remove('por-entrar'); });
CANTINA.pintarDistancias = pintarDistancias;

/* ---------- 10. mapa solo bajo clic (sin cookies de Google hasta que se pide) ---------- */
$('#mapa-boton').addEventListener('click', () => {
  const m = $('#mapa');
  m.innerHTML = `<iframe title="Mapa: Casa La Cantina en Vilarmayor" src="https://www.google.com/maps?q=${encodeURIComponent(C.mapa || 'Vilarmayor, Grandas de Salime, Asturias')}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
  m.classList.add('cargado');
});

/* ---------- 11. el pie: las tres bandas se posan en el tejado al llegar ---------- */
{
  const obj = $('#pie-objeto');
  if (obj) new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { obj.classList.add('cerrado'); io.disconnect(); } }, { threshold: 0.35 }).observe(obj);
}

/* ---------- 12. apariciones (solo con movimiento; el CSS las deja a la vista sin JS o con movimiento reducido) ---------- */
{
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.aparece').forEach(el => io.observe(el));
}

/* ---------- 13. el foco del teclado: el pico de tres bandas encima de lo enfocado ---------- */
{
  const pico = $('#foco-pico');
  const OSCUROS = '.pie, .cab:not(.solida), .menu.abierto, .cookies, .mando, .portada, .desde-puerta, .servicio.acento, .servicio.con-foto';
  let actual = null, pedido = 0;
  const colocar = () => {
    pedido = 0;
    if (!actual || !actual.isConnected || visor.open) { pico.classList.remove('visible'); return; }
    const r = actual.getBoundingClientRect();
    if (!r.width && !r.height) { pico.classList.remove('visible'); return; }
    const x = Math.round(r.left + r.width / 2 - 15), y = Math.round(Math.max(2, r.top - 21));
    pico.style.transform = `translate(${x}px, ${y}px)`;
    pico.classList.toggle('claro', !!actual.closest(OSCUROS));
    pico.classList.add('visible');
  };
  const pide = () => { if (!pedido) pedido = requestAnimationFrame(colocar); };
  document.addEventListener('focusin', e => {
    let fv = false; try { fv = e.target.matches(':focus-visible'); } catch (err) { fv = false; }
    actual = fv ? e.target : null; pide();
  });
  document.addEventListener('focusout', () => { actual = null; pide(); });
  addEventListener('scroll', () => { if (actual) pide(); }, { passive: true });
  addEventListener('resize', () => { if (actual) pide(); });
}

/* ---------- 14. los 3D: Dentro y Valle se cargan solos (sus módulos importan Three.js al acercarse) ---------- */
import('./dentro/arranque.js').catch(() => { raiz.classList.add('dentro-ausente', 'dentro-sin-3d'); });
import('./valle/arranque.js').catch(() => { raiz.classList.add('valle-ausente'); });
