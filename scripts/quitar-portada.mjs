// Casa La Cantina · deja UNA portada y quita la otra y el mando de la reunión (PLIEGO §5: el mando nunca viaja
// al sitio del cliente). Uso (desde la carpeta de la web):  node scripts/quitar-portada.mjs a   (o b: la que se QUEDA)
// Lo comprueba scripts/probar-quitar.mjs sobre una copia (README, «Quitar el mando»).
//
// Qué hace, con las marcas que hay en el código:
//  - borra los bloques «MANDO DE PORTADA» (index.html, js/portada-comun.js y css/estilo.css) y las líneas
//    marcadas «solo-mando-portada» y «solo-revision» (el rótulo de fotos provisionales);
//  - borra las líneas «solo-portada-<la otra>» (la precarga de su imagen y su import);
//  - si se queda la B: el <head> pone data-portada="b" y enlaza css/portada-b.css;
//  - borra js/portada-<otra>.js, css/portada-<otra>.css y las imágenes que solo usaba la otra.
// Se niega a escribir si un fichero pierde más líneas de las que tocan las marcas (PLIEGO §6, «Parchear archivos»).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const deja = (process.argv[2] || '').toLowerCase();
if (!['a', 'b'].includes(deja)) { console.error('Uso: node scripts/quitar-portada.mjs a|b  (la portada que se QUEDA)'); process.exit(2); }
const quita = deja === 'a' ? 'b' : 'a';
const Q = quita.toUpperCase(), D = deja.toUpperCase();
const L = f => path.join(RAIZ, f);
const existe = f => fs.existsSync(L(f));
const lee = f => fs.readFileSync(L(f), 'utf8').replace(/\r\n/g, '\n');   // CRLF fuera: si no, los cortes no encuentran nada

if (!lee('index.html').includes('MANDO DE PORTADA') && !existe(`js/portada-${quita}.js`)) {
  console.error(`La portada ${Q} y el mando ya no están: no hay nada que quitar.`); process.exit(1);
}

// bloque entre la línea que abre la marca y la que la cierra (ambas incluidas); devuelve también cuántas quitó
function sinBloque(s, marca) {
  const fuera = []; let dentro = 0, quitadas = 0;
  for (const l of s.split('\n')) {
    const cierra = l.includes('/' + marca);
    const abre = !cierra && new RegExp(`(^|[^/])${marca}\\b`).test(l);
    if (abre) { dentro++; quitadas++; continue; }
    if (cierra) { dentro = Math.max(0, dentro - 1); quitadas++; continue; }
    if (dentro) { quitadas++; continue; }
    fuera.push(l);
  }
  if (dentro) throw new Error(`el bloque ${marca} no se cierra`);
  return [fuera.join('\n'), quitadas];
}
const sinLineas = (s, marca) => { const a = s.split('\n'); const b = a.filter(l => !l.includes(marca)); return [b.join('\n'), a.length - b.length]; };
// en las líneas que se quedan, la marca sobra: fuera el comentario, la línea sigue
const sinMarca = (s, marca) => s.replace(new RegExp(`\\s*(<!--\\s*${marca}\\s*-->|//\\s*${marca})`, 'g'), '');

// cambia un fichero y comprueba que solo pierde las líneas que tocan las marcas y que sigue teniendo lo esencial
function cambia(f, pasos, esencial) {
  const antes = lee(f);
  let s = antes, quitadas = 0;
  for (const p of pasos) { const r = p(s); if (Array.isArray(r)) { s = r[0]; quitadas += r[1]; } else s = r; }
  const perdidas = antes.split('\n').length - s.split('\n').length;
  if (perdidas !== quitadas) throw new Error(`${f}: pierde ${perdidas} líneas y las marcas solo tocan ${quitadas}; no se escribe`);
  for (const e of esencial) if (!s.includes(e)) throw new Error(`${f}: tras quitar ya no está «${e}»; no se escribe`);
  return () => { fs.writeFileSync(L(f), s); console.log(`${f}: −${quitadas} líneas`); };
}

const refs = t => [...t.matchAll(/(?:img|data)\/[\w./-]+\.(?:webp|jpg|jpeg|png|svg|json)/g)].map(m => m[0]);
const candidatos = new Set([
  ...(existe(`js/portada-${quita}.js`) ? refs(lee(`js/portada-${quita}.js`)) : []),
  ...(existe(`css/portada-${quita}.css`) ? refs(lee(`css/portada-${quita}.css`)) : []),
  ...lee('index.html').split('\n').filter(l => l.includes(`solo-portada-${quita}`)).flatMap(refs),
]);

let escribir;
try {
  escribir = [
    cambia('index.html', [
      s => sinBloque(s, 'MANDO DE PORTADA'),
      s => sinLineas(s, 'solo-mando-portada'),
      s => sinLineas(s, 'solo-revision'),
      s => sinLineas(s, `solo-portada-${quita}`),
      s => sinMarca(s, `solo-portada-${deja}`),
      s => (deja === 'b' ? s.replace("h.dataset.portada = 'a';", "h.dataset.portada = 'b';").replace('href="css/portada-a.css" id="css-portada"', 'href="css/portada-b.css" id="css-portada"') : s),
    ], ['</html>', 'id="portada"', `h.dataset.portada = '${deja}'`, `css/portada-${deja}.css`]),
    cambia('js/portada-comun.js', [
      s => sinBloque(s, 'MANDO DE PORTADA'),
      s => sinLineas(s, 'solo-mando-portada'),
      s => sinLineas(s, `solo-portada-${quita}`),
      s => sinMarca(s, `solo-portada-${deja}`),
    ], ['export function arrancar', `import('./portada-${deja}.js')`, 'export function recursos']),
    cambia('css/estilo.css', [
      s => sinBloque(s, 'MANDO DE PORTADA'),
      s => sinLineas(s, 'solo-revision'),
    ], ['.cookies:not([hidden])', '.portada {']),
  ];
} catch (e) { console.error('✘ ' + e.message); process.exit(1); }
escribir.forEach(f => f());

// ---- ficheros de la otra portada, y las imágenes que ya no usa nadie ----
for (const f of [`js/portada-${quita}.js`, `css/portada-${quita}.css`]) if (existe(f)) { fs.rmSync(L(f)); console.log('borrado ' + f); }
const textos = [];
const recoge = d => { if (!existe(d)) return; for (const e of fs.readdirSync(L(d), { withFileTypes: true })) {
  const r = path.posix.join(d, e.name);
  if (e.isDirectory()) { if (e.name !== 'vendor') recoge(r); }
  else if (/\.(js|mjs|css|html|json)$/.test(e.name)) textos.push(lee(r));
} };
recoge('js'); recoge('css'); recoge('data');
for (const f of fs.readdirSync(RAIZ)) if (f.endsWith('.html')) textos.push(lee(f));
for (const c of candidatos) {
  const nombre = path.posix.basename(c);
  if (!existe(c) || textos.some(t => t.includes(c) || t.includes(nombre))) continue;
  fs.rmSync(L(c)); console.log('borrado ' + c);
}
console.log(`Listo: queda la portada ${D}; la ${Q} y el mando, fuera.`);
