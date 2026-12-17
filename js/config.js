/* ------------------------------------------------------------------
   Casa La Cantina · config.js (agente Web)
   Los datos de la casa (ref/DATOS-CANTINA.md, recogidos el 2026-12-17 de
   su web, Airbnb y la ficha de Turismo Asturias). Lo que no se sabe no se
   inventa: va a null y en la página sale «por confirmar» (PENDIENTES.md).
   El HTML lleva los mismos valores como respaldo; mandan estos.
   ------------------------------------------------------------------ */
window.CANTINA_CONFIG = {
  nombre: 'Casa La Cantina',
  direccion: '33730 Vilarmayor, Grandas de Salime (Asturias)',
  anfitrion: 'José María',
  telefono: '629 407 134',
  telefonoEnlace: '+34629407134',
  whatsapp: '34629407134',           // su web: «también WhatsApp»
  email: 'svlive@hotmail.es',        // el de su web; Turismo Asturias dice sulive@: por confirmar
  titular: null,                     // por confirmar (aviso legal): José María, sin apellidos
  registro: 'CA-1417-AS',            // Airbnb y Turismo Asturias (CA1417)
  categoria: '1 trisquel',
  airbnb: 'https://www.airbnb.es/rooms/7816149',
  mapa: 'Casa La Cantina, 33730 Vilarmayor, Grandas de Salime, Asturias',
  lat: 43.229085,                    // la de su web; Turismo Asturias da 43.228243 −6.914428: sin comprobar con Catastro
  lon: -6.91415,

  plazas: 5,                         // su web y Airbnb; Turismo Asturias dice 4: por confirmar
  dormitorios: 2,                    // su web; Turismo Asturias dice 1: por confirmar
  banos: 2,
  ano: 1890,
  finca: 160,                        // m²

  entrada: null,                     // por confirmar (exploreo dice 19-20 h)
  salida: null,                      // por confirmar (exploreo dice 11-12 h)
  abierto: 'Todo el año',
  fiestas: false,                    // «no se admiten fiestas» (Turismo Asturias)

  mascota: { admitida: true, suplemento: 0, maximo: 3, limiteTamano: false },

  // Tarifas orientativas oficiales (Turismo Asturias): de 65 a 75 € la noche, la casa entera.
  // Temporada alta: 1/6-30/9, Semana Santa y puentes. Lo demás es SUPUESTO de la simulación.
  simulacion: { baja: 65, alta: 75, minNoches: 2, maxPersonas: 5, maxPerros: 3 },
};
