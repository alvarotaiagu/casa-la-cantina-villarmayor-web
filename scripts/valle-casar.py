# ¿Es esta la casa y hacia dónde mira la foto ab12? (agente Dentro y Valle)
#
# Dos pruebas que no dependen la una de la otra:
#   A. La cámara sale SOLO de la casa: las dos cornisas del cubo (horizontales) y sus aristas (verticales), medidas en
#      la foto, con las paredes del edificio del Catastro (A04801800PH68H_part1, lados a 14° y 104°) dan focal,
#      cabeceo, alabeo y rumbo de la cámara. Y con tres esquinas del alero, el sitio desde el que se hizo.
#   B. Con esa cámara, la silueta de los montes de la derecha de ab12 (ref/mascara-cielo.png, columnas 920–1199)
#      tiene que caer sobre el horizonte del MDT05 visto desde ese sitio. Y, buscando el rumbo SOLO con la silueta,
#      el mejor tiene que salir donde dice A.
# Si las dos casan, el edificio del Catastro es la casa de la foto y la foto mira a donde decimos.
#
# Uso: python -I -X utf8 scripts/valle-casar.py   → tabla en pantalla, ref/valle-prueba/casar-*.png y data/valle-casa.json
import sys; sys.dont_write_bytecode = True
import importlib.util, json, math, pathlib
import numpy as np
from PIL import Image, ImageDraw
from scipy.optimize import least_squares
_s = importlib.util.spec_from_file_location('vh', pathlib.Path(__file__).with_name('valle-horizonte.py'))
vh = importlib.util.module_from_spec(_s); _s.loader.exec_module(vh)
vc = vh.vc
R = vc.R

W, H = 1200, 675
CX, CY = W / 2, H / 2
FOTO = R / 'ref' / 'origen' / 'airbnb' / 'ab12.jpg'

# ---------------------------------------------------------------- el edificio (Catastro, en el marco del vértice)
# El vértice del tejado a cuatro aguas, medido en la ortofoto PNOA (ref/valle-prueba/explora-tejado.jpg): es el
# origen de la casa. El polígono del Catastro cae 1,2 m al este y 0,7 m al sur de él (desfase normal en rural).
APEX = (43.229091, -6.914182)
xml = (vc.CACHE / 'bp-vilarmayor.xml').read_bytes().decode('latin-1')
partes = {p['id']: p for p in vc.poligonos(xml) if p['id'].startswith('A04801800PH68H')}
assert 'A04801800PH68H_part1' in partes, 'falta el cubo en el WFS'
x0, z0 = vc.loc(*APEX)
P1 = np.array([vc.loc(a, b) for a, b in partes['A04801800PH68H_part1']['anillos'][0]]) - [x0, z0]
P2 = np.array([vc.loc(a, b) for a, b in partes['A04801800PH68H_part2']['anillos'][0]]) - [x0, z0]
# esquinas del cubo (quitando los vértices repetidos del GML): SO, NO, NE, SE
ESQ = {'NE': P1[2], 'SE': P1[3], 'SO': P1[4], 'NO': P1[5]}
DESFASE = P1[2:6].mean(0)                                  # centro del polígono respecto al vértice de la ortofoto
ESQ0 = {k: v - DESFASE for k, v in ESQ.items()}             # esquinas centradas en el vértice (lo que se ve)
rumbo = lambda v: math.degrees(math.atan2(v[0], -v[1])) % 360
R_OESTE = rumbo(ESQ['NO'] - ESQ['SO'])                     # la pared oeste corre de SO a NO (~14°)
R_SUR = rumbo(ESQ['SE'] - ESQ['SO'])                       # la sur, de SO a SE (~104°)

