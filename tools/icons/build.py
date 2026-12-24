#!/usr/bin/env python3
"""Składa czcionkę z ikonami gry: każde emoji dostaje rysunek z game-icons.net (CC BY 3.0) z ciemnym konturem.

pip install fonttools brotli shapely
npm pack @iconify-json/game-icons   (potrzebny jest z niego plik icons.json)
python3 tools/icons/build.py <icons.json> [podgląd.html]
"""
import json, re, sys
from pathlib import Path
from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from shapely import LinearRing, Polygon, unary_union
from shapely.geometry.polygon import orient

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "src/ui/fonts/ikony.woff2"
COLORS = {"outline": "#2a170c", "bone": "#f6e8c3", "skin": "#e2a873", "wood": "#c98b4c", "bark": "#96623a", "leaf": "#8cbb47", "red": "#d94a30", "orange": "#ef8a35", "amber": "#ffc850",
          "gold": "#f3b93a", "water": "#6cc0da", "stone": "#bdb5a5", "iron": "#a9bac1", "rope": "#e2c083", "meat": "#cf6549", "purple": "#a184d6", "coal": "#7d7064", "clay": "#c9704a"}
NAMES = list(COLORS)
EM, SIZE, STROKE, HOLE = 1000, 1000, 60, 70000

source = json.loads(Path(sys.argv[1]).read_text())
rows = [line.split() for line in (HERE / "icons.txt").read_text().splitlines() if line and not line.startswith("#")]


def drawing(name):
    icon = source["icons"].get(name) or source["icons"][source.get("aliases", {})[name]["parent"]]
    pen = RecordingPen()
    # Rysunki mają 512 na 512 i oś w dół. Tu stoją na linii pisma, trochę pod nią.
    k = SIZE / 512
    for d in re.findall(r'\sd="([^"]+)"', icon["body"]):
        parse_path(d, TransformPen(pen, (k, 0, 0, -k, 60, SIZE - 150)))
    return pen


def glyph(path):
    pen = TTGlyphPen(None)
    path.replay(Cu2QuPen(pen, 2))
    return pen.glyph()


def outlined(path):
    """Ciemne tło ikony: gruby kontur, a małe prześwity w środku rysunku zamalowane, żeby nic przez nie nie migało."""
    lines, line = [], []
    for verb, points in path.value:
        if verb == "moveTo":
            line = [points[0]]
            lines.append(line)
        elif verb == "lineTo":
            line.append(points[0])
        elif verb in ("curveTo", "qCurveTo"):
            ends = [line[-1], *points]
            for step in range(1, 7):
                t, rest = step / 6, ends
                while len(rest) > 1:
                    rest = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(rest, rest[1:])]
                line.append(rest[0])
    rings = [LinearRing(one) for one in lines if len(set(one)) > 2]
    shape = unary_union([ring.buffer(STROKE) for ring in rings])
    filled = Polygon()
    for ring in rings:
        filled = filled.symmetric_difference(Polygon(ring).buffer(0))
    shape = shape.union(filled).simplify(3)
    pen = TTGlyphPen(None)
    for part in getattr(shape, "geoms", [shape]):
        for ring in (orient(part, -1).exterior, *(hole for hole in orient(part, -1).interiors if Polygon(hole).area > HOLE)):
            points = [(round(x), round(y)) for x, y in ring.coords[:-1]]
            pen.moveTo(points[0])
            for point in points[1:]:
                pen.lineTo(point)
            pen.closePath()
    return pen.glyph()


glyphs, widths, cmap, layers, joined = {}, {}, {}, {}, []
empty = TTGlyphPen(None).glyph()


def add(name, shape, width=EM + 120):
    glyphs[name], widths[name] = shape, (width, 0)


add(".notdef", empty)
for name, code in (("vs", 0xFE0F), ("zwj", 0x200D), ("tone", 0x1F3FD)):
    add(name, empty, 0)
    cmap[code] = name
for emoji, icon, color in rows:
    codes = [ord(sign) for sign in emoji]
    name = "u" + "_".join(f"{code:x}" for code in codes)
    path = drawing(icon)
    if color == "ink":
        add(name, glyph(path))
    else:
        add(name, outlined(path))
        add(name + ".in", glyph(path))
        layers[name] = [(name, 0), (name + ".in", NAMES.index(color))]
    plain = [code for code in codes if code != 0xFE0F]
    if len(plain) == 1:
        cmap[plain[0]] = name
    else:
        joined.append((codes, plain, name))

font = FontBuilder(EM, isTTF=True)
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap(cmap, uvs=[(code, 0xFE0F, None) for code in cmap if code > 0x2000 and code not in (0xFE0F, 0x200D, 0x1F3FD)])
font.setupGlyf(glyphs)
font.setupHorizontalMetrics({name: (width, font.font["glyf"][name].xMin if font.font["glyf"][name].numberOfContours else 0) for name, (width, _) in widths.items()})
font.setupHorizontalHeader(ascent=900, descent=-200)
font.setupNameTable({"familyName": "Ikony Wyspy", "styleName": "Regular", "copyright": "Rysunki: game-icons.net, CC BY 3.0"})
font.setupOS2(sTypoAscender=900, sTypoDescender=-200, usWinAscent=1000, usWinDescent=250)
font.setupPost()
rules = "".join(f"sub {' '.join(cmap[code] for code in form)} by {name};\n" for codes, plain, name in joined for form in {tuple(codes), tuple(plain)})
addOpenTypeFeaturesFromString(font.font, f"feature ccmp {{\n{rules}}} ccmp;")
font.font["COLR"] = buildCOLR(layers, version=0)
font.font["CPAL"] = buildCPAL([[tuple(int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)) + (1.0,) for value in COLORS.values()]])
font.font.flavor = "woff2"
OUT.parent.mkdir(exist_ok=True)
font.save(OUT)
print(len(rows), "ikon,", OUT.stat().st_size // 1024, "KB")
if len(sys.argv) > 2:
    cells = "".join(f"<div>{emoji}<small>{emoji.encode('unicode_escape').decode()[-5:]} {icon}</small></div>" for emoji, icon, _ in rows)
    Path(sys.argv[2]).write_text(f"<meta charset=utf8><style>@font-face{{font-family:I;src:url({OUT.resolve()})}}body{{margin:6px;width:1180px;background:linear-gradient(90deg,#c9a877 50%,#7fb0a0);font:34px I;display:grid;grid-template-columns:repeat(18,1fr);gap:2px}}small{{display:block;font:8px sans-serif}}</style>{cells}<div>❤️\u200d🔥 🧑🏽 🧑\u200d🌾</div>")
