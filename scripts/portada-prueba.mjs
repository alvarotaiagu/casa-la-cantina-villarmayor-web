// Prueba de las dos portadas (agente Portada), sobre ref/portada-prueba/ (imita el hueco de Web).
// Sin WebGL (las portadas no lo usan). Un navegador, escala 1, try/finally.
//   1. obra de A en fotogramas: se muestrea el trazo (stroke-dashoffset), no solo la captura
//   2. las tres luces de A (?luz=dia|tarde|noche)
//   3. A: el texto y la hora no tapan puerta, ventana, placas, farola ni remate (medido, varios anchos)
//      y el contraste del texto sobre lo que tiene detrás (capturado sin el texto)
//   4. A en móvil (360×640, 375×667, 390×844): nombre en dos renglones, texto entero en pantalla
//   5. gesto de A: arrastrar de lado (ratón y dedo) cambia la hora; arrastrar en vertical no; teclado
//   6. viaje de B en varios tamaños: la foto nunca pasa de 1200 px; tono de la cabecera
//   7. gesto de B: llevar la placa a su sitio (ratón y dedo) y soltarla a medias (vuelve)
//   8. movimiento reducido: estado final quieto, sin fotogramas pendientes
//   9. montar y desmontar diez veces (y a media obra): no queda nada vivo
// Uso: node scripts/portada-prueba.mjs [carpeta de capturas]   (por defecto %TEMP%/capturas-cantina-portada)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const salida = process.argv[2] || path.join(process.env.TEMP || '/tmp', 'capturas-cantina-portada');
fs.mkdirSync(salida, { recursive: true });
const tipos = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const servidor = http.createServer((q, r) => {
  const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(raiz)) { r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
let puerto = 9052;
await new Promise((ok) => {
  const intenta = () => servidor.once('error', () => { puerto++; intenta(); }).listen(puerto, '127.0.0.1', ok);
  intenta();
});
const base = `http://127.0.0.1:${puerto}/ref/portada-prueba/index.html`;
const captura = (...p) => path.join(salida, p.filter((x) => x !== '').join('-') + '.png');
// SIN_CAPTURAS=1 mientras se ajusta (las capturas, solo en la prueba final)
const foto = (p, ...n) => (process.env.SIN_CAPTURAS ? null : p.screenshot({ path: captura(...n) }));

let fallos = 0, pruebas = 0;
const ok = (cond, que, dato = '') => { pruebas++; if (!cond) fallos++; console.log(`  ${cond ? '✓' : '✗'} ${que}${dato !== '' ? ' · ' + dato : ''}`); };
const r1 = (x) => Math.round(x * 10) / 10;
const dosFotogramas = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const navegador = await chromium.launch();
const errores = [];
async function pagina(opc = {}) {
  const c = await navegador.newContext({ viewport: { width: opc.w || 1440, height: opc.h || 900 }, deviceScaleFactor: 1, hasTouch: !!opc.tactil, isMobile: !!opc.tactil, reducedMotion: opc.quieto ? 'reduce' : 'no-preference' });
  const p = await c.newPage();
  const donde = `${opc.w || 1440}x${opc.h || 900}${opc.q || ''}`;
  p.on('pageerror', (e) => errores.push(donde + ' ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errores.push(donde + ' ' + m.text()); });
  p.on('response', (r) => { if (r.status() >= 400) errores.push(donde + ' ' + r.status() + ' ' + r.url()); });
  await p.goto(base + (opc.q || ''));
  return { c, p };
}
const lista = (p, cual) => p.waitForFunction((c) => document.getElementById('portada').dataset.portadaLista === c, cual, { timeout: 15000 });
async function scrollA(p, f) {
  await p.evaluate((f) => { const s = document.getElementById('portada'); scrollTo(0, Math.round((s.offsetHeight - innerHeight) * f)); }, f);
  await dosFotogramas(p); await dosFotogramas(p);
}
/** área (px²) que tapan los rectángulos `sel` de los [data-importa] de A, sin márgenes */
const tapaA = (p, sel) => p.evaluate((sel) => {
  const zonas = [...document.querySelectorAll('[data-importa]')].map((e) => [e.dataset.importa, e.getBoundingClientRect()]);
  const out = {};
  for (const s of sel) {
    const el = document.querySelector(s); if (!el) continue;
    const t = el.getBoundingClientRect();
    out[s] = zonas.map(([n, z]) => [n, Math.max(0, Math.min(t.right, z.right) - Math.max(t.left, z.left)) * Math.max(0, Math.min(t.bottom, z.bottom) - Math.max(t.top, z.top))])
      .filter(([, a]) => a > 0).map(([n, a]) => `${n} ${Math.round(a)} px²`);
  }
  return out;
}, sel);
/** contraste de cada texto (lugar, entrada) con lo que tiene detrás: se captura sin el texto y se mide en la
    propia página contra el color de ese texto; vale el 2 % más claro de lo de detrás */
async function contraste(p, selTexto) {
  const partes = await p.evaluate((s) => [...document.querySelectorAll(s + ' p')].filter((e) => e.offsetParent && getComputedStyle(e).display !== 'none').map((e) => {
    const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height, color: getComputedStyle(e).color };
  }), selTexto);
  await p.addStyleTag({ content: `${selTexto} * { visibility: hidden !important; }` });
  await dosFotogramas(p);
  const res = [];
  for (const caja of partes) {
    const png = (await p.screenshot({ clip: { x: caja.x, y: caja.y, width: caja.width, height: caja.height } })).toString('base64');
    res.push(await p.evaluate(async ({ png, color }) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
      const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, cv.width, cv.height).data;
      const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      const lum = [];
      for (let i = 0; i < d.length; i += 4) lum.push(0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]));
      lum.sort((a, b) => a - b);
      const [r, g, b] = color.match(/\d+/g).map(Number);
      const texto = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const k = (l) => (Math.max(texto, l) + 0.05) / (Math.min(texto, l) + 0.05);
      return { peor: k(lum[Math.floor(lum.length * 0.98)]), medio: k(lum[Math.floor(lum.length / 2)]) };
    }, { png, color: caja.color }));
  }
  await p.evaluate((s) => document.querySelectorAll('style').forEach((st) => { if (st.textContent.includes(s + ' * { visibility: hidden')) st.remove(); }), selTexto);
  return { peor: Math.min(...res.map((x) => x.peor)), medio: Math.min(...res.map((x) => x.medio)) };
}
/** arrastre con el dedo (CDP): de (x0,y0) a (x1,y1) en n pasos */
async function dedo(p, x0, y0, x1, y1, n = 14, ms = 16) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= n; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n }] });
    await p.waitForTimeout(ms);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

