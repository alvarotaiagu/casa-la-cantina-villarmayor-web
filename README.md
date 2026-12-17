# Casa La Cantina (Vilarmayor, Grandas de Salime)

Web de una casa de aldea de 1890 que se alquila entera (registro CA-1417-AS). HTML, CSS y módulos ES sin
compilar; se sirve tal cual desde GitHub Pages (`.nojekyll`). Todas las páginas llevan `noindex` mientras no
la compre el dueño. Solo castellano.

Quién hizo qué: la portada, `PORTADA.md`; la casa por dentro y el valle en 3D, `DENTRO.md` y `VALLE.md`; el
resto (esta página, el sistema, las secciones, el simulador, legales y pruebas), el agente Web.
Lo que falta por confirmar con José María y el contrato entre partes: `PENDIENTES.md`.

## Concepto

La casa es la marca: el chevrón azul del logo es su tejado, y la web es una ficha de la casa entera, de arriba
abajo, en el sistema de los bocetos (pizarra #24272C, cal #F2F4F1, un acento: el azul del logo, #0084B4, que
para texto y botones baja a #006C95; celeste #84C0D8 sobre oscuro; el verde de la fachada #C6D597 solo en la
casa, nunca en botones). Unbounded para nombres y titulares, Figtree para el texto. Cantos de 4 px. Modo oscuro
según el sistema. Contraste medido en claro y oscuro con `node scripts/contraste.mjs` (WCAG; el texto sobre el
acento, también con APCA).

## Secciones (y por qué en este orden)

| # | Ancla | Sección | Por qué aquí |
|---|---|---|---|
| 0 | `#portada` | Portada A «El tejado» o B «Vuelve a su sitio» | La casa primero. La pone Portada; Web el hueco, el respaldo sin JS y el mando |
| 1 | `#casa` | La casa | La ficha: plazas, dormitorios, baños, año y finca, y los servicios con su icono y su detalle (rejilla, nunca una tira de viñetas) |
| 2 | `#por-dentro` | La casa por dentro | 3D de Dentro y Valle. Sin 3D, una nota que manda a la galería, que va justo detrás |
| 3 | `#estancias` | Fotos por estancias | Índice fijo por estancia, filas de alto igual sin marcos; el visor abre por nombre (`CANTINA.abrirFoto('salon-2')`) |
| 4 | `#valle` | El valle, ahora | 3D de Dentro y Valle con el sol y la luna de ahora; su plan B 2D va dentro de la figura |
| 5 | `#perro` | Con perro | Condiciones de Turismo Asturias. Va antes de Alrededor porque es lo que más filtra a quien busca |
| 6 | `#alrededor` | Alrededor | Distancias de `data/distancias.json` (de Valle) con filtros y su ruta en Google Maps; si no está, estado vacío |
| 7 | `#reservar` | Reservar | Simulador marcado como simulación; acaba en WhatsApp con el mensaje escrito o en su Airbnb con las fechas |
| 8 | `#contacto` | Condiciones y contacto | Entrada y salida (por confirmar), registro, abierto todo el año, sin fiestas; el mapa solo al pulsar |
| — | pie | El objeto completo | La casa dibujada con su tejado y el chevrón, que se cierran al llegar |

Sin sección de opiniones: Airbnb tiene una sola reseña y la ficha de Google no se pudo leer (`PENDIENTES.md`).

## §5 bis: lo nuevo y lo reutilizado

- **Nuevo (Web)**: el pie es el objeto completo, la casa en línea con sus tres bandas del chevrón que bajan
  hasta cerrarse sobre el tejado al llegar al final; y el foco del teclado con forma propia, un pico de tejado
  (`#foco-pico`) encima del contorno de lo enfocado.
- **La pieza propia** de la web es la de las portadas (`PORTADA.md`) y los dos 3D (`DENTRO.md`, `VALLE.md`).
- **Reutilizado**: el sistema de mando y su receta para quitarlo (`portada-comun.js`, `quitar-portada.mjs`,
  `probar-quitar.mjs`) y el esqueleto del simulador vienen de Casa Nayala, sin nada de densidad. Los iconos
  son de Phosphor (MIT), sacados a un sprite propio.
- Menú de §5 bis: **dato real en vivo** (la luz de ahora en la portada A, el sol y la luna de ahora en el valle).

## Contrato entre partes

