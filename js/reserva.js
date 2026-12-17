/* ------------------------------------------------------------------
   Casa La Cantina · reserva.js (agente Web)
   Motor de reservas SIMULADO, para enseñar cómo sería uno propio en su web.
   Hoy se reserva por teléfono, WhatsApp o Airbnb; aquí no se lee nada de
   Airbnb (decisión de Álvaro: solo simulador).
   Una casa entera. Las noches ocupadas son de ejemplo y deterministas por
   año. No hay servidor: no se envía ni se guarda nada, ni se piden datos
   personales.
   Precio: el orientativo oficial (Turismo Asturias), de 65 a 75 € la noche;
   aquí 65 € en temporada baja y 75 € en alta (1/6-30/9, Semana Santa y
   puentes). Qué noches son de puente, el mínimo de noches y el tope de
   personas son SUPUESTOS, dichos en la página. El perro no paga (Turismo
   Asturias: sin suplemento, hasta 3).
   Al final: WhatsApp a José María con un mensaje ya escrito (fechas,
   personas, perro) y, aparte, su ficha de Airbnb con check_in, check_out,
   adults y pets (los nombres de sus enlaces de ficha, los mismos que en
   La Casona del Xerrón).
   ------------------------------------------------------------------ */
const raiz = document.getElementById('motor');
if (raiz) iniciar();

