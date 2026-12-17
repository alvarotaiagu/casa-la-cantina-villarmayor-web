/* ------------------------------------------------------------------
   El valle, ahora · arranque. Lo importa main.js de Web
   (import('./valle/arranque.js')) y se arranca solo: busca
   <figure id="valle3d" hidden>. También exporta arrancar(figura) por si
   se quiere montar en otra figura; una figura no se monta dos veces.

   Al acercarse la sección (900 px antes):
     1. pinta el plan B 2D (el horizonte real desde la puerta): es el póster;
     2. si se puede, importa Three.js y la escena, y la funde encima.
   Sin WebGL, con ahorro de datos o ?sin-3d (CANTINA.sin3d, html.sin-3d),
   se queda el plan B y avisa con cantina:sin-3d { quien: 'valle', motivo }.
   Si faltan los datos, esconde la figura y pone html.valle-ausente (Web
   enseña entonces su nota .valle-sin).
   ------------------------------------------------------------------ */
import { ahora, rotulo, rumbo as rumboTexto } from './sol.js';
import { camino as hazCamino, rumboDe, fmtKm, fmtM } from './datos.js';

const VERSION = '1';
const BASE = new URL('../../', import.meta.url).href;   // la raíz de la web, venga de donde venga
const json = url => fetch(BASE + url + '?v=' + VERSION).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });

function hayWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
function motivoSin3d(q) {
  const C = window.CANTINA || {};
  if (C.sin3d || document.documentElement.classList.contains('sin-3d') || q.has('sin-3d')) return 'pedido';
  if (navigator.connection && navigator.connection.saveData) return 'ahorro-de-datos';
  if (!hayWebGL()) return 'sin-webgl';
  return null;
}
const avisarSin3d = motivo => {
  const ev = () => new CustomEvent('cantina:sin-3d', { detail: { quien: 'valle', motivo } });
  document.dispatchEvent(ev());
};