# ---------------------------------------------------------------- lo medido en la foto
a = np.asarray(Image.open(FOTO).convert('RGB')).astype(int)
verde = (a[..., 1] - a[..., 2] > 38) & (a[..., 1] >= a[..., 0] + 5) & (a[..., 1] > 80)
cols = np.arange(230, 641, 10)
oeste = np.array([(x, 150 + int(np.argmax(verde[150:330, x]))) for x in cols], float)     # tope del verde, cara oeste
# cara sur: la sombra de la cornisa oscurece el verde; el canto de la moldura se lee a mano en la foto ampliada
sur = np.array([(650, 215), (768, 239), (887, 263)], float)
arista = np.array([(649, 260), (655, 440)], float)          # esquina SO (salto de luz entre las dos caras)
izq = np.array([(124, 420), (127, 500)], float)             # canto izquierdo (fin del anexo)
# tres esquinas del alero (moldura baja): NO de la cara oeste (donde empieza el anexo), SO y SE
ALERO = {'NO': (205, 272), 'SO': (650, 215), 'SE': (887, 263)}

mask = np.asarray(Image.open(R / 'ref' / 'mascara-cielo.png').convert('L'))
SU = np.arange(920, 1200, 4)
SV = np.array([int(np.argmax(mask[:, u] < 128)) for u in SU], float)


def rot(yaw, pitch, roll):
    """mundo (x este, y arriba, z sur) → cámara (x derecha, y arriba, z adelante)"""
    a = math.radians(yaw)
    fwd = np.array([math.sin(a), 0, -math.cos(a)]); rgt = np.array([math.cos(a), 0, math.sin(a)]); up = np.array([0, 1., 0])
    p = math.radians(pitch)
    fwd, up = fwd * math.cos(p) + up * math.sin(p), up * math.cos(p) - fwd * math.sin(p)
    r = math.radians(roll)
    rgt, up = rgt * math.cos(r) + up * math.sin(r), up * math.cos(r) - rgt * math.sin(r)
    return np.stack([rgt, up, fwd])


def rayo(u, v, f, cy):
    return np.stack([np.asarray(u, float) - CX, -(np.asarray(v, float) - cy), np.full(np.shape(u), float(f))], -1)


def dir_mundo(r):
    a = math.radians(r); return np.array([math.sin(a), 0, -math.cos(a)])


def res_lineas(p):
    """ángulo (°) entre el punto de fuga de cada dirección del edificio y la recta medida en la foto"""
    yaw, pitch, roll, f, cy = p
    M = rot(yaw, pitch, roll)
    out = []
    for pts, d in ((oeste, dir_mundo(R_OESTE)), (sur, dir_mundo(R_SUR)), (arista, np.array([0, 1., 0])), (izq, np.array([0, 1., 0]))):
        k = np.polyfit(pts[:, 0], pts[:, 1], 1)
        q1 = (pts[0, 0], np.polyval(k, pts[0, 0])); q2 = (pts[-1, 0], np.polyval(k, pts[-1, 0]))
        n = np.cross(rayo(*q1, f, cy), rayo(*q2, f, cy)); n /= np.linalg.norm(n)
        out.append(math.degrees(math.asin(np.clip(n @ (M @ d), -1, 1))))
    return np.array(out)


# La foto de Airbnb (1200 × 675) es un recorte 16:9 de una foto de móvil: ni la focal ni el centro óptico en vertical se
# saben (si se recortó más por abajo que por arriba, el centro no está en la fila 337). Por eso entran como incógnitas.
OJO = 1.5
SUELO_CASA = float(vc.cota(np.array([APEX[0]]), np.array([APEX[1]]))[0])
SITIO = np.array([-8.4, 3.9])          # primer tanteo del sitio (se rehace abajo)


def tabla_horizonte(sitio):
    la, lo = vc.geo(x0 + sitio[0], z0 + sitio[1])
    az, el, dist, suelo, _ = vh.horizonte(float(la), float(lo), OJO, paso_az=.05, max_km=30, ignora=60)
    return az, el, dist, suelo


def silueta(p):
    yaw, pitch, roll, f, cy = p
    d = (rot(yaw, pitch, roll).T @ rayo(SU, SV, f, cy).T).T
    return np.degrees(np.arctan2(d[:, 0], -d[:, 2])) % 360, np.degrees(np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2])))


