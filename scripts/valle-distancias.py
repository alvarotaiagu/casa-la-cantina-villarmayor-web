# data/distancias.json para «Alrededor» (agente Dentro y Valle; lo pinta Web): en coche desde la casa, con OSRM.
#
# Destinos: los que OpenStreetMap ya tiene en ref/raw/valle-osm-lugares.json (Grandas, su museo, la presa, el Chao
# Samartín) con su id; el resto, de Nominatim con una pausa de 1,2 s. Ruta: servidor público de OSRM (coche).
# El Camino Primitivo: el punto de la etapa 7 de OSM (Grandas - A Fonsagrada) más cercano a la casa por camino, a pie
# (routing.openstreetmap.de, perfil a pie) y en coche.
# Crudo en ref/raw/valle-nominatim-*.json y ref/raw/valle-osrm-*.json.
# Comprueba cada ruta: velocidad media entre 20 y 100 km/h y que la distancia por carretera no pase de 2,8 veces la
# recta (aquí las carreteras bajan a los valles y vuelven a subir); si no, lo dice y no la escribe.
# Uso: python -I -X utf8 scripts/valle-distancias.py
import sys; sys.dont_write_bytecode = True
import importlib.util, json, math, pathlib, time, urllib.parse
_s = importlib.util.spec_from_file_location('vc', pathlib.Path(__file__).with_name('valle-comun.py'))
vc = importlib.util.module_from_spec(_s); _s.loader.exec_module(vc)

# la puerta: la de la fachada oeste, a la calle de la aldea (el vértice del tejado está a 3 m)
DESDE = {'nombre': 'Casa La Cantina (Vilarmayor)', 'lat': vc.LAT0, 'lon': vc.LON0}
osm = json.loads((vc.RAW / 'valle-osm-lugares.json').read_text(encoding='utf-8'))
POR_ID = {f"{e['type']}/{e['id']}": e for e in osm['elements']}


def de_osm(i):
    e = POR_ID[i]; c = e.get('center', e)
    return c['lat'], c['lon']


# nombre en la web, tipo (los que pinta Web), OSM id o búsqueda en Nominatim
SITIOS = [
    ('Grandas de Salime', 'pueblo', 'node/209249537'),
    ('Museo Etnográfico de Grandas de Salime', 'patrimonio', 'way/375665356'),
    ('Presa de Salime', 'agua', 'way/89754799'),
    ('Castro y museo del Chao Samartín', 'patrimonio', 'way/310152808'),
    ('San Martín de Oscos', 'pueblo', 'San Martín de Oscos, Asturias'),
    ('Santa Eulalia de Oscos', 'pueblo', 'Santa Eulalia de Oscos, Asturias'),
    ('Taramundi', 'pueblo', 'Taramundi, Asturias'),
    ('A Fonsagrada', 'pueblo', 'A Fonsagrada, Lugo'),
    ('Navia', 'costa', 'Navia, Asturias'),
    ('Tapia de Casariego', 'costa', 'Tapia de Casariego, Asturias'),
    ('Ribadeo', 'costa', 'Ribadeo, Lugo'),
    ('Playa de As Catedrais', 'costa', 'Praia das Catedrais, Ribadeo'),
    ('Oviedo', 'ciudad', 'Oviedo, Asturias'),
    ('Lugo', 'ciudad', 'Lugo, Galicia'),
    ('Aeropuerto de Asturias', 'aeropuerto', 'Aeropuerto de Asturias'),
]


# Rutas que el control da por raras (mucho rodeo) y se han mirado a mano paso a paso (OSRM con steps=true, 2026-12-17):
# son de verdad, porque el valle del Agüeira y el del Navia obligan a dar la vuelta por el Alto da Garganta.
COMPROBADAS = {
    'San Martín de Oscos': 'Por Grandas, la AS-12 y la AS-11 por el Alto da Garganta: el valle del Agüeira no tiene puente más cerca.',
    'Santa Eulalia de Oscos': 'Por la AS-12, la LU-701 y la LU-703 (Galicia) y la AS-27 por Santalla: el camino corto no lo hay por carretera.',
    'Taramundi': 'Por la AS-12, la LU-701 y la LU-703 (Galicia): rodeo por las carreteras de montaña.',
}


def nominatim(q, clave):
    url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'jsonv2', 'limit': 3, 'countrycodes': 'es'})
    p = vc.RAW / f'valle-nominatim-{clave}.json'
    nuevo = not p.exists()
    d = json.loads(vc.baja(url, p, minimo=10))
    if nuevo: time.sleep(1.2)
    return d


def ruta(lat, lon, clave, perfil='coche'):
    pasos = f'{DESDE["lon"]},{DESDE["lat"]};{lon},{lat}'
    if perfil == 'coche':
        url = f'https://router.project-osrm.org/route/v1/driving/{pasos}?overview=false&alternatives=false'
    else:
        url = f'https://routing.openstreetmap.de/routed-foot/route/v1/driving/{pasos}?overview=false'
    return json.loads(vc.baja(url, vc.RAW / f'valle-osrm-{clave}.json', minimo=50))


