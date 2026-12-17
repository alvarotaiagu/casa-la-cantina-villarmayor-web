// Casa La Cantina · verificar.mjs (agente Web)
// Comprueba la web en Chromium SIN 3D (--disable-3d-apis: el 3D lo mira Álvaro en su Chrome; nadie pinta WebGL aquí).
// Uso: node verificar.mjs                    (servidor propio en el puerto 9051; PUERTO=9058 node verificar.mjs para otro)
//      SIN_RENDIMIENTO=1 node verificar.mjs  (se salta la medida de LCP; la usa scripts/probar-quitar.mjs)
// Un solo navegador, que se cierra siempre (try/finally). Escala 1. Movimiento reducido salvo donde se prueba movimiento.
// Se adapta a lo que haya: sin mando (tras quitar-portada) o sin los ficheros de Portada, Dentro y Valle todavía.
// ✔ pasa · ✘ falla · ⧗ depende de Portada o de Dentro y Valle (se informa, no hace fallar).
// Que todo salga ✔ no quiere decir que «se vea bien»: el pintado lo mira comprobar-pintado.mjs y una persona.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +(process.env.PUERTO || 9051);
const BASE = `http://127.0.0.1:${PUERTO}/`;
const PREFIJO = '/casa-la-cantina-villarmayor-web/';   // el de GitHub Pages (lo usa la 404)
let chromium;
for (const desde of [RAIZ + '/', path.resolve(RAIZ, '..', 'alvarotaiagu.github.io') + '/', 'C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/']) {
  try { ({ chromium } = createRequire(desde)('playwright')); break; } catch { /* siguiente */ }
}
if (!chromium) { console.error('No encuentro playwright.'); process.exit(2); }

const lee = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const existe = f => fs.existsSync(path.join(RAIZ, f));
const INDEX = lee('index.html');
const CON_MANDO = INDEX.includes('id="mando"');
const PORTADAS = ['a', 'b'].filter(p => existe(`js/portada-${p}.js`));
const PRIMERA = (INDEX.match(/h\.dataset\.portada = '([ab])'/) || [])[1] || 'a';
const LEGALES = ['aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'];
const CLAVE = 'cantina-cookies-vistas';
// lo que es de Portada o de Dentro y Valle (puede no estar aún, o fallar sin WebGL): se informa con ⧗
const ES_DE_OTROS = u => /\/js\/(valle|dentro|vendor)\/|\/js\/portada-[ab]\.js|\/css\/(valle|dentro|portada-[ab])\.css|\/img\/(valle3d|dentro|portada)\/|\/data\/(valle[\w-]*|dentro|distancias)\.json/.test(u);

let fallos = 0, pasan = 0;
const ok = (nombre, cond, extra = '') => { if (cond) pasan++; else fallos++; console.log(`${cond ? '✔' : '✘'} ${nombre}${extra ? '  ' + extra : ''}`); };
const depende = (nombre, extra = '') => console.log(`⧗ ${nombre}${extra ? '  ' + extra : ''}`);
const nota = t => console.log(`  · ${t}`);