function iniciar() {
  const C = window.CANTINA_CONFIG || {};
  const S = C.simulacion || {};
  const BAJA = S.baja || 65, ALTA = S.alta || 75, MIN = S.minNoches || 2, MAXP = S.maxPersonas || 5, MAXPERROS = S.maxPerros || 3, MESES = 12;
  const AIRBNB = C.airbnb || 'https://www.airbnb.es/rooms/7816149';
  const WA = C.whatsapp || '34629407134';
  const NOMBRE = C.anfitrion || 'José María';

  /* ---------- fechas como claves 'aaaa-mm-dd' ---------- */
  const dos = n => String(n).padStart(2, '0');
  const clave = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const fecha = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const suma = (k, n) => { const d = fecha(k); d.setDate(d.getDate() + n); return clave(d); };
  const noches = (a, b) => Math.round((fecha(b) - fecha(a)) / 864e5);
  const HOY = clave(new Date());
  const fLarga = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const fCorta = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  const fMensaje = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' });
  const fMes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
  const eur = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';

  function pascua(y) {   // domingo de Pascua (algoritmo de Meeus)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return clave(new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
  }

  /* ---------- temporada alta: 1/6-30/9, Semana Santa y puentes (qué noches son de puente: SUPUESTO) ---------- */
  const alta = new Set();
  {
    const y0 = +HOY.slice(0, 4);
    const marcar = (k, c) => { for (let i = 0; i < c; i++) alta.add(suma(k, i)); };
    for (const y of [y0, y0 + 1]) {
      marcar(`${y}-06-01`, noches(`${y}-06-01`, `${y}-10-01`));     // noches del 1/6 al 30/9
      marcar(suma(pascua(y), -4), 4);                                // de miércoles a sábado santo
      // festivos nacionales y de Asturias fuera del verano: la noche de antes y, si caen junto al fin de semana, el puente
      for (const md of ['01-01', '01-06', '05-01', '10-12', '11-01', '12-06', '12-08', '12-25']) {
        const k = `${y}-${md}`, dia = fecha(k).getDay();
        if (dia === 1) marcar(suma(k, -3), 3);          // lunes: viernes, sábado y domingo
        else if (dia === 2) marcar(suma(k, -4), 4);     // martes: de viernes a lunes
        else if (dia === 4) marcar(suma(k, -1), 4);     // jueves: de miércoles a sábado
        else if (dia === 5) marcar(suma(k, -1), 3);     // viernes: de jueves a sábado
        else marcar(suma(k, -1), 1);
      }
    }
  }
  const esAlta = k => alta.has(k);
  const precio = k => (esAlta(k) ? ALTA : BAJA);

  /* ---------- noches ocupadas DE EJEMPLO (deterministas por año) ---------- */
  function azar(s) { return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ocupadas = new Set();
  {
    const y0 = +HOY.slice(0, 4);
    for (const y of [y0, y0 + 1]) {
      const r = azar(y * 2654435761 + 17);
      const tomar = (k, c) => { for (let i = 0; i < c; i++) ocupadas.add(suma(k, i)); };
      for (let k = `${y}-01-01`; k <= `${y}-12-31`; k = suma(k, 1)) {
        const dia = fecha(k).getDay(), mes = +k.slice(5, 7);
        const peregrinos = mes >= 4 && mes <= 10;               // temporada del Camino: más entre semana
        if (dia === 5 && r() < (peregrinos ? .45 : .3)) tomar(k, 2);
        if (dia === 1 && r() < (peregrinos ? .12 : .04)) tomar(k, 2 + Math.floor(r() * 3));
      }
      tomar(suma(pascua(y), -3), 3);                                 // Semana Santa
      let k = `${y}-07-06`;                                          // verano casi lleno
      while (k < `${y}-09-01`) { const c = 3 + Math.floor(r() * 5); tomar(k, c); k = suma(k, c + (r() < .35 ? 1 + Math.floor(r() * 2) : 0)); }
      tomar(`${y}-12-05`, 3);                                        // puente de diciembre
      tomar(`${y}-12-30`, 3);                                        // fin de año
    }
  }
  const libre = k => !ocupadas.has(k);
  const tramoLibre = (a, b) => { for (let k = a; k < b; k = suma(k, 1)) if (!libre(k)) return false; return true; };

  /* ---------- personas y perros ---------- */
  const selP = document.getElementById('motor-personas'), selD = document.getElementById('motor-perros');
  const opciones = (sel, desde, hasta, elegido, texto) => { sel.innerHTML = ''; for (let i = desde; i <= hasta; i++) sel.add(new Option(texto(i), String(i), false, i === elegido)); };
  opciones(selP, 1, MAXP, 2, i => `${i} ${i === 1 ? 'persona' : 'personas'}`);
  opciones(selD, 0, MAXPERROS, 0, i => (i ? `${i} ${i === 1 ? 'perro' : 'perros'}` : 'Sin perro'));

  /* ---------- estado ---------- */
  let mes = new Date(); mes.setDate(1);
  const mes0 = new Date(mes), mesTope = new Date(mes); mesTope.setMonth(mesTope.getMonth() + MESES - 1);
  let entrada = null, salida = null, foco = null;
  const cal = document.getElementById('motor-cal'), resumen = document.getElementById('motor-resumen');
  const wa = document.getElementById('motor-whatsapp'), airbnb = document.getElementById('motor-airbnb');
  const verDos = () => cal.clientWidth >= 600;

  function pintar() {
    const nMeses = verDos() ? 2 : 1;
    const bloques = [];
    for (let m = 0; m < nMeses; m++) {
      const d = new Date(mes); d.setMonth(d.getMonth() + m);
      bloques.push(mesHTML(d, m === 0, m === nMeses - 1));
    }
    cal.innerHTML = `<div class="cal-meses" style="grid-template-columns:repeat(${nMeses},minmax(0,1fr))">${bloques.join('')}</div>
      <p class="cal-leyenda"><span>Tachado: ocupado (ejemplo)</span><span class="alta">Raya celeste: temporada alta</span><span>Mínimo ${MIN} noches (supuesto)</span></p>`;
    cal.querySelector('[data-mes="-1"]')?.addEventListener('click', () => mover(-1));
    cal.querySelector('[data-mes="1"]')?.addEventListener('click', () => mover(1));
    const enfocable = cal.querySelector(`[data-k="${foco}"]:not(:disabled)`) || cal.querySelector('.cal-dia.es-entrada') || cal.querySelector('.cal-dia:not(:disabled)');
    if (enfocable) enfocable.tabIndex = 0;
  }
  function mesHTML(d, primero, ultimo) {
    const y = d.getFullYear(), m = d.getMonth();
    const hueco = (new Date(y, m, 1).getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate();
    let h = `<div class="cal-mes"><div class="cal-cabeza">
      ${primero ? `<button class="cal-nav" type="button" data-mes="-1" aria-label="Mes anterior" ${mes <= mes0 ? 'disabled' : ''}><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-caret-left"/></svg></button>` : '<span></span>'}
      <p>${fMes.format(d)}</p>
      ${ultimo ? `<button class="cal-nav" type="button" data-mes="1" aria-label="Mes siguiente" ${d >= mesTope ? 'disabled' : ''}><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-caret-right"/></svg></button>` : '<span></span>'}
    </div><div class="cal-rejilla" role="group" aria-label="${fMes.format(d)}">`;
    for (const s of ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do']) h += `<span class="cal-sem" aria-hidden="true">${s}</span>`;
    for (let i = 0; i < hueco; i++) h += '<span class="cal-vacio"></span>';
    for (let di = 1; di <= dias; di++) {
      const k = `${y}-${dos(m + 1)}-${dos(di)}`;
      const pasado = k < HOY, lib = libre(k);
      // como salida vale un día ocupado (esa noche ya no es tuya)
      const vale = !pasado && (lib || (entrada && !salida && k > entrada && tramoLibre(entrada, k)));
      const cls = ['cal-dia'];
      if (pasado) cls.push('es-pasado'); else if (!lib) cls.push('es-ocupado');
      if (esAlta(k)) cls.push('es-alta');
      if (k === entrada) cls.push('es-entrada');
      if (k === salida) cls.push('es-salida');
      if (entrada && salida && k > entrada && k < salida) cls.push('es-tramo');
      const estado = pasado ? ', pasado' : !lib ? ', ocupado' : `, libre, ${esAlta(k) ? 'temporada alta' : 'temporada baja'}`;
      const etiqueta = `${fLarga.format(fecha(k))}${estado}${k === entrada ? ', llegada' : ''}${k === salida ? ', salida' : ''}`;
      h += `<button type="button" class="${cls.join(' ')}" data-k="${k}" tabindex="-1" aria-label="${etiqueta}" aria-pressed="${k === entrada || k === salida}" ${vale ? '' : 'disabled'}>${di}</button>`;
    }
    return h + '</div></div>';
  }
  function mover(n) {
    const d = new Date(mes); d.setMonth(d.getMonth() + n);
    if (d < mes0 || d > mesTope) return;
    mes = d; pintar();
  }

  function elegir(k) {
    if (!entrada || salida || k <= entrada) { entrada = libre(k) ? k : null; salida = null; }
    else if (!tramoLibre(entrada, k)) { entrada = libre(k) ? k : null; salida = null; }
    else if (noches(entrada, k) < MIN) { foco = k; pintar(); aviso(`Mínimo ${MIN} noches (supuesto de la simulación). Elige otro día de salida.`); cal.querySelector(`[data-k="${k}"]`)?.focus(); return; }
    else salida = k;
    foco = k;
    pintar(); contar();
    cal.querySelector(`[data-k="${k}"]`)?.focus();
  }
  function aviso(t) { resumen.innerHTML = `<p>${t}</p>`; enlaces(); }
  const personas = () => { const p = +selP.value; return `${p} ${p === 1 ? 'persona' : 'personas'}`; };
  const perros = () => { const d = +selD.value; return d ? `${d} ${d === 1 ? 'perro' : 'perros'}` : ''; };

  function enlaces() {
    // Airbnb: su ficha con las fechas y las personas
    const qa = new URLSearchParams();
    if (entrada && salida) { qa.set('check_in', entrada); qa.set('check_out', salida); }
    qa.set('adults', selP.value);
    if (+selD.value) qa.set('pets', selD.value);
    airbnb.href = `${AIRBNB}?${qa}`;
    // WhatsApp: el mensaje ya escrito (no se guarda ni se envía nada desde la web)
    let txt = `Hola, ${NOMBRE}. Me interesa Casa La Cantina`;
    if (entrada && salida) txt += ` del ${fMensaje.format(fecha(entrada))} al ${fMensaje.format(fecha(salida))} (${noches(entrada, salida)} noches)`;
    txt += `, para ${personas()}`;
    txt += +selD.value ? ` y ${perros()}.` : ', sin perro.';
    txt += ' ¿Está libre?';
    wa.href = `https://wa.me/${WA}?text=${encodeURIComponent(txt)}`;
  }
  function contar() {
    enlaces();
    if (!entrada) { aviso('Elige el día de llegada.'); return; }
    if (!salida) { aviso(`Llegada el ${fLarga.format(fecha(entrada))}. Ahora, el día de salida.`); return; }
    const n = noches(entrada, salida);
    let nAlta = 0, total = 0;
    for (let k = entrada; k < salida; k = suma(k, 1)) { total += precio(k); if (esAlta(k)) nAlta++; }
    const nBaja = n - nAlta;
    const lineas = [];
    if (nBaja) lineas.push(`${nBaja} ${nBaja === 1 ? 'noche' : 'noches'} de temporada baja × ${eur(BAJA)}`);
    if (nAlta) lineas.push(`${nAlta} ${nAlta === 1 ? 'noche' : 'noches'} de temporada alta × ${eur(ALTA)}`);
    resumen.innerHTML = `<p><b>${fCorta.format(fecha(entrada))}</b> a <b>${fCorta.format(fecha(salida))}</b>, la casa entera</p>
      ${lineas.map(l => `<p>${l}</p>`).join('')}
      <p>${personas()}${+selD.value ? ` y ${perros()}, sin suplemento` : ''}</p>
      <p class="motor-total"><span>Total de ejemplo</span><b class="precio-ejemplo">${eur(total)}</b></p>`;
  }

  selP.addEventListener('change', contar);
  selD.addEventListener('change', contar);
  cal.addEventListener('click', e => { const b = e.target.closest('.cal-dia'); if (b && !b.disabled) elegir(b.dataset.k); });
  cal.addEventListener('keydown', e => {
    const b = e.target.closest('.cal-dia'); if (!b) return;
    const pasos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!pasos) return;
    e.preventDefault();
    let k = b.dataset.k;
    for (let i = 0; i < 60; i++) {
      k = suma(k, pasos);
      const otro = cal.querySelector(`[data-k="${k}"]`);
      if (!otro) {   // cambia de mes
        const d = fecha(k);
        if (d < mes0 || d > new Date(mesTope.getFullYear(), mesTope.getMonth() + 1, 0)) return;
        mes = new Date(d.getFullYear(), d.getMonth() - (pasos > 0 && verDos() ? 1 : 0), 1);
        if (mes < mes0) mes = new Date(mes0);
        foco = k; pintar();
        const n = cal.querySelector(`[data-k="${k}"]`);
        if (n && !n.disabled) { n.tabIndex = 0; n.focus(); return; }
        continue;
      }
      if (!otro.disabled) { b.tabIndex = -1; otro.tabIndex = 0; otro.focus(); foco = k; return; }
    }
  });
  let dosAntes = null;
  new ResizeObserver(() => { const v = verDos(); if (v !== dosAntes) { dosAntes = v; pintar(); } }).observe(cal);

  window.CANTINA = window.CANTINA || {};
  window.CANTINA.reserva = { libre, tramoLibre, ocupadas, esAlta, precio, MIN, BAJA, ALTA, MAXP, MAXPERROS };
  pintar(); contar();
}
