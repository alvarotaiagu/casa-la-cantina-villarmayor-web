/* ------------------------------------------------------------------
   La casa por dentro · la escena (agente Dentro y Valle).

   El gesto: el tejado de pizarra se levanta entero, como la tapa de una
   caja, y tira de él su remate de cinc, que sube primero. Tres paradas:
     Cerrada     la casa como se ve desde la explanada;
     Altillo     el remate y la tapa suben: debajo, el altillo con sus camas;
     Planta baja la tapa sube más y se lleva el altillo colgado; los muros
                 se cortan a la altura de la cintura y el tejado del anexo
                 se abre como una trampilla: el salón, la cocina, el
                 dormitorio y los baños.
   Al volver, la tapa baja y el remate asienta el último.
   Arrastrar a los lados gira la casa (touch-action: pan-y). Tocar una
   estancia (o su rótulo) abre sus fotos con CANTINA.abrirFoto.
   Se pinta solo cuando algo cambia; se para fuera de pantalla.
   ------------------------------------------------------------------ */
import * as THREE from '../vendor/three.module.min.js';
import { construir } from './modelo.js';

export const PARADAS = [
  { id: 'cerrada', nombre: 'Cerrada', elev: 24, dist: 1, remate: 0, tapa: 0, altillo: 0, corte: 99, anexo: 0, mira: 1.3, ver: [] },
  { id: 'altillo', nombre: 'Altillo', elev: 33, dist: 1, remate: .9, tapa: 5.2, altillo: 0, corte: 99, anexo: 0, mira: 2.4, ver: ['altillo', 'fuera'] },
  { id: 'baja', nombre: 'Planta baja', elev: 55, dist: 1.06, remate: .9, tapa: 10, altillo: 6.8, corte: 1.15, anexo: 1, mira: .8, ver: ['salon', 'cocina', 'dormitorio', 'banos', 'aseo', 'fuera'] },
];
const RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const suave = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const tramo = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/**
 * Monta la escena. Devuelve { canvas, ir(i), parada(), girar(g), tocar(x, y), proyectar(id), desmontar() }.
 * on.parada(i), on.toque({ estancia, abierta }), on.perdido().
 */
