/* ------------------------------------------------------------------
   La casa por dentro · el modelo (agente Dentro y Valle).
   Construye la casa de data/dentro.json con Three.js: el cubo de 1890
   con su tejado a cuatro aguas y el remate, el anexo de una sola agua,
   el altillo, los muebles, el bajo y la explanada. ESQUEMA ORIENTATIVO:
   cada medida y cada estancia vienen del JSON con su razón.

   Marco: metros desde la esquina noroeste del cubo por fuera; x este,
   z sur, y desde el suelo de la casa. Colores en sRGB ('#hex').
   Las piezas que se mueven (la tapa, el remate, el altillo y el tejado
   del anexo) salen en grupos propios; los muros llevan un plano de corte.
   ------------------------------------------------------------------ */
import * as THREE from '../vendor/three.module.min.js';

export const COLOR = {
  fachada: '#C6D597', dentro: '#E3DE8E', dormitorio: '#A9D6C8', bano: '#EEF0EE',
  pizarra: '#3B4048', cinc: '#9AA3A8', suelo: '#B5653F', madera: '#A8743F', maderaClara: '#C9A57A',
  hormigon: '#C9C8C2', piedra: '#6E6A63', camino: '#8F8576', corte: '#24272C', rayado: '#D9DCD6', vidrio: '#9DC3D6',
};
const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

/** Una caja de x0..x1, y0..y1, z0..z1. */
function caja(x0, y0, z0, x1, y1, z1, m) {
  const g = new THREE.BoxGeometry(Math.max(.01, x1 - x0), Math.max(.01, y1 - y0), Math.max(.01, z1 - z0));
  const me = new THREE.Mesh(g, m);
  me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  me.castShadow = true; me.receiveShadow = true;
  return me;
}

/** El tejado a cuatro aguas que acaba en punta: del rectángulo del alero (y = 0) a la punta (y = alto). */
function tejadoPunta(x0, z0, x1, z1, alto, m) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, e = 0.12;   // e: el canto del alero
  const v = [x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1, cx, alto, cz, x0, -e, z0, x1, -e, z0, x1, -e, z1, x0, -e, z1];
  const idx = [0, 4, 1, 1, 4, 2, 2, 4, 3, 3, 4, 0, 5, 6, 7, 5, 7, 8, 0, 1, 6, 0, 6, 5, 1, 2, 7, 1, 7, 6, 2, 3, 8, 2, 8, 7, 3, 0, 5, 3, 5, 8];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
  const ng = g.toNonIndexed(); ng.computeVertexNormals();
  const me = new THREE.Mesh(ng, m); me.castShadow = true; me.receiveShadow = true;
  return me;
}

/**
 * Un muro recto con sus huecos. eje 'x' (corre a lo largo de x, en z = fijo) o 'z'. desde..hasta a lo largo del eje.
 * Devuelve las cajas (las de alrededor de cada hueco, y el vidrio o la puerta dentro).
 */
function muro(eje, fijo, grueso, desde, hasta, y0, y1, huecos, m, mHueco) {
  const piezas = [];
  const pon = (a, b, ya, yb, mm = m) => {
    if (b - a < .01 || yb - ya < .01) return;
    piezas.push(eje === 'x' ? caja(a, ya, fijo - grueso / 2, b, yb, fijo + grueso / 2, mm) : caja(fijo - grueso / 2, ya, a, fijo + grueso / 2, yb, b, mm));
  };
  const hs = huecos.slice().sort((p, q) => p.desde - q.desde);
  let a = desde;
  for (const h of hs) {
    pon(a, h.desde, y0, y1);
    pon(h.desde, h.hasta, y0, h.base);
    pon(h.desde, h.hasta, h.base + h.alto, y1);
    // la hoja: un tablero fino, retranqueado (puerta de madera o vidrio)
    const r = grueso * .3;
    const hoja = eje === 'x' ? caja(h.desde, h.base, fijo - r / 2, h.hasta, h.base + h.alto, fijo + r / 2, mHueco[h.tipo]) : caja(fijo - r / 2, h.base, h.desde, fijo + r / 2, h.base + h.alto, h.hasta, mHueco[h.tipo]);
    hoja.castShadow = false;
    piezas.push(hoja);
    a = h.hasta;
  }
  pon(a, hasta, y0, y1);
  return piezas;
}

