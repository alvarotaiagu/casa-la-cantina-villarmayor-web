# Lo común de los scripts del valle y de la casa por dentro (agente Dentro y Valle) de Casa La Cantina.
# No se ejecuta solo: lo cargan los demás valle-*.py y dentro-*.py con importlib.
#
# Marco del mundo: origen en la casa (data/valle-casa.json; mientras no existe, la coordenada de su web),
# x = este, z = sur, y = cota (m). Plano tangente con los radios de la casa: en ±10 km se separa del elipsoide
# menos de 1 m y el norte verdadero es −z en todas partes. La curvatura de la Tierra la aplica quien mide horizontes.
#
# Fuentes (todo lo bajado se guarda en ref/raw/cache/, que no se publica; User-Agent genérico sin datos):
#   MDT05 y MDT25 del IGN por WCS (Elevacion4258_5 y _25)                  © Instituto Geográfico Nacional, CC BY 4.0
#   Ortofoto PNOA por WMS y WMTS (OI.OrthoimageCoverage)                    © Instituto Geográfico Nacional, CC BY 4.0
#   Edificios del Catastro INSPIRE (wfsBU) y Consulta_DNPRC                 © Dirección General del Catastro
#   OpenStreetMap por Overpass (con espejos)                                © colaboradores de OpenStreetMap, ODbL
import io, json, math, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import tifffile
from PIL import Image
from scipy import ndimage

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

R = pathlib.Path(__file__).resolve().parent.parent
CACHE = R / 'ref' / 'raw' / 'cache'
RAW = R / 'ref' / 'raw'
PRUEBA = R / 'ref' / 'valle-prueba'
DATA = R / 'data'
for d in (CACHE, RAW, PRUEBA, DATA): d.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'datos-mapa-script/1.0 (uso puntual)'}       # genérico, sin datos personales

WEB = (43.229085, -6.91415)          # su web
TURISMO = (43.228243, -6.914428)     # Turismo Asturias
AIRBNB = (43.22973, -6.91454)        # Airbnb (aproximada)

_casa = DATA / 'valle-casa.json'
if _casa.exists():
    _c = json.loads(_casa.read_text(encoding='utf-8'))
    LAT0, LON0 = _c['casa']['lat'], _c['casa']['lon']
else:
    LAT0, LON0 = WEB

_a, _f = 6378137.0, 1 / 298.257223563
_e2 = _f * (2 - _f)
_s = math.sin(math.radians(LAT0))
RM = _a * (1 - _e2) / (1 - _e2 * _s * _s) ** 1.5
RN = _a / math.sqrt(1 - _e2 * _s * _s)
KX = math.radians(1) * RN * math.cos(math.radians(LAT0))   # m por grado de longitud
KZ = math.radians(1) * RM                                   # m por grado de latitud
R_TIERRA = 6371008.8
K_REFR = 0.13
R_EF = R_TIERRA / (1 - K_REFR)                              # radio efectivo con refracción normal


def loc(lat, lon):
    """lat/lon → (x este, z sur) en metros desde la casa"""
    return (np.asarray(lon, np.float64) - LON0) * KX, -(np.asarray(lat, np.float64) - LAT0) * KZ


def geo(x, z):
    """(x, z) → (lat, lon)"""
    return LAT0 - np.asarray(z, np.float64) / KZ, LON0 + np.asarray(x, np.float64) / KX


def haversine(lat1, lon1, lat2, lon2):
    p1, p2 = np.radians(lat1), np.radians(lat2)
    a = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(np.asarray(lon2) - lon1) / 2) ** 2
    return 2 * R_TIERRA * np.arcsin(np.sqrt(a))


