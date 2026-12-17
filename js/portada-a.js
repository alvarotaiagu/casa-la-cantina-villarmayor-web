/* ------------------------------------------------------------------
   Casa La Cantina · portada A «El tejado» (portada por defecto)
   Portada del boceto aprobado (ref/bocetos/a.html, js/a.js, css/a.css).

   1) El chevrón de tres bandas de su logo baja y se posa justo encima del
      tejado (misma pendiente, ~18°).
   2) Debajo se traza la casa en líneas blancas, como un plano, calcada de la
      foto ab12 (coordenadas de la foto + 325 px de cielo): tejado con sus
      hiladas de pizarra, paredes y anexo, la puerta con sus tablas, la ventana
      con sus peinazos, las placas, la farola de forja con su brazo y el muro
      de piedra. Rótulos de plano con lo que es cada cosa y una cartela con la
      fecha (1890). Sin medidas: no hay plano de la casa.
   3) El dibujo se hace foto, el chevrón se recoge hacia el pico y «LA
      CANTINA» sube por detrás del tejado (capa casa-frente, cielo recortado).
   4) Al bajar, la casa se acerca y el nombre se mete detrás del tejado.

   La luz es la de ahora en Vilarmayor (sol calculado). Gesto propio (§5 bis):
   arrastrar de lado sobre la escena (o el mando de la hora) mueve el sol a lo
   largo del día de hoy y la casa se ve a esa hora; el rótulo sigue diciendo
   cuál es la luz de ahora. ?luz=dia|tarde|noche la fuerza para mirarla.

   Exporta montar(seccion) → desmontar(). Al desmontar no queda nada vivo:
   ni bucles, ni oyentes, ni observadores, ni temporizadores (inventario()).
   Con movimiento reducido: la foto con el nombre puesto, sin obra ni viaje;
   el mando de la hora sigue funcionando (cambia el contenido, sin moverse).
   ------------------------------------------------------------------ */

const NS = 'http://www.w3.org/2000/svg';
const LAT = 43.2291, LON = -6.9142;
const ruta = (p) => new URL('../' + p, import.meta.url).href;

/* ---------- cuentas ---------- */
const suave = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const lineal = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const mezcla = (a, b, t) => a + (b - a) * t;
const salida = (t) => 1 - Math.pow(1 - t, 3);

