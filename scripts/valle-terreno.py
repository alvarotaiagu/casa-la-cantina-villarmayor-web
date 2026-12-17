# Los datos de «El valle, ahora» en 3D (agente Dentro y Valle): relieve, ortofoto, lugares, el Camino y el horizonte.
#
# Salen:
#   img/valle3d/alturas-{e,m}.bin   cotas en decímetros (Uint16, fila 0 = norte) en escritorio (e, 20 m) y móvil (m, 40 m)
#   img/valle3d/orto-{e,m}.webp     ortofoto PNOA de la caja (norte arriba), con el embalse de OSM entintado (sin cota)
#   data/valle.json                 la caja, la casa, los lugares rotulados, el Camino Primitivo (etapas 6 y 7 de OSM)
#   data/valle-horizonte.json       el horizonte desde la puerta de la casa por capas de distancia (plan B 2D)
#
# Marco: el de scripts/valle-comun.py (origen en el vértice del tejado, x este, z sur, y = cota real, sin exagerar).
# La caja abarca Vilarmayor, Grandas de Salime, la presa y la cola del embalse que cae cerca, el Chao Samartín y el
# Camino desde la presa (etapa 6) hasta Peñafonte (etapa 7).
#
# El nivel del agua NO se inventa: el MDT05 da la superficie del embalse el día del vuelo; el agua se entinta en la
# ortofoto con el contorno de OSM y no lleva cota.
#
# Fuentes: MDT05 y ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0); lugares, ríos, embalse y Camino
# © colaboradores de OpenStreetMap (ODbL).
# Uso: python -I -X utf8 scripts/valle-terreno.py
import sys; sys.dont_write_bytecode = True
import importlib.util, json, math, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
Image.MAX_IMAGE_PIXELS = None
_s = importlib.util.spec_from_file_location('vh', pathlib.Path(__file__).with_name('valle-horizonte.py'))
vh = importlib.util.module_from_spec(_s); _s.loader.exec_module(vh)
vc = vh.vc
R = vc.R
OUT = R / 'img' / 'valle3d'; OUT.mkdir(parents=True, exist_ok=True)

CAJA = (-3000, -3000, 7600, 8000)           # x0, z0, x1, z1 (m desde la casa)
PASOS = {'e': 20, 'm': 40}
ORTO = {'e': (2048, 2126), 'm': (1024, 1063)}
OJO = 1.6

x0, z0, x1, z1 = CAJA
meta = {'fecha': '2026-12-17', 'caja': list(CAJA)}
for k, paso in PASOS.items():
    xs, zs, alt = vc.rejilla_local(x0, z0, x1, z1, paso)
    assert np.isfinite(alt).all(), 'hay huecos en el MDT'
    (OUT / f'alturas-{k}.bin').write_bytes(np.round(alt * 10).astype('<u2').tobytes())
    meta[k] = {'nx': int(alt.shape[1]), 'nz': int(alt.shape[0]), 'paso': paso, 'bin': f'alturas-{k}.bin', 'orto': f'orto-{k}.webp'}
    print(k, alt.shape[1], 'x', alt.shape[0], 'cotas', round(float(alt.min())), '–', round(float(alt.max())))

# ---------------------------------------------------------------- OSM
lug = json.loads((vc.RAW / 'valle-osm-lugares.json').read_text(encoding='utf-8'))
agua = json.loads((vc.RAW / 'valle-osm-agua.json').read_text(encoding='utf-8'))
cam = json.loads((vc.RAW / 'valle-osm-camino.json').read_text(encoding='utf-8'))
POR = {f"{e['type']}/{e['id']}": e for e in lug['elements']}
en_caja = lambda x, z, m=150: x0 + m < x < x1 - m and z0 + m < z < z1 - m


def xz(lat, lon):
    a, b = vc.loc(lat, lon); return float(a), float(b)


# ---------------------------------------------------------------- el embalse: contorno de OSM, entintado en la ortofoto
rel = next(e for e in agua['elements'] if e['type'] == 'relation')
# los anillos exteriores: se encadenan los trozos de vía por sus extremos
trozos = [[(g['lat'], g['lon']) for g in m['geometry']] for m in rel['members'] if m['type'] == 'way' and m.get('role') == 'outer']


def encadena(trozos):
    anillos, resto = [], [t[:] for t in trozos]
    while resto:
        a = resto.pop(0)
        while a[0] != a[-1]:
            for i, t in enumerate(resto):
                if t[0] == a[-1]: a += t[1:]; resto.pop(i); break
                if t[-1] == a[-1]: a += t[::-1][1:]; resto.pop(i); break
            else: break
        anillos.append(a)
    return anillos


