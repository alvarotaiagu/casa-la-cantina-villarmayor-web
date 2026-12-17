# Casa La Cantina · créditos

## Fotos

- Todas las fotos de la casa: **del anfitrión (José María)**, las publicadas en su anuncio de Airbnb
  (`rooms/7816149`, `ref/origen/airbnb/`) y en su web `casalacantina.wordpress.com` (`ref/origen/web/`).
  Son provisionales hasta tener los originales: ninguna aguanta pantalla completa a DPR 2 (`PENDIENTES.md`).
- Galería (`img/galeria/`, `scripts/galeria.py`): de Airbnb `ab00`, `ab01`, `ab02`, `ab03`, `ab05`, `ab06`, `ab07`,
  `ab08`, `ab10`, `ab11`, `ab12`; de su web, las de WhatsApp de 2022 `wa0006`, `wa0034` y `wa0050`. Ninguna se
  amplía. No se usan `ab04` ni `ab09` (llevan un coche con la matrícula legible) ni las de 2024.
- `img/og.jpg` (1200×630): recorte de `ab12` (la fachada con el valle).
- Lo que usan las portadas y los 3D (`img/casa-*`, `img/portada/`, `img/dentro/`, `img/valle3d/`): en `PORTADA.md`,
  `DENTRO.md` y `VALLE.md`.

## Datos y mapas

- Relieve **MDT05** y ortofoto **PNOA**: © Instituto Geográfico Nacional, CC BY 4.0 (el valle en 3D; detalle en
  `VALLE.md`).
- Pueblos, caminos y ríos: © colaboradores de **OpenStreetMap** (ODbL).
- Distancias y minutos en coche («Alrededor»): **OSRM** sobre OpenStreetMap (`data/distancias.json`, del agente
  Dentro y Valle).
- Ruta a pie hasta el Camino: **routing.openstreetmap.de** (perfil a pie) sobre OpenStreetMap.
- Huella y año del edificio (1890, 98 m²): **Dirección General del Catastro** (INSPIRE), para ubicar la casa y
  medir «La casa por dentro».
- Datos de la casa: su web, su anuncio de Airbnb y la ficha de **Turismo Asturias** (plazas, precio orientativo,
  condiciones para perros, «Patrimonio Histórico»: citados como suyos). Ver `ref/DATOS-CANTINA.md`.
- Mapa del contacto: Google Maps, solo al pulsar «Ver el mapa».

## Letras e iconos

- **Unbounded**, **Figtree** y **Big Shoulders Display** (esta solo en la portada B): SIL Open Font License 1.1,
  autoalojadas en `fuentes/`.
- Iconos **Phosphor**, licencia MIT, en el `<svg>` de símbolos de `index.html`.
- El chevrón de la cabecera y del pie: el tejado del logo de su web (banner de 2019), redibujado como en los
  bocetos (`ref/bocetos/`) y con sus colores. Favicon: `marca/favicon.svg`.

## Código

- Sin librerías en la web (las de `js/vendor/` son de los 3D). Playwright solo para `verificar.mjs`.
