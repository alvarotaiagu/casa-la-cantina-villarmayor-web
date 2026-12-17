# Pasa la ortofoto del valle (img/valle3d/orto-*.webp) a RGB crudo en ref/valle-prueba/, para la vista previa por
# software (scripts/valle-previa.mjs): Node no lee WebP. Solo para las pruebas; no va a la web.
# Uso: python -I -X utf8 scripts/valle-orto-crudo.py
import json, pathlib
from PIL import Image
R = pathlib.Path(__file__).resolve().parents[1]
P = R / 'ref' / 'valle-prueba'; P.mkdir(parents=True, exist_ok=True)
for k in ('e', 'm'):
    im = Image.open(R / 'img' / 'valle3d' / f'orto-{k}.webp').convert('RGB')
    (P / f'orto-{k}.rgb').write_bytes(im.tobytes())
    (P / f'orto-{k}.rgb.json').write_text(json.dumps({'w': im.width, 'h': im.height}), encoding='utf-8')
    print(k, im.size)
