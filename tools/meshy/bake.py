"""Zamienia modele z Meshy na małe siatki z kolorem każdego trójkąta i zapisuje je w src/models/meshyData.ts.

python3 -I tools/meshy/bake.py lista.json katalog_z_glb katalog_meshoptimizer src/models/meshyData.ts
Lista to {nazwa: {"file": plik bez .glb, "triangles": ile najwyżej, "turn": [x, y, z] w stopniach, "size": [oś, długość], "base": "bottom" | "start" | "center", "tint": [mnożnik rgb]}}.
Pozycje mają 12 bitów dokładności, a kolor po trzy bajty, więc jedna rzecz to 1-4 KB."""
import base64, io, json, math, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

KINDS = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
SIZES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def load(path):
    raw = path.read_bytes()
    length = struct.unpack("<I", raw[12:16])[0]
    doc, data = json.loads(raw[20:20 + length]), raw[28 + length:]

    def read(i):
        a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; n = SIZES[a["type"]]; kind = KINDS[a["componentType"]]
        at = v.get("byteOffset", 0) + a.get("byteOffset", 0); step = v.get("byteStride")
        if step and step != n * np.dtype(kind).itemsize:
            return np.stack([np.frombuffer(data, kind, n, at + k * step) for k in range(a["count"])])
        return np.frombuffer(data, kind, a["count"] * n, at).reshape(-1, n)

    points, uvs, faces, base = [], [], [], 0
    for mesh in doc["meshes"]:
        for one in mesh["primitives"]:
            p, uv = read(one["attributes"]["POSITION"]), read(one["attributes"]["TEXCOORD_0"])
            f = read(one["indices"]).reshape(-1, 3).astype(int) if "indices" in one else np.arange(len(p)).reshape(-1, 3)
            points.append(p); uvs.append(uv); faces.append(f + base); base += len(p)
    texture = doc["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    view = doc["bufferViews"][doc["images"][doc["textures"][texture]["source"]]["bufferView"]]
    start = view.get("byteOffset", 0)
    image = np.asarray(Image.open(io.BytesIO(data[start:start + view["byteLength"]])).convert("RGB").resize((512, 512)), float) / 255
    return np.concatenate(points).astype(float), np.concatenate(uvs).astype(float), np.concatenate(faces), image


def spread(corners, count, rng):
    """Punkty rozrzucone po trójkątach: który trójkąt i wagi rogów."""
    area = np.linalg.norm(np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]), axis=1) + 1e-12
    which = rng.choice(len(corners), count, p=area / area.sum())
    a, b = np.sqrt(rng.random(count)), rng.random(count)
    return which, np.stack([1 - a, a * (1 - b), a * b], 1)


def bake(name, spec, folder, lib):
    points, uv, faces, image = load(folder / f"{spec['file']}.glb")
    x, y, z = np.radians(spec.get("turn", [0, 0, 0]))
    rx = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    rz = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    points = points @ (ry @ rx @ rz).T
    rng = np.random.default_rng(5)
    which, weights = spread(points[faces], 24_000, rng)
    on, at = (points[faces[which]] * weights[..., None]).sum(1), (uv[faces[which]] * weights[..., None]).sum(1) % 1
    normals = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
    normals /= np.linalg.norm(normals, axis=1, keepdims=True) + 1e-12
    colors = image[(at[:, 1] * 511).astype(int), (at[:, 0] * 511).astype(int)]
    # Wspólne rogi trójkątów, żeby uproszczenie nie robiło dziur.
    solid, same = np.unique(np.round(points, 5), axis=0, return_inverse=True)
    welded = same.reshape(-1)[faces]
    welded = welded[(welded[:, 0] != welded[:, 1]) & (welded[:, 1] != welded[:, 2]) & (welded[:, 0] != welded[:, 2])]
    if len(welded) > spec["triangles"]:
        out = subprocess.run(["node", str(Path(__file__).with_name("simplify.mjs")), str(lib), str(spec["triangles"]), str(int(spec.get("lock", 0)))], input=json.dumps({"positions": solid.reshape(-1).tolist(), "indices": welded.reshape(-1).tolist()}), capture_output=True, text=True, check=True).stdout
        welded = np.array(json.loads(out)["indices"]).reshape(-1, 3)
    corners = solid[welded]
    facing = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    facing /= np.linalg.norm(facing, axis=1, keepdims=True) + 1e-12
    tint, paint = np.array(spec.get("tint", [1, 1, 1])), []
    size = np.ptp(points, axis=0).max()
    for face, normal in zip(corners, facing):
        a, b = np.sqrt(rng.random(12)), rng.random(12)
        spots = np.stack([1 - a, a * (1 - b), a * b], 1) @ face
        # Najbliższy kawałek powierzchni zwrócony w tę samą stronę.
        away = ((spots[:, None] - on[None]) ** 2).sum(-1) + ((1 - normals[which] @ normal) * 0.05 * size) ** 2
        paint.append(np.median(colors[away.argmin(1)], axis=0) * tint)
    used, renamed = np.unique(welded, return_inverse=True)
    solid, welded = solid[used], renamed.reshape(-1, 3)
    low, high = solid.min(0), solid.max(0)
    axis, length = spec["size"]
    middle = (low + high) / 2
    base = {"bottom": [middle[0], low[1], middle[2]], "center": middle, "start": [low[0], middle[1], middle[2]]}[spec.get("base", "bottom")]
    if "origin" in spec:
        base = np.array(base) + np.array(spec["origin"]) * (high - low)
    solid = (solid - base) * length / (high - low)["xyz".index(axis)]
    reach = float(np.abs(solid).max())
    data = struct.pack("<HHf", len(solid), len(welded), reach) + np.round(solid / reach * 32767).astype("<i2").tobytes() + welded.astype("<u2").tobytes() + np.clip(np.round(np.array(paint) * 255), 0, 255).astype(np.uint8).tobytes()
    print(f"{name}: {len(welded)} trójkątów, {len(data)} B, {np.round(np.ptp(solid, axis=0), 2)}")
    return base64.b64encode(data).decode()


specs, folder, lib, target = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]), Path(sys.argv[3]).resolve(), Path(sys.argv[4])
with ThreadPoolExecutor(4) as pool:
    baked = dict(zip(specs, pool.map(lambda one: bake(*one, folder, lib), specs.items())))
lines = "".join(f'  {name}: "{data}",\n' for name, data in baked.items())
target.write_text(f"// Plik z tools/meshy/bake.py. Nie poprawiaj go ręcznie: zmień tools/meshy/modele.json i uruchom narzędzie.\n\nexport const meshyData = {{\n{lines}}};\n")