def recta(lat, lon):
    return float(vc.haversine(DESDE['lat'], DESDE['lon'], lat, lon)) / 1000


sitios, avisos = [], []
for nombre, tipo, q in SITIOS:
    clave = ''.join(c for c in nombre.lower() if c.isalnum())[:28]
    if '/' in q and q.split('/')[0] in ('node', 'way', 'relation'):
        lat, lon = de_osm(q); fuente = q
    else:
        r = nominatim(q, clave)
        if not r: avisos.append(f'{nombre}: Nominatim no lo encuentra'); continue
        lat, lon = float(r[0]['lat']), float(r[0]['lon']); fuente = f"{r[0].get('osm_type')}/{r[0].get('osm_id')}"
    o = ruta(lat, lon, clave)
    if o.get('code') != 'Ok': avisos.append(f'{nombre}: OSRM {o.get("code")}'); continue
    km = o['routes'][0]['distance'] / 1000; mi = o['routes'][0]['duration'] / 60
    v = km / (mi / 60); rc = recta(lat, lon); k = km / rc
    print(f'{nombre:40s} {km:6.1f} km {mi:5.0f} min  {v:4.0f} km/h  recta {rc:5.1f} km ×{k:.2f}  ({fuente})')
    if (not (20 <= v <= 100) or k > 2.8) and nombre not in COMPROBADAS:
        avisos.append(f'{nombre}: ruta rara ({v:.0f} km/h, ×{k:.2f}); no se escribe'); continue
    s_ = {'nombre': nombre, 'tipo': tipo, 'km': round(km, 1), 'minutos': int(round(mi)), 'lat': round(lat, 6), 'lon': round(lon, 6), 'osm': fuente}
    if nombre in COMPROBADAS: s_['nota'] = COMPROBADAS[nombre]
    sitios.append(s_)

# ---------------------------------------------------------------- el Camino Primitivo (etapa 7, de OSM)
cam = json.loads((vc.RAW / 'valle-osm-camino.json').read_text(encoding='utf-8'))
et7 = next(e for e in cam['elements'] if e['id'] == 19586856 and e.get('members'))
pts = [(g['lat'], g['lon']) for m in et7['members'] if m['type'] == 'way' for g in m.get('geometry', [])]
d = [float(vc.haversine(DESDE['lat'], DESDE['lon'], a, b)) for a, b in pts]
cand = sorted(range(len(pts)), key=lambda i: d[i])
# los cinco puntos más cercanos en línea recta (separados al menos 150 m entre sí), y de ellos el más corto a pie
elegidos = []
for i in cand:
    if all(vc.haversine(pts[i][0], pts[i][1], pts[j][0], pts[j][1]) > 150 for j in elegidos): elegidos.append(i)
    if len(elegidos) == 5: break
mejor = None
for n, i in enumerate(elegidos):
    o = ruta(*pts[i], f'camino-pie-{n}', 'pie')
    if o.get('code') != 'Ok': continue
    km = o['routes'][0]['distance'] / 1000
    print(f'  Camino, punto {n}: recta {d[i] / 1000:.2f} km, a pie {km:.2f} km ({pts[i][0]:.5f}, {pts[i][1]:.5f})')
    if mejor is None or km < mejor[0]: mejor = (km, o['routes'][0]['duration'] / 60, i, n)
km_pie, min_pie, i, n = mejor
lat, lon = pts[i]
o = ruta(lat, lon, f'camino-coche-{n}')
km = o['routes'][0]['distance'] / 1000; mi = o['routes'][0]['duration'] / 60
# a pie: OSRM cuenta 5 km/h llanos; aquí, cuesta arriba y abajo, se dice redondeado
sitios.append({'nombre': 'Camino Primitivo', 'tipo': 'camino', 'km': round(km, 1), 'minutos': max(1, int(round(mi))),
               'lat': round(lat, 6), 'lon': round(lon, 6), 'osm': 'relation/19586856',
               'aPie': {'km': round(km_pie, 1), 'minutos': int(round(min_pie))},
               'nota': 'El punto de la etapa Grandas de Salime - A Fonsagrada (OSM) más cercano a la casa por camino.'})
print(f'{"Camino Primitivo":40s} {km:6.1f} km {mi:5.0f} min en coche · a pie {km_pie:.2f} km {min_pie:.0f} min')

sitios.sort(key=lambda s: s['km'])
vc.escribe_json(vc.DATA / 'distancias.json', {
    'desde': DESDE, 'fecha': '2026-12-17',
    'fuente': 'Rutas en coche de OSRM sobre OpenStreetMap (© colaboradores de OSM, ODbL); a pie, routing.openstreetmap.de. '
              'Destinos de OSM y Nominatim. Tiempos sin tráfico: orientativos.',
    'sitios': sitios,
}, compacto=False)
for a in avisos: print('AVISO', a)