/** Un mueble sencillo según su tipo. */
function mueble(d, y) {
  const [x0, z0, x1, z1] = d.rect, g = new THREE.Group(), m = mat(d.color);
  const add = me => { g.add(me); return me; };
  switch (d.tipo) {
    case 'sofa':
      add(caja(x0, y, z0, x1, y + .42, z1, m)); add(caja(x0, y, z0, x0 + .22, y + d.alto, z1, m));
      add(caja(x0, y, z0, x1, y + .6, z0 + .16, m)); add(caja(x0, y, z1 - .16, x1, y + .6, z1, m));
      break;
    case 'mesa': {
      add(caja(x0, y + d.alto - .05, z0, x1, y + d.alto, z1, m));
      for (const [px, pz] of [[x0 + .05, z0 + .05], [x1 - .1, z0 + .05], [x0 + .05, z1 - .1], [x1 - .1, z1 - .1]]) add(caja(px, y, pz, px + .05, y + d.alto, pz + .05, m));
      const n = d.sillas || 0;
      for (let i = 0; i < n; i++) {
        const lado = i % 2 ? 1 : -1, k = Math.floor(i / 2) + .5, zc = z0 + (z1 - z0) * k / Math.ceil(n / 2);
        const xs = lado < 0 ? x0 - .45 : x1 + .05;
        add(caja(xs, y + .43, zc - .2, xs + .4, y + .47, zc + .2, m));
        add(caja(lado < 0 ? xs : xs + .36, y + .47, zc - .2, lado < 0 ? xs + .04 : xs + .4, y + .95, zc + .2, m));
      }
      break;
    }
    case 'escalera': {
      // sube hacia el oeste: el pie en x1, la llegada al altillo en x0; con armarios debajo
      const n = 11, paso = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const xa = x1 - (i + 1) * paso, h = (i + 1) * d.alto / n;
        add(caja(xa, y + h - .05, z0, xa + paso, y + h, z1, m));
        add(caja(xa, y, z0, xa + paso, y + h - .05, z1, mat(COLOR.maderaClara)));
      }
      break;
    }
    case 'cama':
      add(caja(x0, y, z0, x1, y + d.alto, z1, m));
      add(caja(x0, y + d.alto, z0, x1, y + d.alto + .08, z0 + .45, mat('#F2F4F1')));
      break;
    case 'encimera':
      add(caja(x0, y, z0, x1, y + d.alto - .04, z1, m));
      add(caja(x0, y + d.alto - .04, z0, x1, y + d.alto, z1, mat('#5D5D5A')));
      break;
    case 'ducha':
      add(caja(x0, y, z0, x1, y + .08, z1, mat('#F2F4F1')));
      add(caja(x0, y, z0, x1, y + d.alto, z0 + .02, mat(COLOR.vidrio, { transparent: true, opacity: .45 })));
      break;
    case 'barbacoa':
      add(caja(x0, y, z0, x1, y + 1, z1, mat(COLOR.piedra)));
      add(caja(x0 + .1, y + 1, z0 + .1, x1 - .1, y + 1.7, z1 - .1, m));
      add(caja(x0 + .3, y + 1.7, z0 + .3, x1 - .3, y + d.alto, z1 - .3, m));
      break;
    case 'caseta':
      add(caja(x0, y, z0, x1, y + d.alto, z1, m));
      add(caja(x0 - .15, y + d.alto, z0 - .15, x1 + .15, y + d.alto + .12, z1 + .15, mat(COLOR.pizarra)));
      // el toldo de rayas: una lona inclinada hacia el oeste
      { const t = caja(x0 - 1.1, y + 1.9, z0 + .2, x0, y + 1.94, z1 - .2, mat('#2E7A5E')); t.rotation.z = -.25; add(t); }
      break;
    default:
      add(caja(x0, y, z0, x1, y + d.alto, z1, m));
  }
  g.userData.tipo = d.tipo;
  return g;
}