export function crearEscena({ lienzo, rotulosEl, D, movil, ligera, reducido, on = {} }) {
  const chico = movil || ligera;
  const renderer = new THREE.WebGLRenderer({ antialias: !chico, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = !ligera;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor?.(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'cd-canvas';
  lienzo.prepend(canvas);
  let dpr = Math.min(devicePixelRatio || 1, ligera ? 1 : 1.75);
  renderer.setPixelRatio(dpr);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(32, 1, .5, 200);
  const M = construir(D);
  escena.add(M.raiz);
  M.raiz.traverse(o => { if (o.isMesh && !renderer.shadowMap.enabled) { o.castShadow = false; o.receiveShadow = false; } });

  // la tapa del corte: una losa oscura sobre cada muro cortado (el «poché» de un plano), a la altura del corte
  const mCorte = new THREE.MeshBasicMaterial({ color: '#2B2F35' });
  const tapas = M.cortables.map(c => {
    const p = c.mesh.geometry.parameters, y0 = c.mesh.position.y - p.height / 2, y1 = c.mesh.position.y + p.height / 2;
    const t = new THREE.Mesh(new THREE.PlaneGeometry(p.width, p.depth).rotateX(-Math.PI / 2), mCorte);
    t.position.set(c.mesh.position.x, 0, c.mesh.position.z); t.visible = false;
    escena.add(t);
    return { t, y0, y1 };
  });

  /* luz fija (la de una mañana clara desde el sureste): la sombra se rehace solo cuando algo se mueve */
  const hemi = new THREE.HemisphereLight('#E9F1F7', '#6F6A5E', 1.5);
  const sol = new THREE.DirectionalLight('#FFF4E2', 2.1);
  sol.position.set(14, 22, 16); sol.target.position.set(2.5, 0, 0);
  sol.castShadow = renderer.shadowMap.enabled;
  sol.shadow.mapSize.set(chico ? 1024 : 2048, chico ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 });
  sol.shadow.camera.updateProjectionMatrix();
  sol.shadow.bias = -.0004; sol.shadow.normalBias = .02;
  escena.add(hemi, sol, sol.target);

  /* ---------- estado ---------- */
  let i = 0, desde = PARADAS[0], hacia = PARADAS[0], t = 1, dur = 1.6, abre = true;
  let az = 128, azV = 0;                    // rumbo desde el que se mira: de inicio, desde el sureste (la explanada y la fachada sur)
  const estado = { ...PARADAS[0] };
  let raf = 0, vivo = true, enPantalla = true, visible = !document.hidden, tAnt = 0, lentos = 0, cuadros = 0;

  function aplicar() {
    // al abrir, el remate sube primero (0-35 %) y luego la tapa; al cerrar, la tapa baja y el remate asienta al final
    const p = suave(t);
    const pr = abre ? suave(tramo(t, 0, .35)) : suave(tramo(t, .65, 1));
    const pt = abre ? suave(tramo(t, .2, 1)) : suave(tramo(t, 0, .8));
    estado.remate = lerp(desde.remate, hacia.remate, pr);
    estado.tapa = lerp(desde.tapa, hacia.tapa, pt);
    estado.altillo = lerp(desde.altillo, hacia.altillo, abre ? suave(tramo(t, .3, 1)) : suave(tramo(t, 0, .7)));
    estado.corte = lerp(Math.min(desde.corte, 4), Math.min(hacia.corte, 4), p);
    estado.anexo = lerp(desde.anexo, hacia.anexo, p);
    estado.elev = lerp(desde.elev, hacia.elev, p); estado.dist = lerp(desde.dist, hacia.dist, p); estado.mira = lerp(desde.mira, hacia.mira, p);
    M.remate.position.y = D.medidas.cumbrera + estado.remate;
    M.tapa.position.y = D.medidas.alero + estado.tapa;
    M.tapa.rotation.x = Math.sin(Math.min(1, estado.tapa / 3) * Math.PI) * .05;   // se mece un poco al subir, como una tapa de verdad
    M.altillo.position.y = estado.altillo;
    M.tapaAnexo.rotation.z = estado.anexo * 1.75;
    const corte = estado.corte > 3.9 ? 50 : estado.corte;
    M.plano.constant = corte;
    for (const c of tapas) { c.t.visible = corte < c.y1 - .01 && corte > c.y0; c.t.position.y = corte; }
  }

  function camaraEn() {
    const W = lienzo.clientWidth || 1, H = lienzo.clientHeight || 1, asp = W / H;
    camara.aspect = asp;
    // en el móvil (4:5) se aleja para que quepan la casa y la explanada a lo ancho
    const base = 25 * Math.max(1, 1.25 / asp);
    const d = base * estado.dist, e = estado.elev * RAD, a = az * RAD;
    const c = M.centro;
    camara.position.set(c.x + Math.sin(a) * Math.cos(e) * d, estado.mira + Math.sin(e) * d, c.z - Math.cos(a) * Math.cos(e) * d);
    camara.lookAt(c.x, estado.mira, c.z);
    camara.updateProjectionMatrix();
  }

  /* ---------- rótulos (botones del DOM): cada estancia de la parada, sobre su suelo ---------- */
  const rot = D.estancias.map(e => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cd-rotulo'; b.textContent = e.nombre;
    b.dataset.estancia = e.id;
    b.setAttribute('aria-label', `${e.nombre}: ver sus fotos`);
    b.addEventListener('click', () => abrir(e, b));
    rotulosEl.append(b);
    const [x0, z0, x1, z1] = e.rect;
    const y = e.planta === 'altillo' ? D.medidas.altillo + .9 : e.planta === 'fuera' ? D.medidas.explanada + 1.2 : 1.1;
    return { e, b, x: (x0 + x1) / 2, y, z: (z0 + z1) / 2 };
  });
  const v3 = new THREE.Vector3();
  function proyectar(x, y, z) {
    v3.set(x, y, z).project(camara);
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H, v3.z];
  }
  function colocarRotulos() {
    const par = PARADAS[i], quieta = t >= 1, W = lienzo.clientWidth, H = lienzo.clientHeight, usados = [];
    for (const r of rot) {
      const y = r.y + (r.e.planta === 'altillo' ? estado.altillo : 0);
      let [px, py, pz] = proyectar(r.x, y, r.z);
      const ver = quieta && par.ver.includes(r.e.id) && pz < 1 && px > 0 && px < W && py > 0 && py < H;
      r.b.classList.toggle('cd-visible', ver);
      r.b.tabIndex = ver ? 0 : -1;
      r.b.setAttribute('aria-hidden', String(!ver));
      if (!ver) continue;
      // sin choques: si pisa a otro rótulo, se corre arriba o abajo (el suelo sigue respondiendo al toque igual)
      const w = (r.b.offsetWidth || r.e.nombre.length * 7.6 + 24) + 6, h = 40;
      px = Math.min(Math.max(px, w / 2 + 4), W - w / 2 - 4);
      const pisa = yy => usados.some(c => Math.abs(c[0] - px) < (c[2] + w) / 2 && Math.abs(c[1] - yy) < h);
      const sitio = [0, -h, h, -2 * h, 2 * h].map(d => py + d).find(yy => yy > h / 2 && yy < H - h / 2 && !pisa(yy));
      if (sitio != null) py = sitio;
      usados.push([px, py, w]);
      r.b.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }

  function abrir(e, desdeEl) {
    const C = window.CANTINA;
    const ok = !!(C && typeof C.abrirFoto === 'function' && C.abrirFoto(e.foto, desdeEl || canvas));
    on.toque && on.toque({ estancia: e, abierta: ok });
    return ok;
  }

  /* ---------- tamaño, bucle y calidad ---------- */
  let W0 = 0, H0 = 0;
  function medir() {
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    if (!W || !H || (W === W0 && H === H0)) return;
    W0 = W; H0 = H; renderer.setSize(W, H, false); pedir1();
  }
  const ro = new ResizeObserver(medir); ro.observe(lienzo);
  const verFps = new URLSearchParams(location.search).has('fps');
  let fpsEl = null; const marcas = [];
  if (verFps) { fpsEl = document.createElement('output'); fpsEl.className = 'cd-fps'; lienzo.append(fpsEl); }

  function pedir1() { if (!raf && vivo && enPantalla && visible) raf = requestAnimationFrame(cuadro); }
  let sombraSucia = true;
  function cuadro(ts) {
    raf = 0;
    const dt = tAnt ? Math.min(.1, (ts - tAnt) / 1000) : 1 / 60; tAnt = ts;
    let sigue = false;
    if (t < 1) { t = Math.min(1, t + dt / dur); sigue = true; sombraSucia = true; }
    if (Math.abs(azV) > .01 && !arrastrando) { az = (az + azV * dt * 60 + 360) % 360; azV *= Math.pow(.86, dt * 60); sigue = true; }
    else if (!arrastrando) azV = 0;
    aplicar(); camaraEn();
    // la luz no cambia nunca; la sombra se rehace solo en los fotogramas en que algo de la casa se mueve
    if (sombraSucia && renderer.shadowMap.enabled) { renderer.shadowMap.needsUpdate = true; sombraSucia = false; }
    renderer.render(escena, camara);
    colocarRotulos();
    if (sigue || arrastrando) {
      cuadros++; if (dt > 1 / 34) lentos++;
      if (cuadros >= 40) { if (lentos > 24 && dpr > .75) { dpr = Math.max(.75, dpr - .35); renderer.setPixelRatio(dpr); W0 = 0; medir(); } cuadros = lentos = 0; }
    }
    if (verFps) { marcas.push(ts); while (marcas.length && ts - marcas[0] > 1000) marcas.shift(); fpsEl.textContent = `${marcas.length} fps, dpr ${dpr.toFixed(2)}`; sigue = true; }
    if (sigue || arrastrando) pedir1(); else tAnt = 0;
  }

  function ir(n) {
    n = Math.max(0, Math.min(PARADAS.length - 1, n));
    if (n === i && t >= 1) return;
    desde = { ...estado, corte: estado.corte > 3.9 ? 99 : estado.corte }; hacia = PARADAS[n];
    abre = n > i || (n === i && hacia.tapa >= estado.tapa);
    i = n; t = reducido ? 1 : 0; dur = Math.abs(hacia.tapa - desde.tapa) > 4 ? 1.9 : 1.5;
    sombraSucia = true;
    on.parada && on.parada(i);
    pedir1();
  }

  /* ---------- el gesto: arrastrar a los lados gira; tocar abre ---------- */
  let arrastrando = false, idP = null, x0 = 0, xIni = 0, yIni = 0, movido = false;
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  function tocar(px, py) {
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    nd.set(px / W * 2 - 1, -(py / H) * 2 + 1);
    camara.updateMatrixWorld(); ray.setFromCamera(nd, camara);
    const golpes = ray.intersectObject(M.raiz, true);
    for (const g of golpes) {
      // lo cortado no cuenta (el rayo atraviesa lo que el plano ha quitado)
      if (g.point.y > M.plano.constant + .01 && M.cortables.some(c => c.mesh === g.object)) continue;
      const e = g.object.userData.estancia;
      if (i === 0) {
        if (e && e.id === 'fuera') return abrir(e) ? 'abre' : 'nada';
        ir(1); return 'abre-tapa';                          // tocar la casa cerrada levanta la tapa
      }
      if (e) {
        if (e.sinFotos) { on.toque && on.toque({ estancia: e, abierta: false }); return 'sin-fotos'; }
        if (e.planta === 'altillo' && i !== 1 && i !== 2) continue;
        return abrir(e) ? 'abre' : 'nada';
      }
      // en «Altillo», el suelo de abajo no se ve: lo que se toca es la tapa o un muro; sigue buscando
    }
    return 'nada';
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    arrastrando = true; movido = false; idP = e.pointerId; x0 = xIni = e.clientX; yIni = e.clientY; azV = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!arrastrando || e.pointerId !== idP) return;
    if (Math.abs(e.clientX - xIni) > 6) movido = true;
    if (!movido) return;
    lienzo.classList.add('cd-arrastra');
    const g = -(e.clientX - x0) * (200 / (lienzo.clientWidth || 800)); x0 = e.clientX;
    az = (az + g + 360) % 360; azV = azV * .5 + g * .5;
    pedir1();
  });
  const soltar = e => {
    if (!arrastrando || (e && e.pointerId !== idP)) return;
    arrastrando = false; lienzo.classList.remove('cd-arrastra');
    if (reducido) azV = 0;
    if (!movido && e && e.type === 'pointerup' && Math.abs(e.clientY - yIni) < 8) {
      const r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
      tocar(e.clientX - r.left, e.clientY - r.top);
    }
    pedir1();
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);
  canvas.addEventListener('lostpointercapture', soltar);
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: 10, ArrowRight: -10 }[e.key];
    if (k != null) { e.preventDefault(); az = (az + k + 360) % 360; pedir1(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); ir(i + 1); }
    if (e.key === 'ArrowDown') { e.preventDefault(); ir(i - 1); }
  });

  /* ---------- pausa ---------- */
  const io = new IntersectionObserver(es => { enPantalla = es[es.length - 1].isIntersecting; if (enPantalla) pedir1(); }, { rootMargin: '100px 0px' });
  io.observe(lienzo);
  const visib = () => { visible = !document.hidden; if (visible) pedir1(); };
  document.addEventListener('visibilitychange', visib);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on.perdido && on.perdido(); });

  aplicar(); camaraEn(); medir();
  renderer.compile?.(escena, camara);
  pedir1();

  return {
    canvas, camara, M, ir, tocar,
    parada: () => i,
    quieta: () => t >= 1,
    girar(g) { az = (az + g + 360) % 360; pedir1(); },
    /** dónde cae en pantalla el centro del suelo de una estancia (para las pruebas) */
    proyectar(id) {
      const e = D.estancias.find(x => x.id === id) || D.sinFotos.find(x => x.id === id);
      const [a, b, c, d] = e.rect;
      const y = e.planta === 'altillo' ? D.medidas.altillo + estado.altillo : e.planta === 'fuera' ? D.medidas.explanada : .02;
      camaraEn(); camara.updateMatrixWorld();
      return proyectar((a + c) / 2, y, (b + d) / 2);
    },
    desmontar() {
      vivo = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', visib);
      escena.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose(); m.dispose(); }); });
      renderer.dispose(); canvas.remove(); rotulosEl.textContent = '';
    },
  };
}
