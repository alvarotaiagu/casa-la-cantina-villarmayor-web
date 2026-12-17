/* ------------------------------------------------------------------
   Casa La Cantina · portada B «Vuelve a su sitio»
   Portada del boceto aprobado (ref/bocetos/b.html, js/b.js, css/b.css).

   Arriba: su placa («CASA LA CANTINA 1890», pizarra oscura con letra blanca
   estrecha) es el h1, en grande sobre su pared verde; al lado, la foto de la
   casa entera. Al bajar, la foto crece y la placa vuela a su sitio en la
   fachada con la perspectiva de la foto: matrix3d sobre sus cuatro esquinas,
   medidas en ab12 (1200×675). Al posarse se funde con la placa de verdad.

   La foto es de 1200 px y nunca se amplía: en pantallas mayores que la foto,
   al final queda enmarcada en su pared verde, a su tamaño (no a pantalla
   completa, donde se vería blanda).

   Gesto propio (§5 bis): coger la placa con el dedo (o el ratón) y llevarla tú
   a su sitio. Si la sueltas pasado un tercio del camino, acaba de posarse sola
   y la página queda donde la habría dejado el scroll; si no, vuelve.

   Exporta montar(seccion) → desmontar(). Al desmontar no queda nada vivo.
   Con movimiento reducido: el estado final quieto (la foto con la placa en su
   sitio y el texto abajo).
   ------------------------------------------------------------------ */

const ruta = (p) => new URL('../' + p, import.meta.url).href;
const suave = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const mezcla = (a, b, t) => a + (b - a) * t;

/* la placa en la foto ab12 (px de la foto): arriba izq., arriba der., abajo der., abajo izq. */
const PLACA_FOTO = [[677.5, 275.8], [702.5, 278.3], [704.2, 320.0], [679.2, 317.5]];
const FOTO = { w: 1200, h: 675 };
const PW0 = 300, PH0 = 500;          // tamaño de diseño de la placa (css/portada-b.css)
const VIAJE = [0.06, 0.72];          // tramo del scroll en el que vuela