def res_silueta(p, hz):
    a_, e_ = silueta(p)
    return e_ - np.interp(a_, hz[0], hz[1], period=360), a_


def ajusta(hz, y0, y1):
    """casa a la vez las rectas del edificio (pesan más) y la silueta, con el rumbo entre y0 e y1"""
    fun = lambda p: np.concatenate([res_lineas(p) * 3, res_silueta(p, hz)[0] * 3 / math.sqrt(len(SU))])
    mejor = None
    for ya in np.linspace(y0, y1, 4):
        for f0 in (700, 1000, 1500):
            for c0 in (337, 450, 540):
                o = least_squares(fun, [ya, 0, 0, f0, c0], bounds=([y0, -8, -4, 400, 300], [y1, 8, 4, 2600, 600]))
                if mejor is None or o.cost < mejor.cost: mejor = o
    return mejor


def res_sitio(q, p):
    """las tres esquinas del alero, a la misma altura (moldura), con su sitio en planta del Catastro"""
    yaw, pitch, roll, f, cy = p
    M = rot(yaw, pitch, roll)
    cx_, cz_, hal = q
    out = []
    for k, (u, v) in ALERO.items():
        e = ESQ0[k]
        c = M @ np.array([e[0] - cx_, hal, e[1] - cz_])
        out += [f * c[0] / c[2] + CX - u, -f * c[1] / c[2] + cy - v]
    return np.array(out)


# ---------------------------------------------------------------- A + B: la cámara con la casa y la silueta
# Para ver a la vez la cara oeste (la de la puerta) y la sur (la de la ventana y la placa), la cámara tiene que estar al
# suroeste mirando entre los rumbos de las dos paredes (14°–102°). La solución girada 180° (mirando al oeste-suroeste a
# las caras este y norte) la descartan ab04 y ab11: la cara este da a la explanada y no tiene puerta.
print(f'paredes del Catastro: oeste {R_OESTE:.1f}°, sur {R_SUR:.1f}°')
hz = tabla_horizonte(SITIO)
for vuelta in range(2):
    o = ajusta(hz, R_OESTE, R_SUR)
    s_ = least_squares(lambda q: res_sitio(q, o.x), [SITIO[0], SITIO[1], 3], bounds=([-60, -10, 0], [0, 60, 12]))
    SITIO = s_.x[:2]; HAL = s_.x[2]
    hz = tabla_horizonte(SITIO)
PARAM = o.x
YAW, PITCH, ROLL, F, CYF = PARAM; YAW %= 360
HFOV = 2 * math.degrees(math.atan(CX / F))
r, a_ = res_silueta(PARAM, hz)
CAMX, CAMZ = SITIO
la_c, lo_c = vc.geo(x0 + CAMX, z0 + CAMZ)
SUELO_CAM = float(vc.cota(np.array([la_c]), np.array([lo_c]))[0])
print(f'cámara: rumbo {YAW:.1f}°, cabeceo {PITCH:.1f}°, alabeo {ROLL:.1f}°, focal {F:.0f} px (campo {HFOV:.1f}°), centro óptico en la fila {CYF:.0f}')
print(f'   rectas del edificio: {np.round(res_lineas(PARAM), 2).tolist()}° (oeste, sur, arista SO, canto izquierdo)')
print(f'   sitio de la foto: {math.hypot(CAMX, CAMZ):.1f} m al {rumbo((CAMX, CAMZ)):.0f}° del vértice; esquinas del alero a '
      f'{np.round(res_sitio(s_.x, PARAM), 1).tolist()} px; moldura a {HAL + OJO:.1f} m del suelo de la foto '
      f'(MDT05 {SUELO_CAM:.1f} m ahí, {SUELO_CASA:.1f} m en la casa)')