try {
  /* ---------------- 1. la obra de A en fotogramas ---------------- */
  console.log('\n1. Obra de A (1440×900, ?luz=dia)');
  {
    const { c, p } = await pagina({ q: '?luz=dia' });
    await p.waitForFunction(() => document.querySelector('.pa-chevron path') && document.querySelector('.pa-escena').style.visibility === '', null, { timeout: 8000 });
    // se muestrea en la propia página, fotograma a fotograma (las capturas retrasan el muestreo)
    const muestras = await p.evaluate(() => new Promise((fin) => {
      const out = [], t0 = performance.now();
      const op = (s) => +getComputedStyle(document.querySelector(s)).opacity;
      const paso = () => {
        const ms = Math.round(performance.now() - t0);
        const fases = [...document.querySelectorAll('.pa-fase')].map((g) => { const ps = g.querySelectorAll('path'); return +getComputedStyle(ps[ps.length - 1]).strokeDashoffset.replace('px', ''); });
        out.push({ ms, fases, fondo: op('.pa-fondo'), dibujo: op('.pa-dibujo'), rotulos: op('.pa-rotulos'), cartela: op('.pa-cartela'), nombre: op('.pa-nombre'), texto: op('.pa-texto') });
        if (ms < 5000) requestAnimationFrame(paso); else fin(out);
      };
      requestAnimationFrame(paso);
    }));
    const t0 = Date.now();
    for (const m of muestras.filter((x, i) => i % 18 === 0)) console.log(`    ${String(m.ms).padStart(4)} ms · trazos ${m.fases.map((v) => v.toFixed(2)).join(' ')} · rótulos ${m.rotulos.toFixed(2)} · foto ${m.fondo.toFixed(2)} · dibujo ${m.dibujo.toFixed(2)} · nombre ${m.nombre.toFixed(2)} · texto ${m.texto.toFixed(2)}`);
    const aMedias = [0, 1, 2, 3].map((f) => muestras.some((m) => m.fases[f] > 0.02 && m.fases[f] < 0.98));
    ok(aMedias.every(Boolean), 'cada fase del plano se ve a medio trazar (no salta de 1 a 0)', [0, 1, 2, 3].map((f) => muestras.filter((m) => m.fases[f] > 0.02 && m.fases[f] < 0.98).length + ' fotogramas').join(', '));
    // y los fotogramas, en una segunda carga
    await p.reload();
    await p.waitForFunction(() => document.querySelector('.pa-chevron path') && document.querySelector('.pa-escena').style.visibility === '', null, { timeout: 8000 });
    const tc = Date.now();
    for (const ms of [300, 900, 1500, 2100, 2600, 3100, 3700, 4500]) {
      await p.waitForTimeout(Math.max(0, ms - (Date.now() - tc)));
      await foto(p, 'a-obra', String(ms).padStart(4, '0'));
    }
    ok(muestras.some((m) => m.rotulos > 0.9 && m.dibujo > 0.9), 'hay un momento con el plano entero y sus rótulos a la vista');
    ok(muestras.some((m) => m.fondo > 0.1 && m.fondo < 0.9 && m.dibujo > 0.1), 'el dibujo se funde con la foto (los dos a la vez)');
    await lista(p, 'a');
    ok(true, 'la obra acaba y avisa (cantina:portada, data-portada-lista=a)', `${Date.now() - t0} ms desde que empieza`);
    const lcp = await p.evaluate(() => new Promise((r) => { new PerformanceObserver((l) => { const e = l.getEntries().pop(); r(e ? { t: Math.round(e.startTime), el: e.element ? e.element.className.baseVal ?? e.element.className : '' } : null); }).observe({ type: 'largest-contentful-paint', buffered: true }); setTimeout(() => r(null), 500); }));
    console.log('    LCP (sin estrangular CPU, local):', lcp ? `${lcp.t} ms · ${lcp.el}` : 'sin dato');
    await c.close();
  }

  /* ---------------- 2. las tres luces ---------------- */
  console.log('\n2. Las tres luces de A (1440×900)');
  for (const luz of ['dia', 'tarde', 'noche']) {
    const { c, p } = await pagina({ q: '?luz=' + luz });
    await lista(p, 'a');
    await dosFotogramas(p);
    const d = await p.evaluate(() => ({
      luz: document.getElementById('portada').dataset.luz,
      fondo: getComputedStyle(document.querySelector('.pa-fondo')).filter,
      luces: +getComputedStyle(document.querySelector('.pa-luces')).opacity,
      estrellas: +getComputedStyle(document.querySelector('.pa-estrellas')).opacity,
      sol: +getComputedStyle(document.querySelector('.pa-sol')).opacity,
      ahora: document.querySelector('.pa-luz-ahora').textContent,
      otra: document.querySelector('.pa-otra').hidden ? '' : document.querySelector('.pa-otra span').textContent,
    }));
    ok(d.luz === luz, `?luz=${luz} se ve como ${d.luz}`, `filtro «${d.fondo}» · luces ${d.luces.toFixed(2)} · estrellas ${d.estrellas.toFixed(2)} · sol ${d.sol.toFixed(2)}`);
    if (luz === 'noche') ok(d.luces > 0.95 && d.estrellas > 0.95 && d.sol < 0.05, 'de noche: ventana y farola encendidas, estrellas, sin sol');
    if (luz === 'dia') ok(d.luces < 0.05 && d.sol > 0.95, 'de día: sin luces, con sol');
    console.log(`    rótulo: «${d.ahora}» ${d.otra ? '· «' + d.otra + '»' : ''}`);
    await foto(p, 'a-luz', luz);
    await c.close();
  }

  /* ---------------- 3. A: el texto no tapa la casa ---------------- */
  console.log('\n3. A: lo que tapan el texto y la hora (cajas sin margen) y contraste del texto');
  for (const [w, h, q] of [[1440, 900, ''], [1280, 800, ''], [1280, 720, ''], [1366, 768, ''], [1536, 864, ''], [1920, 1080, ''], [1024, 768, ''], [1366, 600, ''], [1440, 900, '&revision']]) {
    const { c, p } = await pagina({ w, h, q: '?luz=dia' + q });
    await lista(p, 'a');
    await dosFotogramas(p);
    const t = await tapaA(p, ['.pa-texto', '.pa-hora']);
    const lado = await p.evaluate(() => document.getElementById('portada').dataset.textoLado);
    const fuera = await p.evaluate(() => { const r = document.querySelector('.pa-texto').getBoundingClientRect(); return r.top < 70 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth; });
    const k = await contraste(p, '.pa-texto');
    const kh = await contraste(p, '.pa-hora');
    k.peor = Math.min(k.peor, kh.peor); k.medio = Math.min(k.medio, kh.medio);
    ok(!t['.pa-texto'].length && !t['.pa-hora'].length && !fuera && k.peor >= 4.5,
      `${w}×${h}${q ? ' ?revision' : ''}: texto a la ${lado}`,
      `texto tapa: ${t['.pa-texto'].join(', ') || 'nada'} · hora tapa: ${t['.pa-hora'].join(', ') || 'nada'} · contraste peor ${r1(k.peor)}:1, medio ${r1(k.medio)}:1`);
    if (q || (w === 1440 && h === 900) || (w === 1024)) await foto(p, 'a-texto', w, h, q ? 'revision' : '');
    await c.close();
  }

  /* ---------------- 4. A en móvil ---------------- */
  console.log('\n4. A en móvil');
  for (const [w, h] of [[360, 640], [375, 667], [390, 844]]) {
    const { c, p } = await pagina({ w, h, tactil: true, q: '?luz=dia' });
    await lista(p, 'a');
    await dosFotogramas(p);
    const d = await p.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const t = r('.pa-texto'), ho = r('.pa-hora'), b = [...document.querySelectorAll('.pa-texto .boton')].map((e) => e.getBoundingClientRect());
      const nombre = [...document.querySelectorAll('.pa-nombre text')].map((e) => e.textContent);
      const nb = document.querySelector('.pa-nombre').getBoundingClientRect();
      return {
        nombre, nb: { top: nb.top, left: nb.left, right: nb.right }, t: { top: t.top, bottom: t.bottom }, ho: { top: ho.top, bottom: ho.bottom, h: ho.height },
        escena: parseFloat(getComputedStyle(document.getElementById('portada')).getPropertyValue('--alto-escena')),
        botones: b.map((x) => ({ bottom: x.bottom, h: x.height, w: x.width })), ancho: document.scrollingElement.scrollWidth,
      };
    });
    ok(d.nombre.join('/') === 'CASA LA/CANTINA', `${w}×${h}: nombre en dos renglones`, d.nombre.join(' / '));
    ok(d.nb.top >= 60 && d.nb.left >= 0 && d.nb.right <= w, `${w}×${h}: el nombre no se mete bajo la cabecera ni se sale`, `arriba ${Math.round(d.nb.top)} px, ${Math.round(d.nb.left)}…${Math.round(d.nb.right)}`);
    ok(d.t.bottom <= h && d.botones.every((b) => b.bottom <= h - 8), `${w}×${h}: texto y botones enteros en la primera pantalla`, `texto ${Math.round(d.t.top)}…${Math.round(d.t.bottom)} de ${h}; botones ${d.botones.map((b) => Math.round(b.w) + '×' + Math.round(b.h)).join(', ')}`);
    ok(d.ho.bottom <= d.escena + 1 && d.ho.top >= d.escena * 0.8, `${w}×${h}: la hora va sobre el pie de la escena, sin pisar el texto`, `hora ${Math.round(d.ho.top)}…${Math.round(d.ho.bottom)}, escena hasta ${d.escena}`);
    ok(d.ancho <= w, `${w}×${h}: nada desborda a lo ancho`, `${d.ancho} px`);
    // la tira de la hora, también viendo otra hora (con su «Volver»), no tapa puerta, ventana, placas, farola ni remate
    const th = await tapaA(p, ['.pa-hora']);
    ok(!th['.pa-hora'].length && d.ho.h <= 56, `${w}×${h}: la tira de la hora no tapa nada de la casa`, `${th['.pa-hora'].join(', ') || 'nada'} · ${Math.round(d.ho.h)} px de alto`);
    await foto(p, 'a-movil', w, h);
    // el gesto con el dedo: de lado cambia la hora; en vertical, no (y la página baja)
    const antes = await p.evaluate(() => +document.querySelector('.pa-hora-mando input').value);
    await dedo(p, w * 0.75, d.escena * 0.4, w * 0.2, d.escena * 0.42);
    const quieta = () => p.evaluate(() => new Promise((r) => { let a = -1; const f = () => { const v = +document.querySelector('.pa-hora-mando input').value; if (v === a) r(v); else { a = v; setTimeout(f, 120); } }; f(); }));
    const tras = await quieta();
    const giro = Math.min(Math.abs(tras - antes), 1440 - Math.abs(tras - antes));
    ok(giro > 60 && giro < 16 * 60, `${w}×${h}: arrastrar de lado con el dedo mueve el sol`, `${antes} → ${tras} min (${giro} min, con inercia)`);
    await foto(p, 'a-movil-gesto', w, h);
    const y0 = await p.evaluate(() => scrollY);
    await dedo(p, w * 0.5, d.escena * 0.6, w * 0.52, d.escena * 0.15, 10, 12);
    await p.waitForTimeout(400);
    const otra = await p.evaluate(() => ({ v: +document.querySelector('.pa-hora-mando input').value, y: scrollY }));
    ok(otra.v === tras, `${w}×${h}: arrastrar en vertical no toca la hora`, `scroll ${y0} → ${Math.round(otra.y)} px`);
    await c.close();
  }

  /* ---------------- 5. gesto de A con ratón y teclado; el viaje al bajar ---------------- */
  console.log('\n5. A con ratón y teclado; al bajar');
  {
    const { c, p } = await pagina({ q: '?luz=dia' });
    await lista(p, 'a');
    const v0 = await p.evaluate(() => +document.querySelector('.pa-hora-mando input').value);
    await p.mouse.move(900, 300); await p.mouse.down();
    for (let i = 1; i <= 12; i++) { await p.mouse.move(900 + i * 30, 302); await p.waitForTimeout(16); }
    await p.mouse.move(1260, 302); await p.waitForTimeout(150); await p.mouse.up();
    const v1 = await p.evaluate(() => ({ v: +document.querySelector('.pa-hora-mando input').value, otra: document.querySelector('.pa-otra span').textContent, ahora: document.querySelector('.pa-luz-ahora').textContent }));
    ok(Math.abs(v1.v - v0) > 100, 'arrastrar con el ratón mueve la hora; el rótulo sigue diciendo la luz de ahora', `${v0} → ${v1.v} · «${v1.ahora}» · «${v1.otra}»`);
    await foto(p, 'a-gesto-raton');
    await p.focus('.pa-hora-mando input');
    for (let i = 0; i < 10; i++) await p.keyboard.press('ArrowRight');
    const v2 = await p.evaluate(() => +document.querySelector('.pa-hora-mando input').value);
    ok(v2 === (v1.v + 10) % 1440 || v2 === 1439, 'con el teclado (flechas) también', `${v1.v} → ${v2}`);
    await p.click('.pa-volver');
    await dosFotogramas(p);
    const v3 = await p.evaluate(() => document.querySelector('.pa-otra').hidden);
    ok(v3, '«Volver a ahora» vuelve a la luz de ahora');
    for (const f of [0.3, 0.6, 1]) {
      await scrollA(p, f);
      const d = await p.evaluate(() => ({ texto: +getComputedStyle(document.querySelector('.pa-texto')).opacity, nombre: +getComputedStyle(document.querySelector('.pa-nombre')).opacity }));
      console.log(`    bajando ${f * 100} %: texto ${d.texto.toFixed(2)} · nombre ${d.nombre.toFixed(2)}`);
      await foto(p, 'a-baja', String(f * 100).padStart(3, '0'));
    }
    await p.evaluate(() => scrollTo(0, document.getElementById('casa').offsetTop)); await dosFotogramas(p);
    const sigue = await p.evaluate(() => document.getElementById('casa').getBoundingClientRect().top);
    ok(Math.abs(sigue) < 2, 'entrega limpia: la sección siguiente queda arriba, sin hueco', `${r1(sigue)} px`);
    await c.close();
  }

  /* ---------------- 6. el viaje de B ---------------- */
  console.log('\n6. Viaje de B');
  for (const [w, h, tactil] of [[1440, 900], [1920, 1080], [1280, 720], [390, 844, true], [360, 640, true], [375, 667, true]]) {
    const { c, p } = await pagina({ w, h, tactil, q: '?portada=b' });
    await lista(p, 'b');
    await dosFotogramas(p);
    const tonos = [];
    for (const f of [0, 0.3, 0.6, 0.85, 1]) {
      await scrollA(p, f);
      tonos.push(await p.evaluate(() => window.__tono));
      await foto(p, 'b', w, h, String(f * 100).padStart(3, '0'));
    }
    const d = await p.evaluate(() => {
      const f = document.querySelector('.pb-foto').getBoundingClientRect();
      const t = document.querySelector('.pb-texto').getBoundingClientRect();
      return { fw: f.width, fh: f.height, enmarcada: document.getElementById('portada').classList.contains('pb-enmarcada'),
        placa: +getComputedStyle(document.querySelector('.pb-placa')).opacity, texto: { top: t.top, bottom: t.bottom, left: t.left, right: t.right }, ancho: document.scrollingElement.scrollWidth };
    });
    ok(d.fw <= 1200.5, `${w}×${h}: la foto final no pasa de su tamaño`, `${Math.round(d.fw)}×${Math.round(d.fh)} px${d.enmarcada ? ', enmarcada en la pared' : ', llena la pantalla'}`);
    ok(d.placa < 0.05, `${w}×${h}: la placa se ha fundido con la de la foto`);
    ok(d.texto.bottom <= h && d.texto.left >= 0 && d.texto.right <= w && d.ancho <= w, `${w}×${h}: el texto final entero en pantalla`, `${Math.round(d.texto.top)}…${Math.round(d.texto.bottom)}`);
    console.log(`    cabecera: ${tonos.join(' → ')}`);
    if (w === 1440) {
      // contraste del texto de abajo
      const k = await contraste(p, '.pb-texto');
      ok(k.peor >= 4.5, `${w}×${h}: contraste del texto de abajo sobre la foto`, `peor ${r1(k.peor)}:1, medio ${r1(k.medio)}:1`);
    }
    await c.close();
  }

  /* ---------------- 7. el gesto de B ---------------- */
  console.log('\n7. B: llevar la placa a su sitio');
  for (const [w, h, tactil] of [[1440, 900], [390, 844, true], [360, 640, true]]) {
    const { c, p } = await pagina({ w, h, tactil, q: '?portada=b' });
    await lista(p, 'b');
    await dosFotogramas(p);
    const placa = async () => p.evaluate(() => { const r = document.querySelector('.pb-placa').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, t: document.querySelector('.pb-placa').style.transform }; });
    const ini = await placa();
    const pista = await p.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const pi = r('.pb-pista'), pl = r('.pb-placa'), f = r('.pb-foto'), t = r('.pb-texto');
      const pisa = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return { top: pi.top, bottom: pi.bottom, alto: pi.height, placa: pl.bottom, pisa: pisa(pi, f) + pisa(pi, t) + pisa(pi, pl), dentro: pi.left >= 0 && pi.right <= innerWidth && pi.bottom <= innerHeight };
    });
    ok(pista.top >= pista.placa - 1 && !pista.pisa && pista.dentro && pista.alto < 22, `${w}×${h}: la pista va bajo la placa, en un renglón, sin pisar la foto ni el texto`, `${Math.round(pista.top)}…${Math.round(pista.bottom)}`);
    // destino: el centro de la pantalla, más o menos donde acaba la placa
    const meta = { x: w * (w > h ? 0.57 : 0.78), y: h * 0.42 };
    // a medias: se suelta poco y vuelve
    const corto = { x: ini.x + (meta.x - ini.x) * 0.15, y: ini.y + (meta.y - ini.y) * 0.15 };
    if (tactil) await dedo(p, ini.x, ini.y, corto.x, corto.y, 6);
    else { await p.mouse.move(ini.x, ini.y); await p.mouse.down(); await p.mouse.move(corto.x, corto.y, { steps: 6 }); await p.mouse.up(); }
    await p.waitForTimeout(700);
    const vuelta = await placa();
    const yv = await p.evaluate(() => scrollY);
    ok(yv === 0 && Math.hypot(vuelta.x - ini.x, vuelta.y - ini.y) < 2, `${w}×${h}: soltada a medias, vuelve a su sitio de salida`, `${r1(Math.hypot(vuelta.x - ini.x, vuelta.y - ini.y))} px`);
    // entera: se lleva hasta la casa
    if (tactil) await dedo(p, ini.x, ini.y, meta.x, meta.y, 18);
    else { await p.mouse.move(ini.x, ini.y); await p.mouse.down(); await p.mouse.move((ini.x + meta.x) / 2, (ini.y + meta.y) / 2, { steps: 8 }); await foto(p, 'b-gesto', w, h, 'en-mano'); await p.mouse.move(meta.x, meta.y, { steps: 8 }); await p.mouse.up(); }
    await p.waitForTimeout(1600);
    const d = await p.evaluate(() => { const s = document.getElementById('portada'); return { y: scrollY, recorrido: s.offsetHeight - innerHeight, placa: +getComputedStyle(document.querySelector('.pb-placa')).opacity, texto: +getComputedStyle(document.querySelector('.pb-texto')).opacity }; });
    ok(d.y > d.recorrido * 0.85 && d.placa < 0.1 && d.texto > 0.5, `${w}×${h}: llevada a su sitio, se posa, se funde y la página queda donde la deja el scroll`, `scroll ${Math.round(d.y)} de ${d.recorrido} · placa ${d.placa.toFixed(2)} · texto ${d.texto.toFixed(2)}`);
    await foto(p, 'b-gesto', w, h, 'posada');
    // y al volver arriba con el scroll, todo como al principio
    await p.evaluate(() => scrollTo(0, 0)); await dosFotogramas(p); await dosFotogramas(p);
    const arriba = await placa();
    ok(Math.hypot(arriba.x - ini.x, arriba.y - ini.y) < 2, `${w}×${h}: al subir, la placa vuelve a la salida`);
    await c.close();
  }

  /* ---------------- 8. movimiento reducido ---------------- */
  console.log('\n8. Movimiento reducido');
  for (const [w, h, cual] of [[1440, 900, 'a'], [390, 844, 'a'], [1440, 900, 'b'], [390, 844, 'b']]) {
    const { c, p } = await pagina({ w, h, quieto: true, tactil: w < 500, q: cual === 'b' ? '?portada=b' : '?luz=dia' });
    await lista(p, cual);
    await p.waitForTimeout(300);
    const d = await p.evaluate((cual) => {
      const s = document.getElementById('portada');
      const op = (q) => { const e = document.querySelector(q); return e ? +getComputedStyle(e).opacity : -1; };
      return cual === 'a'
        ? { alto: s.offsetHeight, vista: innerHeight, foto: op('.pa-fondo'), nombre: op('.pa-nombre'), texto: op('.pa-texto'), dibujo: getComputedStyle(document.querySelector('.pa-dibujo')).display, vivos: window.__vivos() }
        : { alto: s.offsetHeight, vista: innerHeight, placa: op('.pb-placa'), texto: op('.pb-texto'), foto: document.querySelector('.pb-foto').getBoundingClientRect().width, vivos: window.__vivos() };
    }, cual);
    if (cual === 'a') ok(d.foto === 1 && d.nombre === 1 && d.texto === 1 && d.dibujo === 'none' && d.alto === d.vista && d.vivos.rafs === 0, `${cual.toUpperCase()} ${w}×${h}: foto, nombre y texto puestos; sin obra ni viaje; nada en marcha`, `alto ${d.alto}, fotogramas pendientes ${d.vivos.rafs}`);
    else ok(d.placa === 1 && d.texto === 1 && d.alto === d.vista && d.vivos.rafs === 0 && d.foto <= 1200.5, `${cual.toUpperCase()} ${w}×${h}: la placa en su sitio y el texto abajo, quietos`, `alto ${d.alto}, foto ${Math.round(d.foto)} px, fotogramas pendientes ${d.vivos.rafs}`);
    await foto(p, 'quieto', cual, w, h);
    await c.close();
  }

  /* ---------------- 9. montar y desmontar diez veces ---------------- */
  console.log('\n9. Montar y desmontar diez veces');
  {
    const { c, p } = await pagina({ q: '?vacia' });
    await p.waitForFunction(() => window.__portada && window.__vivos);
    await p.waitForTimeout(200);
    const base0 = await p.evaluate(() => window.__vivos());
    for (let i = 0; i < 10; i++) {
      await p.evaluate(async (i) => {
        await window.__portada.pon('a');
        await new Promise((r) => setTimeout(r, i % 2 ? 1200 : 5200));  // a media obra y con la obra acabada
        await window.__portada.pon('b');                                // cambio en vivo: desmonta la A
        await new Promise((r) => setTimeout(r, 400));
        window.scrollTo(0, 300);
        await new Promise((r) => setTimeout(r, 100));
        window.scrollTo(0, 0);
        window.__portada.quita();
      }, i);
    }
    await p.waitForTimeout(150);
    const fin = await p.evaluate(async () => {
      const s = document.getElementById('portada');
      const a = await import('../../js/portada-a.js'), b = await import('../../js/portada-b.js');
      return { vivos: window.__vivos(), hijos: s.children.length, clases: s.className, estilo: s.getAttribute('style') || '', datos: Object.keys(s.dataset), hojas: document.querySelectorAll('link[data-portada]').length, rotulo: s.getAttribute('aria-label'), invA: a.inventario(), invB: b.inventario() };
    });
    const igual = JSON.stringify(fin.vivos.oyentes) === JSON.stringify(base0.oyentes) && fin.vivos.observadores === base0.observadores && fin.vivos.rafs === 0 && fin.vivos.temporizadores <= base0.temporizadores;
    ok(igual, 'tras 10 vueltas (A a media obra y acabada, cambio en vivo a B) no queda nada vivo',
      `oyentes ${fin.vivos.oyentes.length} (antes ${base0.oyentes.length}) · observadores ${fin.vivos.observadores} (antes ${base0.observadores}) · fotogramas ${fin.vivos.rafs} · temporizadores ${fin.vivos.temporizadores} (antes ${base0.temporizadores})`);
    ok(fin.hijos === 0 && fin.clases === '' && fin.estilo === '' && fin.datos.length === 0 && fin.hojas === 0 && fin.rotulo === 'Portada', 'la sección queda como estaba (sin DOM, clases, estilos, datos ni hojas)', JSON.stringify({ hijos: fin.hijos, clases: fin.clases, estilo: fin.estilo, datos: fin.datos, hojas: fin.hojas }));
    ok(Object.values(fin.invA).every((v) => v === 0) && Object.values(fin.invB).every((v) => v === 0), 'inventario() de A y de B a cero');
    if (!igual) console.log('    oyentes:', fin.vivos.oyentes.join(', '), '| antes:', base0.oyentes.join(', '));
    await c.close();
  }

  /* ---------------- 10. (informativo) en el index.html de Web ---------------- */
  console.log('\n10. En el index.html de Web (informativo: sus errores no cuentan aquí)');
  for (const q of ['', '?revision&portada=b']) {
    const c = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const p = await c.newPage(); const suyos = [];
    p.on('pageerror', (e) => suyos.push(e.message));
    try {
      await p.goto(`http://127.0.0.1:${puerto}/index.html${q}`);
      const cual = q ? 'b' : 'a';
      const hecho = await p.waitForFunction((c) => document.getElementById('portada')?.dataset.portadaLista === c, cual, { timeout: 12000 }).then(() => true, () => false);
      const tono = await p.evaluate(() => document.getElementById('cab')?.className || '');
      console.log(`    ${q || '(sin parámetros)'}: portada ${cual.toUpperCase()} ${hecho ? 'montada' : 'NO montada'} · cabecera «${tono}» · errores de JS: ${suyos.length ? suyos.join(' | ') : 'ninguno'}`);
      if (hecho) await foto(p, 'web-index', cual);
    } catch (e) { console.log('    no se pudo abrir:', e.message); }
    await c.close();
  }
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`\nErrores de JS o de red: ${errores.length ? errores.join(' | ') : 'ninguno'}`);
console.log(`${pruebas - fallos} de ${pruebas} comprobaciones bien. Capturas en ${salida}`);
process.exit(fallos || errores.length ? 1 : 0);
