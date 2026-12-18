"""Genera únicamente la puerta de celda medieval (Kit 04).
Reutiliza el constructor del kit 01 (mismas medidas, nodos MARCO_FIJO y HOJA_PIVOTE);
no regenera ni sustituye ningún otro GLB.
La hoja lleva una cerradura de caja y una argolla para candado junto al canto libre.
"""
import json
import struct
from pathlib import Path

import trimesh
from PIL import Image, ImageDraw
from trimesh.visual.material import PBRMaterial
from generar_kit import Build, glb_nearest, WIDTH, DOOR_H, FRAME_H

ROOT = Path(__file__).resolve().parent
NAME = "puerta_celda"

# Regiones del atlas 128×128: hierro forjado, madera del marco, hierro claro (herrajes), sombra.
IRON = (0, 0, 63, 95)
WOOD = (64, 0, 95, 95)
BRIGHT = (96, 0, 127, 95)
DARK = (0, 96, 63, 127)

def texture():
    im = Image.new("RGBA", (128, 128), (20, 20, 22, 255))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 63, 95), fill="#2f3236")
    for y in range(0, 96, 6):
        d.line((0, y, 63, y), fill="#26292c")
    for y in range(3, 96, 13):
        d.point([(x, y) for x in range(4, 64, 9)], fill="#6a4a36")  # óxido
    d.rectangle((64, 0, 95, 95), fill="#4a3424")
    for x in (67, 72, 80, 88, 93):
        d.line((x, 0, x, 95), fill="#3a281b")
    for y in range(6, 96, 17):
        d.line((66, y, 93, y + 2), fill="#5d4330")
    d.rectangle((96, 0, 127, 95), fill="#5b5f63")
    for y in range(0, 96, 5):
        d.line((97, y, 126, y), fill="#474b4f")
    d.rectangle((0, 96, 63, 127), fill="#121315")
    d.rectangle((64, 96, 127, 127), fill="#26292c")
    im.save(ROOT / "texturas" / (NAME + ".png"))
    return im

def frame():
    f = Build()
    # Jambas y dintel de madera gruesa con un poco más de fondo que el muro.
    f.box(.06, FRAME_H / 2, 0, .12, FRAME_H, .17, faces=WOOD, trim=WOOD)
    f.box(WIDTH - .06, FRAME_H / 2, 0, .12, FRAME_H, .17, faces=WOOD, trim=WOOD)
    f.box(WIDTH / 2, FRAME_H - .055, 0, WIDTH, .11, .17, faces=WOOD, trim=WOOD)
    # Pernios de hierro en la jamba de la bisagra.
    for y in (.32, 1.05, 1.78):
        f.box(.13, y, 0, .05, .16, .19, faces=BRIGHT, trim=IRON)
    return f

def leaf():
    l = Build()
    # Barrotes verticales de hierro forjado.
    for i in range(9):
        x = .14 + i * (WIDTH - .28) / 8
        l.box(x, DOOR_H / 2, 0, .034, DOOR_H - .08, .034, faces=IRON, trim=IRON)
    # Travesaños planos remachados.
    for y in (.06, .62, 1.36, DOOR_H - .06):
        l.box(WIDTH / 2, y, 0, WIDTH - .18, .07, .05, faces=IRON, trim=DARK)
    # Larguero de la bisagra y del canto libre, más gruesos.
    for x in (.1, WIDTH - .13):
        l.box(x, DOOR_H / 2, 0, .06, DOOR_H, .055, faces=IRON, trim=DARK)
    # Cerradura de caja (ambas caras) y argolla para candado junto al canto libre.
    for side in (-1, 1):
        l.box(WIDTH - .24, 1.0, side * .045, .16, .2, .04, faces=BRIGHT, trim=IRON)
        l.box(WIDTH - .24, 1.0, side * .067, .025, .05, .006, faces=DARK, trim=DARK)
    l.box(WIDTH - .24, .84, .05, .05, .07, .02, faces=BRIGHT, trim=IRON)
    l.box(WIDTH - .24, .815, .065, .02, .025, .02, faces=BRIGHT, trim=IRON)
    return l

def generate():
    (ROOT / "modelos_glb").mkdir(exist_ok=True)
    (ROOT / "texturas").mkdir(exist_ok=True)
    material = PBRMaterial(name="PIXEL_ART_NEAREST", baseColorTexture=texture(),
                           metallicFactor=0, roughnessFactor=.94, doubleSided=False)
    scene = trimesh.Scene()
    scene.add_geometry(frame().geom("MARCO_FIJO", material), node_name="MARCO_FIJO", geom_name="MARCO_FIJO")
    scene.add_geometry(leaf().geom("HOJA_PIVOTE", material), node_name="HOJA_PIVOTE", geom_name="HOJA_PIVOTE")
    glb = glb_nearest(scene.export(file_type="glb"))
    (ROOT / "modelos_glb" / (NAME + ".glb")).write_bytes(glb)
    length = struct.unpack_from("<I", glb, 12)[0]
    count = sum(len(m.faces) for m in trimesh.load(ROOT / "modelos_glb" / (NAME + ".glb"), force="scene").dump())
    print(NAME, count, "triángulos", len(json.loads(glb[20:20 + length])["meshes"]), "mallas")

if __name__ == "__main__":
    generate()
