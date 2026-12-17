/* ------------------------------------------------------------------
   El valle, ahora · la escena 3D: «La etapa, desde casa».

   El valle real entre Vilarmayor, Grandas de Salime y la presa: MDT05 y
   ortofoto PNOA del IGN en una caja de 10,6 × 11 km, sin exagerar, cortada
   como una maqueta (los bordes, de pizarra). Encima, el Camino Primitivo
   de OSM (etapas 6 y 7) en el amarillo de sus flechas, un peregrino que
   se lleva con el control «Camino» y, desde el punto en que el Camino pasa
   más cerca, el desvío a pie hasta la puerta (2,8 km, ruta de OSM).
   «El valle» orbita la casa; «El Camino» va detrás del peregrino.
   El sol y la luna son los de ahora en Vilarmayor (sol.js). La dirección
   de la luz cambia solo cuando cambia la hora, y la sombra se rehace en
   ese mismo fotograma; sin sombra con la luz a menos de ~4°.
   Se pinta solo cuando algo cambia; se para fuera de pantalla.
   Relieve MDT05 y ortofoto PNOA © IGN (CC BY 4.0); Camino, lugares y
   embalse © colaboradores de OpenStreetMap (ODbL).
   ------------------------------------------------------------------ */
import * as THREE from '../vendor/three.module.min.js';
import { luz } from './luz.js';
import { sol, luna, instante } from './sol.js';
import * as D from './datos.js';

const pedir = url => fetch(url, { priority: 'low' }).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); });

// colores (sRGB, '#hex'): el amarillo de las flechas del Camino, la cal del desvío, la casa (pared lima y pizarra)
const AMARILLO = '#F2C33D', CAL = '#F2F4F1', LIMA = '#C6D597', PIZARRA = '#33373E', CANTINA = '#0084B4';

/* ---------- el cielo: cúpula con degradado, halo y disco del sol, estrellas ---------- */
const VERT_CIELO = `varying vec3 vDir;
void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const FRAG_CIELO = `uniform vec3 uCen; uniform vec3 uHor; uniform vec3 uHalo; uniform vec3 uSol; uniform float uNoche; uniform float uSolVis;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir); float h = d.y;
  vec3 col = mix(uHor, uCen, pow(smoothstep(-.02, .55, h), .62));
  float sd = max(dot(d, uSol), 0.0);
  col += uHalo * (pow(sd, 5.0) * .3 + pow(sd, 48.0) * .5) * uSolVis;
  col += vec3(1.0, .93, .82) * smoothstep(.99955, .99975, sd) * 3.0 * step(-.01, uSol.y);
  if (uNoche > .01) {
    vec3 q = d * 260.0, id = floor(q), f = fract(q) - .5;
    float est = step(.9972, hash(id)) * smoothstep(.22, .0, length(f)) * smoothstep(.0, .18, h);
    col += vec3(.85, .9, 1.0) * est * uNoche * (.45 + .9 * hash(id + 7.0));
  }
  col = mix(col, uHor * .82, smoothstep(.0, -.12, h));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function texturaLuna(fase) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), r = 50;
  const halo = x.createRadialGradient(64, 64, r * .9, 64, 64, 64);
  halo.addColorStop(0, 'rgba(210,220,255,.28)'); halo.addColorStop(1, 'rgba(210,220,255,0)');
  x.fillStyle = halo; x.fillRect(0, 0, 128, 128);
  x.fillStyle = 'rgba(70,78,98,.55)'; x.beginPath(); x.arc(64, 64, r, 0, Math.PI * 2); x.fill();
  const creciente = fase < .5, k = Math.cos(fase * 2 * Math.PI);
  x.fillStyle = '#eef0ea';
  x.beginPath();
  x.arc(64, 64, r, -Math.PI / 2, Math.PI / 2, !creciente);
  x.ellipse(64, 64, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === creciente);
  x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Malla de la rejilla de cotas. */