print(f'   silueta (rumbos {a_.min():.1f}–{a_.max():.1f}°, a {np.interp(a_.mean(), hz[0], hz[2], period=360) / 1000:.2f} km): '
      f'mediana {np.median(np.abs(r)):.2f}°, p90 {np.percentile(np.abs(r), 90):.2f}°')

# ¿Es único? El mismo ajuste con el rumbo atado a cada tramo de 10° del círculo.
tabla = []
for y in range(0, 360, 10):
    oo = ajusta(hz, y, y + 10)
    rr, _ = res_silueta(oo.x, hz)
    tabla.append((y + 5, float(oo.cost), float(np.abs(res_lineas(oo.x)).max()), float(np.median(np.abs(rr)))))
tabla = np.array(tabla)
print('   por tramos de rumbo (centro, coste, peor recta °, mediana silueta °):')
for t in tabla: print(f'      {t[0]:5.0f}  {t[1]:8.2f}  {t[2]:5.2f}  {t[3]:5.2f}')

# la torre de comunicaciones (roja y blanca) que asoma en la cresta, arriba a la derecha (col 1176, fila 221)
d_ = rot(YAW, PITCH, ROLL).T @ rayo(1176, 221, F, CYF)
R_TORRE = math.degrees(math.atan2(d_[0], -d_[2])) % 360
print(f'   la torre roja y blanca de la cresta cae a rumbo {R_TORRE:.1f}° (OSM no la tiene; el apoyo del tendido 2271167206 está a 105,2°)')


# ---------------------------------------------------------------- gráficas
def grafica(nombre):
    WW, HH = 1200, 420
    img = Image.new('RGB', (WW, HH), 'white'); d = ImageDraw.Draw(img)
    a0, a1 = 40, 140; e0, e1 = -2, 12
    X = lambda v: (v - a0) / (a1 - a0) * WW; Y = lambda v: HH - (v - e0) / (e1 - e0) * HH
    for g in range(a0, a1 + 1, 10): d.line([X(g), 0, X(g), HH], fill=(230, 230, 230)); d.text((X(g) + 2, HH - 14), f'{g}°', fill=(120, 120, 120))
    for g in range(e0, e1 + 1, 2): d.line([0, Y(g), WW, Y(g)], fill=(235, 235, 235)); d.text((2, Y(g) - 12), f'{g}°', fill=(120, 120, 120))
    m = (hz[0] >= a0) & (hz[0] <= a1)
    d.line(list(zip(X(hz[0][m]), Y(hz[1][m]))), fill=(20, 20, 20), width=2)
    a_, e_ = silueta(PARAM)
    d.line(list(zip(X(a_), Y(e_))), fill=(210, 30, 120), width=3)
    for u in (0, W):
        dd = rot(YAW, PITCH, ROLL).T @ rayo(u, CYF, F, CYF)
        aa = math.degrees(math.atan2(dd[0], -dd[2])) % 360
        d.line([X(aa), 0, X(aa), HH], fill=(90, 140, 220), width=1)
    d.text((10, 8), f'Negro: horizonte del MDT05 desde el sitio de la foto. Fucsia: silueta de ab12 (cols 920-1199). '
                    f'Cámara rumbo {YAW:.1f}°, campo {HFOV:.0f}°. Azul: bordes de la foto.', fill=(0, 0, 0))
    img.save(vc.PRUEBA / nombre)
    img = Image.new('RGB', (WW, 240), 'white'); d = ImageDraw.Draw(img)
    mx = float(np.log10(tabla[:, 1].max() + 1))
    d.line([(t[0] / 360 * WW, 230 - math.log10(t[1] + 1) / mx * 200) for t in tabla], fill=(20, 20, 20), width=2)
    d.line([YAW / 360 * WW, 0, YAW / 360 * WW, 240], fill=(210, 30, 120), width=2)
    for g in range(0, 361, 30): d.text((g / 360 * WW + 2, 226), f'{g}°', fill=(120, 120, 120))
    d.text((10, 6), 'Coste del ajuste (rectas de la casa + silueta, escala log) con el rumbo atado a cada tramo de 10°. Fucsia: el elegido.', fill=(0, 0, 0))
    img.save(vc.PRUEBA / nombre.replace('.png', '-rumbos.png'))