/** altura del sol (grados) en Vilarmayor en un instante: fórmula de la NOAA simplificada, ±0,5° */
function alturaSol(fecha) {
  const rad = Math.PI / 180;
  const d = fecha.getTime() / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = ((gmst * 15 + LON) * rad) - ra;
  const la = LAT * rad;
  return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)) / rad;
}
/* la hora es la de Vilarmayor (Europe/Madrid), la mire quien la mire */
const reloj = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function minutosMadrid(fecha) {
  const [h, m] = reloj.format(fecha).split(':').map(Number);
  return h * 60 + m + fecha.getSeconds() / 60;
}
const hhmm = (min) => { min = ((Math.round(min) % 1440) + 1440) % 1440; return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`; };

/* ---------- registro de lo que queda vivo ---------- */
function registro() {
  const r = { vivo: true, rafs: new Set(), oyentes: [], observadores: [], temporizadores: new Set() };
  r.raf = (f) => {
    if (!r.vivo) return 0;
    const id = requestAnimationFrame((t) => { r.rafs.delete(id); if (r.vivo) f(t); });
    r.rafs.add(id); return id;
  };
  r.on = (o, ev, f, op) => { o.addEventListener(ev, f, op); r.oyentes.push([o, ev, f, op]); };
  r.observar = (obs) => { r.observadores.push(obs); return obs; };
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
/** lo que tiene vivo la portada A montada (todo a 0 si no está montada) */
export function inventario() {
  return actual ? actual.cuenta() : { rafs: 0, oyentes: 0, observadores: 0, temporizadores: 0 };
}

/* ---------- el dibujo (coordenadas de la foto ab12 + 325 px de cielo) ---------- */
const PICO = { x: 553, y: 450 };              // pico del tejado
const PEND_IZQ = 115 / 363, PEND_DER = 118 / 362;
const SUELO = 880;                             // lo más bajo que hace falta ver en horizontal
const ESQ = { izq: [190, 565], frente: [655, 503], der: [915, 568] };   // esquinas del alero

/** hiladas de pizarra: a la misma altura en las tres limatesas, de arriba abajo */
function hiladas() {
  let d = '';
  for (const t of [0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88]) {
    const p = (q) => `${mezcla(PICO.x, q[0], t).toFixed(1)} ${mezcla(PICO.y, q[1], t).toFixed(1)}`;
    d += `M${p(ESQ.izq)} L${p(ESQ.frente)} L${p(ESQ.der)} `;
  }
  return d.trim();
}
/** juntas del muro de piedra: tramos cortos que siguen la fuga del muro (siempre las mismas) */
function piedras() {
  let s = 7;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const arriba = (x) => (x < 640 ? 782 - (x - 560) * 6 / 80 : 776 + (x - 640) * 88 / 560);
  const abajo = (x) => 936 + (x - 560) * 0.16;
  let d = '';
  for (let f = 0.07; f < 0.96; f += 0.075 + azar() * 0.025) {
    let x = 566 + azar() * 22;
    while (x < 1196) {
      const x2 = Math.min(1200, x + 14 + azar() * 44);
      const y1 = arriba(x) + f * (abajo(x) - arriba(x)) + (azar() - 0.5) * 2.4;
      const y2 = arriba(x2) + f * (abajo(x2) - arriba(x2)) + (azar() - 0.5) * 2.4;
      d += `M${x.toFixed(0)} ${y1.toFixed(1)} L${x2.toFixed(0)} ${y2.toFixed(1)} `;
      x = x2 + 4 + azar() * 12;
    }
  }
  return d.trim();
}
/* lo que el texto no puede tapar (cajas en coordenadas del dibujo) */
const IMPORTA = {
  puerta: [452, 600, 564, 814],
  ventana: [744, 610, 826, 802],
  placa: [672, 596, 710, 698],
  farola: [136, 508, 210, 618],
  remate: [542, 422, 564, 454],
};
/* rótulos de plano: [texto, ancla, codo, lado del texto] */
const ROTULOS = [
  ['Remate', [556, 427], [588, 352], 'start'],
  ['Pizarra a cuatro aguas', [372, 520], [300, 448], 'end'],
  ['Farola de forja', [150, 548], [124, 486], 'start'],
  ['Placa con el nombre', [706, 612], [724, 598], 'start'],
  ['Puerta de tablas', [500, 690], [330, 690], 'end'],
  ['Muro de piedra', [930, 868], [960, 812], 'start'],
];

function plantilla() {
  const importa = Object.entries(IMPORTA).map(([k, [x1, y1, x2, y2]]) =>
    `<rect data-importa="${k}" x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" fill="none"/>`).join('');
  const rotulos = ROTULOS.map(([t, a, c, lado], i) => {
    const fin = lado === 'start' ? c[0] + 6 : c[0] - 6;
    return `<g class="pa-rotulo" data-i="${i}"><circle cx="${a[0]}" cy="${a[1]}" r="2.6"/>` +
      `<path d="M${a[0]} ${a[1]} L${c[0]} ${c[1]} L${fin} ${c[1]}"/>` +
      `<text x="${lado === 'start' ? fin + 4 : fin - 4}" y="${c[1]}" text-anchor="${lado}" dominant-baseline="middle">${t}</text></g>`;
  }).join('');
  return `
  <div class="pa-escena">
    <svg class="pa-svg" viewBox="0 280 1200 600" preserveAspectRatio="xMidYMid slice" role="img"
         aria-label="La casa: un cubo verde con tejado de pizarra a cuatro aguas y su remate, una farola de forja en la esquina, el muro de piedra delante y el valle detrás">
      <defs>
        <linearGradient id="pa-degradado" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#0A4FA0"/><stop offset=".5" stop-color="#0084B4"/><stop offset="1" stop-color="#00C8D8"/>
        </linearGradient>
        <radialGradient id="pa-halo" r=".5"><stop offset="0" stop-color="#FFD58A" stop-opacity=".9"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></radialGradient>
        <radialGradient id="pa-halo-sol" r=".5"><stop offset="0" stop-color="#FFF4D2" stop-opacity=".85"/><stop offset=".35" stop-color="#FFE2A0" stop-opacity=".35"/><stop offset="1" stop-color="#FFD58A" stop-opacity="0"/></radialGradient>
        <linearGradient id="pa-cielo-tarde" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#3B4D8C"/><stop offset=".55" stop-color="#C9708A"/><stop offset="1" stop-color="#F2A65E"/>
        </linearGradient>
      </defs>
      <rect class="pa-cielo-dibujo" x="-400" y="-400" width="2000" height="1800"/>
      <image class="pa-fondo" href="${ruta('img/casa-fondo-1200.webp')}" x="0" y="0" width="1200" height="1000"/>
      <rect class="pa-tinte-calido" x="-400" y="-400" width="2000" height="1800"/>
      <rect class="pa-tinte-noche" x="-400" y="-400" width="2000" height="1800"/>
      <g class="pa-estrellas"></g>
      <g class="pa-sol"><circle r="74" fill="url(#pa-halo-sol)"/><circle r="15" class="pa-sol-disco"/></g>
      <g class="pa-nombre" aria-hidden="true">
        <text class="pa-nombre-casa" x="553" y="360" text-anchor="middle" data-ancho="CASA" data-alto="CASA LA">CASA</text>
        <text class="pa-nombre-cantina" x="553" y="470" text-anchor="middle" data-ancho="LA CANTINA" data-alto="CANTINA">LA CANTINA</text>
      </g>
      <g class="pa-dibujo" fill="none">
        <g class="pa-fase">
          <path pathLength="1" d="M553 450 L190 565 L655 503 L915 568 L553 450 Z"/>
          <path pathLength="1" d="M553 450 L655 503"/>
          <path pathLength="1" class="fino" d="${hiladas()}"/>
          <path pathLength="1" d="M190 565 L205 590 L655 532 L905 588 L915 568"/>
          <path pathLength="1" class="fino" d="M197 577 L655 518 L910 578"/>
        </g>
        <g class="pa-fase">
          <path pathLength="1" d="M205 590 L205 928 M655 532 L655 797 M905 588 L898 822"/>
          <path pathLength="1" d="M205 595 L118 728 L124 922 L205 928"/>
          <path pathLength="1" d="M655 797 L898 822"/>
          <path pathLength="1" class="fino" d="M683 516 L684 528 Q684 548 690 552"/>
        </g>
        <g class="pa-fase">
          <path pathLength="1" d="M458 812 L458 605 L555 603 L555 810"/>
          <path pathLength="1" d="M498 803 L498 614 L555 614 M545 614 L545 803"/>
          <path pathLength="1" d="M498 665 L556 665 M498 708 L556 708 M498 712 L556 712 M498 755 L556 755"/>
          <path pathLength="1" class="fino" d="M505 621 L539 621 L539 659 L505 659 Z M505 671 L539 671 L539 703 L505 703 Z M505 718 L539 718 L539 749 L505 749 Z M505 761 L539 761 L539 797 L505 797 Z"/>
          <path pathLength="1" d="M752 790 L752 614 L808 620 L806 796 Z"/>
          <path pathLength="1" d="M758 616 L758 789 M793 618 L792 791"/>
          <path pathLength="1" class="fino" d="M758 664 L793 665 M758 707 L793 708 M758 746 L793 747"/>
          <path pathLength="1" d="M677 601 L703 603 L704 645 L679 642 Z"/>
          <path pathLength="1" class="fino" d="M686 656 L704 657 L704 693 L686 692 Z M424 666 L440 666 L440 685 L424 685 Z"/>
          <path pathLength="1" d="M452 812 L562 809 M746 792 L824 799"/>
          <path pathLength="1" d="M458 845 L560 843 M458 878 L560 876 M458 911 L560 909"/>
          <path pathLength="1" class="fino" d="M197 915 L197 755 L218 756 L218 914 M330 930 L330 831 L396 831 L396 930"/>
        </g>
        <g class="pa-fase">
          <path pathLength="1" d="M560 940 L560 782 L640 776 L1200 864"/>
          <path pathLength="1" class="fino piedra" d="${piedras()}"/>
          <path pathLength="1" d="M166 512 L166 520 M156 528 L159 520 L173 520 L176 528 M141 538 L156 528 L176 528 L191 538 Z"/>
          <path pathLength="1" d="M148 543 L188 543 L180 580 L155 580 Z M155 580 L158 587 L177 587 L180 580 M167 587 L167 600"/>
          <path pathLength="1" class="fino" d="M161 543 L163 580 M175 543 L172 580"/>
          <path pathLength="1" d="M160 600 L205 606 M205 613 C193 618 181 614 179 606 C178 599 187 598 189 604"/>
          <path pathLength="1" class="fino" d="M892 572 L960 560 L1040 548 L1120 532 L1200 514"/>
          <path pathLength="1" class="fino" d="M0 935 L205 928 M560 940 L470 955"/>
        </g>
        <g class="pa-remate"><circle cx="553" cy="433" r="7"/><path d="M550 440 L556 440 L557 451 L549 451 Z"/></g>
        <g class="pa-rotulos">${rotulos}</g>
      </g>
      <image class="pa-frente" href="${ruta('img/casa-frente-1200.webp')}" x="0" y="0" width="1200" height="1000"/>
      <g class="pa-luces">
        <ellipse cx="168" cy="562" rx="46" ry="46" fill="url(#pa-halo)"/>
        <path class="pa-luz-ventana" d="M758 618 L803 623 L803 792 L758 787 Z"/>
        <ellipse cx="779" cy="705" rx="80" ry="120" fill="url(#pa-halo)" opacity=".55"/>
      </g>
      <g class="pa-chevron" fill="none" stroke-width="16" stroke-linejoin="miter" stroke-miterlimit="10"></g>
      <g class="pa-importa" aria-hidden="true">${importa}</g>
    </svg>
    <div class="pa-cartela" aria-hidden="true">
      <b>Casa La Cantina</b>
      <span>Vilarmayor, Grandas de Salime</span>
      <span class="pa-cartela-pie"><i>1890</i><span>Calcado de su foto</span></span>
    </div>
    <div class="pa-velo" aria-hidden="true"></div>
    <div class="pa-texto">
      <h1 id="pa-titulo" class="pa-solo-lector">Casa La Cantina</h1>
      <p class="pa-lugar">Vilarmayor, Grandas de Salime (Asturias)</p>
      <p class="pa-entrada">Una casa de aldea de 1890, entera para cinco, con perro y el valle delante.</p>
      <div class="pa-botones">
        <a class="boton" href="#reservar">Ver fechas</a>
        <a class="boton linea" href="#casa">La casa</a>
      </div>
    </div>
    <div class="pa-hora">
      <p class="pa-luz-ahora"></p>
      <label class="pa-hora-mando"><span class="pa-solo-lector">Ver la casa a otra hora de hoy</span>
        <input type="range" min="0" max="1439" step="1" value="720"></label>
      <p class="pa-otra" hidden><span></span> <button type="button" class="pa-volver">Volver a ahora</button></p>
    </div>
  </div>`;
}