/* matriz 3×3 que lleva el cuadrado unidad (0,0)(1,0)(1,1)(0,1) a cuatro puntos */
function cuadradoA(p) {
  const [x0, y0] = p[0], [x1, y1] = p[1], [x2, y2] = p[2], [x3, y3] = p[3];
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
/** matrix3d de CSS que pone un elemento de w×h (origen arriba a la izquierda) sobre 4 esquinas */
function matriz(w, h, esquinas) {
  const m = cuadradoA(esquinas);
  const a = [m[0] / w, m[1] / h, m[2], m[3] / w, m[4] / h, m[5], m[6] / w, m[7] / h, m[8]];
  return `matrix3d(${a[0]},${a[3]},0,${a[6]},${a[1]},${a[4]},0,${a[7]},0,0,1,0,${a[2]},${a[5]},0,${a[8]})`;
}
/** p del scroll que da un avance e del viaje (inversa del suave) */
function pDeE(e) {
  if (e <= 0) return 0;
  if (e >= 1) return VIAJE[1];
  let a = 0, b = 1;
  for (let i = 0; i < 22; i++) { const t = (a + b) / 2; if (t * t * (3 - 2 * t) < e) a = t; else b = t; }
  return VIAJE[0] + (a + b) / 2 * (VIAJE[1] - VIAJE[0]);
}

/* ---------- registro de lo que queda vivo ---------- */
function registro() {
  const r = { vivo: true, rafs: new Set(), oyentes: [], observadores: [], temporizadores: new Set() };
  r.raf = (f) => {
    if (!r.vivo) return 0;
    const id = requestAnimationFrame((t) => { r.rafs.delete(id); if (r.vivo) f(t); });
    r.rafs.add(id); return id;
  };
  r.on = (o, ev, f, op) => { o.addEventListener(ev, f, op); r.oyentes.push([o, ev, f, op]); };
  r.espera = (f, ms) => { const id = setTimeout(() => { r.temporizadores.delete(id); if (r.vivo) f(); }, ms); r.temporizadores.add(id); return id; };
  r.liberar = () => {
    r.vivo = false;
    r.rafs.forEach((id) => cancelAnimationFrame(id)); r.rafs.clear();
    r.temporizadores.forEach((id) => clearTimeout(id)); r.temporizadores.clear();
    r.oyentes.forEach(([o, ev, f, op]) => o.removeEventListener(ev, f, op)); r.oyentes = [];
    r.observadores.forEach((o) => o.disconnect()); r.observadores = [];
  };
  r.cuenta = () => ({ rafs: r.rafs.size, oyentes: r.oyentes.length, observadores: r.observadores.length, temporizadores: r.temporizadores.size });
  return r;
}
let actual = null;
/** lo que tiene vivo la portada B montada (todo a 0 si no está montada) */
export function inventario() {
  return actual ? actual.cuenta() : { rafs: 0, oyentes: 0, observadores: 0, temporizadores: 0 };
}

const plantilla = () => `
  <div class="pb-escena">
    <div class="pb-pared" aria-hidden="true"></div>
    <img class="pb-foto" src="${ruta('img/casa-1200.webp')}" width="1200" height="675" fetchpriority="high" draggable="false"
         alt="La casa: un cubo verde con tejado de pizarra a cuatro aguas, la puerta de madera, la placa junto a la esquina y el valle detrás">
    <div class="pb-velo" aria-hidden="true"></div>
    <div class="pb-placa">
      <h1 id="pb-titulo"><span class="pb-casa">Casa</span> <span class="pb-nombre"><span class="pb-la">La</span><span class="pb-cantina">Cantina</span></span></h1>
      <p class="pb-ano" aria-hidden="true">1890</p>
    </div>
    <p class="pb-pista" aria-hidden="true">Arrastra la placa a su sitio</p>
    <div class="pb-texto">
      <p class="pb-lugar">Vilarmayor, Grandas de Salime (Asturias)</p>
      <p class="pb-entrada">Una casa de aldea de 1890, entera para cinco, con perro y el valle delante.</p>
      <div class="pb-botones">
        <a class="boton" href="#reservar">Ver fechas</a>
        <a class="boton linea" href="#casa">La casa</a>
      </div>
    </div>
  </div>`;

/* ================================================================== */
export function montar(seccion) {
  const r = registro();
  actual = r;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vista = { ancho: innerWidth, alto: innerHeight };

  let hoja = document.querySelector('link[href$="css/portada-b.css"]');
  let hojaPropia = null;
  if (!hoja) {
    hojaPropia = hoja = document.createElement('link');
    hoja.rel = 'stylesheet'; hoja.href = ruta('css/portada-b.css'); hoja.dataset.portada = 'b';
    document.head.appendChild(hoja);
  }
  const hojaLista = hoja.sheet ? Promise.resolve() : new Promise((ok) => { r.on(hoja, 'load', ok); r.on(hoja, 'error', ok); });

  const antes = { etiqueta: seccion.getAttribute('aria-labelledby'), rotulo: seccion.getAttribute('aria-label') };
  seccion.classList.add('portada-b');
  if (quieto) seccion.classList.add('pb-quieto');
  seccion.setAttribute('aria-labelledby', 'pb-titulo');
  seccion.removeAttribute('aria-label');
  seccion.style.setProperty('--alto-portada', vista.alto + 'px');
  seccion.insertAdjacentHTML('beforeend', plantilla());
  const raiz = seccion.lastElementChild;
  raiz.style.visibility = 'hidden';
  const $ = (s) => raiz.querySelector(s);
  const foto = $('.pb-foto'), placa = $('.pb-placa'), texto = $('.pb-texto'), velo = $('.pb-velo'), pista = $('.pb-pista');

  // ajusta cada renglón de la placa a su ancho
  function ajustaPlaca() {
    const c = document.createElement('canvas').getContext('2d');
    const mide = (txt, px) => { c.font = `800 ${px}px "Big Shoulders Display", "Arial Narrow", sans-serif`; return c.measureText(txt).width; };
    const util = PW0 - 48;
    placa.querySelector('.pb-casa').style.fontSize = Math.min(170, (util / mide('CASA', 100)) * 100 * 0.98).toFixed(1) + 'px';
    const resto = util - 34; // «LA» en vertical y su hueco
    const ancho100 = mide('C', 100) * 1.32 + mide('ANTINA', 100);
    placa.querySelector('.pb-cantina').style.fontSize = Math.min(110, (resto / ancho100) * 100 * 0.98).toFixed(1) + 'px';
  }

  /* ---------- medidas ---------- */
  let L = null;
  function medir() {
    const W = vista.ancho, H = vista.alto, vertical = W / H <= 1;
    seccion.style.setProperty('--alto-portada', H + 'px');
    // al final, la foto llena la pantalla… salvo que para eso haya que ampliarla: entonces, a su tamaño
    const cubre = Math.max(W / FOTO.w, H / FOTO.h);
    const s = Math.min(cubre, 1);
    const PW = FOTO.w * s, PH = FOTO.h * s, ox = (W - PW) / 2, oy = (H - PH) / 2;
    Object.assign(foto.style, { width: PW + 'px', height: PH + 'px', left: ox + 'px', top: oy + 'px' });
    seccion.classList.toggle('pb-enmarcada', s < cubre);

    let hp, px, py, B, tx, ty, tw;
    if (!vertical) {
      const margen = Math.max(24, W * 0.05), arriba = Math.max(96, H * 0.15);
      const altoFoto = Math.min(H * 0.56, (W * 0.58) / 1.778);
      hp = Math.min(H * 0.72, altoFoto + 26 + 150);
      const wp = hp * 0.6;
      px = margen; py = arriba;
      const bx = px + wp + Math.max(40, W * 0.05);
      const bw = Math.min(W - bx - margen, altoFoto * 1.778);
      B = { x: bx, y: arriba, w: bw, h: bw / 1.778 };
      tx = bx; ty = arriba + B.h + 26; tw = Math.min(bw, 560);
    } else {
      const margen = 20;
      hp = Math.min(H * 0.34, (W - 2 * margen) * 0.5 / 0.6);
      const wp = hp * 0.6;
      px = (W - wp) / 2; py = 78;
      const bw = W - 2 * margen;
      B = { x: margen, y: py + hp + 30, w: bw, h: bw / 1.778 };
      tx = margen; ty = B.y + B.h + 20; tw = W - 2 * margen;
    }
    const k0 = Math.min(B.w / PW, B.h / PH);
    L = { W, H, s, ox, oy, PW, PH, k0, c0: [B.x + B.w / 2, B.y + B.h / 2], hp, wp: hp * 0.6, px, py, tx, ty, tw, vertical };
    // la placa de salida: rectángulo girado -1,5° sobre su centro
    const g = -1.5 * Math.PI / 180, cx = px + L.wp / 2, cy = py + hp / 2;
    L.salida = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const x = a * L.wp / 2, y = b * hp / 2;
      return [cx + x * Math.cos(g) - y * Math.sin(g), cy + x * Math.sin(g) + y * Math.cos(g)];
    });
    // la pista, debajo de la placa (centrada, en un renglón)
    Object.assign(pista.style, { left: (px + L.wp / 2) + 'px', top: (py + hp + (vertical ? 6 : 14)) + 'px' });
    // el texto de abajo y su velo, dentro de lo que se ve de la foto al final
    const fx1 = Math.max(0, ox), fx2 = Math.min(W, ox + PW), fy2 = Math.min(H, oy + PH);
    const m = vertical ? 20 : Math.max(24, W * 0.05);
    L.abajo = { left: fx1 + m, bottom: (H - fy2) + Math.max(22, H * 0.06), width: Math.min(fx2 - fx1 - 2 * m, 560) };
    // el velo: de 90 px por encima del texto de abajo hasta el pie de la foto (medido con el texto a ese ancho)
    const anchoAntes = texto.style.width;
    texto.style.width = L.abajo.width + 'px';
    texto.classList.add('pb-abajo');
    const altoAbajo = texto.offsetHeight;
    texto.classList.toggle('pb-abajo', !!abajo);
    texto.style.width = anchoAntes;
    const veloArriba = Math.max(Math.max(0, oy), fy2 - (fy2 - (H - L.abajo.bottom)) - altoAbajo - 90);
    Object.assign(velo.style, { left: fx1 + 'px', width: (fx2 - fx1) + 'px', top: veloArriba + 'px', height: (fy2 - veloArriba) + 'px' });
    abajo = null; ultimo = -1;
    pinta();
  }

  /** punto de la foto → pantalla, con la foto a escala k y centrada en c */
  function enPantalla([x, y], k, c) {
    const fx = L.ox + x * L.s - L.W / 2, fy = L.oy + y * L.s - L.H / 2;
    return [c[0] + k * fx, c[1] + k * fy];
  }

  /* ---------- pintar ---------- */
  let ultimo = -1, abajo = null, tono = null;
  let pGesto = 0, desvio = [0, 0];     // lo que pone el gesto: avance virtual y lo que se aparta la placa
  function progresoScroll() {
    const b = seccion.getBoundingClientRect();
    const recorrido = seccion.offsetHeight - vista.alto;
    return recorrido > 0 ? Math.min(1, Math.max(0, -b.top / recorrido)) : 0;
  }
  function pinta() {
    if (!L) return;
    const pS = quieto ? 1 : progresoScroll();
    const p = Math.max(pS, pGesto);
    const clave = p + desvio[0] * 1e-3 + desvio[1] * 1e-6;
    if (Math.abs(clave - ultimo) < 0.00004) return;
    ultimo = clave;
    const e = suave(VIAJE[0], VIAJE[1], p);
    const k = mezcla(L.k0, 1, e);
    const c = [mezcla(L.c0[0], L.W / 2, e), mezcla(L.c0[1], L.H / 2, e)];
    foto.style.transform = `translate(${(c[0] - L.W / 2).toFixed(2)}px, ${(c[1] - L.H / 2).toFixed(2)}px) scale(${k.toFixed(5)})`;

    // la placa: de su rectángulo de salida a las cuatro esquinas de la placa real
    const destino = PLACA_FOTO.map((q) => enPantalla(q, k, c));
    const arco = Math.sin(Math.PI * e) * Math.min(80, L.H * 0.08);   // sube un poco a mitad de camino
    const esquinas = L.salida.map((q, i) => [
      mezcla(q[0], destino[i][0], e) + desvio[0],
      mezcla(q[1], destino[i][1], e) - arco + desvio[1],
    ]);
    placa.style.transform = matriz(PW0, PH0, esquinas);
    placa.style.opacity = quieto ? 1 : 1 - suave(0.76, 0.86, p);
    // en reposo arriba, la placa se coge con el dedo (y no roba el scroll); en vuelo, no
    placa.style.touchAction = p < 0.02 ? 'none' : 'pan-y';
    pista.style.opacity = quieto ? 0 : 1 - suave(0.005, 0.06, p);

    // el texto: se va al empezar y vuelve abajo, sobre el velo, con la casa entera
    const enAbajo = p > 0.45;
    if (enAbajo !== abajo) {
      abajo = enAbajo;
      texto.classList.toggle('pb-abajo', enAbajo);
      if (enAbajo) Object.assign(texto.style, { left: L.abajo.left + 'px', top: 'auto', bottom: L.abajo.bottom + 'px', width: L.abajo.width + 'px' });
      else Object.assign(texto.style, { left: L.tx + 'px', top: L.ty + 'px', bottom: 'auto', width: L.tw + 'px' });
    }
    const vis = quieto ? 1 : enAbajo ? suave(0.8, 0.94, p) : 1 - suave(0.03, 0.16, p);
    texto.style.opacity = vis;
    texto.style.visibility = vis < 0.02 ? 'hidden' : 'visible';
    velo.style.opacity = quieto ? 1 : suave(0.7, 0.92, p);

    // la cabecera: letra clara si la foto ya está debajo de ella; oscura sobre la pared verde
    const arribaFoto = c[1] - (k * L.PH) / 2, izqFoto = c[0] - (k * L.PW) / 2;
    const nuevo = arribaFoto <= 12 && izqFoto <= L.W * 0.25 ? 'clara' : 'oscura';
    if (nuevo !== tono) {
      tono = nuevo;
      window.dispatchEvent(new CustomEvent('cantina:cabecera', { detail: { tono } }));
    }
  }
  let pedido = 0;
  const pide = () => { if (!pedido) pedido = r.raf(() => { pedido = 0; pinta(); }); };

  /* ---------- el gesto: coger la placa y llevarla a su sitio ---------- */
  let arrastre = null, animando = 0;
  function centro(qs) { return [qs.reduce((s, q) => s + q[0], 0) / 4, qs.reduce((s, q) => s + q[1], 0) / 4]; }
  function alPulsar(ev) {
    if (quieto || !L || ev.button > 0 || progresoScroll() > 0.02) return;
    animando++;                                  // corta cualquier vuelta en marcha
    const ini = centro(L.salida);
    const fin = centro(PLACA_FOTO.map((q) => enPantalla(q, 1, [L.W / 2, L.H / 2])));
    arrastre = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, V: [fin[0] - ini[0], fin[1] - ini[1]], e0: suave(VIAJE[0], VIAJE[1], pGesto), e: 0 };
    try { placa.setPointerCapture(ev.pointerId); } catch (e) { /* el puntero ya no está */ }
    seccion.classList.add('pb-cogida');
    ev.preventDefault();
  }
  function alMover(ev) {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const d = [ev.clientX - arrastre.x, ev.clientY - arrastre.y];
    const V = arrastre.V, VV = V[0] * V[0] + V[1] * V[1] || 1;
    const proy = (d[0] * V[0] + d[1] * V[1]) / VV;
    const e = Math.min(1, Math.max(0, arrastre.e0 + proy));
    arrastre.e = e;
    pGesto = pDeE(e);
    // lo que el dedo se aparta del camino, la placa lo sigue a medias
    const fuera = [d[0] - proy * V[0], d[1] - proy * V[1]];
    desvio = [fuera[0] * 0.35 * (1 - e), fuera[1] * 0.35 * (1 - e)];
    pide();
  }
  function anima(desde, hasta, ms, alAcabar) {
    const yo = ++animando;
    const d0 = desvio.slice();
    let t0 = 0;
    const paso = (t) => {
      if (yo !== animando) return;
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / ms), f = 1 - Math.pow(1 - k, 3);
      pGesto = mezcla(desde, hasta, f);
      desvio = [d0[0] * (1 - f), d0[1] * (1 - f)];
      pinta();
      if (k < 1) r.raf(paso); else alAcabar();
    };
    r.raf(paso);
  }
  function alSoltar(ev) {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const { e } = arrastre;
    arrastre = null;
    seccion.classList.remove('pb-cogida');
    if (e > 1 / 3) {
      // acaba de posarse sola, se funde con la de verdad, y la página queda donde la habría dejado el scroll
      const meta = 0.9;
      anima(pGesto, meta, 650 + 650 * (1 - e), () => {
        const recorrido = seccion.offsetHeight - vista.alto;
        const y = seccion.getBoundingClientRect().top + scrollY + recorrido * meta;
        if (scrollY < y) scrollTo({ top: y, behavior: 'instant' });
        pGesto = 0; desvio = [0, 0]; ultimo = -1; pinta();
      });
    } else {
      anima(pGesto, 0, 420, () => { pGesto = 0; desvio = [0, 0]; ultimo = -1; pinta(); });
    }
  }

  /* ---------- arranque ---------- */
  function alCambiarVista() {
    if (innerWidth === vista.ancho && Math.abs(innerHeight - vista.alto) < 160) return;
    vista.ancho = innerWidth; vista.alto = innerHeight;
    medir();
  }
  function empieza() {
    if (!r.vivo) return;
    raiz.style.visibility = '';
    ajustaPlaca();
    medir();
    r.on(window, 'resize', alCambiarVista);
    if (!quieto) {
      r.on(window, 'scroll', pide, { passive: true });
      r.on(placa, 'pointerdown', alPulsar);
      r.on(placa, 'pointermove', alMover);
      r.on(placa, 'pointerup', alSoltar);
      r.on(placa, 'pointercancel', alSoltar);
    }
    seccion.dataset.portadaLista = 'b';
    window.dispatchEvent(new CustomEvent('cantina:portada', { detail: { portada: 'b', estado: 'lista' } }));
  }
  const letra = document.fonts.load('800 100px "Big Shoulders Display"').catch(() => {});
  Promise.race([
    Promise.all([hojaLista, letra, foto.decode().catch(() => {})]),
    new Promise((ok) => r.espera(ok, 2000)),
  ]).then(empieza);
  // si la letra de la placa llega tarde, se vuelve a ajustar
  letra.then(() => { if (r.vivo && L) { ajustaPlaca(); ultimo = -1; pinta(); } });

  return function desmontar() {
    r.liberar();
    raiz.remove();
    seccion.classList.remove('portada-b', 'pb-quieto', 'pb-enmarcada', 'pb-cogida');
    seccion.style.removeProperty('--alto-portada');
    delete seccion.dataset.portadaLista;
    if (antes.etiqueta) seccion.setAttribute('aria-labelledby', antes.etiqueta); else seccion.removeAttribute('aria-labelledby');
    if (antes.rotulo) seccion.setAttribute('aria-label', antes.rotulo);
    if (hojaPropia) hojaPropia.remove();
    if (actual === r) actual = null;
  };
}