grafica('casar-ab12.png')

im = Image.open(FOTO).convert('RGB'); d = ImageDraw.Draw(im)
Mi = rot(YAW, PITCH, ROLL)
pts = []
for aa in np.arange(YAW - 45, YAW + 45, .1):
    e_ = float(np.interp(aa % 360, hz[0], hz[1], period=360))
    w = np.array([math.sin(math.radians(aa)) * math.cos(math.radians(e_)), math.sin(math.radians(e_)), -math.cos(math.radians(aa)) * math.cos(math.radians(e_))])
    c = Mi @ w
    if c[2] > 0: pts.append((F * c[0] / c[2] + CX, -F * c[1] / c[2] + CYF))
d.line(pts, fill=(255, 0, 160), width=2)
for k1, k2 in (('SO', 'NO'), ('SO', 'SE')):
    q = []
    for t in np.linspace(0, 1, 20):
        e = ESQ0[k1] * (1 - t) + ESQ0[k2] * t
        c = Mi @ np.array([e[0] - CAMX, HAL, e[1] - CAMZ])
        q.append((F * c[0] / c[2] + CX, -F * c[1] / c[2] + CYF))
    d.line(q, fill=(0, 220, 255), width=2)
d.text((10, 650), 'Fucsia: horizonte del MDT05 con la cámara casada. Cian: alero con la planta del Catastro.', fill=(255, 255, 255))
im.save(vc.PRUEBA / 'casar-ab12-superpuesta.jpg', quality=88)

# ---------------------------------------------------------------- data/valle-casa.json
P1c = P1 - DESFASE; P2c = P2 - DESFASE
casa = {
    'casa': {'lat': APEX[0], 'lon': APEX[1], 'suelo': round(SUELO_CASA, 1),
             'nota': 'Vértice del tejado a cuatro aguas medido en la ortofoto PNOA; edificio A04801800PH68H del Catastro '
                     '(AL VILLARMAYOR 18(A), 1890, 98 m² construidos). Ver VALLE.md.'},
    'catastro': {'rc': 'A04801800PH68H', 'direccion': 'AL VILLARMAYOR 18(A) 33730 GRANDAS DE SALIME (ASTURIAS)', 'ano': 1890,
                 'm2': 98, 'usos': [{'planta': '00', 'uso': 'almacén', 'm2': 37}, {'planta': '00', 'uso': 'aparcamiento', 'm2': 24},
                                    {'planta': '01', 'uso': 'vivienda', 'm2': 37}],
                 'desfase': [round(float(v), 2) for v in DESFASE],
                 'cubo': [[round(float(v), 2) for v in q] for q in P1c[2:6]],
                 'anexo': [[round(float(v), 2) for v in q] for q in P2c[1:6]],
                 'nota': 'Polígonos en metros desde el vértice (x este, z sur), ya corridos el desfase con la ortofoto.'},
    'paredes': {'oeste': round(R_OESTE, 1), 'sur': round(R_SUR, 1)},
    'foto_ab12': {'rumbo': round(YAW, 1), 'cabeceo': round(PITCH, 1), 'alabeo': round(ROLL, 1), 'hfov': round(HFOV, 1),
                  'focal': round(float(F)), 'filaCentro': round(float(CYF)),
                  'desde': [round(float(CAMX), 1), round(float(CAMZ), 1)], 'moldura': round(float(HAL + OJO), 2),
                  'silueta': {'mediana': round(float(np.median(np.abs(r))), 2), 'p90': round(float(np.percentile(np.abs(r), 90)), 2),
                              'rumbos': [round(float(a_.min()), 1), round(float(a_.max()), 1)]}},
    'fecha': '2026-12-17',
}
vc.escribe_json(vc.DATA / 'valle-casa.json', casa, compacto=False)
