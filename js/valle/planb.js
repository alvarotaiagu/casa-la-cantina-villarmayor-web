/* ------------------------------------------------------------------
   El valle, ahora · plan B 2D. Sin WebGL, con ahorro de datos o con
   ?sin-3d; y de póster mientras llega el 3D.

   El horizonte REAL desde la puerta de la casa (data/valle-horizonte.json,
   del MDT05 y el MDT25 con la curvatura), en tres capas de distancia, con
   el cielo, el sol y la luna de la misma hora y los mismos colores que el
   3D (luz.js). Los lugares con nombre: los que se ven, con su trazo; los
   que tapa el monte, en su rumbo sobre la línea del horizonte y marcados
   «tras el monte». También el rumbo del Camino Primitivo, con lo que se
   tarda a pie. Se arrastra a los lados para dar la vuelta entera.
   ------------------------------------------------------------------ */
import { luz } from './luz.js';
import { sol, luna, instante } from './sol.js';
import { fmtKm } from './datos.js';

const mezcla = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const rgb = (c, a = 1) => `rgba(${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(',')},${a})`;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// el color de cada capa a pleno día: la ladera de enfrente, verde de prado y robledal; las lejanas, azuladas
const CAPAS = [hex('#3E4F33'), hex('#556458'), hex('#7D8A96')];
const HFOV = 72;      // grados a lo ancho en escritorio; en el móvil (4:5) se ve menos ancho y más alto

/**
 * @param o.horizonte  data/valle-horizonte.json
 * @param o.camino     { rumbo, km, minutos } del punto del Camino más cercano a pie (o null)
 */
