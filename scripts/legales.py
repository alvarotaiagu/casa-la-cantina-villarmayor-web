"""Casa La Cantina · genera las páginas legales (aviso legal, privacidad, cookies, accesibilidad) con la misma
cabecera y pie. Uso (desde la carpeta de la web): python -I -X utf8 scripts/legales.py
El titular está «por confirmar» (José María, sin apellidos ni NIF): ver PENDIENTES.md."""
import pathlib

BASE = pathlib.Path(__file__).resolve().parent.parent

CABEZA = '''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{titulo} · Casa La Cantina</title>
<meta name="theme-color" content="#24272C">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="manifest.json">
<link rel="stylesheet" href="fuentes/fuentes.css">
<link rel="stylesheet" href="css/estilo.css">
</head>
<body>
<svg class="sprite" aria-hidden="true" focusable="false"><defs><linearGradient id="degradado-logo" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#0A4FA0"/><stop offset=".5" stop-color="#0084B4"/><stop offset="1" stop-color="#00C8D8"/></linearGradient></defs></svg>
<header class="cab solida">
  <a class="marca" href="index.html" aria-label="Casa La Cantina, volver a la portada">
    <svg class="chevron" viewBox="0 0 52 32" aria-hidden="true" focusable="false" fill="none" stroke-width="3.4" stroke-linejoin="miter"><path class="b1" d="M1 21 L26 4 L51 21"/><path class="b2" d="M1 25.5 L26 8.5 L51 25.5"/><path class="b3" d="M1 30 L26 13 L51 30"/></svg>
    <span><small>Casa</small><b>La Cantina</b></span>
  </a>
</header>
<main class="legal" id="contenido">
  <div class="ancho">
    <h1>{titulo}</h1>
'''
PIE = '''    <p class="volver"><a class="boton" href="index.html">Volver a la casa</a></p>
  </div>
</main>
<footer class="pie" style="padding-top:2.5rem">
  <div class="ancho">
    <p>Casa La Cantina · 33730 Vilarmayor, Grandas de Salime (Asturias) · <a href="aviso-legal.html">Aviso legal</a> · <a href="privacidad.html">Privacidad</a> · <a href="cookies.html">Cookies</a> · <a href="accesibilidad.html">Accesibilidad</a></p>
  </div>
</footer>
</body>
</html>
'''

PAGINAS = {
    'aviso-legal.html': ('Aviso legal', '''
    <p>Esta web es una <b>propuesta</b> para Casa La Cantina, hecha con los datos públicos de su web, su ficha de Airbnb y la de Turismo Asturias. No la ha encargado el negocio y no está publicada como su web oficial.</p>
    <h2>Titular</h2>
    <p>Casa La Cantina, casa de aldea en 33730 Vilarmayor, Grandas de Salime (Asturias), registro de turismo CA-1417-AS. Anfitrión: José María. Nombre completo y NIF del titular: <span class="por-confirmar">por confirmar</span>.</p>
    <p>Contacto: teléfono y WhatsApp 629 407 134; correo svlive@hotmail.es.</p>
    <h2>Qué hay en la web</h2>
    <p>Información de la casa, fotos por estancias, un modelo orientativo de la casa por dentro, el relieve del valle, distancias por carretera y un simulador de fechas. El simulador es de ejemplo: no reserva, no envía ni guarda nada. Los precios que enseña son los orientativos de Turismo Asturias y los días ocupados son inventados para la demostración.</p>
    <h2>Propiedad de los contenidos</h2>
    <p>Las fotos son del anfitrión (publicadas en Airbnb y en su web). El relieve y la ortofoto son del Instituto Geográfico Nacional (MDT05 y PNOA, CC BY 4.0); los mapas y distancias, de OpenStreetMap (ODbL) y OSRM. Las letras Unbounded y Figtree tienen licencia SIL OFL y los iconos Phosphor, licencia MIT.</p>
    <h2>Enlaces</h2>
    <p>La web enlaza a Airbnb, WhatsApp y Google Maps. Lo que pase en esas páginas se rige por sus propias condiciones.</p>
'''),
    'privacidad.html': ('Privacidad', '''
    <p>Esta web <b>no pide ni guarda datos personales</b>. No tiene formularios, ni registro, ni estadísticas de visitas.</p>
    <h2>Lo que se guarda en tu navegador</h2>
    <p>Solo una marca, <code>cantina-cookies-vistas</code>, para no enseñarte el aviso de cookies cada vez. Se queda en tu navegador (almacenamiento local) y la puedes borrar cuando quieras desde los ajustes del navegador.</p>
    <h2>Si escribes o llamas</h2>
    <p>Los botones de teléfono, WhatsApp y correo abren tu aplicación. Lo que mandes llega directamente a José María, el anfitrión, y lo trata él para contestarte y gestionar tu estancia. Responsable: el titular de Casa La Cantina (<span class="por-confirmar">datos por confirmar</span>, ver el aviso legal).</p>
    <h2>El simulador de fechas</h2>
    <p>Funciona entero en tu navegador. El botón de WhatsApp solo prepara un mensaje con las fechas que hayas elegido; no se envía nada hasta que tú lo mandas desde WhatsApp.</p>
    <h2>El mapa</h2>
    <p>El mapa de Google no se carga hasta que pulsas «Ver el mapa». Desde ese momento, Google puede tratar datos según su propia política.</p>
'''),
    'cookies.html': ('Cookies', '''
    <p>Esta web <b>no usa cookies</b> propias ni de análisis.</p>
    <h2>Lo único que se guarda</h2>
    <p>La marca <code>cantina-cookies-vistas</code> en el almacenamiento local de tu navegador, para recordar que ya has visto el aviso. No sirve para identificarte ni sale de tu navegador.</p>
    <h2>Google Maps, solo si lo pides</h2>
    <p>El mapa de la sección «Antes de llegar» es de Google y no existe en la página hasta que pulsas «Ver el mapa». Si lo cargas, Google puede poner sus cookies.</p>
    <h2>Enlaces a otras webs</h2>
    <p>Airbnb y WhatsApp tienen sus propias cookies, que se rigen por sus políticas cuando entras en ellas.</p>
'''),
    'accesibilidad.html': ('Accesibilidad', '''
    <p>Esta web quiere cumplir el nivel AA de las pautas WCAG 2.2.</p>
    <h2>Lo que se ha cuidado</h2>
    <ul>
      <li>Contraste de texto medido con un script (WCAG 2 y APCA), en modo claro y oscuro.</li>
      <li>Todo se maneja con el teclado, con un foco visible en forma de pico de tejado.</li>
      <li>Fotos con texto alternativo; el visor abre y cierra con el teclado y devuelve el foco.</li>
      <li>Con «reducir movimiento» activado, la web se queda quieta y enseña lo mismo.</li>
      <li>La casa por dentro en 3D tiene su alternativa: las fotos por estancias. El relieve del valle, un dibujo plano.</li>
    </ul>
    <h2>Lo que puede fallar</h2>
    <p>Los modelos en 3D son una ayuda visual: no se pueden recorrer con lector de pantalla, y lo que enseñan está también en texto y en fotos. Si encuentras algo que no puedes usar, escribe al 629 407 134 o a svlive@hotmail.es.</p>
'''),
}

for f, (t, cuerpo) in PAGINAS.items():
    (BASE / f).write_text(CABEZA.replace('{titulo}', t) + cuerpo + PIE, encoding='utf-8')
    print('escrito', f)