Eventos con prefijo `cantina`: `cantina:portada`, `cantina:cabecera` (`{ tono: 'clara' | 'oscura' }`) y
`cantina:sin-3d`. API en `window.CANTINA` (`abrirFoto(nombre)`, `estancias()`, `portadas`, `reserva`). Datos del
negocio en `js/config.js` (`window.CANTINA_CONFIG`): lo que no se sabe va a `null` y la página dice «por
confirmar». Aviso de cookies: clave `cantina-cookies-vistas`. Detalle completo en `PENDIENTES.md`, «Lo que pone
Web». Si falta un fichero de Portada o de Dentro y Valle, la web sigue: las portadas y los 3D se cargan con
`import()` dinámico y su `catch` deja el respaldo.

## El mando de revisión (solo para enseñarle las portadas)

Con `?revision` sale abajo a la izquierda una pastilla con «El tejado» y «La placa». La elección va a la URL
(`?revision&portada=b`, con `history.replaceState`), nada en `localStorage`. Sin `?revision` sale la A y el código
de la B ni se descarga. Con `?revision` también se ve el rótulo «fotos provisionales» de la galería.

### Quitar el mando (cuando José María elija)

Desde la carpeta de la web, con la portada que se **queda**:

```
node scripts/quitar-portada.mjs a
```

(o `b`). Borra los bloques `MANDO DE PORTADA` de `index.html`, `js/portada-comun.js` y `css/estilo.css`, las
líneas marcadas `solo-mando-portada` y `solo-revision`, la portada que se va (su JS, su CSS, su import y su
precarga) y las imágenes que solo usaba ella. Si se queda la B, el `<head>` pasa a enlazar `css/portada-b.css`.
Se niega a escribir si un fichero pierde más líneas de las que tocan las marcas.

La receta está comprobada por `node scripts/probar-quitar.mjs`, que la corre sobre copias temporales (A y B),
mira que no quede ninguna referencia al mando ni a la otra portada, y pasa `comprobar-codigo` y `verificar.mjs`
en cada copia. Con `SIN_VERIFICAR=1` se salta el navegador.

## Reservas

`js/reserva.js`: calendario con días ocupados de ejemplo (fijos, salen de una semilla) y precios de ejemplo,
marcado «Simulación: días y precios de ejemplo». Precio orientativo de Turismo Asturias: de 65 € (baja) a 75 €
(alta: del 1 de junio al 30 de septiembre, Semana Santa y puentes). Mínimo de 2 noches, hasta 5 personas y 3
perros: supuestos dichos como tales en la página. No pide datos personales: el botón abre WhatsApp
(34629407134) con fechas, personas y perros escritos, y aparte su Airbnb con `check_in`, `check_out`, `adults`
y `pets`.

## Presupuesto de rendimiento (medido)

`verificar.mjs` lo mide a 390×844 con la CPU ×4 (CDP) y sin WebGL:

| Medida | Tope | Medido (2026-12-17) |
|---|---|---|
| LCP | 2500 ms | 1276 ms (otra pasada: 892 ms; varía con la carga del PC) |
| Tareas largas al cargar | sin tope: se anota | 8 tareas, 1041 ms (otra pasada: 6, 650 ms) |
| Abrir el visor | 200 ms | 89 ms (otra pasada: 56 ms) |

Los 3D no entran en la medida: se prueban a ojo en un Chrome con tarjeta gráfica.

## Comprobar

Desde esta carpeta, en este orden y una prueba de navegador a la vez:

```
node ../plantillas-negocios-web/scripts/comprobar-codigo.mjs .
node verificar.mjs
node scripts/probar-quitar.mjs
node scripts/contraste.mjs
```

`verificar.mjs` sirve la web en el puerto 9051 (`PUERTO=` para otro), abre Chromium sin GPU ni WebGL a escala 1,
y comprueba: las dos portadas y que cambiar en vivo no deje bucles ni oyentes, el mando (pequeño, que no tapa
botones a 390×844 y 360×640, que se aparta con las cookies), que sin `?revision` no existe ni se descarga la B,
el menú móvil, el simulador y sus enlaces, el aviso de cookies, el visor por nombre, los legales y la 404. Lo
que es de otro agente y aún no existe sale como ⧗, no como fallo.

## Regenerar

- `python -I -X utf8 scripts/galeria.py`: las 14 fotos de `img/galeria/` (800 y 1200 px, nunca ampliadas) y su
  `lista.json`, desde `ref/origen/`. Sin `ab04` ni `ab09` (matrícula legible).
- `python -I -X utf8 scripts/legales.py`: aviso legal, privacidad, cookies y accesibilidad.