function malla(G) {
  const g = new THREE.PlaneGeometry(G.x1 - G.x0, G.z1 - G.z0, G.nx - 1, G.nz - 1);
  g.rotateX(-Math.PI / 2);
  g.translate((G.x0 + G.x1) / 2, 0, (G.z0 + G.z1) / 2);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) p.setY(k, G.h[k] / 10);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Los cuatro bordes de la maqueta: del relieve hasta `fondo`, en pizarra (se ve que es un corte, no el fin del mundo). */
function bordes(G, alturaEn, fondo) {
  const pos = [], idx = [];
  const lado = pts => {
    const o = pos.length / 3;
    pts.forEach(([x, z]) => { pos.push(x, alturaEn(x, z) - .5, z, x, fondo, z); });
    for (let k = 0; k < pts.length - 1; k++) { const a = o + k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  };
  const P = G.paso * 2, xs = [], zs = [];
  for (let x = G.x0; x <= G.x1 + .1; x += P) xs.push(Math.min(x, G.x1));
  for (let z = G.z0; z <= G.z1 + .1; z += P) zs.push(Math.min(z, G.z1));
  lado(xs.map(x => [x, G.z0])); lado(xs.map(x => [x, G.z1]).reverse());
  lado(zs.map(z => [G.x0, z]).reverse()); lado(zs.map(z => [G.x1, z]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Una cinta sobre el terreno por los puntos xz (planos); `rayas` deja huecos (el desvío va a trazos). */
function cinta(xz, alturaEn, ancho, sobre, rayas = 0) {
  const n = xz.length / 2, pos = new Float32Array(n * 6), idx = [];
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
    let tx = xz[b * 2] - xz[a * 2], tz = xz[b * 2 + 1] - xz[a * 2 + 1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const x = xz[k * 2], z = xz[k * 2 + 1];
    for (let s = 0; s < 2; s++) {
      const sg = s ? 1 : -1, px = x - tz * sg * ancho / 2, pz = z + tx * sg * ancho / 2;
      pos.set([px, alturaEn(px, pz) + sobre, pz], (k * 2 + s) * 3);
    }
    if (k < n - 1 && (!rayas || (k % (rayas * 2)) < rayas)) { const o = k * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}

/** Material de cinta: color plano, se desvanece muy cerca de la cámara. */
function materialCinta(color) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying float vDistC;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vDistC = -mvPosition.z;');
    sh.fragmentShader = 'varying float vDistC;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.a *= smoothstep(40.0, 160.0, vDistC);');
  };
  return m;
}

/** La casa, en símbolo: el cubo con el tejado a cuatro aguas y su remate, con el anexo al norte. Escala real × `k`. */
function casita(k, giro) {
  const g = new THREE.Group();
  const pared = new THREE.MeshLambertMaterial({ color: LIMA }), teja = new THREE.MeshLambertMaterial({ color: PIZARRA });
  const cubo = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.4, 5.2), pared); cubo.position.y = 2.7;
  const tejado = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.9, 4, 1), teja); tejado.rotation.y = Math.PI / 4; tejado.scale.set(1.08, 1, 1); tejado.position.y = 5.4 + .95;
  const remate = new THREE.Mesh(new THREE.ConeGeometry(.22, 1, 8), teja); remate.position.y = 5.4 + 1.9 + .35;
  const anexo = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.0, 4.6), pared); anexo.position.set(.3, 1.5, -4.9);
  const tejA = new THREE.Mesh(new THREE.BoxGeometry(5.4, .3, 5.0), teja); tejA.position.set(.3, 3.15, -4.9); tejA.rotation.x = -.12;
  g.add(cubo, tejado, remate, anexo, tejA);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.rotation.y = -giro * D.RAD;
  g.scale.setScalar(k);
  return g;
}

/**
 * Monta la escena en `lienzo` (un div). Devuelve la API:
 * { canvas, modo(m), girar(g), paso(t), hora(min), cielo(), alturaEn, cam, desmontar() }.
 * Avisa con on.cambio({ pose, modo, t }), on.gesto() y on.perdido().
 */