def baja(url, destino, minimo=2000, datos=None, timeout=240, cabeceras=None, espera=1.0):
    p = pathlib.Path(destino)
    if p.exists() and p.stat().st_size > minimo: return p.read_bytes()
    print('pido', p.name, flush=True)
    for intento in range(5):
        try:
            req = urllib.request.Request(url, headers={**UA, **(cabeceras or {})}, data=datos)
            d = urllib.request.urlopen(req, timeout=timeout).read()
            if len(d) < minimo or (d.lstrip()[:1] == b'<' and b'Exception' in d[:800]): raise IOError(d[:200])
            break
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, IOError, OSError) as e:
            print('  falla', str(e)[:140], flush=True)
            if intento == 4: raise
            time.sleep(4 + 8 * intento)
    p.write_bytes(d); print('  ', p.name, len(d) // 1024, 'KB', flush=True); time.sleep(espera)
    return d


# ------------------------------------------------------------------ relieve
class Raster:
    """Un GeoTIFF en lat/lon (EPSG:4258) del IGN."""
    def __init__(self, f):
        t = tifffile.TiffFile(f); p = t.pages[0]
        self.a = p.asarray().astype(np.float32)
        self.a[self.a < -100] = np.nan
        sx, sy = p.tags['ModelPixelScaleTag'].value[:2]; tp = p.tags['ModelTiepointTag'].value
        self.O, self.N, self.sx, self.sy = tp[3], tp[4], sx, sy
        self.E = self.O + sx * self.a.shape[1]; self.S = self.N - sy * self.a.shape[0]
        t.close()

    def contiene(self, lat, lon, m=2):
        return (lon > self.O + m * self.sx) & (lon < self.E - m * self.sx) & (lat < self.N - m * self.sy) & (lat > self.S + m * self.sy)

    def muestra(self, lat, lon):
        fy = (self.N - np.asarray(lat, np.float64)) / self.sy - .5; fx = (np.asarray(lon, np.float64) - self.O) / self.sx - .5
        return ndimage.map_coordinates(self.a, [fy, fx], order=1, mode='nearest', prefilter=False)


def wcs(cov, S, N, O, E, nombre):
    url = ('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
           f'&COVERAGEID={cov}&FORMAT=image/tiff&SUBSET=Lat({S},{N})&SUBSET=Long({O},{E})')
    baja(url, CACHE / nombre, minimo=20_000)
    return Raster(CACHE / nombre)


# MDT05 en la caja de la escena (teselas de 0,04°) y MDT25 en un anillo ancho para el horizonte lejano
FINA = dict(S=43.145, N=43.275, O=-7.010, E=-6.820)
LEJOS = dict(S=42.95, N=43.50, O=-7.30, E=-6.50)
_capas = None


def capas():
    global _capas
    if _capas is None:
        finas = []
        f = FINA; n = 0
        lats = np.arange(f['S'], f['N'] - 1e-9, 0.04); lons = np.arange(f['O'], f['E'] - 1e-9, 0.05)
        for la in lats:
            for lo in lons:
                s, nn = round(la - .003, 4), round(min(la + .04, f['N']) + .003, 4)
                o, e = round(lo - .003, 4), round(min(lo + .05, f['E']) + .003, 4)
                finas.append(wcs('Elevacion4258_5', s, nn, o, e, f'mdt5-{s}-{o}.tif')); n += 1
        l = LEJOS
        lejos = []
        for i in range(2):
            for j in range(2):
                o, e = l['O'] + (l['E'] - l['O']) * i / 2, l['O'] + (l['E'] - l['O']) * (i + 1) / 2
                s, nn = l['S'] + (l['N'] - l['S']) * j / 2, l['S'] + (l['N'] - l['S']) * (j + 1) / 2
                lejos.append(wcs('Elevacion4258_25', round(s - .004, 4), round(nn + .004, 4), round(o - .004, 4), round(e + .004, 4), f'mdt25-{i}{j}.tif'))
        _capas = [finas, lejos]
    return _capas


def cota(lat, lon, solo25=False):
    """Cota del MDT05 donde lo hay; si no, del MDT25."""
    lat = np.asarray(lat, np.float64); lon = np.asarray(lon, np.float64)
    lat_b, lon_b = np.broadcast_arrays(lat, lon)
    sh = lat_b.shape; la = lat_b.ravel(); lo = lon_b.ravel()
    h = np.full(la.shape, np.nan)
    for capa in (capas()[1:] if solo25 else capas()):
        for r in capa:
            pend = np.isnan(h)
            if not pend.any(): break
            m = pend & r.contiene(la, lo)
            if m.any(): h[m] = r.muestra(la[m], lo[m])
    return h.reshape(sh)


def rejilla_local(x0, z0, x1, z1, paso):
    """Rejilla de cotas en el marco local: filas de norte (z0) a sur (z1), columnas de oeste (x0) a este (x1)."""
    xs = np.arange(x0, x1 + paso / 2, paso); zs = np.arange(z0, z1 + paso / 2, paso)
    X, Z = np.meshgrid(xs, zs)
    lat, lon = geo(X, Z)
    return xs, zs, cota(lat, lon).astype(np.float32)


# ------------------------------------------------------------------ ortofoto
def tesela(zoom, c, r):
    f = CACHE / f'wmts{zoom}' / f'{c}-{r}.jpg'
    if f.exists() and f.stat().st_size > 300: return f
    f.parent.mkdir(exist_ok=True)
    url = ('https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible'
           f'&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={zoom}&TileCol={c}&TileRow={r}')
    baja(url, f, minimo=300, espera=.2)
    return f


def orto_geo(S, N, O, E, zoom, W, H):
    """Ortofoto PNOA de la caja geográfica, reproyectada a una rejilla regular en grados (W × H)."""
    n = 2 ** zoom
    tx = lambda lon: (np.asarray(lon, np.float64) + 180) / 360 * n
    ty = lambda lat: (1 - np.arcsinh(np.tan(np.radians(np.asarray(lat, np.float64)))) / np.pi) / 2 * n
    tx0, tx1, ty0, ty1 = float(tx(O)), float(tx(E)), float(ty(N)), float(ty(S))
    cols = range(int(tx0), int(tx1) + 1); filas = range(int(ty0), int(ty1) + 1)
    pares = [(cc, rr) for cc in cols for rr in filas]
    with ThreadPoolExecutor(4) as ex: list(ex.map(lambda p: tesela(zoom, *p), pares))
    lienzo = Image.new('RGB', (len(cols) * 256, len(filas) * 256))
    for i, cc in enumerate(cols):
        for j, rr in enumerate(filas):
            lienzo.paste(Image.open(tesela(zoom, cc, rr)).convert('RGB'), (i * 256, j * 256))
    A = np.asarray(lienzo, np.float32)
    lat = N - (np.arange(H) + 0.5) / H * (N - S); lon = O + (np.arange(W) + 0.5) / W * (E - O)
    py = (ty(lat) - int(ty0)) * 256 - 0.5; px = (tx(lon) - int(tx0)) * 256 - 0.5
    PY, PX = np.meshgrid(py, px, indexing='ij')
    out = np.stack([ndimage.map_coordinates(A[..., k], [PY, PX], order=1, mode='nearest') for k in range(3)], -1)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def orto_wms(S, N, O, E, W, H, nombre):
    url = ('https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES='
           f'&CRS=EPSG:4326&BBOX={S:.6f},{O:.6f},{N:.6f},{E:.6f}&WIDTH={W}&HEIGHT={H}&FORMAT=image/jpeg')
    d = baja(url, CACHE / nombre, minimo=50_000, timeout=300)
    return Image.open(io.BytesIO(d)).convert('RGB')


# ------------------------------------------------------------------ Catastro
def wfs_bu(tipo, S, O, N, E, nombre):
    url = (f'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature'
           f'&typenames={tipo}&srsname=EPSG::4258&bbox={S},{O},{N},{E}')
    return baja(url, CACHE / nombre, minimo=600).decode('latin-1')


def dnprc(rc):
    url = 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/Consulta_DNPRC?Provincia=&Municipio=&RC=' + rc
    return baja(url, CACHE / f'dnprc-{rc}.xml', minimo=300, espera=2).decode('utf-8', 'replace')


def poligonos(xml):
    """[{id, pisos, bajo, anillos: [[(lat, lon), …]]}] de un GML de edificios del Catastro."""
    out = []
    for m in re.finditer(r'<(?:gml:featureMember|wfs:member|member)>(.*?)</(?:gml:featureMember|wfs:member|member)>', xml, re.S):
        f = m.group(1)
        lid = re.search(r'localId>([^<]+)', f)
        pis = re.search(r'numberOfFloorsAboveGround>(\d+)', f); baj = re.search(r'numberOfFloorsBelowGround>(\d+)', f)
        anillos = []
        for pl in re.findall(r'<gml:posList[^>]*>([^<]+)</gml:posList>', f):
            v = list(map(float, pl.split()))
            anillos.append([(v[i], v[i + 1]) for i in range(0, len(v), 2)])
        out.append({'id': lid.group(1) if lid else '?', 'pisos': int(pis.group(1)) if pis else None,
                    'bajo': int(baj.group(1)) if baj else 0, 'anillos': anillos})
    return out


# ------------------------------------------------------------------ OSM
OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
            'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']


def overpass(q, nombre):
    f = RAW / nombre
    if f.exists() and f.stat().st_size > 50: return json.loads(f.read_text(encoding='utf-8'))
    datos = urllib.parse.urlencode({'data': q}).encode()
    for k in range(3):
        for url in OVERPASS:
            try:
                rq = urllib.request.Request(url, headers=UA, data=datos)
                j = json.loads(urllib.request.urlopen(rq, timeout=120).read())
                f.write_text(json.dumps(j, ensure_ascii=False), encoding='utf-8')
                print('overpass', nombre, len(j.get('elements', [])), 'elementos', url.split('/')[2]); return j
            except Exception as e:
                print('overpass falla', url.split('/')[2], str(e)[:80])
        time.sleep(5 + 5 * k)
    raise SystemExit('Overpass no responde: ' + nombre)


def escribe_json(p, obj, compacto=True):
    p = pathlib.Path(p)
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':') if compacto else None,
                            indent=None if compacto else 1), encoding='utf-8')
    print('escrito', p.relative_to(R), max(1, p.stat().st_size // 1024), 'KB')
