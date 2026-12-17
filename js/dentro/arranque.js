/* ------------------------------------------------------------------
   La casa por dentro · arranque (ligero: no importa Three.js).
   Lo importa main.js de Web (import('./dentro/arranque.js')) y se
   arranca solo: busca <figure id="dentro" hidden>. También exporta
   arrancar(figura); una figura no se monta dos veces.

   - Sin WebGL, con ?sin-3d (CANTINA.sin3d, html.sin-3d) o con ahorro de
     datos: la figura sigue escondida y se avisa con cantina:sin-3d
     { quien: 'dentro', motivo }. Web enseña entonces su nota, que lleva
     a la galería por estancias: ese es el plan B.
   - Three.js, data/dentro.json y js/dentro/escena.js se importan cuando la
     figura está a 700 px de entrar. Si en 20 s no ha llegado, la figura se
     va y queda el plan B.
   ESQUEMA ORIENTATIVO, sin plano: el reparto y las medidas viven en
   data/dentro.json, cada cosa con su razón.
   ------------------------------------------------------------------ */
const VERSION = '1';
const BASE = new URL('../../', import.meta.url).href;

function hayWebGL() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch (e) { return false; }
}

export function arrancar(figura) {
  if (!figura || figura.dataset.cdMontada) return null;
  figura.dataset.cdMontada = '1';
  const q = new URLSearchParams(location.search);
  const C = window.CANTINA || {};
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movil = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  const ligera = q.has('ligera');

  function avisar(motivo) {
    figura.hidden = true;
    figura.dataset.estado = 'plan-b'; figura.dataset.motivo = motivo;
    document.dispatchEvent(new CustomEvent('cantina:sin-3d', { detail: { quien: 'dentro', motivo } }));
  }
  if (C.sin3d || document.documentElement.classList.contains('sin-3d') || q.has('sin-3d')) { avisar('pedido'); return null; }
  if (navigator.connection && navigator.connection.saveData) { avisar('ahorro-de-datos'); return null; }
  if (!hayWebGL()) { avisar('sin-webgl'); return null; }

  figura.classList.add('cd');
  figura.setAttribute('aria-labelledby', 'cd-desc');
  figura.innerHTML = `
    <div class="cd-lienzo">
      <div class="cd-rotulos"></div>
      <p class="cd-aviso">Esquema orientativo, sin plano</p>
      <p class="cd-carga" role="status">Montando la casa…</p>
    </div>
    <div class="cd-barra">
      <div class="cd-paradas" role="group" aria-label="Qué ver de la casa">
        <button type="button" data-parada="0" aria-pressed="true" disabled>Cerrada</button>
        <button type="button" data-parada="1" aria-pressed="false" disabled>Altillo</button>
        <button type="button" data-parada="2" aria-pressed="false" disabled>Planta baja</button>
      </div>
      <p class="cd-pista">Toca el tejado para levantarlo y una estancia para ver sus fotos. Arrastra a los lados para girar la casa.</p>
    </div>
    <figcaption class="cd-pie">
      <p id="cd-desc"><strong>Esquema orientativo, sin plano.</strong> Hecho con sus fotos y la ficha del Catastro: el reparto y las medidas están por confirmar.</p>
      <p class="cd-mensaje" aria-live="polite"></p>
      <details class="cd-que"><summary>Qué sale de las fotos y qué no</summary><ul></ul></details>
    </figcaption>`;
  const $ = s => figura.querySelector(s);
  const lienzo = $('.cd-lienzo'), rotulos = $('.cd-rotulos'), carga = $('.cd-carga'), mensaje = $('.cd-mensaje');
  const botones = [...figura.querySelectorAll('[data-parada]')];
  figura.hidden = false;
  figura.dataset.estado = 'esperando';

  let escena = null, empezado = false;
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting) || empezado) return;
    empezado = true; io.disconnect(); empezar();
  }, { rootMargin: '700px 0px' });
  io.observe(figura);

  function ponerParada(n) {
    botones.forEach((b, k) => b.setAttribute('aria-pressed', String(k === n)));
    figura.dataset.parada = ['cerrada', 'altillo', 'baja'][n];
  }
  botones.forEach((b, k) => b.addEventListener('click', () => { escena && escena.ir(k); }));

  async function empezar() {
    figura.dataset.estado = 'cargando';
    const plazo = setTimeout(() => { if (!escena) { lienzo.querySelector('canvas')?.remove(); avisar('plazo'); } }, 20000);
    try {
      const [m, D] = await Promise.all([
        import('./escena.js?v=' + VERSION),
        fetch(BASE + 'data/dentro.json?v=' + VERSION).then(r => { if (!r.ok) throw new Error('data/dentro.json ' + r.status); return r.json(); }),
      ]);
      if (figura.hidden) return;                     // venció el plazo
      escena = m.crearEscena({
        lienzo, rotulosEl: rotulos, D, movil, ligera, reducido,
        on: {
          parada: ponerParada,
          toque: ({ estancia, abierta }) => {
            mensaje.textContent = abierta ? '' : estancia.sinFotos
              ? `${estancia.nombre}: no sale en ninguna foto (${estancia.inventado ? 'reparto inventado' : 'deducido del Catastro'}).`
              : `De ${estancia.nombre.toLowerCase()} no hay fotos todavía.`;
          },
          perdido: () => { escena && escena.desmontar(); escena = null; avisar('contexto-perdido'); },
        },
      });
      // la lista de lo deducido y lo inventado, del mismo JSON
      const ul = $('.cd-que ul');
      for (const x of [...D.estancias.map(e => ({ que: e.nombre, ...e })), ...D.sinFotos.map(s => ({ que: s.nombre, ...s })), ...D.deducciones]) {
        const li = document.createElement('li');
        const b = document.createElement('b'); b.textContent = `${x.que}: `;
        li.append(b, document.createTextNode(`${x.inventado ? 'inventado' : 'deducido'}. ${x.razon}`));
        ul.append(li);
      }
      escena.canvas.setAttribute('aria-label', 'La casa en 3D, esquema orientativo: el cubo con tejado a cuatro aguas y el anexo. Usa los botones para levantar el tejado y los rótulos para ver las fotos de cada estancia.');
      botones.forEach(b => { b.disabled = false; });
      ponerParada(0);
      carga.remove();
      figura.dataset.estado = '3d';
    } catch (err) {
      console.error('La casa por dentro no ha podido montarse; queda la galería.', err);
      lienzo.querySelector('canvas')?.remove();
      avisar('error');
    } finally { clearTimeout(plazo); }
  }
  const api = { estado: () => figura.dataset.estado, escena: () => escena };
  (window.CANTINA = window.CANTINA || {}).dentro = api;
  return api;
}

arrancar(document.getElementById('dentro'));
