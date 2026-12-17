"""Casa La Cantina · fotos de la galería por estancias (agente Web).

Saca de ref/origen/ las fotos de cada estancia a img/galeria/<estancia>-<n>-{800,1200}.webp.
Nunca amplía: si la foto no llega a 1200 px de ancho, sale solo la de 800 (o la suya, si es menor).
Las de su web (WhatsApp, 1600 px pero blandas, cociente ~0,5) salen como mucho a 800 px.
ab04 y ab09 NO se usan (un coche con la matrícula legible). Tampoco las de 2024 (el mismo coche).
Escribe img/galeria/lista.json (lo lee verificar.mjs) y saca por pantalla el HTML de las fotos.

Uso (desde la carpeta de la web): python -I -X utf8 scripts/galeria.py
"""
import json
import pathlib

from PIL import Image

BASE = pathlib.Path(__file__).resolve().parent.parent
AB = BASE / 'ref' / 'origen' / 'airbnb'
WEB = BASE / 'ref' / 'origen' / 'web'
SAL = BASE / 'img' / 'galeria'
SAL.mkdir(parents=True, exist_ok=True)

# (estancia, fichero, tope de ancho, texto alternativo)
FOTOS = [
    ('salon', AB / 'ab01.jpg', 1200, 'El salón: la escalera de madera al altillo, la estufa de pellets y la mesa junto a la ventana'),
    ('salon', AB / 'ab07.jpg', 1200, 'El salón comedor: mesa de madera con seis sillas, el sofá de rayas y la escalera'),
    ('salon', AB / 'ab02.jpg', 1200, 'El sofá cama de rayas azules bajo la bicicleta de rueda alta pintada en la pared'),
    ('cocina', AB / 'ab08.jpg', 1200, 'La cocina: fregadero bajo la ventana, horno, placa, microondas y campana'),
    ('cocina', AB / 'ab00.jpg', 1200, 'La cocina vista desde el altillo, con la encimera de granito y el suelo de barro'),
    ('dormitorio', AB / 'ab10.jpg', 1200, 'El dormitorio de matrimonio, con paredes verde agua, contraventanas de madera y un cuadro del campo'),
    ('altillo', AB / 'ab05.jpg', 1200, 'El altillo bajo las vigas de madera, con dos camas y una alfombra roja'),
    ('altillo', AB / 'ab06.jpg', 1200, 'La barandilla de balaustres del altillo, abierta al salón, sobre la bicicleta pintada'),
    ('banos', AB / 'ab03.jpg', 1200, 'El baño con ducha de mampara, lavabo y ventana'),
    ('banos', WEB / '2022-08-img-20220612-wa0034.jpg', 800, 'El aseo, con la lavadora junto a la ventana'),
    ('fuera', AB / 'ab12.jpg', 1200, 'La casa: un cubo verde con tejado de pizarra a cuatro aguas, la farola de forja y el valle detrás'),
    ('fuera', AB / 'ab11.jpg', 1200, 'La explanada al sol: la barbacoa de obra, la mesa de madera y el anexo con su toldo de rayas'),
    ('fuera', WEB / '2022-08-img-20220612-wa0050.jpg', 800, 'La casa desde el camino de la aldea, tras el muro de pizarra, con los montes al fondo'),
    ('fuera', WEB / '2022-08-img-20220612-wa0006.jpg', 800, 'La barbacoa de obra sobre el muro de pizarra'),
]

NOMBRES = {'salon': 'Salón', 'cocina': 'Cocina', 'dormitorio': 'Dormitorio', 'altillo': 'Altillo', 'banos': 'Baños', 'fuera': 'Fuera'}

lista = []
cuenta = {}
for est, f, tope, alt in FOTOS:
    cuenta[est] = cuenta.get(est, 0) + 1
    n = cuenta[est]
    im = Image.open(f).convert('RGB')
    w0, h0 = im.size
    anchos = []
    for a in (800, 1200):
        if a > tope:
            continue
        if a > w0:
            continue
        anchos.append(a)
    if not anchos:  # más pequeña que 800: a su tamaño
        anchos = [w0]
    salidas = {}
    for a in anchos:
        h = round(h0 * a / w0)
        r = im if a == w0 else im.resize((a, h), Image.LANCZOS)
        nombre = f'{est}-{n}-{a if a in (800, 1200) else 800}.webp'
        r.save(SAL / nombre, 'WEBP', quality=82, method=6)
        salidas[a] = (nombre, a, h)
    lista.append({'nombre': f'{est}-{n}', 'estancia': est, 'origen': f.name, 'alt': alt,
                  'anchos': [{'fichero': v[0], 'w': v[1], 'h': v[2]} for v in salidas.values()]})

(SAL / 'lista.json').write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding='utf-8')

for e in lista:
    p = e['anchos'][0]
    g = e['anchos'][-1]
    srcset = ', '.join(f"img/galeria/{a['fichero']} {a['w']}w" for a in e['anchos'])
    print(f"<button class=\"foto\" type=\"button\" data-foto=\"{e['nombre']}\" data-grande=\"img/galeria/{g['fichero']}\" data-gw=\"{g['w']}\" data-gh=\"{g['h']}\" style=\"--r: {p['w'] / p['h']:.3f}\"><img src=\"img/galeria/{p['fichero']}\" srcset=\"{srcset}\" sizes=\"(min-width: 960px) 40vw, 90vw\" width=\"{p['w']}\" height=\"{p['h']}\" alt=\"{e['alt']}\" loading=\"lazy\" decoding=\"async\"></button>")