export function crearPlanB({ lienzo, horizonte: Hz, camino, dia, minuto, on = {} }) {
  const c = document.createElement('canvas');
  c.className = 'cv-planb';
  c.setAttribute('role', 'img');
  c.tabIndex = 0;
  lienzo.prepend(c);
  const x = c.getContext('2d');
  const N = Hz.capas[0].length, paso = Hz.paso;
  const capa = (k, az) => {
    const f = (((az % 360) + 360) % 360) / paso, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    return Hz.capas[k][i] * (1 - t) + Hz.capas[k][j] * t;
  };
  const horizonteEn = az => Math.max(capa(0, az), capa(1, az), capa(2, az));
  // de inicio, hacia donde el valle se abre: el rumbo con el horizonte más bajo (suavizado ±10°)
  let rumbo = 0, mejor = Infinity;
  for (let a = 0; a < 360; a += 2) {
    let s = 0; for (let d = -10; d <= 10; d += 2) s += horizonteEn(a + d);
    if (s < mejor) { mejor = s; rumbo = a; }
  }
  const rumbo0 = rumbo;
  let horaMin = minuto, raf = 0, W = 0, H = 0, dpr = 1, vivo = true;
  const est = []; let sem = 11;
  const r = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) est.push([r() * 360, 4 + Math.pow(r(), .7) * 70, .6 + r() * 1.2, r()]);

  function medir() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = w; H = h; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    pintar();
  }
  const escala = () => Math.max(W / HFOV, H / 34);   // a lo alto, unos 34°: el monte de aquí sube pocos grados

  function etiqueta(txt, sub, px, py, y0, usados, oscura, tapado) {
    x.font = '600 13px Figtree, system-ui, sans-serif';
    const w1 = x.measureText(txt).width;
    x.font = '400 12px Figtree, system-ui, sans-serif';
    const w2 = sub ? x.measureText(sub).width : 0;
    const w = Math.max(w1, w2) + 16, h = sub ? 36 : 22;
    const cx = Math.min(Math.max(px, 8 + w / 2), W - 8 - w / 2);
    if (usados.some(u => cx - w / 2 < u[2] && cx + w / 2 > u[0] && y0 < u[3] && y0 + h > u[1])) return false;
    usados.push([cx - w / 2, y0, cx + w / 2, y0 + h]);
    x.strokeStyle = tapado ? 'rgba(242,244,241,.55)' : 'rgba(242,244,241,.85)'; x.lineWidth = 1;
    x.setLineDash(tapado ? [3, 3] : []);
    x.beginPath(); x.moveTo(px, py - 2); x.lineTo(px, y0 + h); x.stroke(); x.setLineDash([]);
    x.fillStyle = oscura; x.beginPath(); x.roundRect(cx - w / 2, y0, w, h, 4); x.fill();
    x.textAlign = 'center';
    x.font = '600 13px Figtree, system-ui, sans-serif'; x.fillStyle = '#F2F4F1'; x.fillText(txt, cx, y0 + 15);
    if (sub) { x.font = '400 12px Figtree, system-ui, sans-serif'; x.fillStyle = '#C9D0D4'; x.fillText(sub, cx, y0 + 30); }
    return true;
  }

  function pintar() {
    raf = 0;
    if (!W || !vivo) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const K = escala();
    const xAz = az => W / 2 + ((((az - rumbo) % 360) + 540) % 360 - 180) * K;
    const yEl = el => H * .64 - el * K;
    const t = instante(dia, horaMin), so = sol(t), lu = luna(t), L = luz(so.alt);
    const exp = L.exp / .8;
    const g = x.createLinearGradient(0, yEl(50), 0, yEl(0));
    g.addColorStop(0, rgb(L.cen)); g.addColorStop(1, rgb(L.hor));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (L.noche > .05) {
      x.fillStyle = '#e8eeff';
      for (const [az, el, rr, b] of est) {
        const px = xAz(az), py = yEl(el);
        if (px < -4 || px > W + 4 || py < -4 || py > H) continue;
        x.globalAlpha = L.noche * (.35 + .65 * b); x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill();
      }
      x.globalAlpha = 1;
    }
    if (so.alt > -6) {
      const sx = xAz(so.az), sy = yEl(so.alt);
      const hb = x.createRadialGradient(sx, sy, 0, sx, sy, K * 22);
      hb.addColorStop(0, rgb(L.halo, .5)); hb.addColorStop(1, rgb(L.halo, 0));
      x.fillStyle = hb; x.fillRect(0, 0, W, H);
      if (so.alt > horizonteEn(so.az) - .3) { x.fillStyle = '#FFF4DC'; x.beginPath(); x.arc(sx, sy, Math.max(5, K * .55), 0, 7); x.fill(); }
    }
    if (lu.alt > -1 && L.noche > .05 && lu.alt > horizonteEn(lu.az) - .3) {
      const mx = xAz(lu.az), my = yEl(lu.alt), rr = Math.max(6, K * .6);
      x.fillStyle = 'rgba(70,78,98,.6)'; x.beginPath(); x.arc(mx, my, rr, 0, 7); x.fill();
      const creciente = lu.fase < .5, k = Math.cos(lu.fase * 2 * Math.PI);
      x.fillStyle = '#EEF0EA'; x.beginPath();
      x.arc(mx, my, rr, -Math.PI / 2, Math.PI / 2, !creciente);
      x.ellipse(mx, my, Math.abs(k) * rr, rr, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === creciente);
      x.fill();
    }
    const niebla = L.hor, luzT = Math.min(1, .25 + .75 * Math.max(0, (so.alt + 4) / 20)) * exp;
    const az0 = rumbo - (W / 2) / K - 1, az1 = rumbo + (W / 2) / K + 1;
    for (let k = 2; k >= 0; k--) {
      const base = CAPAS[k].map(v => v * luzT), col = mezcla(base, niebla, [.06, .26, .5][k] * (1 - .6 * L.noche));
      x.fillStyle = rgb(col);
      x.beginPath(); x.moveTo(-2, H + 2);
      for (let az = az0; az <= az1; az += Math.max(paso, 1.2 / K)) x.lineTo(xAz(az), yEl(capa(k, az)));
      x.lineTo(W + 2, H + 2); x.closePath(); x.fill();
    }
    // los rumbos (norte, este…) al pie, para orientarse
    x.font = '600 11px Figtree, system-ui, sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(242,244,241,.75)';
    for (const [a, n] of [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SO'], [270, 'O'], [315, 'NO']]) {
      const px = xAz(a); if (px > 12 && px < W - 12) x.fillText(n, px, H - 12);
    }
    // los lugares: primero los que se ven, luego el Camino y los tapados (en su rumbo, sobre el horizonte)
    const usados = [];
    const lista = Hz.lugares.slice().sort((a, b) => (b.seVe - a.seVe) || a.km - b.km);
    for (const p of lista.filter(p => p.seVe)) {
      const px = xAz(p.rumbo), py = yEl(p.elev);
      if (px < 10 || px > W - 10 || py < 30) continue;
      etiqueta(p.nombre, p.ele ? `${p.ele} m, a ${fmtKm(p.km)}` : `a ${fmtKm(p.km)}`, px, py, py - 20 - (p.ele ? 36 : 22), usados, 'rgba(36,39,44,.86)', false);
    }
    if (camino) {
      const px = xAz(camino.rumbo), py = yEl(horizonteEn(camino.rumbo));
      if (px > 10 && px < W - 10) etiqueta('Camino Primitivo', `${fmtKm(camino.km)} a pie, unos ${camino.minutos} min`, px, py, Math.max(10, py - 64), usados, 'rgba(0,90,124,.92)', true);
    }
    for (const p of lista.filter(p => !p.seVe && p.km > .5 && (p.tipo === 'pueblo' || p.tipo === 'presa' || p.tipo === 'agua' || p.tipo === 'patrimonio'))) {
      const px = xAz(p.rumbo), py = yEl(horizonteEn(p.rumbo));
      if (px < 10 || px > W - 10) continue;
      etiqueta(p.nombre, `tras el monte, a ${fmtKm(p.km)}`, px, py, Math.max(10, py - 44), usados, 'rgba(36,39,44,.62)', true);
    }
    on.cambio && on.cambio({ rumbo });
  }
  const pedir1 = () => { if (!raf && vivo) raf = requestAnimationFrame(pintar); };

  // arrastrar a los lados (touch-action: pan-y en el CSS)
  let arr = false, px0 = 0, id = null;
  c.addEventListener('pointerdown', e => { if (e.button !== 0) return; arr = true; id = e.pointerId; px0 = e.clientX; c.setPointerCapture(id); });
  c.addEventListener('pointermove', e => {
    if (!arr || e.pointerId !== id) return;
    rumbo = (rumbo - (e.clientX - px0) / escala() + 360) % 360; px0 = e.clientX;
    on.gesto && on.gesto(); pedir1();
  });
  const soltar = () => { arr = false; };
  c.addEventListener('pointerup', soltar); c.addEventListener('pointercancel', soltar); c.addEventListener('lostpointercapture', soltar);
  c.addEventListener('keydown', e => {
    const k = { ArrowLeft: -8, ArrowRight: 8 }[e.key];
    if (k == null) return;
    e.preventDefault(); rumbo = (rumbo + k + 360) % 360; on.gesto && on.gesto(); pedir1();
  });
  const ro = new ResizeObserver(medir); ro.observe(lienzo);
  medir();

  return {
    canvas: c, horizonteEn, rumbo0,
    hora(m) { horaMin = m; pedir1(); },
    volverAlEncuadre() { rumbo = rumbo0; pedir1(); },
    desmontar() { vivo = false; cancelAnimationFrame(raf); ro.disconnect(); c.remove(); },
  };
}