/* ---------------- 1. sin navegador ---------------- */
console.log(`\nCasa La Cantina · portadas en disco: ${PORTADAS.join('+').toUpperCase() || 'ninguna aún'} (sale la ${PRIMERA.toUpperCase()}) · mando: ${CON_MANDO ? 'sí' : 'no'}\n`);
const PAGINAS = ['index.html', ...LEGALES, '404.html'];
for (const p of PAGINAS) {
  const s = lee(p);
  ok(`${p}: noindex, nofollow justo tras el charset; lang="es"`, /<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s) && /<html lang="es"/.test(s));
}
const MIOS = [...PAGINAS, 'css/estilo.css', 'js/portada-comun.js', 'js/main.js', 'js/reserva.js', 'js/config.js'];
const conRaya = MIOS.filter(f => /[\u2014\u2013]/.test(lee(f)));
ok('sin rayas largas ni medias (— –) en lo de Web', !conRaya.length, conRaya.join(', '));
const conTodo = MIOS.filter(f => /\bTODO\b|\bFIXME\b|[Ll]orem ipsum|\[PENDIENTE\]/.test(lee(f)));
ok('sin TODO, lorem ni [PENDIENTE] en lo de Web', !conTodo.length, conTodo.join(', '));
const visible = t => t.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]*\balt="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, ' ');
const TODO_VISIBLE = PAGINAS.map(p => visible(lee(p))).join(' ') + lee('js/main.js') + lee('js/reserva.js') + PORTADAS.map(p => lee(`js/portada-${p}.js`)).join(' ');
ok('nunca el recuento de reseñas (ni «1 reseña», ni «la única», ni N opiniones)', !/\b(1|una)( sola| única)? reseña|\b\d[\d.]*\s*(reseñas|opiniones|valoraciones)|la (primera|segunda|única) reseña/i.test(TODO_VISIBLE));
ok('sin sección de opiniones (Airbnb 5,0 con pocas reseñas, Google sin leer)', !/reseña|opiniones/i.test(visible(INDEX)));
const usanCoche = [...PAGINAS, 'css/estilo.css', 'js/main.js', ...PORTADAS.map(p => `js/portada-${p}.js`)].filter(f => /\bab0[49]\b/.test(lee(f)));
const lista = existe('img/galeria/lista.json') ? JSON.parse(lee('img/galeria/lista.json')) : [];
ok('ni ab04 ni ab09 (el coche con la matrícula) en la web ni en la galería', !usanCoche.length && !lista.some(e => /ab0[49]/.test(e.origen)), usanCoche.join(', '));
ok('solo castellano: sin /es/, /gl/ ni hreflang', !/hreflang|href="\/?(gl|es|en)\//.test(INDEX));
ok('la simulación está marcada en el HTML', /<b>Simulación:<\/b> días y precios de ejemplo/.test(INDEX));
ok('el precio es el orientativo oficial (65 a 75 €) y se dice de dónde sale', /de 65 a 75 € la noche/.test(INDEX) && /Turismo Asturias/.test(INDEX));
ok('WhatsApp a 34629407134 y su Airbnb rooms/7816149', /wa\.me\/34629407134/.test(INDEX) && /airbnb\.es\/rooms\/7816149/.test(INDEX));
ok('el horario de entrada y salida, «por confirmar» (no el de exploreo)', /data-dato="entrada">Por confirmar/.test(INDEX) && !/19[:.]00|19-20 h/.test(visible(INDEX)));
ok('no dice que las mascotas no entren en zonas comunes (choca con casa entera)', !/zonas comunes/i.test(visible(INDEX)));
ok('el mando no guarda nada en localStorage', !/localStorage\.(setItem|getItem)/.test(lee('js/portada-comun.js')));
ok('el mando lleva sus marcas para quitarlo', !CON_MANDO || (INDEX.match(/MANDO DE PORTADA/g) || []).length >= 4 && /MANDO DE PORTADA/.test(lee('js/portada-comun.js')) && /MANDO DE PORTADA/.test(lee('css/estilo.css')));
// referencias locales que existen
const faltan = [], faltanOtros = [];
for (const p of PAGINAS) {
  const s = lee(p);
  const ver = r => { r = r.replace(PREFIJO, ''); if (!r || r.startsWith('//') || r === './' || r === '/') return; if (!existe(r)) (ES_DE_OTROS('/' + r) ? faltanOtros : faltan).push(`${p} → ${r}`); };
  for (const m of s.matchAll(/(?<![\w-])(?:src|href|data-grande)="([^"#:?]+)(?:[?#][^"]*)?"/g)) ver(m[1]);
  for (const m of s.matchAll(/(?:srcset|imagesrcset)="([^"]+)"/g)) for (const c of m[1].split(',')) ver(c.trim().split(/\s+/)[0]);
}
ok('todas las rutas locales de Web existen', !faltan.length, faltan.slice(0, 6).join(' | '));
if (faltanOtros.length) depende('aún no existen ficheros de Portada o de Dentro y Valle', faltanOtros.join(' | '));
const man = JSON.parse(lee('manifest.json'));
ok('manifest.json con icono que existe y lang es', man.icons?.every(i => existe(i.src)) && man.lang === 'es');
ok('.nojekyll', existe('.nojekyll'));
function tamJpg(f) {
  const b = fs.readFileSync(path.join(RAIZ, f)); let i = 2;
  while (i < b.length) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xC0 && m <= 0xC3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + l; }
  return [0, 0];
}
ok('og:image de 1200×630 real', INDEX.includes('img/og.jpg') && tamJpg('img/og.jpg').join('×') === '1200×630', tamJpg('img/og.jpg').join('×'));
ok('huecos de los 3D: #dentro y #valle3d con hidden, título fuera de la figura', /<figure class="hueco-3d" id="dentro" hidden><\/figure>/.test(INDEX) && /<figure class="hueco-3d" id="valle3d" hidden><\/figure>/.test(INDEX));
ok('servicios: ficha con iconos y detalle (≥ 10, cada uno con su texto)', (INDEX.match(/class="servicio[^"]*"/g) || []).length >= 10);

/* ---------------- 2. servidor ---------------- */
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.txt': 'text/plain' };
const servidor = http.createServer((q, r) => {
  let f = decodeURIComponent(new URL(q.url, BASE).pathname);
  if (f.startsWith(PREFIJO)) f = '/' + f.slice(PREFIJO.length);
  f = f.replace(/^\/+/, '') || 'index.html';
  if (f.endsWith('/')) f += 'index.html';
  const ruta = path.join(RAIZ, f);
  if (!ruta.startsWith(RAIZ) || !fs.existsSync(ruta) || fs.statSync(ruta).isDirectory()) {
    r.writeHead(404, { 'content-type': TIPOS['.html'] }); return r.end(fs.readFileSync(path.join(RAIZ, '404.html')));
  }
  r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(ruta).pipe(r);
});
await new Promise((ok2, mal) => { servidor.once('error', mal); servidor.listen(PUERTO, '127.0.0.1', ok2); });

const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
try {
  async function abre(url, { ancho = 1280, alto = 800, movil = false, mov = false, cookiesVistas = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, hasTouch: movil, isMobile: movil, reducedMotion: mov ? 'no-preference' : 'reduce', locale: 'es-ES' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    if (cookiesVistas) await ctx.addInitScript(k => { try { localStorage.setItem(k, '1'); } catch { /* */ } }, CLAVE);
    // lo que vale <html data-portada> en cuanto hay DOM (para ver que la B sale sin salto)
    await ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { window.__portadaAlCargar = document.documentElement.dataset.portada; }, { once: true }); });
    const page = await ctx.newPage();
    const pedidas = [], errores = [], erroresOtros = [];
    page.on('request', q => pedidas.push(q.url()));
    page.on('pageerror', e => (ES_DE_OTROS(e.stack || '') ? erroresOtros : errores).push(String(e.message).slice(0, 160)));
    page.on('console', m => {
      if (m.type() !== 'error') return; const u = m.location()?.url || ''; const t = m.text();
      if (/ERR_FAILED|ERR_ABORTED|net::/.test(t) && !u.startsWith(BASE)) return;
      if (/Failed to load resource/.test(t)) return;   // los 4xx se cuentan abajo, con su URL
      (ES_DE_OTROS(u) || ES_DE_OTROS(t) ? erroresOtros : errores).push(t.slice(0, 160));
    });
    page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(BASE)) (ES_DE_OTROS(r.url()) ? erroresOtros : errores).push(`${r.status()} ${r.url().replace(BASE, '')}`); });
    await page.goto(BASE + url, { waitUntil: 'load' });
    return { ctx, page, pedidas, errores, erroresOtros };
  }
  const desborda = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const montada = (page, p) => page.waitForFunction(p => document.documentElement.dataset.portada === p && !document.querySelector('#portada .portada-reserva') && document.querySelector('#portada').children.length > 0, p, { timeout: 10000 }).then(() => true, () => false);
  const unH1 = page => page.evaluate(() => document.querySelectorAll('h1').length);

  /* ---- 3. la web limpia, escritorio: sin ?revision ---- */
  {
    const { ctx, page, pedidas, errores, erroresOtros } = await abre('', { ancho: 1440, alto: 900 });
    if (PORTADAS.includes(PRIMERA)) {
      ok(`sin ?revision sale la portada ${PRIMERA.toUpperCase()} montada (el respaldo se va)`, await montada(page, PRIMERA));
    } else {
      await page.waitForFunction(() => document.documentElement.classList.contains('portada-fallo'), null, { timeout: 10000 }).catch(() => {});
      depende(`la portada ${PRIMERA.toUpperCase()} aún no existe: comprobado que queda el respaldo a la vista`);
      ok('sin la portada, el respaldo se ve (h1, foto y botones)', await page.evaluate(() => document.documentElement.classList.contains('portada-fallo') && getComputedStyle(document.querySelector('.portada-reserva')).visibility === 'visible'));
    }
    ok('un solo <h1> en la página', await unH1(page) === 1, String(await unH1(page)));
    ok('sin ?revision el mando no se ve', await page.evaluate(() => { const m = document.getElementById('mando'); return !m || getComputedStyle(m).display === 'none'; }));
    ok('sin ?revision no sale «fotos provisionales»', await page.evaluate(() => { const p = document.querySelector('.provisional'); return !p || getComputedStyle(p).display === 'none'; }));
    for (const otra of ['a', 'b'].filter(p => p !== PRIMERA))
      ok(`sin ?revision la portada ${otra.toUpperCase()} ni se descarga`, !pedidas.some(u => new RegExp(`portada-${otra}\\.(js|css)`).test(u)), pedidas.filter(u => /portada-/.test(u)).map(u => u.replace(BASE, '')).join(' '));
    const cab = await page.evaluate(() => { const c = document.getElementById('cab'); const n = c.querySelector('.menu ul'); return { alto: c.offsetHeight, renglones: Math.round(n.offsetHeight / parseFloat(getComputedStyle(n).lineHeight || 20)) , nAlto: n.offsetHeight }; });
    ok('cabecera de escritorio en una línea y ≤ 80 px', cab.alto <= 80 && cab.nAlto < 40, JSON.stringify(cab));
    ok('sin desbordar en horizontal (1440)', await desborda(page) <= 0);
    // la cabecera se vuelve sólida al pasar la portada
    await page.evaluate(() => document.getElementById('casa').scrollIntoView());
    await page.waitForTimeout(200);
    ok('la cabecera se vuelve sólida al pasar la portada', await page.evaluate(() => document.getElementById('cab').classList.contains('solida')));
    // tono pedido por la portada
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
    await page.evaluate(() => dispatchEvent(new CustomEvent('cantina:cabecera', { detail: { tono: 'oscura' } })));
    const t1 = await page.evaluate(() => document.getElementById('cab').classList.contains('oscura'));
    await page.evaluate(() => dispatchEvent(new CustomEvent('cantina:cabecera', { detail: { tono: 'clara' } })));
    const t2 = await page.evaluate(() => document.getElementById('cab').classList.contains('oscura'));
    ok('cantina:cabecera cambia el tono de la cabecera sobre la portada', t1 && !t2);
    // huecos de los 3D y su estado sin WebGL
    ok('#dentro y #valle3d existen', await page.evaluate(() => !!document.getElementById('dentro') && !!document.getElementById('valle3d')));
    const sin3d = await page.evaluate(() => ({ html: document.documentElement.className, dentroOculto: document.getElementById('dentro').hidden, nota: getComputedStyle(document.querySelector('.dentro-sin')).display, valle: document.getElementById('valle3d').hidden }));
    ok('sin WebGL: en «Por dentro» sale la nota que lleva a las fotos', sin3d.nota !== 'none' || !sin3d.dentroOculto, JSON.stringify(sin3d));
    if (!existe('js/valle/arranque.js')) depende('Valle aún no tiene js/valle/arranque.js: sale su nota de «no se ha podido cargar»');
    else ok('Valle: sin WebGL, su figura (plan B) se ve', !sin3d.valle);
    await page.waitForTimeout(300);
    ok('sin errores en consola (de Web)', !errores.length, errores.slice(0, 4).join(' | '));
    if (erroresOtros.length) depende('errores o 404 de Portada o de Dentro y Valle', [...new Set(erroresOtros)].slice(0, 5).join(' | '));
    ok('nada se guarda salvo el aviso de cookies', await page.evaluate(k => Object.keys(localStorage).every(x => x === k) && !document.cookie, CLAVE), await page.evaluate(() => Object.keys(localStorage).join(',')));
    ok('sin texto visible con rayas largas (— –)', !/[\u2014\u2013]/.test(await page.evaluate(() => document.body.innerText)));

    /* visor por NOMBRE: cada miniatura abre su foto */
    const fotos = await page.$$eval('[data-foto]', b => b.map(x => x.dataset.foto));
    let malas = [];
    for (const n of fotos) {
      await page.click(`[data-foto="${n}"]`);
      const v = await page.evaluate(() => ({ abierto: document.getElementById('visor').open, nombre: document.getElementById('visor-img').dataset.nombre }));
      if (!v.abierto || v.nombre !== n) malas.push(`${n}→${v.nombre}`);
      await page.click('#visor-cerrar');
      const vuelta = await page.evaluate(n => document.activeElement?.dataset?.foto === n, n);
      if (!vuelta) malas.push(`${n}: el foco no vuelve`);
    }
    ok(`visor: las ${fotos.length} miniaturas abren SU foto y el foco vuelve`, fotos.length >= 12 && !malas.length, malas.join(' '));
    const porNombre = await page.evaluate(() => {
      const C = window.CANTINA, r = {};
      for (const n of ['baño', 'Salón', 'altillo', 'matrimonio', 'fuera', 'cocina-2', 'sofá cama', 'piscina']) { r[n] = C.abrirFoto(n) ? document.getElementById('visor-img').dataset.nombre : false; document.getElementById('visor').close(); }
      return r;
    });
    ok('abrirFoto por nombre de estancia (baño, salón, altillo, matrimonio…) y false si no hay', porNombre['baño'] === 'banos-1' && porNombre['Salón'] === 'salon-1' && porNombre.altillo === 'altillo-1' && porNombre.matrimonio === 'dormitorio-1' && porNombre.fuera === 'fuera-1' && porNombre['cocina-2'] === 'cocina-2' && porNombre['sofá cama'] === 'salon-3' && porNombre.piscina === false, JSON.stringify(porNombre));
    ok('el visor enseña la foto a su tamaño (nunca más ancha que su original)', await page.evaluate(async () => {
      window.CANTINA.abrirFoto('banos-1'); await new Promise(r => setTimeout(r, 300));
      const i = document.getElementById('visor-img'); const w = i.getBoundingClientRect().width; document.getElementById('visor').close(); return w <= 612.5;
    }));

    /* el simulador */
    const sim = await page.evaluate(async () => {
      const R = window.CANTINA.reserva, cal = document.getElementById('motor-cal');
      const dias = [...cal.querySelectorAll('.cal-dia:not(:disabled)')].map(b => b.dataset.k);
      // la primera llegada con 3 noches libres seguidas
      let a = null, s = null;
      for (const k of dias) { const d = new Date(k); d.setDate(d.getDate() + 3); const k3 = d.toISOString().slice(0, 10); if (R.tramoLibre(k, k3) && cal.querySelector(`[data-k="${k3}"]`)) { a = k; s = k3; break; } }
      if (!a) return { sin: true };
      cal.querySelector(`[data-k="${a}"]`).click();
      cal.querySelector(`[data-k="${s}"]`).click();
      document.getElementById('motor-perros').value = '2'; document.getElementById('motor-perros').dispatchEvent(new Event('change'));
      const total = document.querySelector('.motor-total b')?.textContent || '';
      const wa = decodeURIComponent(document.getElementById('motor-whatsapp').href);
      const ab = new URL(document.getElementById('motor-airbnb').href);
      return { a, s, total, wa, airbnb: Object.fromEntries(ab.searchParams), ocupado: !!cal.querySelector('.es-ocupado'), alta: R.esAlta('2027-07-15') && !R.esAlta('2027-02-10') };
    });
    const euros = +String(sim.total).replace(/\D/g, '');
    ok('simulador: llegada y salida dan un total de ejemplo entre 3×65 y 3×75 €', !sim.sin && euros >= 195 && euros <= 225, JSON.stringify({ a: sim.a, s: sim.s, total: sim.total }));
    ok('simulador: hay noches ocupadas de ejemplo y la temporada alta va del 1/6 al 30/9', sim.ocupado && sim.alta);
    ok('simulador: WhatsApp con el mensaje ya escrito (fechas, personas y perros)', /wa\.me\/34629407134\?text=/.test(sim.wa) && /Hola, José María/.test(sim.wa) && /\d+ noches/.test(sim.wa) && /2 perros/.test(sim.wa), sim.wa.slice(0, 160));
    ok('simulador: Airbnb con check_in, check_out, adults y pets', sim.airbnb.check_in === sim.a && sim.airbnb.check_out === sim.s && sim.airbnb.adults === '2' && sim.airbnb.pets === '2', JSON.stringify(sim.airbnb));
    ok('simulador: no pide datos personales (sin campos de texto, correo ni teléfono)', await page.evaluate(() => !document.querySelector('#motor input[type="text"], #motor input[type="email"], #motor input[type="tel"], #motor textarea, form')));

    /* mapa bajo clic */
    ok('el mapa de Google no existe hasta pulsar', await page.evaluate(() => !document.querySelector('#mapa iframe')));
    await page.click('#mapa-boton');
    ok('al pulsar «Ver el mapa» aparece el iframe (sin API key)', await page.evaluate(() => /google\.com\/maps\?q=.*output=embed/.test(document.querySelector('#mapa iframe')?.src || '')));

    /* alrededor */
    if (existe('data/distancias.json')) {
      const al = await page.evaluate(async () => {
        await new Promise(r => setTimeout(r, 300));
        const filas = document.querySelectorAll('#regla .sitio').length;
        const f = [...document.querySelectorAll('#filtros .filtro')][1];
        let visibles = filas; if (f) { f.click(); visibles = [...document.querySelectorAll('#regla .sitio')].filter(x => !x.hidden).length; document.querySelector('#filtros .filtro').click(); }
        const b = document.querySelector('#regla .sitio > button'); b?.click();
        return { filas, filtra: !f || (visibles > 0 && visibles < filas), abre: b?.getAttribute('aria-expanded') === 'true', vacio: getComputedStyle(document.getElementById('alrededor-vacio')).display };
      });
      ok('Alrededor: pinta las distancias de data/distancias.json, filtra y abre el detalle', al.filas >= 3 && al.filtra && al.abre && al.vacio === 'none', JSON.stringify(al));
    } else {
      depende('data/distancias.json aún no existe (de Dentro y Valle)');
      ok('Alrededor: sin datos, sale el estado vacío con los sitios y sin cifras inventadas', await page.evaluate(() => getComputedStyle(document.getElementById('alrededor-vacio')).display !== 'none' && !document.querySelector('#regla .sitio')));
    }
    ok('Alrededor: el dato del Camino («última etapa asturiana») citado', /última etapa asturiana/.test(INDEX + lee('js/main.js')));

    /* el pie: el objeto se cierra */
    await page.evaluate(() => document.getElementById('pie').scrollIntoView());
    await page.waitForTimeout(400);
    ok('el pie cierra el objeto (las bandas posadas en el tejado)', await page.evaluate(() => document.getElementById('pie-objeto').classList.contains('cerrado')));

    /* el foco del teclado con la forma del pico */
    await page.evaluate(() => scrollTo(0, 0));
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    const foco = await page.evaluate(() => { const p = document.getElementById('foco-pico'); const a = document.activeElement; const s = getComputedStyle(a); return { pico: p.classList.contains('visible') && +getComputedStyle(p).opacity > 0.5, outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, en: a.className || a.tagName }; });
    ok('foco del teclado: contorno de 2 px y el pico del tejado encima', foco.pico && foco.outline, JSON.stringify(foco));
    await ctx.close();
  }

  /* ---- 4. cookies: sale, se cierra, no vuelve; el mando sigue a la vista, sin pisarse con el aviso ---- */
  {
    const { ctx, page } = await abre(CON_MANDO ? '?revision' : '', { cookiesVistas: false });
    const v0 = await page.evaluate(() => getComputedStyle(document.getElementById('cookies')).display);
    if (CON_MANDO) {
      const mc = await page.evaluate(() => { const m = document.getElementById('mando'), c = document.getElementById('cookies'); const a = m.getBoundingClientRect(), b = c.getBoundingClientRect();
        return { visible: getComputedStyle(m).display !== 'none' && a.height > 0, solapan: a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top }; });
      ok('con el aviso de cookies a la vista, el mando se ve y no se pisan', mc.visible && !mc.solapan, JSON.stringify(mc));
      await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(150);
      const mm = await page.evaluate(() => { const a = document.getElementById('mando').getBoundingClientRect(), b = document.getElementById('cookies').getBoundingClientRect();
        return { visible: a.height > 0, solapan: a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top }; });
      ok('390×844: con el aviso de cookies, el mando sube encima y no se pisan', mm.visible && !mm.solapan, JSON.stringify(mm));
      await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(150);
    }
    await page.click('#cookies-ok');
    const v1 = await page.evaluate(k => ({ d: getComputedStyle(document.getElementById('cookies')).display, k: localStorage.getItem(k) }), CLAVE);
    if (CON_MANDO) ok('cerrado el aviso, el mando aparece', await page.evaluate(() => getComputedStyle(document.getElementById('mando')).display !== 'none'));
    await page.reload();
    const v2 = await page.evaluate(() => getComputedStyle(document.getElementById('cookies')).display);
    ok('aviso de cookies: sale, «Entendido» lo cierra de verdad, guarda la marca y no vuelve', v0 !== 'none' && v1.d === 'none' && v1.k === '1' && v2 === 'none', JSON.stringify({ v0, v1, v2 }));
    await ctx.close();
  }

  /* ---- 5. el mando: ?revision&portada=b sin salto, cambiar en vivo sin fugas ---- */
  if (CON_MANDO) {
    const { ctx, page, pedidas, errores } = await abre('?revision&portada=b');
    ok('?revision&portada=b: <html data-portada="b"> antes de pintar (sin salto)', await page.evaluate(() => window.__portadaAlCargar === 'b'));
    ok('?revision&portada=b enlaza css/portada-b.css desde el <head>', await page.evaluate(() => /portada-b\.css$/.test(document.getElementById('css-portada').getAttribute('href'))));
    ok('?revision&portada=b no descarga la A', !pedidas.some(u => /portada-a\.js/.test(u)));
    const m = await page.evaluate(() => { const e = document.getElementById('mando'), r = e.getBoundingClientRect(); return { l: Math.round(r.left), b: Math.round(innerHeight - r.bottom), h: Math.round(r.height), t: e.innerText.replace(/\s+/g, ' ').trim(), b2: e.querySelector('[data-portada="b"]').getAttribute('aria-pressed') }; });
    ok('el mando: pastilla abajo a la izquierda con «El tejado» y «La placa», la B marcada', m.l <= 16 && m.b <= 16 && /El tejado/.test(m.t) && /La placa/.test(m.t) && m.b2 === 'true', JSON.stringify(m));
    ok('con ?revision sale «fotos provisionales»', await page.evaluate(() => getComputedStyle(document.querySelector('.provisional')).display !== 'none'));
    if (PORTADAS.length === 2) {
      ok('la B se monta', await montada(page, 'b'));
      const fugas = [];
      for (let i = 0; i < 10; i++) {
        const n = i % 2 ? 'b' : 'a';
        await page.click(`#mando [data-portada="${n}"]`);
        if (!(await montada(page, n))) { fugas.push(`no monta ${n}`); break; }
        const inv = await page.evaluate(() => window.CANTINA.portadas.inventario());
        const otras = Object.keys(inv).filter(k => k !== n);
        if (otras.length) fugas.push(`${n}: sigue viva ${otras.join(',')} ${JSON.stringify(inv)}`);
        if ((await unH1(page)) !== 1) fugas.push(`${n}: ${await unH1(page)} h1`);
      }
      ok('cambiar de portada 10 veces no deja nada vivo de la anterior (inventario) y siempre un h1', !fugas.length, fugas.slice(0, 3).join(' | '));
      await page.click('#mando [data-portada="a"]'); await montada(page, 'a');
      ok('la elección va a la URL (replaceState): la A quita portada=b', !page.url().includes('portada=b') && page.url().includes('revision'));
      await page.click('#mando [data-portada="b"]'); await montada(page, 'b');
      ok('…y la B la pone', page.url().includes('portada=b'));
    } else depende('falta una de las dos portadas: el cambio en vivo queda sin probar');
    ok('sin errores en consola con el mando (de Web)', !errores.length, errores.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ---- 6. móvil: mando pequeño que no tapa, menú, visor con el dedo ---- */
  for (const [ancho, alto] of [[390, 844], [360, 640]]) {
    const { ctx, page, errores } = await abre(CON_MANDO ? '?revision' : '', { ancho, alto, movil: true });
    ok(`${ancho}×${alto}: sin desbordar en horizontal`, await desborda(page) <= 0, String(await desborda(page)));
    if (CON_MANDO) {
      await page.waitForTimeout(600);
      const m = await page.evaluate(() => {
        const e = document.getElementById('mando'), r = e.getBoundingClientRect();
        const bs = [...e.querySelectorAll('button')].map(b => b.getBoundingClientRect());
        const tapa = [];
        for (const el of document.querySelectorAll('#portada a, #portada button, #portada h1, #portada p, .cab a, .cab button')) {
          const q = el.getBoundingClientRect(); if (!q.width || !q.height) continue;
          const s = getComputedStyle(el); if (s.visibility === 'hidden' || +s.opacity === 0) continue;
          if (q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) tapa.push((el.textContent || el.tagName).trim().slice(0, 30));
        }
        return { alto: Math.round(r.height), filas: new Set(bs.map(b => Math.round(b.top))).size, botonAlto: Math.round(bs[0].height), ancho: Math.round(r.width), tapa };
      });
      ok(`${ancho}×${alto}: el mando es una fila de botones de 32-36 px, sin panel`, m.filas === 1 && m.botonAlto >= 32 && m.botonAlto <= 36 && m.alto <= 42, JSON.stringify(m));
      ok(`${ancho}×${alto}: el mando no tapa botones ni texto de la portada`, !m.tapa.length, m.tapa.join(' | '));
    }
    // menú móvil
    await page.click('#menu-boton');
    await page.waitForTimeout(120);
    const abierto = await page.evaluate(() => ({ exp: document.getElementById('menu-boton').getAttribute('aria-expanded'), vis: getComputedStyle(document.getElementById('menu')).visibility }));
    await page.click('#menu-boton');
    const cerrado = await page.evaluate(() => document.getElementById('menu-boton').getAttribute('aria-expanded'));
    await page.click('#menu-boton');
    await page.click('#menu a[href="#perro"]');
    // espera a que el desplazamiento (suave) se pare: la posición igual en dos lecturas seguidas
    await page.waitForFunction(() => new Promise(r => { const y0 = document.getElementById('perro').getBoundingClientRect().top; setTimeout(() => r(Math.abs(document.getElementById('perro').getBoundingClientRect().top - y0) < 1), 150); }), null, { timeout: 4000 }).catch(() => {});
    const tras = await page.evaluate(() => ({ exp: document.getElementById('menu-boton').getAttribute('aria-expanded'), y: Math.round(document.getElementById('perro').getBoundingClientRect().top) }));
    ok(`${ancho}×${alto}: menú móvil abre, cierra con su botón y al elegir una sección (aria-expanded)`, abierto.exp === 'true' && abierto.vis === 'visible' && cerrado === 'false' && tras.exp === 'false' && Math.abs(tras.y) < 120, JSON.stringify({ abierto, cerrado, tras }));
    // visor con el dedo
    const fotos = await page.$$eval('[data-foto]', b => b.map(x => x.dataset.foto));
    const malas = [];
    for (const n of fotos.slice(0, ancho === 390 ? fotos.length : 4)) {
      await page.locator(`[data-foto="${n}"]`).scrollIntoViewIfNeeded();
      await page.tap(`[data-foto="${n}"]`);
      const v = await page.evaluate(() => document.getElementById('visor-img').dataset.nombre);
      if (v !== n) malas.push(`${n}→${v}`);
      await page.tap('#visor-cerrar');
    }
    ok(`${ancho}×${alto}: cada miniatura tocada abre su foto`, !malas.length, malas.join(' '));
    const sig = await page.evaluate(() => { window.CANTINA.abrirFoto('salon-1'); const b = document.getElementById('visor-sig').getBoundingClientRect(); const r = []; for (const f of [.25, .5, .75, .9]) { const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height * f); r.push(!!e?.closest('#visor-sig')); } return r; });
    await page.tap('#visor-sig');
    const tras2 = await page.evaluate(() => document.getElementById('visor-img').dataset.nombre);
    ok(`${ancho}×${alto}: el botón «siguiente» del visor no lo tapa nada y cambia de foto`, sig.every(Boolean) && tras2 === 'salon-2', JSON.stringify({ sig, tras2 }));
    await page.tap('#visor-cerrar');
    // el índice de estancias desborda: solo entonces es enfocable
    ok(`${ancho}×${alto}: el índice de estancias es enfocable solo si desborda`, await page.evaluate(() => { const i = document.querySelector('.estancias-indice'); const d = i.scrollWidth > i.clientWidth + 2; return d === (i.getAttribute('tabindex') === '0'); }));
    // el calendario cabe y sus días se tocan
    const cal = await page.evaluate(() => { const b = document.querySelector('.cal-dia').getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
    ok(`${ancho}×${alto}: los días del calendario miden ≥ 40 px`, cal.w >= 40 && cal.h >= 40, JSON.stringify(cal));
    ok(`${ancho}×${alto}: sin errores (de Web)`, !errores.length, errores.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ---- 7. con movimiento: las apariciones acaban a la vista y el pie se cierra ---- */
  {
    const { ctx, page } = await abre('', { ancho: 1280, alto: 800, mov: true });
    const n = await page.evaluate(async () => {
      // el alto se vuelve a leer a cada paso: lo que se monta al acercarse (el valle) alarga la página
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
      scrollTo(0, document.documentElement.scrollHeight);
      await new Promise(r => setTimeout(r, 1500));
      const quedan = [...document.querySelectorAll('.aparece')].filter(e => +getComputedStyle(e).opacity < 0.99).length;
      return { quedan, pie: document.getElementById('pie-objeto').classList.contains('cerrado'), banda: getComputedStyle(document.querySelector('.pie-objeto .bandas')).transform };
    });
    ok('con movimiento: todo lo que «aparece» acaba a la vista y las bandas se posan', n.quedan === 0 && n.pie && (n.banda === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(n.banda)), JSON.stringify(n));
    await ctx.close();
  }

  /* ---- 8. movimiento reducido: todo a la vista desde el principio; ?sin-3d ---- */
  {
    const { ctx, page } = await abre('?sin-3d');
    const r = await page.evaluate(() => ({ ocultos: [...document.querySelectorAll('.aparece')].filter(e => +getComputedStyle(e).opacity < 0.99).length, nota: getComputedStyle(document.querySelector('.dentro-sin')).display, clase: document.documentElement.classList.contains('sin-3d') }));
    ok('movimiento reducido: nada escondido esperando una animación', r.ocultos === 0, JSON.stringify(r));
    ok('?sin-3d: html.sin-3d y la nota de «Por dentro» lleva a las fotos', r.clase && r.nota !== 'none', JSON.stringify(r));
    await ctx.close();
  }

  /* ---- 9. las legales y la 404 ---- */
  {
    const { ctx, page, errores } = await abre('aviso-legal.html');
    for (const p of [...LEGALES, 'no-existe']) {
      await page.goto(BASE + p);
      const t = await page.evaluate(() => ({ h1: document.querySelectorAll('h1').length, d: document.documentElement.scrollWidth - innerWidth }));
      if (t.h1 !== 1 || t.d > 0) errores.push(`${p}: ${JSON.stringify(t)}`);
    }
    const sin404 = errores.filter(e => !/^404 no-existe$/.test(e)); errores.length = 0; errores.push(...sin404);
    ok('legales y 404: un h1, sin desbordar y sin errores', !errores.length, errores.slice(0, 3).join(' | '));
    await ctx.close();
  }

  /* ---- 10. rendimiento en un móvil de gama media (CPU ×4), sin WebGL ---- */
  if (!process.env.SIN_RENDIMIENTO) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'no-preference', locale: 'es-ES' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(k => { try { localStorage.setItem(k, '1'); } catch { /* */ } }, CLAVE);
    await ctx.addInitScript(() => {
      window.__lcp = 0; window.__largas = 0; window.__largasMs = 0;
      new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__largas++; window.__largasMs += e.duration; } }).observe({ type: 'longtask', buffered: true });
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    // una interacción: abrir el visor y medir hasta el siguiente pintado
    const inp = await page.evaluate(() => new Promise(r => { const b = document.querySelector('[data-foto]'); const t0 = performance.now(); b.click(); requestAnimationFrame(() => setTimeout(() => r(performance.now() - t0), 0)); }));
    const m = await page.evaluate(() => ({ lcp: Math.round(window.__lcp), largas: window.__largas, largasMs: Math.round(window.__largasMs) }));
    nota(`rendimiento (390×844, CPU ×4, sin WebGL): LCP ${m.lcp} ms · ${m.largas} tareas largas (${m.largasMs} ms) · abrir el visor ${Math.round(inp)} ms`);
    ok('LCP < 2,5 s en móvil de gama media (CPU ×4)', m.lcp > 0 && m.lcp < 2500, `${m.lcp} ms`);
    ok('abrir el visor responde en < 200 ms (CPU ×4)', inp < 200, `${Math.round(inp)} ms`);
    await ctx.close();
  }
} finally {
  await browser.close();
  servidor.close();
}
console.log(`\n${pasan} pasan · ${fallos} fallan`);
process.exit(fallos ? 1 : 0);