anillos = encadena(trozos)
print('embalse:', len(anillos), 'anillos,', sum(len(a) for a in anillos), 'puntos')

# ---------------------------------------------------------------- ortofoto
latN, lonO = vc.geo(x0, z0); latS, lonE = vc.geo(x1, z1)
W, H = ORTO['e']
im = vc.orto_wms(float(latS), float(latN), float(lonO), float(lonE), W, H, f'pnoa-valle-{W}x{H}.jpg')
im = ImageEnhance.Contrast(im).enhance(1.05)
im = ImageEnhance.Color(im).enhance(1.06)
# el agua: máscara del contorno, y dentro un velo pizarra-azulado al 30 % (la textura real sigue debajo)
mask = Image.new('L', (W, H), 0); dm = ImageDraw.Draw(mask)
px = lambda la, lo: ((lo - float(lonO)) / (float(lonE) - float(lonO)) * W, (float(latN) - la) / (float(latN) - float(latS)) * H)
for a in anillos: dm.polygon([px(*q) for q in a], fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(1.2))
velo = Image.new('RGB', (W, H), (46, 84, 104))
im = Image.composite(Image.blend(im, velo, .32), im, mask)
im.save(OUT / 'orto-e.webp', quality=80, method=6)
im.resize(ORTO['m'], Image.LANCZOS).save(OUT / 'orto-m.webp', quality=82, method=6)
mask_np = np.asarray(mask) > 128