export function arrancar(fig) {
  if (!fig || fig.dataset.cvMontada) return null;
  fig.dataset.cvMontada = '1';
  const q = new URLSearchParams(location.search);
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movil = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  const ligera = q.has('ligera');

  fig.classList.add('cv');
  fig.setAttribute('aria-labelledby', 'cv-desc');
  fig.innerHTML = `
    <div class="cv-lienzo">
      <div class="cv-rotulos" aria-hidden="true"></div>
      <p class="cv-pista" aria-hidden="true">Arrastra a los lados para girar</p>
    </div>
    <div class="cv-barra">
      <div class="cv-modos" role="group" aria-label="Punto de vista">
        <button type="button" data-modo="valle" aria-pressed="true">El valle</button>
        <button type="button" data-modo="camino" aria-pressed="false">El Camino</button>
      </div>
      <label class="cv-etapa"><span>Recorre el Camino</span><input type="range" min="0" max="1" step="1" value="0"></label>
      <div class="cv-reloj">
        <label class="cv-hora"><span>Hora</span><input type="range" min="0" max="1430" step="10" value="720"></label>
        <button type="button" class="cv-ahora" aria-pressed="true">Ahora</button>
      </div>
    </div>
    <p class="cv-dato"></p>
    <p class="cv-estado"><span class="cv-dia"></span>, <b class="cv-h"></b>: <span class="cv-cielo"></span></p>
    <figcaption class="cv-pie">
      <span id="cv-desc" class="cv-desc"></span>
      <span class="cv-creditos">Relieve MDT05 y ortofoto PNOA © IGN (CC BY 4.0). Camino Primitivo, pueblos y embalse © colaboradores de OpenStreetMap (ODbL); la ruta a pie, de routing.openstreetmap.de. En 3D, la casa va dibujada siete veces más grande para que se vea.</span>
    </figcaption>`;
  const $ = s => fig.querySelector(s);
  const lienzo = $('.cv-lienzo'), rotulosEl = $('.cv-rotulos'), pista = $('.cv-pista');
  const rango = $('.cv-hora input'), bAhora = $('.cv-ahora'), etapa = $('.cv-etapa input'), dato = $('.cv-dato');
  const modos = [...fig.querySelectorAll('[data-modo]')];
  const est = { dia: $('.cv-dia'), h: $('.cv-h'), cielo: $('.cv-cielo') };

  const A = ahora(q);
  let minuto = A.minuto, enVivo = !A.fijo, vista = null, planB = null, escena = null, gestoHecho = false, cam = null, meta = null;
  rango.value = String(Math.round(minuto / 10) * 10);

  // el horizonte real desde la casa: dice si el sol está tras el monte
  let hEn = null;
  const tapa = (az, alt) => (hEn ? alt < hEn(az) : false);
  function rotular() {
    const r = rotulo(A.dia, minuto, tapa);
    est.dia.textContent = r.dia; est.h.textContent = r.hora; est.cielo.textContent = r.cielo;
    rango.setAttribute('aria-valuetext', `${r.hora}, ${r.cielo}`);
  }
  function ponerHora(m, vivo) {
    minuto = m; enVivo = vivo;
    bAhora.setAttribute('aria-pressed', String(vivo));
    if (!vivo) rango.value = String(m);
    vista && vista.hora(m);
    rotular();
  }
  rango.addEventListener('input', () => ponerHora(+rango.value, false));
  bAhora.addEventListener('click', () => { const a = ahora(q); rango.value = String(Math.round(a.minuto / 10) * 10); ponerHora(a.minuto, true); });
  let reloj = 0;
  const tic = () => { if (enVivo && !A.fijo) { const a = ahora(q); ponerHora(a.minuto, true); rango.value = String(Math.round(a.minuto / 10) * 10); } };

  function gesto() { if (!gestoHecho) { gestoHecho = true; pista.classList.add('cv-fuera'); } }
  function ponerModo(m) {
    modos.forEach(o => o.setAttribute('aria-pressed', String(o.dataset.modo === m)));
    fig.dataset.modo = m;
    escena && escena.modo(m);
  }
  modos.forEach(b => b.addEventListener('click', () => { ponerModo(b.dataset.modo); gesto(); }));

  /** el texto del Camino en el punto t: dónde va, a qué altura y a cuánto queda la casa */
  function textoCamino(t) {
    const tr = cam.tramo(t), [x, z] = cam.en(t), c = cam.cercano;
    const cerca = Math.abs(t - c.i) <= 12;
    const alt = escena ? `, a ${fmtM(escena.alturaEn(x, z))} de altitud` : '';
    return cerca
      ? `${tr.texto}${alt}. Aquí el Camino pasa más cerca: ${fmtKm(c.aPieKm)} a pie hasta la puerta, unos ${c.aPieMin} min.`
      : `${tr.texto}${alt}. La casa queda a ${fmtKm(Math.hypot(x, z) / 1000)} en línea recta, al ${rumboTexto(rumboDe(-x, -z))}.`;
  }
  function ponerPaso(t) {
    etapa.setAttribute('aria-valuetext', textoCamino(t));
    dato.textContent = textoCamino(t);
    escena && escena.paso(t);
  }
  etapa.addEventListener('input', () => {
    if (fig.dataset.modo !== 'camino') ponerModo('camino');
    ponerPaso(+etapa.value); gesto();
  });

  function describir(hz) {
    const vis = hz.lugares.filter(p => p.seVe).map(p => p.nombre);
    const c = meta.camino.cercano;
    $('.cv-desc').textContent = `Vilarmayor está en una ladera baja, a ${Math.round(meta.casa.suelo)} m: desde la puerta el monte tapa Grandas, la presa y el embalse` +
      `${vis.length ? `, y se ve ${vis.join(' y ')}` : ''}. El valle se abre al ${rumboTexto(planB ? planB.rumbo0 : 45)}. ` +
      `El Camino Primitivo pasa a ${fmtKm(c.recta)} en línea recta, ${fmtKm(c.aPieKm)} a pie (unos ${c.aPieMin} min), por la etapa de Grandas de Salime a A Fonsagrada. ` +
      'Relieve y foto aérea reales; el sol y la luna, los de la hora elegida.';
  }
  function datoPlanB() {
    const c = meta.camino.cercano;
    dato.textContent = `El Camino Primitivo pasa a ${fmtKm(c.aPieKm)} a pie de la puerta, unos ${c.aPieMin} min, por la etapa de Grandas de Salime a A Fonsagrada.`;
  }

  /* ---------- carga al acercarse ---------- */
  let empezado = false;
  const io = new IntersectionObserver(es => {
    const e = es[es.length - 1];
    if (e.isIntersecting && !empezado) { empezado = true; empezar(); }
    clearInterval(reloj); reloj = 0;
    if (e.isIntersecting) reloj = setInterval(tic, 60000);
  }, { rootMargin: '900px 0px' });
  io.observe(fig);
  fig.hidden = false;
  rotular();

  async function empezar() {
    const motivo = motivoSin3d(q);
    fig.dataset.estado = 'cargando';
    let hz;
    try {
      [meta, hz] = await Promise.all([json('data/valle.json'), json('data/valle-horizonte.json')]);
    } catch (err) {
      console.warn('Valle: sin datos.', err);
      fig.hidden = true; document.documentElement.classList.add('valle-ausente');
      return;
    }
    cam = hazCamino(meta);
    etapa.max = String(cam.n - 1); etapa.value = String(cam.cercano.i);
    hEn = az => { const f = (((az % 360) + 360) % 360) / hz.paso, n = hz.capas[0].length, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f);
      return Math.max(...hz.capas.map(c => c[i] * (1 - t) + c[j] * t)); };
    const [cx, cz] = cam.en(cam.cercano.i);
    const { crearPlanB } = await import('./planb.js?v=' + VERSION);
    planB = crearPlanB({ lienzo, horizonte: hz, camino: { rumbo: rumboDe(cx, cz), km: cam.cercano.aPieKm, minutos: cam.cercano.aPieMin }, dia: A.dia, minuto, on: { gesto } });
    vista = planB; rotular(); describir(hz); datoPlanB();
    planB.canvas.setAttribute('aria-label', 'El horizonte desde la puerta, dibujado. ' + $('.cv-desc').textContent);
    if (motivo) { fig.dataset.estado = 'plan-b'; fig.dataset.motivo = motivo; avisarSin3d(motivo); return; }

    fig.dataset.estado = 'cargando-3d';
    try {
      const { crearEscena } = await import('./escena.js?v=' + VERSION);
      escena = await crearEscena({
        lienzo, rotulosEl, meta, base: BASE + 'img/valle3d/', version: VERSION, movil, ligera, reducido,
        dia: A.dia, minuto, t0: cam.cercano.i,
        on: { gesto, perdido: () => volverAlPlanB('contexto-perdido') },
      });
      escena.canvas.setAttribute('aria-label', 'El valle en 3D, con el Camino Primitivo y la casa. ' + $('.cv-desc').textContent);
      vista = escena;
      fig.dataset.estado = '3d'; fig.dataset.modo = 'valle';
      ponerPaso(+etapa.value);
      setTimeout(() => { if (vista === escena && planB) { planB.desmontar(); planB = null; } }, reducido ? 0 : 900);
      rotular();
    } catch (err) {
      console.warn('Valle: el 3D no ha podido cargar; se queda el plan B.', err);
      volverAlPlanB('error');
    }
  }
  function volverAlPlanB(m) {
    if (escena) { try { escena.desmontar(); } catch (e) { /* ya estaba */ } escena = null; }
    lienzo.querySelector('.cv-canvas')?.remove();
    rotulosEl.textContent = '';
    fig.dataset.estado = 'plan-b'; fig.dataset.motivo = m;
    avisarSin3d(m);
    if (meta) datoPlanB();
    if (!planB) json('data/valle-horizonte.json').then(hz => import('./planb.js?v=' + VERSION).then(({ crearPlanB }) => {
      const [cx, cz] = cam.en(cam.cercano.i);
      planB = crearPlanB({ lienzo, horizonte: hz, camino: { rumbo: rumboDe(cx, cz), km: cam.cercano.aPieKm, minutos: cam.cercano.aPieMin }, dia: A.dia, minuto, on: { gesto } });
      vista = planB; rotular();
    }));
    else vista = planB;
  }
  const api = { estado: () => fig.dataset.estado, modo: () => fig.dataset.modo };
  (window.CANTINA = window.CANTINA || {}).valle = api;
  return api;
}

arrancar(document.getElementById('valle3d'));