/* ---------- la luz: de día a la tarde y a la noche, sin saltos ---------- */
const LUZ = {
  dia:   { fb: 1,   fs: 1,    rb: 1,   rs: 1,   rsep: 0,   rh: 0,  cal: 0,   noc: 0 },
  tarde: { fb: .86, fs: 1.12, rb: .8,  rs: 1.1, rsep: .18, rh: 0,  cal: .28, noc: 0 },
  noche: { fb: .22, fs: .5,   rb: .26, rs: .5,  rsep: 0,   rh: 12, cal: 0,   noc: .55 },
};
function luzDe(alt) {
  const k1 = lineal(8, 1, alt), k2 = lineal(1, -7, alt);
  const o = {};
  for (const c of Object.keys(LUZ.dia)) o[c] = mezcla(mezcla(LUZ.dia[c], LUZ.tarde[c], k1), LUZ.noche[c], k2);
  o.noche = k2;
  return o;
}
const nombreLuz = (alt, min) => (alt > 6 ? 'de día' : alt > -4 ? (min < 13 * 60 ? 'amanece' : 'atardece') : 'de noche');
const claseLuz = (alt) => (alt > 6 ? 'dia' : alt > -4 ? 'tarde' : 'noche');

/* ================================================================== */
export function montar(seccion) {
  const r = registro();
  actual = r;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const busca = new URLSearchParams(location.search);
  const revision = busca.has('revision');
  const vista = { ancho: innerWidth, alto: innerHeight };

  // su CSS, si Web no lo ha enlazado ya
  let hoja = document.querySelector('link[href$="css/portada-a.css"]');
  let hojaPropia = null;
  if (!hoja) {
    hojaPropia = hoja = document.createElement('link');
    hoja.rel = 'stylesheet'; hoja.href = ruta('css/portada-a.css'); hoja.dataset.portada = 'a';
    document.head.appendChild(hoja);
  }
  const hojaLista = hoja.sheet ? Promise.resolve() : new Promise((ok) => { r.on(hoja, 'load', ok); r.on(hoja, 'error', ok); });

  const antes = { etiqueta: seccion.getAttribute('aria-labelledby'), rotulo: seccion.getAttribute('aria-label') };
  seccion.classList.add('portada-a');
  if (quieto) seccion.classList.add('pa-quieto');
  seccion.setAttribute('aria-labelledby', 'pa-titulo');
  seccion.removeAttribute('aria-label');
  seccion.style.setProperty('--alto-portada', vista.alto + 'px');
  seccion.insertAdjacentHTML('beforeend', plantilla());
  const raiz = seccion.lastElementChild;
  raiz.style.visibility = 'hidden';
  const $ = (s) => raiz.querySelector(s);
  const svg = $('.pa-svg');
  const fondo = $('.pa-fondo'), frente = $('.pa-frente'), nombre = $('.pa-nombre');
  const casa = $('.pa-nombre-casa'), cantina = $('.pa-nombre-cantina');
  const dibujo = $('.pa-dibujo'), remate = $('.pa-remate'), rotulos = $('.pa-rotulos');
  const fases = [...dibujo.querySelectorAll('.pa-fase')].map((g) => [...g.querySelectorAll('path')]);
  const chevron = $('.pa-chevron'), luces = $('.pa-luces'), estrellas = $('.pa-estrellas');
  const tinteCalido = $('.pa-tinte-calido'), tinteNoche = $('.pa-tinte-noche');
  const sol = $('.pa-sol');
  const texto = $('.pa-texto'), velo = $('.pa-velo'), cartela = $('.pa-cartela');
  const hora = $('.pa-hora'), luzAhora = $('.pa-luz-ahora'), mando = $('.pa-hora-mando input');
  const otra = $('.pa-otra'), otraTexto = otra.querySelector('span'), volver = $('.pa-volver');
  const importa = Object.fromEntries([...raiz.querySelectorAll('[data-importa]')].map((e) => [e.dataset.importa, e]));

  /* ---------- la hora: la de ahora, o la que se fuerce ---------- */
  const hoy = new Date();
  const minAhora = () => minutosMadrid(new Date());
  const enMin = (min) => new Date(Date.now() + (min - minAhora()) * 60000);
  const altEn = (min) => alturaSol(enMin(min));
  // el sol de hoy, cada 10 minutos: para el recorrido del sol en el cielo
  const curva = Array.from({ length: 145 }, (_, i) => altEn(i * 10));
  const altMax = Math.max(...curva);
  const mediodia = curva.indexOf(altMax) * 10;
  const forzada = busca.get('luz');
  let minVista = minAhora();
  if (forzada === 'dia') minVista = mediodia;
  else if (forzada === 'tarde') { let m = mediodia; while (m < 1439 && altEn(m) > 1.5) m += 2; minVista = m; }
  else if (forzada === 'noche') minVista = 23 * 60;
  const forzadaValida = ['dia', 'tarde', 'noche'].includes(forzada);
  const altIni = altEn(minVista);
  seccion.classList.add('pa-' + claseLuz(altIni));   // color del plano antes de la foto

  // estrellas fijas (siempre las mismas): solo en el cielo, la casa y el monte las tapan
  {
    let s = 11;
    const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', (azar() * 1200).toFixed(1));
      c.setAttribute('cy', (azar() * 600).toFixed(1));
      c.setAttribute('r', (0.6 + azar() * 1.5).toFixed(2));
      c.setAttribute('opacity', (0.35 + azar() * 0.6).toFixed(2));
      estrellas.appendChild(c);
    }
  }

  /* ---------- el chevrón: tres bandas que bajan juntas y luego se recogen hacia el pico ---------- */
  const bandas = [{ c: 'b1', dy: -50 }, { c: 'b2', dy: -31 }, { c: 'b3', dy: -12 }].map((b) => {
    const p = document.createElementNS(NS, 'path');
    const y0 = PICO.y + b.dy, xi = -500, xd = 1700;
    const yi = y0 + (PICO.x - xi) * PEND_IZQ, yd = y0 + (xd - PICO.x) * PEND_DER;
    p.setAttribute('d', `M${xi} ${yi.toFixed(1)} L${PICO.x} ${y0} L${xd} ${yd.toFixed(1)}`);
    p.setAttribute('class', b.c);
    chevron.appendChild(p);
    const izq = Math.hypot(PICO.x - xi, y0 - yi);
    return { p, izq, total: izq + Math.hypot(xd - PICO.x, yd - y0) };
  });
  function recoge(k) {
    // k = 1 entera, 0 nada: se ve el tramo simétrico alrededor del pico
    bandas.forEach((b) => {
      const medio = b.izq * k;
      b.p.style.strokeDasharray = `${(2 * medio).toFixed(1)} ${b.total * 2}`;
      b.p.style.strokeDashoffset = (-(b.izq - medio)).toFixed(1);
    });
  }

  /* ---------- encuadre: la casa siempre entera de alto, el nombre con sitio encima ---------- */
  let vb = { x: 0, y: 280, w: 1200, h: 600 }, altoEscena = 0, vertical = false, u = 1;
  function encuadra() {
    const W = vista.ancho, H = vista.alto;
    vertical = W / H <= 1;
    altoEscena = vertical ? Math.round(Math.min(H * 0.64, W / 0.68)) : H;
    seccion.style.setProperty('--alto-portada', H + 'px');
    seccion.style.setProperty('--alto-escena', altoEscena + 'px');
    seccion.classList.toggle('pa-vertical', vertical);
    const a = W / altoEscena;
    const w = Math.min(1200, 1000 * a), h = w / a;
    const x = Math.min(Math.max(PICO.x - w / 2, 0), 1200 - w);
    const y = a >= 1.2 ? Math.min(Math.max(SUELO - h, 0), 1000 - h) : 1000 - h;
    vb = { x, y, w, h };
    u = w / W;                                  // unidades del dibujo por px de pantalla
    svg.setAttribute('viewBox', `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
    colocaNombre();
    colocaRotulos();
    colocaTexto();
    colocaSol();
  }
  function colocaNombre() {
    // en vertical, «CASA LA» / «CANTINA»: dos renglones más grandes, hay cielo de sobra encima
    casa.textContent = vertical ? casa.dataset.alto : casa.dataset.ancho;
    cantina.textContent = vertical ? cantina.dataset.alto : cantina.dataset.ancho;
    // ancho: el 88 % de lo que se ve; alto: que «CASA» no se meta bajo la cabecera (≈ 76 px)
    const cabecera = 78 * u;
    cantina.style.fontSize = '100px';
    const largo100 = cantina.getComputedTextLength() || 760;
    let fs = (vb.w * 0.88) / largo100 * 100;
    const base = PICO.y + 26;                   // la base de las letras entra un poco en el tejado
    fs = Math.min(fs, (base - vb.y - cabecera) / 1.16);
    cantina.style.fontSize = fs.toFixed(1) + 'px';
    cantina.setAttribute('x', PICO.x); cantina.setAttribute('y', base.toFixed(1));
    const fsCasa = Math.max(fs * 0.27, 14 * u);
    casa.style.fontSize = fsCasa.toFixed(1) + 'px';
    casa.setAttribute('x', (PICO.x + fsCasa * 0.21).toFixed(1)); // el espaciado de .42em descentra
    casa.setAttribute('y', (base - fs * 0.74 - fs * 0.2).toFixed(1));
  }
  function colocaRotulos() {
    // letra de 11,5 px en pantalla sea cual sea la escala; fuera el que no quepa entero
    rotulos.style.fontSize = (11.5 * u).toFixed(2) + 'px';
    rotulos.style.strokeWidth = (1 * u).toFixed(2);
    rotulos.querySelectorAll('.pa-rotulo').forEach((g) => {
      g.style.display = '';
      const b = g.getBBox();
      const dentro = b.x >= vb.x + 6 * u && b.x + b.width <= vb.x + vb.w - 6 * u && b.y >= vb.y + 70 * u && b.y + b.height <= vb.y + vb.h - 6 * u;
      if (!dentro) g.style.display = 'none';
    });
  }
  // dónde va el texto: donde no tape la puerta, la ventana, las placas, la farola ni el remate (medido)
  function colocaTexto() {
    const W = vista.ancho, H = vista.alto;
    for (const p of ['left', 'right', 'top', 'bottom', 'width']) { texto.style[p] = ''; hora.style[p] = ''; cartela.style[p] = ''; }
    velo.style.cssText = '';
    if (vertical) {
      seccion.dataset.textoLado = 'debajo';
      return;
    }
    const caja = raiz.getBoundingClientRect();
    const zonas = Object.values(importa).map((e) => {
      const b = e.getBoundingClientRect();
      return { x1: b.left - caja.left - 12, y1: b.top - caja.top - 12, x2: b.right - caja.left + 12, y2: b.bottom - caja.top + 12 };
    });
    const m = Math.min(72, Math.max(17.6, W * 0.05));
    const mb = Math.min(54, Math.max(22, H * 0.06)) + (revision ? 56 : 0);
    const puerta = importa.puerta.getBoundingClientRect().left - caja.left;
    const der = importa.ventana.getBoundingClientRect().right - caja.left;
    const candidatos = [
      { lado: 'izquierda', left: m, w: Math.min(432, puerta - 40 - m) },
      { lado: 'derecha', right: m, w: Math.min(432, W - der - 40 - m) },
      { lado: 'derecha', right: m, w: Math.min(432, W * 0.4) },   // la del boceto, si no hay otra
    ];
    const tapa = (t) => zonas.reduce((s, z) => s + Math.max(0, Math.min(t.x2, z.x2) - Math.max(t.x1, z.x1)) * Math.max(0, Math.min(t.y2, z.y2) - Math.max(t.y1, z.y1)), 0);
    let mejor = null;
    for (const c of candidatos) {
      if (c.w < 260) continue;
      texto.style.width = c.w + 'px';
      const alto = texto.offsetHeight;
      const t = { x1: c.left ?? W - c.right - c.w, y1: H - mb - alto, x2: (c.left ?? W - c.right - c.w) + c.w, y2: H - mb };
      if (t.y1 < 84) continue;                  // que no se meta bajo la cabecera
      const area = tapa(t);
      if (!mejor || area < mejor.area) mejor = { ...c, t, area };
      if (area === 0) break;
    }
    if (!mejor) mejor = { lado: 'derecha', right: m, w: Math.min(432, W * 0.4), t: null, area: -1 };
    texto.style.width = mejor.w + 'px';
    texto.style.bottom = mb + 'px';
    if (mejor.lado === 'izquierda') { texto.style.left = mejor.left + 'px'; texto.style.right = 'auto'; }
    else { texto.style.right = mejor.right + 'px'; texto.style.left = 'auto'; }
    seccion.dataset.textoLado = mejor.lado;
    seccion.dataset.textoTapa = String(Math.round(mejor.area));
    // el velo: solo detrás del texto (no apaga la casa)
    const t = mejor.t || { x1: W - m - mejor.w, y1: H - mb - texto.offsetHeight, x2: W - m, y2: H - mb };
    Object.assign(velo.style, { left: (t.x1 - 14) + 'px', top: (t.y1 - 14) + 'px', width: (t.x2 - t.x1 + 28) + 'px', height: (t.y2 - t.y1 + 28) + 'px' });
    // la hora: en la otra esquina de abajo, sin pisar la ventana; si no cabe, encima del texto (medido)
    const mh = Math.min(54, Math.max(22, H * 0.06));
    const altoTexto = t.y2 - t.y1;
    const ventanaDer = importa.ventana.getBoundingClientRect().right - caja.left;
    const anchoHora = mejor.lado === 'izquierda' ? Math.min(336, W - m - ventanaDer - 16) : Math.min(336, (importa.farola.getBoundingClientRect().left - caja.left) - m - 16);
    hora.style.width = '';
    if (anchoHora >= 250) {
      hora.style.width = anchoHora + 'px';
      hora.style.bottom = mh + 'px';
      if (mejor.lado === 'izquierda') { hora.style.right = m + 'px'; hora.style.left = 'auto'; }
      else { hora.style.left = m + 'px'; hora.style.right = 'auto'; }
      seccion.dataset.horaLado = 'esquina';
    } else {
      hora.style.width = Math.min(336, mejor.w) + 'px';
      hora.style.bottom = (mb + altoTexto + 18) + 'px';
      if (mejor.lado === 'izquierda') { hora.style.left = mejor.left + 'px'; hora.style.right = 'auto'; }
      else { hora.style.right = mejor.right + 'px'; hora.style.left = 'auto'; }
      seccion.dataset.horaLado = 'encima';
    }
    // la cartela del plano, arriba a la derecha (bajo la cabecera), donde no hay rótulos
    cartela.style.right = m + 'px'; cartela.style.left = 'auto'; cartela.style.top = '96px'; cartela.style.bottom = 'auto';
  }

  /* ---------- la luz que se ve (la de ahora, o la de la hora que elijas) ---------- */
  let obraLista = quieto;
  function colocaSol() {
    const alt = altEn(minVista);
    const horizonte = 600, techo = vb.y + vb.h * 0.2;
    const x = vb.x + vb.w * (minVista / 1440 * 1.2 - 0.1);
    const y = horizonte - (alt / Math.max(altMax, 5)) * (horizonte - techo);
    sol.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(u * 1.3).toFixed(3)})`);
  }
  let finObra = 0, luzVista = luzDe(0);
  function opacidadesLuz() {
    estrellas.style.opacity = (luzVista.noche * (obraLista ? 1 : finObra)).toFixed(3);
    luces.style.opacity = (luzVista.noche * (obraLista ? 1 : lucesObra)).toFixed(3);
    sol.style.opacity = ((obraLista ? 1 : finObra) * lineal(-4, 1, altEn(minVista))).toFixed(3);
  }
  function aplicaLuz() {
    const alt = altEn(minVista);
    const l = luzVista = luzDe(alt);
    fondo.style.filter = `brightness(${l.fb.toFixed(3)}) saturate(${l.fs.toFixed(3)})`;
    frente.style.filter = `brightness(${l.rb.toFixed(3)}) saturate(${l.rs.toFixed(3)}) sepia(${l.rsep.toFixed(3)}) hue-rotate(${l.rh.toFixed(1)}deg)`;
    tinteCalido.style.opacity = l.cal.toFixed(3);
    tinteNoche.style.opacity = l.noc.toFixed(3);
    colocaSol();
    opacidadesLuz();
    // los rótulos: la de ahora siempre; la que se ve, si no es la de ahora
    const ahora = minAhora();
    const altAhora = alturaSol(new Date());
    luzAhora.textContent = vertical ? `Luz de ahora: ${nombreLuz(altAhora, ahora)}` : `Luz de ahora en Vilarmayor: ${nombreLuz(altAhora, ahora)}`;
    const distinta = Math.abs(minVista - ahora) > 8;
    otra.hidden = !distinta;
    if (distinta) otraTexto.textContent = vertical
      ? `A las ${hhmm(minVista)}: ${nombreLuz(alt, minVista)}.`
      : `La ves a las ${hhmm(minVista)}: ${nombreLuz(alt, minVista)}${forzadaValida && minVista === minForzada ? ' (forzada para mirarla)' : ''}.`;
    volver.textContent = vertical ? 'Volver' : 'Volver a ahora';
    mando.value = String(Math.round(minVista) % 1440);
    mando.setAttribute('aria-valuetext', `${hhmm(minVista)}, ${nombreLuz(alt, minVista)}`);
    seccion.dataset.luz = claseLuz(alt);
  }
  const minForzada = minVista;
  let luzPedida = 0;
  const pideLuz = () => { if (!luzPedida) luzPedida = r.raf(() => { luzPedida = 0; aplicaLuz(); }); };
  let siguiendo = !forzadaValida;       // si nadie toca la hora, la luz se pone al día cada minuto
  const ponHora = (min, aMano = true) => { if (aMano) siguiendo = false; minVista = ((min % 1440) + 1440) % 1440; pideLuz(); };

  /* ---------- la obra ---------- */
  let t0 = 0, hecha = quieto, nombreSube = quieto ? 1 : 0, lucesObra = quieto ? 1 : 0;
  const tramos = [[600, 1250], [1050, 1750], [1500, 2200], [1800, 2450]];
  function obraEn(t) {
    const S = (a, b) => salida(lineal(a, b, t));
    // 1. el chevrón baja
    chevron.setAttribute('transform', `translate(0 ${(-760 * (1 - S(0, 820))).toFixed(1)})`);
    // 2. el plano se traza por fases: tejado, paredes, huecos, lo de delante
    fases.forEach((paths, f) => {
      const [a, b] = tramos[f], n = paths.length;
      paths.forEach((path, i) => {
        const ini = a + (b - a) * 0.5 * (i / Math.max(1, n - 1));
        path.style.strokeDashoffset = (1 - S(ini, ini + (b - a) * 0.5)).toFixed(4);
      });
    });
    remate.style.opacity = lineal(1050, 1150, t);
    remate.setAttribute('transform', `translate(0 ${(-70 * (1 - S(1050, 1500))).toFixed(1)})`);
    // los rótulos y la cartela, cuando ya está todo trazado; se van con el dibujo
    const rot = S(1900, 2350) * (1 - S(2700, 3050));
    rotulos.style.opacity = rot.toFixed(3);
    cartela.style.opacity = rot.toFixed(3);
    // 3. el dibujo se hace foto (tras un rato para leer el plano)
    const foto = S(2700, 3600);
    fondo.style.opacity = foto; frente.style.opacity = foto;
    dibujo.style.opacity = 1 - S(2850, 3600);
    // 4. el chevrón se recoge hacia el pico
    recoge(1 - S(2750, 3450));
    // 5. el nombre sube por detrás del tejado; de noche se encienden la ventana y la farola
    nombreSube = S(3300, 4300);
    lucesObra = S(3400, 4200);
    finObra = S(3700, 4500);
    texto.style.opacity = finObra; texto.style.transform = `translateY(${(14 * (1 - finObra)).toFixed(1)}px)`;
    velo.style.opacity = finObra; hora.style.opacity = finObra;
    opacidadesLuz();
    return t >= 4500;
  }

  /* ---------- al bajar ---------- */
  function progreso() {
    const b = seccion.getBoundingClientRect();
    const recorrido = seccion.offsetHeight - vista.alto;
    return recorrido > 0 ? Math.min(1, Math.max(0, -b.top / recorrido)) : 0;
  }
  let ultimoP = -1;
  function pinta() {
    const p = quieto ? 0 : progreso();
    if (hecha && Math.abs(p - ultimoP) < 0.0003) return;
    ultimoP = p;
    const s = 1 + 0.1 * suave(0, 1, p);
    frente.setAttribute('transform', `translate(553 1000) scale(${s.toFixed(4)}) translate(-553 -1000)`);
    const sf = 1 + 0.03 * suave(0, 1, p);
    fondo.setAttribute('transform', `translate(553 1000) scale(${sf.toFixed(4)}) translate(-553 -1000)`);
    // el nombre: sube desde detrás del tejado (obra) y vuelve a meterse al bajar
    const baja = 110 * (1 - nombreSube) + 150 * suave(0.05, 0.75, p);
    nombre.setAttribute('transform', `translate(0 ${baja.toFixed(1)})`);
    nombre.style.opacity = Math.min(1, nombreSube * 3) * (1 - suave(0.12, 0.55, p));
    if (hecha && !vertical) {
      const fuera = 1 - suave(0.02, 0.4, p);
      texto.style.opacity = fuera; hora.style.opacity = fuera; velo.style.opacity = fuera;
      texto.style.visibility = hora.style.visibility = fuera < 0.02 ? 'hidden' : 'visible';
    } else if (hecha) {
      texto.style.visibility = hora.style.visibility = 'visible';
    }
  }
  let pedido = 0;
  const pide = () => { if (!pedido) pedido = r.raf(() => { pedido = 0; pinta(); }); };
  function vuelta(t) {
    if (!hecha) {
      hecha = obraEn(t - t0);
      if (hecha) termina();
    }
    pinta();
    if (!hecha) r.raf(vuelta);
  }
  function termina() {
    obraLista = true;
    texto.style.opacity = 1; texto.style.transform = 'none';
    velo.style.opacity = 1; hora.style.opacity = 1;
    aplicaLuz();
    seccion.dataset.portadaLista = 'a';
    window.dispatchEvent(new CustomEvent('cantina:portada', { detail: { portada: 'a', estado: 'lista' } }));
  }

  /* ---------- el gesto: arrastrar de lado mueve el sol a lo largo del día ---------- */
  let arrastre = null, inercia = 0, ultimoGesto = 0;
  const MIN_POR_PX = () => (16 * 60) / Math.max(320, vista.ancho);   // la escena entera = 16 horas
  function alPulsar(ev) {
    if (!hecha || ev.button > 0) return;
    arrastre = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, min0: minVista, cogido: false, v: 0, tx: ev.clientX, tt: ev.timeStamp };
    inercia = 0;
  }
  function alMover(ev) {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const dx = ev.clientX - arrastre.x, dy = ev.clientY - arrastre.y;
    if (!arrastre.cogido) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { arrastre = null; return; }   // es scroll
      if (Math.abs(dx) < 8) return;
      arrastre.cogido = true;
      try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* el puntero ya no está */ }
      seccion.classList.add('pa-arrastrando');
    }
    ev.preventDefault();
    const dt = Math.max(1, ev.timeStamp - arrastre.tt);
    arrastre.v = mezcla(arrastre.v, (ev.clientX - arrastre.tx) / dt, 0.5);
    arrastre.tx = ev.clientX; arrastre.tt = ev.timeStamp;
    ponHora(arrastre.min0 + dx * MIN_POR_PX());
    ultimoGesto = ev.timeStamp;
  }
  function alSoltar(ev) {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const { cogido, v } = arrastre;
    arrastre = null;
    seccion.classList.remove('pa-arrastrando');
    if (!cogido || quieto || ev.timeStamp - ultimoGesto > 80) return;
    // inercia: sigue un poco y se frena
    inercia = Math.max(-0.5, Math.min(0.5, v * MIN_POR_PX()));   // minutos por ms (como mucho ~1 h de deslizamiento)
    let antes = performance.now();
    const sigue = (t) => {
      const dt = Math.min(48, t - antes); antes = t;
      if (Math.abs(inercia) < 0.004 || arrastre) { inercia = 0; return; }
      ponHora(minVista + inercia * dt);
      inercia *= Math.pow(0.88, dt / 16);
      r.raf(sigue);
    };
    r.raf(sigue);
  }

  /* ---------- arranque ---------- */
  function alCambiarVista() {
    // la barra del navegador del móvil cambia solo el alto y poco: no se rehace nada
    if (innerWidth === vista.ancho && Math.abs(innerHeight - vista.alto) < 160) return;
    vista.ancho = innerWidth; vista.alto = innerHeight;
    encuadra(); ultimoP = -1; pinta(); aplicaLuz();
  }
  function empieza() {
    if (!r.vivo) return;
    raiz.style.visibility = '';
    encuadra();
    window.dispatchEvent(new CustomEvent('cantina:cabecera', { detail: { tono: 'clara' } }));
    r.on(window, 'resize', alCambiarVista);
    r.on(window, 'scroll', pide, { passive: true });
    r.on(svg, 'pointerdown', alPulsar);
    r.on(svg, 'pointermove', alMover);
    r.on(svg, 'pointerup', alSoltar);
    r.on(svg, 'pointercancel', alSoltar);
    r.on(mando, 'input', () => { inercia = 0; ponHora(Number(mando.value)); });
    r.on(volver, 'click', () => { inercia = 0; ponHora(minAhora(), false); siguiendo = true; mando.focus(); });
    // la luz de ahora cambia sola: cada minuto se pone al día (y el rótulo de la de ahora, siempre)
    const alMinuto = () => { if (siguiendo) minVista = minAhora(); aplicaLuz(); r.espera(alMinuto, 60000); };
    r.espera(alMinuto, 60000);
    if (quieto) {
      nombre.setAttribute('transform', 'translate(0 0)');
      nombre.style.opacity = 1;
      aplicaLuz();
      termina();
      return;
    }
    obraEn(0);
    t0 = performance.now();
    r.raf((t) => { t0 = t; vuelta(t); });
  }
  // empieza con su CSS, la letra y la foto listas (si tardan, a los 2,5 s de todas formas)
  const foto = new Image(); foto.src = ruta('img/casa-fondo-1200.webp');
  Promise.race([
    Promise.all([hojaLista, document.fonts.ready, foto.decode().catch(() => {})]),
    new Promise((ok) => r.espera(ok, 2500)),
  ]).then(empieza);

  /* ---------- desmontar: no queda nada ---------- */
  return function desmontar() {
    r.liberar();
    raiz.remove();
    seccion.classList.remove('portada-a', 'pa-quieto', 'pa-vertical', 'pa-arrastrando', 'pa-dia', 'pa-tarde', 'pa-noche');
    for (const v of ['--alto-portada', '--alto-escena']) seccion.style.removeProperty(v);
    delete seccion.dataset.textoLado; delete seccion.dataset.textoTapa; delete seccion.dataset.horaLado; delete seccion.dataset.luz; delete seccion.dataset.portadaLista;
    if (antes.etiqueta) seccion.setAttribute('aria-labelledby', antes.etiqueta); else seccion.removeAttribute('aria-labelledby');
    if (antes.rotulo) seccion.setAttribute('aria-label', antes.rotulo);
    if (hojaPropia) hojaPropia.remove();
    if (actual === r) actual = null;
  };
}