export async function crearEscena({ lienzo, rotulosEl, meta, base, version, movil, ligera, reducido, dia, minuto, t0, on = {} }) {
  const v = version ? '?v=' + version : '';
  const chico = movil || ligera;
  const kk = chico ? 'm' : 'e';
  const cargador = new THREE.TextureLoader();
  const tex = url => new Promise((ok, mal) => cargador.load(url, ok, undefined, mal));
  const [buf, orto] = await Promise.all([pedir(base + meta[kk].bin + v), tex(base + meta[kk].orto + v)]);
  const G = D.rejilla(meta.caja, meta[kk], buf);
  const { alturaEn } = D.funcionAltura(G);
  const cam = D.camino(meta);

  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: !chico, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !ligera;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.className = 'cv-canvas';
  lienzo.prepend(canvas);
  const dprMax = Math.min(devicePixelRatio || 1, ligera ? 1 : 1.5);
  let dpr = dprMax;
  renderer.setPixelRatio(dpr);
  orto.colorSpace = THREE.SRGBColorSpace;
  orto.anisotropy = Math.min(chico ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  orto.wrapS = orto.wrapT = THREE.ClampToEdgeWrapping;

  let raf = 0, enPantalla = true, visible = !document.hidden, vivo = true, tAnt = 0, lentos = 0, cuadros = 0;
  let arrastrando = false, px0 = 0, idP = null;
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(55, 1, 20, 60000);

  /* ---------- el terreno y los bordes de la maqueta ---------- */
  let minimo = Infinity; for (let k = 0; k < G.h.length; k++) if (G.h[k] < minimo) minimo = G.h[k];
  const fondo = minimo / 10 - 140;
  const terreno = new THREE.Mesh(malla(G), new THREE.MeshLambertMaterial({ map: orto }));
  terreno.receiveShadow = true; terreno.castShadow = true; terreno.matrixAutoUpdate = false;
  const corte = new THREE.Mesh(bordes(G, alturaEn, fondo), new THREE.MeshLambertMaterial({ color: '#3A3F46' }));
  corte.matrixAutoUpdate = false;
  escena.add(terreno, corte);

  /* ---------- el Camino, el desvío a pie y el peregrino ---------- */
  const anchoC = chico ? 22 : 16;
  const camino = new THREE.Mesh(cinta(meta.camino.xz, alturaEn, anchoC, 3), materialCinta(AMARILLO));
  camino.renderOrder = 2; camino.frustumCulled = false;
  const desvio = cam.desvio ? new THREE.Mesh(cinta(cam.desvio.xz, alturaEn, anchoC * .7, 3, 3), materialCinta(CAL)) : null;
  if (desvio) { desvio.renderOrder = 3; desvio.frustumCulled = false; escena.add(desvio); }
  escena.add(camino);
  const peregrino = new THREE.Group();
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 70, 8), new THREE.MeshBasicMaterial({ color: CAL }));
  palo.position.y = 35;
  const bola = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 12), new THREE.MeshBasicMaterial({ color: CANTINA }));
  bola.position.y = 80;
  const aro = new THREE.Mesh(new THREE.TorusGeometry(16, 3.2, 8, 28), new THREE.MeshBasicMaterial({ color: AMARILLO }));
  aro.position.y = 80;
  peregrino.add(palo, bola, aro);
  escena.add(peregrino);
  let tP = Math.max(0, Math.min(cam.n - 1, t0 ?? cam.cercano.i));
  function ponerPeregrino() {
    const [x, z] = cam.en(tP);
    peregrino.position.set(x, alturaEn(x, z), z);
  }
  ponerPeregrino();

  /* ---------- la casa: en símbolo y a ×7 (la real son 6 m; desde 5 km serían dos píxeles). Lo dice el pie. ---------- */
  const casa = casita(7, meta.casa.fachadaOeste || 14.2);
  casa.position.set(0, alturaEn(0, 0) - 1, 0);
  escena.add(casa);

  /* ---------- cielo, luces y niebla ---------- */
  const u = {
    uCen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uHalo: { value: new THREE.Color() },
    uSol: { value: new THREE.Vector3(0, 1, 0) }, uNoche: { value: 0 }, uSolVis: { value: 1 },
  };
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT_CIELO, fragmentShader: FRAG_CIELO, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
  cupula.scale.setScalar(40000); cupula.frustumCulled = false; cupula.renderOrder = -1;
  escena.add(cupula);
  const lunaMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const lunaS = new THREE.Sprite(lunaMat); lunaS.scale.setScalar(1100); escena.add(lunaS);
  let faseHecha = -1;

  const luzSol = new THREE.DirectionalLight('#ffffff', 2);
  luzSol.castShadow = renderer.shadowMap.enabled;
  const tam = chico ? 2048 : 4096;
  luzSol.shadow.mapSize.set(tam, tam);
  Object.assign(luzSol.shadow.camera, { left: -8200, right: 8200, top: 8200, bottom: -8200, near: 2000, far: 50000 });
  luzSol.shadow.camera.updateProjectionMatrix();
  luzSol.shadow.bias = -.0002; luzSol.shadow.normalBias = chico ? 16 : 9;
  const centro = new THREE.Vector3((G.x0 + G.x1) / 2, 600, (G.z0 + G.z1) / 2);
  luzSol.target.position.copy(centro);
  escena.add(luzSol, luzSol.target);
  const hemi = new THREE.HemisphereLight('#bfd2e8', '#4a4030', 1);
  escena.add(hemi);
  escena.fog = new THREE.FogExp2('#cfdde8', 4e-5);
  const srgb = (c, rgb) => c.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
  const dirV = (az, alt) => new THREE.Vector3(...D.direccion(az, alt));

  const dirLuna = new THREE.Vector3(0, -1, 0);
  let horaMin = minuto, luzPendiente = true, ultimoCielo = null;
  /** Pone el cielo de la hora; la dirección de la luz y la sombra, SOLO aquí y en el mismo fotograma. */
  function ponerCielo() {
    const t = instante(dia, horaMin), so = sol(t), lu = luna(t), L = luz(so.alt);
    const dSol = dirV(so.az, so.alt), dLuna = dirV(lu.az, lu.alt);
    srgb(u.uCen.value, L.cen); srgb(u.uHor.value, L.hor); srgb(u.uHalo.value, L.halo);
    u.uSol.value.copy(dSol); u.uNoche.value = L.noche;
    u.uSolVis.value = Math.min(1, Math.max(0, (so.alt + 8) / 8));
    escena.fog.color.copy(u.uHor.value).multiplyScalar(.9);
    escena.fog.density = 4e-5 * (1 + .6 * L.noche);
    renderer.toneMappingExposure = L.exp;
    const deLuna = so.alt < -4 && lu.alt > 2;
    const dLuz = deLuna ? dLuna : (so.alt > -2 ? dSol : dLuna);
    srgb(luzSol.color, deLuna ? [.66, .74, .92] : L.sol);
    luzSol.intensity = deLuna ? .12 + .38 * lu.fraccion : L.i;
    luzSol.position.copy(dLuz).multiplyScalar(24000).add(centro);
    // sin sombra con la luz a menos de ~4° (se estira kilómetros y barre el valle)
    luzSol.castShadow = renderer.shadowMap.enabled && luzSol.intensity > .08 && dLuz.y > .07;
    renderer.shadowMap.needsUpdate = true;
    srgb(hemi.color, L.hc); srgb(hemi.groundColor, L.hs);
    hemi.intensity = L.hi * (1.8 + .8 * L.noche);
    lunaS.visible = lu.alt > -2 && L.noche > .05;
    dirLuna.copy(dLuna);
    lunaMat.opacity = Math.min(1, L.noche * 1.4);
    const f = Math.round(lu.fase * 40) / 40;
    if (f !== faseHecha) { lunaMat.map?.dispose(); lunaMat.map = texturaLuna(f); lunaMat.needsUpdate = true; faseHecha = f; }
    ultimoCielo = { so, lu };
  }

  /* ---------- la cámara: pose actual, objetivo y el gesto ---------- */
  const optsV = { dist: chico ? 6000 : 5200, alto: chico ? 2600 : 2300 };
  let modo = 'valle', rumboV = 118, desfaseC = 0;          // de inicio, desde el oeste-noroeste: la casa delante, Grandas y la presa detrás
  const objetivo = () => (modo === 'valle'
    ? D.poseValle(rumboV, alturaEn, optsV)
    : (() => { const p = D.poseCamino(cam, tP, alturaEn); return desfaseC ? girarAlrededor(p, desfaseC) : p; })());
  // en «El Camino», arrastrar gira la cámara alrededor del peregrino (y vuelve detrás de él al mover el Camino)
  function girarAlrededor(p, g) {
    const [x, z] = cam.en(tP), y = alturaEn(x, z), dx = p.pos[0] - x, dz = p.pos[2] - z, a = g * D.RAD;
    const nx = dx * Math.cos(a) - dz * Math.sin(a), nz = dx * Math.sin(a) + dz * Math.cos(a);
    const pos = [x + nx, 0, z + nz]; pos[1] = Math.max(p.pos[1], alturaEn(pos[0], pos[2]) + 140);
    const vv = [x - pos[0], y - pos[1], z - pos[2]];
    return { ...p, pos, rumbo: D.rumboDe(vv[0], vv[2]), elev: Math.atan2(vv[1], Math.hypot(vv[0], vv[2])) / D.RAD };
  }
  let pose = objetivo(), desde = null, hacia = null, tAnim = 0, durAnim = 1, siguiendo = false;
  let giroV = 0;
  function aplicarPose(p) {
    camara.position.set(...p.pos);
    const { f, u: up } = D.ejes(p);
    camara.up.set(...up);
    camara.lookAt(p.pos[0] + f[0], p.pos[1] + f[1], p.pos[2] + f[2]);
    const asp = (lienzo.clientWidth || 1) / (lienzo.clientHeight || 1);
    camara.aspect = asp;
    camara.fov = D.fovVertical(p.hfov, asp);
    camara.updateProjectionMatrix();
    lunaS.position.copy(dirLuna).multiplyScalar(30000).add(camara.position);
  }
  const suave = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function irA(p, dur = 1.6) {
    if (reducido || dur === 0) { pose = p; desde = hacia = null; pedir1(); return; }
    desde = { ...pose, pos: pose.pos.slice() }; hacia = p; tAnim = 0; durAnim = dur; pedir1();
  }

  /* ---------- rótulos (DOM): lugares, la casa y el peregrino ---------- */
  const rot = [];
  const hazRotulo = (o, clase, texto, sub) => {
    const el = document.createElement('span');
    el.className = 'cv-rotulo ' + clase;
    el.innerHTML = `<b></b>${sub ? '<small></small>' : ''}`;
    el.querySelector('b').textContent = texto;
    if (sub) el.querySelector('small').textContent = sub;
    rotulosEl.append(el);
    const r = { el, x: o.x, y: o.y, z: o.z, clase, prioridad: o.prioridad ?? 2, visto: true, w: 0 };
    rot.push(r);
    return r;
  };
  for (const l of meta.lugares) {
    const sobre = l.tipo === 'pico' ? 12 : l.tipo === 'agua' || l.tipo === 'rio' ? 4 : 20;
    hazRotulo({ x: l.x, z: l.z, y: alturaEn(l.x, l.z) + sobre, prioridad: l.prioridad }, l.tipo, l.nombre, l.tipo === 'pico' && l.ele ? D.fmtM(l.ele) : null);
  }
  const rCasa = hazRotulo({ x: 0, z: 0, y: alturaEn(0, 0) + 70, prioridad: 0 }, 'casa', 'Casa La Cantina');
  const rPeregrino = hazRotulo({ x: 0, z: 0, y: 0, prioridad: 0 }, 'peregrino', 'Camino Primitivo');

  let ultVis = 0;
  function colocarRotulos(forzarVis) {
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    const pr = D.proyector(pose, W, H);
    const ahoraT = performance.now(), toca = forzarVis || ahoraT - ultVis > 220;
    if (toca) ultVis = ahoraT;
    const [px, pz] = cam.en(tP);
    rPeregrino.x = px; rPeregrino.z = pz; rPeregrino.y = alturaEn(px, pz) + 100;
    const usados = [];
    const orden = rot.slice().sort((a, b) => a.prioridad - b.prioridad);
    for (const r of orden) {
      const p = pr(r.x, r.y, r.z);
      let ver = !!p && p[0] > -40 && p[0] < W + 40 && p[1] > 8 && p[1] < H + 10;
      // en «El Camino», solo lo cercano y lo importante (de lejos, en picado, todo se amontona)
      if (ver && modo === 'camino' && r.prioridad > 2) ver = false;
      if (ver && toca) r.visto = D.seVe(pose.pos, r.x, r.y, r.z, alturaEn, 12);
      if (ver) ver = r.visto;
      if (ver) {
        r.w = r.w || (r.el.firstChild.offsetWidth || 90) + 8;
        const w = r.w, h = r.clase === 'pico' ? 40 : 28;
        const cx = Math.min(Math.max(p[0], 8 + w / 2), W - 8 - w / 2), x0 = cx - w / 2, y0 = p[1] - h - 14;
        if (usados.some(c => x0 < c[2] && x0 + w > c[0] && y0 < c[3] && y0 + h > c[1])) ver = false;
        else { usados.push([x0, y0, x0 + w, y0 + h]); r.dx = cx - p[0]; }
      }
      r.el.classList.toggle('cv-visible', ver);
      if (ver) { r.el.style.transform = `translate3d(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px, 0)`; r.el.style.setProperty('--dx', `${(r.dx || 0).toFixed(1)}px`); }
    }
  }

  /* ---------- tamaño y calidad ---------- */
  let W0 = 0, H0 = 0;
  function medir() {
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    if (!W || !H || (W === W0 && H === H0)) return;
    W0 = W; H0 = H;
    renderer.setSize(W, H, false);
    pedir1();
  }
  const ro = new ResizeObserver(medir); ro.observe(lienzo);

  const verFps = new URLSearchParams(location.search).has('fps');
  let fpsEl = null; const marcas = [];
  if (verFps) { fpsEl = document.createElement('output'); fpsEl.className = 'cv-fps'; lienzo.append(fpsEl); }

  /* ---------- el bucle: solo cuando algo cambia ---------- */
  function pedir1() { if (!raf && vivo && enPantalla && visible) raf = requestAnimationFrame(cuadro); }
  function cuadro(t) {
    raf = 0;
    const dt = tAnt ? Math.min(.1, (t - tAnt) / 1000) : 1 / 60; tAnt = t;
    let sigue = false;
    if (hacia) {
      tAnim = Math.min(1, tAnim + dt / durAnim);
      pose = D.mezclaPose(desde, hacia, suave(tAnim));
      // la altura va por delante al subir y por detrás al bajar: no se atraviesa la ladera
      const sube = hacia.pos[1] > desde.pos[1], ty = sube ? 1 - Math.pow(1 - tAnim, 3) : Math.pow(tAnim, 3);
      pose.pos[1] = Math.max(desde.pos[1] + (hacia.pos[1] - desde.pos[1]) * ty, alturaEn(pose.pos[0], pose.pos[2]) + 120);
      if (tAnim >= 1) { pose = hacia; hacia = desde = null; } else sigue = true;
    } else if (siguiendo) {
      // en «El Camino», la cámara alcanza al peregrino con suavidad (con movimiento reducido, de golpe)
      const ob = objetivo(), k = reducido ? 1 : 1 - Math.exp(-dt * 7);
      pose = D.mezclaPose(pose, ob, k);
      pose.pos[1] = Math.max(pose.pos[1], alturaEn(pose.pos[0], pose.pos[2]) + 120);
      const falta = Math.hypot(ob.pos[0] - pose.pos[0], ob.pos[1] - pose.pos[1], ob.pos[2] - pose.pos[2]);
      if (falta < .5) { pose = ob; siguiendo = false; } else sigue = true;
    }
    if (Math.abs(giroV) > .01 && !arrastrando) {
      girarYa(giroV * dt * 60); giroV *= Math.pow(.86, dt * 60); sigue = true;
    } else if (!arrastrando) giroV = 0;
    if (luzPendiente) { ponerCielo(); luzPendiente = false; }
    aplicarPose(pose);
    renderer.render(escena, camara);
    colocarRotulos(!sigue);
    on.cambio && on.cambio({ pose, modo, t: tP });
    // calidad automática: muchos cuadros lentos seguidos en movimiento → baja la resolución
    if (sigue || arrastrando) {
      cuadros++;
      if (dt > 1 / 34) lentos++;
      if (cuadros >= 40) {
        if (lentos > 24 && dpr > .75) { dpr = Math.max(.75, dpr - .35); renderer.setPixelRatio(dpr); W0 = 0; medir(); }
        cuadros = lentos = 0;
      }
    }
    if (verFps) {
      marcas.push(t); while (marcas.length && t - marcas[0] > 1000) marcas.shift();
      fpsEl.textContent = `${marcas.length} fps, dpr ${dpr.toFixed(2)}`;
      sigue = true;
    }
    if (sigue || arrastrando) pedir1(); else tAnt = 0;
  }

  /* ---------- el gesto: arrastrar a los lados gira (touch-action: pan-y deja bajar la página) ---------- */
  function girarYa(grados) {
    if (hacia) { pose = hacia; hacia = desde = null; }
    if (modo === 'valle') { rumboV = (rumboV + grados + 360) % 360; pose = objetivo(); }
    else { desfaseC = (desfaseC + grados + 360) % 360; pose = objetivo(); siguiendo = false; }
    on.gesto && on.gesto();
    pedir1();
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    arrastrando = true; idP = e.pointerId; px0 = e.clientX; giroV = 0;
    canvas.setPointerCapture(e.pointerId);
    lienzo.classList.add('cv-arrastra');
  });
  canvas.addEventListener('pointermove', e => {
    if (!arrastrando || e.pointerId !== idP) return;
    const dx = e.clientX - px0; px0 = e.clientX;
    const g = -dx * (120 / (lienzo.clientWidth || 800));      // un tercio de vuelta por un ancho de lienzo
    giroV = giroV * .5 + g * .5;
    girarYa(g);
  });
  const soltar = e => {
    if (!arrastrando || (e && e.pointerId !== idP)) return;
    arrastrando = false; lienzo.classList.remove('cv-arrastra');
    if (reducido) giroV = 0;
    pedir1();
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);
  canvas.addEventListener('lostpointercapture', soltar);
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: 8, ArrowRight: -8 }[e.key];
    if (k == null) return;
    e.preventDefault();
    girarYa(k);
  });

  /* ---------- pausa fuera de pantalla y con la pestaña oculta ---------- */
  const io = new IntersectionObserver(es => { enPantalla = es[es.length - 1].isIntersecting; if (enPantalla) pedir1(); }, { rootMargin: '120px 0px' });
  io.observe(lienzo);
  const visib = () => { visible = !document.hidden; if (visible) pedir1(); };
  document.addEventListener('visibilitychange', visib);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on.perdido && on.perdido(); });

  /* ---------- primer cuadro: compilar y subir texturas antes de enseñar ---------- */
  ponerCielo(); luzPendiente = false;
  aplicarPose(pose);
  medir();
  if (renderer.compileAsync) await renderer.compileAsync(escena, camara);
  renderer.initTexture?.(orto);
  renderer.render(escena, camara);
  colocarRotulos(true);

  return {
    canvas, cam, alturaEn,
    modo(m) {
      if (m === modo) return;
      modo = m; desfaseC = 0; siguiendo = false;
      irA(objetivo(), m === 'camino' ? 1.8 : 2);
    },
    /** mueve el peregrino al punto t del Camino (0 … n-1); en «El Camino» la cámara le sigue */
    paso(t) {
      tP = Math.max(0, Math.min(cam.n - 1, t)); ponerPeregrino();
      if (modo === 'camino' && !hacia) { desfaseC = 0; siguiendo = true; }
      else if (modo === 'camino' && hacia) hacia = objetivo();
      pedir1();
    },
    girar: g => girarYa(g),
    hora(min) { horaMin = min; luzPendiente = true; pedir1(); },
    cielo: () => ultimoCielo,
    desmontar() {
      vivo = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', visib);
      escena.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose(); m.dispose(); }); });
      renderer.dispose(); canvas.remove(); rotulosEl.textContent = '';
    },
  };
}