/** Una losa plana de una estancia (la que se toca). */
function losa(rect, y, color, estancia, grueso = .06) {
  const [x0, z0, x1, z1] = rect;
  const me = caja(x0, y - grueso, z0, x1, y, z1, mat(color));
  me.castShadow = false;
  me.userData.estancia = estancia;
  return me;
}

/** Textura de rayas para lo que no sale en las fotos (rayado de plano). */
function rayado() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = COLOR.rayado; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#A9ADA6'; x.lineWidth = 6;
  for (let k = -64; k < 128; k += 16) { x.beginPath(); x.moveTo(k, 64); x.lineTo(k + 64, 0); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Construye la casa. Devuelve los grupos que se mueven y las cosas que se tocan:
 * { raiz, tapa, remate, tapaAnexo, altillo, cortables: [{ mesh, y0, y1 }], zonas: [mesh], centro, plano }
 * `plano` es el plano de corte de los muros (constant = altura del corte).
 */
export function construir(D) {
  const M = D.medidas, C = M.cubo, A = M.anexo;
  const raiz = new THREE.Group();
  const plano = new THREE.Plane(new THREE.Vector3(0, -1, 0), 50);
  const mFachada = mat(COLOR.fachada, { clippingPlanes: [plano] });
  const mDentro = mat(COLOR.dentro, { clippingPlanes: [plano] });
  const mHueco = { ventana: mat(COLOR.vidrio, { clippingPlanes: [plano] }), puerta: mat('#5B3A22', { clippingPlanes: [plano] }) };
  const cortables = [], zonas = [];
  const corta = (piezas, y0, y1) => piezas.forEach(p => { raiz.add(p); cortables.push({ mesh: p, y0, y1 }); });

  /* el suelo: la explanada al este (a su cota) y el camino al oeste, más bajo, con un muro de pizarra */
  const suelo = new THREE.Group();
  suelo.add(caja(C.x0 - .2, M.explanada - .5, -7.5, 15, M.explanada, 8, mat(COLOR.hormigon)));
  suelo.add(caja(-5, M.camino - .4, -7.5, C.x0 - .2, M.camino, 8, mat(COLOR.camino)));
  suelo.add(caja(-5.4, M.camino, -7.5, -5, M.explanada + .3, 8, mat(COLOR.piedra)));
  suelo.traverse(o => { if (o.isMesh) o.castShadow = false; });
  raiz.add(suelo);

  /* el bajo (almacén del Catastro): el zócalo del cubo y del anexo hasta el camino, rayado: no se alquila */
  const tRay = rayado();
  const zocalo = caja(C.x0, M.camino, C.z0, C.x1, -.02, C.z1, mat(COLOR.piedra));
  raiz.add(zocalo, caja(A.x0, M.camino, A.z0, A.x1, -.02, A.z1, mat(COLOR.piedra)));
  // la puerta baja del almacén, en la fachada oeste (ab12)
  raiz.add(caja(C.x0 - .03, M.camino, 2.4, C.x0 + .02, M.camino + 1.6, 3.2, mat('#2A2D31')));

  /* los muros del cubo (de la piedra al alero) y del anexo, con sus huecos; se cortan con `plano` */
  const g = C.muro, hz = (m) => D.huecos.filter(h => h.muro === m);
  corta(muro('z', C.x0 + g / 2, g, C.z0, C.z1, 0, M.alero, hz('oeste'), mFachada, mHueco), 0, M.alero);
  corta(muro('z', C.x1 - g / 2, g, C.z0, C.z1, 0, M.alero, hz('este'), mFachada, mHueco), 0, M.alero);
  corta(muro('x', C.z1 - g / 2, g, C.x0 + g, C.x1 - g, 0, M.alero, hz('sur'), mFachada, mHueco), 0, M.alero);
  // el muro norte (el que da al anexo): con el paso a la entrada del anexo, abierto
  corta(muro('x', C.z0 + g / 2, g, C.x0 + g, C.x1 - g, 0, M.alero, [{ desde: .5, hasta: 1.3, base: 0, alto: 2.0, tipo: 'puerta' }], mFachada, mHueco), 0, M.alero);
  const ga = A.muro, altoA = M.anexoAlto, bajoA = M.anexoAlto - M.anexoCaida;
  corta(muro('z', A.x0 + ga / 2, ga, A.z0, A.z1, 0, bajoA, hz('oeste-anexo'), mFachada, mHueco), 0, bajoA);
  corta(muro('z', A.x1 - ga / 2, ga, A.z0, A.z1, 0, altoA, hz('este-anexo'), mFachada, mHueco), 0, altoA);
  corta(muro('x', A.z0 + ga / 2, ga, A.x0 + ga, A.x1 - ga, 0, bajoA, [], mFachada, mHueco), 0, bajoA);
  // tabiques por dentro (finos): el de la bicicleta bajo el altillo con su arco, y los del anexo
  const t = .1;
  corta(muro('z', 2.2 - t / 2, t, C.z0 + g, C.z1 - g, 0, M.altillo - .15, [{ desde: 3.8, hasta: 4.7, base: 0, alto: 1.95, tipo: 'puerta' }], mDentro, { puerta: mat(COLOR.dentro, { transparent: true, opacity: 0, clippingPlanes: [plano] }) }), 0, M.altillo);
  corta(muro('x', 2.0 + t / 2, t, 1.35, 2.2, 0, M.altillo - .15, [], mDentro, mHueco), 0, M.altillo);
  corta(muro('z', 1.35 - t / 2, t, C.z0 + g, 2.0, 0, M.altillo - .15, [{ desde: 1.1, hasta: 1.9, base: 0, alto: 1.95, tipo: 'puerta' }], mDentro, mHueco), 0, M.altillo);
  corta(muro('z', 2.2 - t / 2, t, A.z0 + ga, 0, 0, bajoA, [{ desde: -1.6, hasta: -.8, base: 0, alto: 2.0, tipo: 'puerta' }], mDentro, mHueco), 0, bajoA);
  corta(muro('x', -2.3 - t / 2, t, A.x0 + ga, 2.2, 0, bajoA, [{ desde: 1.0, hasta: 1.8, base: 0, alto: 2.0, tipo: 'puerta' }], mDentro, mHueco), 0, bajoA);

  /* los suelos que se tocan (cada estancia con su color) y lo rayado, sin fotos */
  const casa = new THREE.Group(); raiz.add(casa);
  for (const e of D.estancias) {
    if (e.planta === 'baja') { const z = losa(e.rect, .02, e.id === 'dormitorio' ? '#9B6B49' : e.id === 'banos' || e.id === 'aseo' ? '#C98A64' : COLOR.suelo, e); casa.add(z); zonas.push(z); }
    if (e.planta === 'fuera') { const z = losa(e.rect, M.explanada + .015, COLOR.hormigon, e, .02); z.material.transparent = true; z.material.opacity = 0; z.material.depthWrite = false; raiz.add(z); zonas.push(z); }
  }
  for (const s of D.sinFotos) {
    if (s.planta !== 'baja') continue;
    const z = losa(s.rect, .021, COLOR.rayado, { id: s.id, nombre: s.nombre, sinFotos: true });
    z.material = new THREE.MeshLambertMaterial({ map: tRay });
    casa.add(z); zonas.push(z);
  }
  const fuera = new THREE.Group(); raiz.add(fuera);
  for (const d of D.muebles) {
    if (d.planta === 'baja') casa.add(mueble(d, .02));
    if (d.planta === 'fuera') fuera.add(mueble(d, M.explanada));
  }
  // los escalones a la explanada (ab04): delante de la puerta del dormitorio
  const pe = D.huecos.find(h => h.muro === 'este-anexo');
  if (pe) for (let i = 0; i < 4; i++) fuera.add(caja(A.x1, M.explanada + i * .175, pe.desde - .3, A.x1 + 1.2 - i * .3, M.explanada + (i + 1) * .175, pe.hasta + .3, mat(COLOR.hormigon)));
  // y la farola de forja en la esquina suroeste (ab12)
  fuera.add(caja(-.25, 2.0, 5.95, -.12, 2.06, 6.1, mat('#22252A')));

  /* el altillo: su suelo, la barandilla de balaustres y sus camas; sube con la tapa al ver la planta baja */
  const altillo = new THREE.Group();
  const ea = D.estancias.find(e => e.id === 'altillo');
  const zA = losa(ea.rect, M.altillo, COLOR.madera, ea, .15); altillo.add(zA); zonas.push(zA);
  for (const d of D.muebles) if (d.planta === 'altillo') altillo.add(mueble(d, M.altillo));
  const mBar = mat(COLOR.madera);
  altillo.add(caja(2.17, M.altillo + .9, 1.3, 2.23, M.altillo + .97, ea.rect[3], mBar));
  for (let z = 1.35; z < ea.rect[3]; z += .16) altillo.add(caja(2.18, M.altillo, z, 2.22, M.altillo + .9, z + .05, mBar));
  // las vigas bajo el tejado (ab05): van con el altillo para que se lea la buhardilla
  for (const z of [1.4, 2.95, 4.5]) altillo.add(caja(C.x0 + g, M.alero - .2, z, 2.3, M.alero, z + .14, mat('#6B4426')));
  raiz.add(altillo);

  /* la tapa: el tejado del cubo, de pizarra, con el canto del alero y el remate de cinc en la punta */
  const v = M.vuelo;
  const tapa = new THREE.Group();
  tapa.position.y = M.alero;
  tapa.add(tejadoPunta(C.x0 - v, C.z0 - v, C.x1 + v, C.z1 + v, M.cumbrera, mat(COLOR.pizarra)));
  // la moldura del alero (ab12): una banda clara bajo el tejado, que se va con la tapa
  tapa.add(caja(C.x0 - .06, -.22, C.z0 - .06, C.x1 + .06, 0, C.z1 + .06, mat('#E7EBE3')));
  const remate = new THREE.Group();
  remate.position.set((C.x0 + C.x1) / 2, M.cumbrera, (C.z0 + C.z1) / 2);
  const mCinc = mat(COLOR.cinc);
  const pie = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, .32, 10), mCinc); pie.position.y = .1;
  const bola = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 8), mCinc); bola.position.y = .36;
  const aguja = new THREE.Mesh(new THREE.ConeGeometry(.04, .45, 8), mCinc); aguja.position.y = .68;
  for (const p of [pie, bola, aguja]) { p.castShadow = true; remate.add(p); }
  tapa.add(remate);
  raiz.add(tapa);

  /* el tejado del anexo, a una sola agua: gira sobre su canto oeste (el bajo) como una trampilla */
  const tapaAnexo = new THREE.Group();
  tapaAnexo.position.set(A.x0 - v, bajoA, 0);
  const largo = A.x1 - A.x0 + 2 * v, cae = Math.atan2(M.anexoCaida, A.x1 - A.x0);
  const hoja = caja(0, 0, A.z0 - v, largo / Math.cos(cae), .14, A.z1, mat(COLOR.pizarra));
  const bisagra = new THREE.Group(); bisagra.rotation.z = cae; bisagra.add(hoja);
  tapaAnexo.add(bisagra);
  raiz.add(tapaAnexo);

  return {
    raiz, tapa, remate, tapaAnexo, altillo, cortables, zonas, plano,
    centro: new THREE.Vector3((A.x0 + C.x1) / 2 + 1.2, 0, (A.z0 + C.z1) / 2),
    caja: { x0: -5, x1: 15, z0: -7.5, z1: 8 },
  };
}