# ---------------------------------------------------------------- el Camino Primitivo (etapas 6 y 7 de OSM), dentro de la caja
def etapa(rid):
    e = next(e for e in cam['elements'] if e['id'] == rid and e.get('members'))
    tr = [[(g['lat'], g['lon']) for g in m['geometry']] for m in e['members'] if m['type'] == 'way' and m.get('geometry')]
    # encadenar por cercanía de extremos (las vías de una ruta van en orden, pero alguna al revés)
    linea = tr[0][:]
    for t in tr[1:]:
        d = lambda p, q: (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2
        if d(linea[-1], t[-1]) < d(linea[-1], t[0]): t = t[::-1]
        if len(linea) == len(tr[0]) and d(linea[0], t[0]) < d(linea[-1], t[0]) and d(linea[0], t[0]) < d(linea[-1], t[-1]): linea = linea[::-1]
        linea += t
    return e['tags']['name'], np.array([xz(*p) for p in linea])


n6, e6 = etapa(19586857)
n7, e7 = etapa(19586856)
GRANDAS = xz(*[(c['lat'], c['lon']) for c in [POR['node/209249537']]][0])
# la 6 acaba en Grandas y la 7 empieza en Grandas: se orientan así
if np.hypot(*(e6[0] - GRANDAS)) < np.hypot(*(e6[-1] - GRANDAS)): e6 = e6[::-1]
if np.hypot(*(e7[-1] - GRANDAS)) < np.hypot(*(e7[0] - GRANDAS)): e7 = e7[::-1]
linea = np.concatenate([e6, e7])
salto = np.hypot(*np.diff(linea, axis=0).T)
assert salto.max() < 400, f'el Camino tiene un salto de {salto.max():.0f} m: revisar el encadenado'
cum = np.concatenate([[0], np.cumsum(salto)])
k_gr = len(e6) - 1
dentro = np.array([en_caja(x, z, 60) for x, z in linea])
i0 = int(np.argmax(dentro)); i1 = len(dentro) - int(np.argmax(dentro[::-1])) - 1
# solo el tramo continuo dentro de la caja que pasa por Grandas
s = np.arange(cum[i0], cum[i1], 10.0)
cx, cz = np.interp(s, cum, linea[:, 0]), np.interp(s, cum, linea[:, 1])
km_gr = cum[k_gr]
d_casa = np.hypot(cx, cz)
ic = int(np.argmin(d_casa))
dist = json.loads((vc.DATA / 'distancias.json').read_text(encoding='utf-8'))
aPie = next(x for x in dist['sitios'] if x['tipo'] == 'camino')
pc = xz(aPie['lat'], aPie['lon'])
ip = int(np.argmin(np.hypot(cx - pc[0], cz - pc[1])))
# rótulos a lo largo del Camino: los pueblos por los que pasa (de OSM), con su km desde la presa
meta['camino'] = {
    'nombre': 'Camino Primitivo', 'paso': 10, 'xz': [int(round(float(v))) for p in zip(cx, cz) for v in p],
    'kmInicio': round(float(cum[i0] / 1000), 2), 'grandas': int(np.argmin(np.abs(s - km_gr))),
    'etapas': [{'nombre': n6, 'hasta': int(np.argmin(np.abs(s - km_gr)))}, {'nombre': n7, 'desde': int(np.argmin(np.abs(s - km_gr)))}],
    'cercano': {'i': ip, 'recta': round(float(d_casa[ip]) / 1000, 2), 'aPieKm': aPie['aPie']['km'], 'aPieMin': aPie['aPie']['minutos'],
                'nota': 'El punto del Camino más corto a pie desde la puerta (routing.openstreetmap.de sobre OSM).'},
    'nota': 'Etapas 6 (A Mesa - Grandas de Salime) y 7 (Grandas de Salime - A Fonsagrada) de OpenStreetMap, recortadas a la caja.',
}
# el desvío a pie de la puerta a ese punto: la ruta de routing.openstreetmap.de con su trazado (cada ~10 m)
pasos = f'{vc.LON0},{vc.LAT0};{aPie["lon"]},{aPie["lat"]}'
geo = json.loads(vc.baja(f'https://routing.openstreetmap.de/routed-foot/route/v1/driving/{pasos}?overview=full&geometries=geojson',
                         vc.RAW / 'valle-osrm-camino-pie-trazado.json', minimo=50))
rt = geo['routes'][0]
P = np.array([xz(la, lo) for lo, la in rt['geometry']['coordinates']])
seg = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
sd = np.arange(0, seg[-1], 10.0)
meta['camino']['desvio'] = {'xz': [int(round(float(v))) for p in zip(np.interp(sd, seg, P[:, 0]), np.interp(sd, seg, P[:, 1])) for v in p],
                            'km': round(rt['distance'] / 1000, 2), 'minutos': int(round(rt['duration'] / 60)),
                            'nota': 'Ruta a pie de routing.openstreetmap.de (perfil a pie sobre OSM) de la puerta al punto más cercano del Camino.'}
print(f'Desvío a pie: {rt["distance"] / 1000:.2f} km, {len(sd)} puntos')
print(f'Camino: {len(cx)} puntos, {(s[-1] - s[0]) / 1000:.1f} km en la caja; Grandas en el punto {meta["camino"]["grandas"]}; '
      f'lo más cerca de la casa: {d_casa.min():.0f} m en recta; a pie: {aPie["aPie"]["km"]} km')

# ---------------------------------------------------------------- lugares (todos de OSM, comprobados por id y etiquetas)
def centro(i):
    e = POR[i]; c = e.get('center', e); return c['lat'], c['lon']


LUG = [
    # (nombre en la web, tipo, id de OSM, prioridad 1 = siempre)
    ('Vilarmayor', 'pueblo', 'node/1117343581', 2),
    ('Grandas de Salime', 'pueblo', 'node/209249537', 1),
    ('Presa de Salime', 'presa', 'way/89754799', 1),
    ('Castro Chao Samartín', 'patrimonio', 'way/903219498', 1),
    ('Cereixeira', 'pueblo', 'node/210786167', 2),
    ('Castro', 'pueblo', 'node/210786226', 2),
    ('Padraira', 'pueblo', 'node/210786287', 3),
    ('Penafonte', 'pueblo', 'node/210786352', 2),
    ('Vitos', 'pueblo', 'node/1117342947', 3),
    ('Brualla', 'pueblo', 'node/1117623117', 3),
    ('Busmayor', 'pueblo', 'node/1116164859', 3),
    ('Malneira', 'pueblo', 'node/1112878341', 3),
    ('Bornela', 'pico', 'node/10795164495', 2),
    ('Coto de Grandas', 'pico', 'node/10795164478', 3),
    ('Pena Longa', 'pico', 'node/10795164498', 3),
    ('Pena Lamas', 'pico', 'node/10795173719', 3),
]
lugares = []
for nombre, tipo, i, pr in LUG:
    la, lo = centro(i); x, z = xz(la, lo)
    if not en_caja(x, z): print('  fuera de la caja:', nombre); continue
    t = POR[i].get('tags', {})
    l = {'nombre': nombre, 'tipo': tipo, 'x': round(x), 'z': round(z), 'osm': i, 'prioridad': pr}
    if tipo == 'pico' and t.get('ele'):
        h = float(vc.cota(la, lo)); l['ele'] = round(float(t['ele']))
        if abs(l['ele'] - h) > 25: print('  ojo: cota OSM y MDT no casan', nombre, l['ele'], round(h))
    if nombre == 'Penafonte': l['nombre'] = 'Peñafonte'      # en OSM sin eñe; en la guía del Camino, Peñafonte
    lugares.append(l)
# el embalse: un punto dentro del agua de la caja (el más ancho, lejos de la orilla)
from scipy import ndimage as nd
dt = nd.distance_transform_edt(mask_np)
jj, ii = np.unravel_index(int(np.argmax(dt)), dt.shape)
ex, ez = x0 + (ii + .5) / W * (x1 - x0), z0 + (jj + .5) / H * (z1 - z0)
lugares.append({'nombre': 'Embalse de Salime', 'tipo': 'agua', 'x': round(ex), 'z': round(ez), 'osm': 'relation/18080578', 'prioridad': 1})
# los ríos: un rótulo por río, en su punto de la caja más lejos de los bordes
for nombre in ('Río Navia', 'Río Augüeira'):
    P = np.array([xz(g['lat'], g['lon']) for e in agua['elements'] if e['type'] == 'way' and e.get('tags', {}).get('name') == nombre for g in e['geometry']])
    P = P[[en_caja(x, z, 600) for x, z in P]]
    if not len(P): continue
    c = P[len(P) // 2]
    lugares.append({'nombre': 'Río Agüeira' if 'Aug' in nombre else nombre, 'tipo': 'rio', 'x': round(float(c[0])), 'z': round(float(c[1])),
                    'osm': 'way', 'prioridad': 3, 'nota': 'OSM lo escribe «Augüeira»; el nombre oficial es Agüeira.' if 'Aug' in nombre else None})
for l in lugares:
    if l.get('nota') is None: l.pop('nota', None)
meta['lugares'] = lugares

suelo = float(vc.cota(np.array([vc.LAT0]), np.array([vc.LON0]))[0])
casa = json.loads((vc.DATA / 'valle-casa.json').read_text(encoding='utf-8'))
meta['casa'] = {'lat': vc.LAT0, 'lon': vc.LON0, 'suelo': round(suelo, 1), 'rc': casa['catastro']['rc'],
                'fachadaOeste': casa['paredes']['oeste'], 'nota': 'Edificio A04801800PH68H del Catastro; prueba en VALLE.md.'}
meta['creditos'] = ('Relieve MDT05 y ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0) · Lugares, embalse y Camino © '
                    'colaboradores de OpenStreetMap (ODbL)')
vc.escribe_json(vc.DATA / 'valle.json', meta)

# ---------------------------------------------------------------- el horizonte desde la puerta (plan B 2D)
az, el, dd, _, (D_, EL) = vh.horizonte(vc.LAT0, vc.LON0, OJO, paso_az=.5, max_km=30, ignora=30)
BANDAS = [(30, 900), (900, 3200), (3200, 30000)]
capas = []
for b0, b1 in BANDAS:
    m = (D_ >= b0) & (D_ < b1)
    e_ = EL[:, m].max(1)
    capas.append([round(float(v), 2) for v in e_])
oj = suelo + OJO
vistos = []
for l in lugares:
    d = math.hypot(l['x'], l['z']); a = math.degrees(math.atan2(l['x'], -l['z'])) % 360
    la, lo = vc.geo(l['x'], l['z']); h = float(vc.cota(la, lo)) + (0 if l['tipo'] in ('agua', 'rio') else 3)
    ang = math.degrees(math.atan2(h - oj - d * d / (2 * vh.R_EF), d))
    hz = float(np.interp(a, az, el, period=360))
    vistos.append({'nombre': l['nombre'], 'tipo': l['tipo'], 'rumbo': round(a, 1), 'km': round(d / 1000, 2), 'elev': round(ang, 2),
                   'seVe': bool(ang >= hz - .2), 'ele': l.get('ele')})
vc.escribe_json(vc.DATA / 'valle-horizonte.json', {
    'paso': .5, 'ojo': OJO, 'suelo': round(suelo, 1), 'bandas': BANDAS, 'capas': capas, 'lugares': vistos,
    'fuente': 'MDT05 y MDT25 © IGN (CC BY 4.0), con curvatura y refracción normal; lugares de OpenStreetMap',
})
for v in vistos: print(f"  {v['nombre']:22s} rumbo {v['rumbo']:6.1f}  {v['km']:5.2f} km  {'se ve' if v['seVe'] else 'tapado'}")
for f in sorted(OUT.iterdir()): print(f'  {f.name:22s} {f.stat().st_size // 1024:6d} KB')
