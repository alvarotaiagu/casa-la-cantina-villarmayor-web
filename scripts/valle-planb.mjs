// Los dos planes B en Chromium SIN 3D (--disable-3d-apis; nadie pinta WebGL aquí), agente Dentro y Valle:
//   · El valle: sin WebGL se pinta el horizonte real desde la puerta (canvas 2D), con la hora, el texto del Camino y
//     el gesto de arrastrar; sin errores en la consola.
//   · Dentro: sin WebGL la figura sigue escondida, avisa con cantina:sin-3d y Web enseña su nota hacia la galería.
// Capturas del plan B del valle en ref/valle-prueba/planb-<ancho>.png. Un navegador, cerrado siempre; escala 1;
// movimiento reducido. Servidor propio en el puerto 9053.
// Uso: node scripts/valle-planb.mjs        (HORA=19:30 node scripts/valle-planb.mjs para otra hora; por defecto 12:30)
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HORA = process.env.HORA || '12:30', PUERTO = 9053, BASE = `http://127.0.0.1:${PUERTO}/`;
let chromium;
for (const desde of [RAIZ + '/', path.resolve(RAIZ, '..', 'alvarotaiagu.github.io') + '/']) {
  try { ({ chromium } = createRequire(desde)('playwright')); break; } catch { /* siguiente */ }
}
if (!chromium) { console.error('No encuentro playwright.'); process.exit(2); }
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.ico': 'image/x-icon' };
const servidor = http.createServer((q, r) => {
  const p = path.join(RAIZ, decodeURIComponent(new URL(q.url, BASE).pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(RAIZ) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
await new Promise((ok2, mal) => { servidor.once('error', mal); servidor.listen(PUERTO, '127.0.0.1', ok2); });
let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ✔ ' : '  ✘ ') + m); if (!c) fallos++; };
const browser = await chromium.launch({ args: ['--disable-3d-apis'] });
try {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    console.log(`\n${w} × ${h}`);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errores = [];
    page.on('pageerror', e => errores.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
    await page.goto(`${BASE}index.html?hora=${HORA}&fecha=2026-12-17`, { waitUntil: 'load' });
    await page.evaluate(() => document.getElementById('valle').scrollIntoView());
    const listo = await page.waitForFunction(() => document.querySelector('#valle3d')?.dataset.estado === 'plan-b', null, { timeout: 15000 }).then(() => true, () => false);
    ok(listo, `el valle se queda en plan B (${await page.evaluate(() => document.querySelector('#valle3d')?.dataset.motivo)})`);
    const info = await page.evaluate(() => {
      const f = document.querySelector('#valle3d'), c = f.querySelector('.cv-planb'), r = c && c.getBoundingClientRect();
      return { visible: !f.hidden, lienzo: r && [Math.round(r.width), Math.round(r.height)], dato: f.querySelector('.cv-dato')?.textContent, estado: f.querySelector('.cv-estado')?.textContent,
        desc: f.querySelector('.cv-desc')?.textContent, modos: getComputedStyle(f.querySelector('.cv-modos')).display, etapa: getComputedStyle(f.querySelector('.cv-etapa')).display,
        nota: getComputedStyle(document.querySelector('.valle-sin')).display };
    });
    ok(info.visible && info.lienzo && info.lienzo[0] > 300, `el horizonte dibujado ocupa ${info.lienzo}`);
    ok(/Camino Primitivo pasa a 2,8 km a pie/.test(info.dato || ''), `el dato del Camino: «${info.dato}»`);
    ok(/17 de diciembre/.test(info.estado || '') && new RegExp(HORA).test(info.estado || ''), `la hora: «${info.estado}»`);
    ok(info.modos === 'none' && info.etapa === 'none', 'sin 3D no salen «El valle / El Camino» ni el control del Camino');
    ok(info.nota === 'none', 'la nota de Web «no se ha podido cargar» no sale (el plan B sí cargó)');
    // el gesto: arrastrar cambia el dibujo
    const lienzo = page.locator('#valle3d .cv-planb');
    const antes = await lienzo.screenshot();
    const b = await lienzo.boundingBox();
    await page.mouse.move(b.x + b.width * .6, b.y + b.height * .5); await page.mouse.down();
    await page.mouse.move(b.x + b.width * .3, b.y + b.height * .5, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(100);
    const despues = await lienzo.screenshot();
    ok(!antes.equals(despues), 'arrastrar a los lados gira el horizonte');
    await page.locator('#valle3d').screenshot({ path: path.join(RAIZ, 'ref/valle-prueba', `planb-${w}.png`) });
    // Dentro: escondido y con la nota hacia la galería
    const dentro = await page.evaluate(() => ({ oculto: document.getElementById('dentro').hidden, clase: document.documentElement.classList.contains('dentro-sin-3d'), nota: getComputedStyle(document.querySelector('.dentro-sin')).display }));
    ok(dentro.oculto && dentro.clase && dentro.nota !== 'none', 'Dentro sin 3D: figura escondida y la nota hacia la galería a la vista');
    ok(!errores.length, 'sin errores en la consola' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
} finally {
  await browser.close();
  servidor.close();
}
console.log(fallos ? `\n${fallos} fallos` : '\ntodo en orden (lo que se ve lo dicen las capturas y una persona)');
process.exit(fallos ? 1 : 0);
