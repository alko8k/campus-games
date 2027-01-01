"""The two players: real body shapes, skin, hair and clothes from MakeHuman, on one skeleton each. Writes man.glb and woman.glb.

MakeHuman's body, shapes, clothes, hair and textures are free to use for anything (CC0, see its LICENSE.md, part C).
Needs two folders that are too big for this repo:
  MH_BASE   src/mpfb/data of https://github.com/makehumancommunity/mpfb2 (body mesh and skeleton)
  MH_SHAPES makehuman/data of https://github.com/makehumancommunity/makehuman (body and face shapes)
  MH_ASSETS makehuman/data with the clothes, hair and skins (MakeHuman 1.1.1, or its system assets pack)
Textures go to skins/ as separate files, so the game loads only what someone wears. Add --textures to make them again.
"""
import functools, json, os
import numpy as np
from PIL import Image, ImageFilter
from kit import *

BASE, SHAPES, ASSETS = (os.environ[k] for k in ("MH_BASE", "MH_SHAPES", "MH_ASSETS"))
OUT = os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), "skins")
HEIGHT = 1.74  # both players, so neither sees over the other
os.makedirs(OUT, exist_ok=True)

# ---- the body mesh ---- in MakeHuman's own space: Y up, facing +Z, decimetres
verts, uvs, faces, joints, part = [], [], [], {}, ""
for line in open(f"{BASE}/3dobjs/base.obj"):
    kind, *rest = line.split() or [""]
    if kind == "v": verts.append([float(v) for v in rest])
    elif kind == "vt": uvs.append([float(v) for v in rest[:2]])
    elif kind == "g": part = rest[0]
    elif kind == "f":
        corners = [[int(n) - 1 for n in c.split("/")[:2]] for c in rest]
        faces.append((part, [c[0] for c in corners], [c[-1] for c in corners]))
        if part.startswith("joint"): joints.setdefault(part, set()).update(c[0] for c in corners)
verts, uvs = np.array(verts), np.array(uvs)
rig = json.load(open(f"{BASE}/rigs/standard/rig.game_engine.json"))
del rig["Root"]
BONES = list(rig)
weights = np.zeros((len(verts), len(BONES)))
for bone, pairs in json.load(open(f"{BASE}/rigs/standard/weights.game_engine.json"))["weights"].items():
    if bone in rig:
        for i, w in pairs: weights[i, BONES.index(bone)] = w


def shape(path, amount):
    d = np.zeros_like(verts)
    for line in open(f"{SHAPES}/targets/{path}.target"):
        if line[0] not in "#\n":
            i, *move = line.split()
            d[int(i)] = [float(m) for m in move]
    return d * amount


def expression(units):
    return sum(shape(f"expression/units/caucasian/{n}", a) for n, a in units.items())


SMILE = expression({"mouth-corner-puller": 1, "mouth-elevation": 0.15, "eye-left-slit": 0.35, "eye-right-slit": 0.35})
OUCH = expression({"mouth-open": 0.5, "mouth-depression": 0.35, "eyebrows-left-down": 0.7, "eyebrows-right-down": 0.7, "eye-left-slit": 0.6, "eye-right-slit": 0.6, "nose-compression": 0.6})
BLINK = expression({"eye-left-closure": 1, "eye-right-closure": 1})


@functools.cache
def worn(folder, name):
    """A piece fitted to the body: returns where it sits for any body, plus its faces and the skin it hides."""
    head, rows, hidden, scale, mode = f"{ASSETS}/{folder}/{name}", [], set(), {}, None
    for line in open(f"{head}.mhclo"):
        w = line.split()
        if not w or w[0][0] == "#": continue
        if w[0] == "verts": mode = "verts"
        elif w[0] == "delete_verts": mode = "delete"
        elif w[0] in ("x_scale", "y_scale", "z_scale"): scale["xyz".index(w[0][0])] = (int(w[1]), int(w[2]), float(w[3]))
        elif mode == "verts" and w[0].isdigit():
            rows.append([int(w[0])] * 3 + [1, 0, 0, 0, 0, 0] if len(w) == 1 else [int(v) for v in w[:3]] + [float(v) for v in w[3:]])
        elif mode == "delete" and w[0].isdigit():
            ids = " ".join(w).replace("-", " - ").split()
            while ids:
                a = int(ids.pop(0))
                b = int(ids[1]) if ids[:1] == ["-"] else a
                if b != a: ids = ids[2:]
                hidden.update(range(a, b + 1))
    rows = np.array(rows)
    corner, share, off = rows[:, :3].astype(int), rows[:, 3:6], rows[:, 6:]
    z = np.load(f"{head}.npz", allow_pickle=True)

    def place(body):
        k = [abs(body[scale[a][0], a] - body[scale[a][1], a]) / scale[a][2] if a in scale else 1 for a in range(3)]
        return (body[corner] * share[:, :, None]).sum(1) + off * k

    return dict(place=place, weights=(weights[corner] * share[:, :, None]).sum(1), faces=[(list(f), list(t)) for f, t in zip(z["fvert"], z["fuvs"])], uv=z["texco"], hidden=hidden)


def pieces(faces, by=0):
    """Splits faces into groups that share no point (by=0) or no point of the flat pattern (by=1)."""
    root = {}
    def top(v):
        while root.setdefault(v, v) != v: root[v] = root[root[v]]; v = root[v]
        return v
    for f in faces:
        for v in f[by][1:]: root[top(v)] = top(f[by][0])
    groups = {}
    for f in faces: groups.setdefault(top(f[by][0]), []).append(f)
    return groups.values()


# ---- textures ---- greys, so the game can tint them
def grey(path):
    im = Image.open(f"{ASSETS}/{path}").convert("RGBA")
    a = np.asarray(im, float) / 255
    return a[..., :3] @ [0.3, 0.59, 0.11], a[..., 3], a


def save(name, size, light, alpha=None):
    light = np.clip(light, 0, 1)
    if light.ndim == 2: light = np.repeat(light[..., None], 3, 2)
    if alpha is not None:
        light = np.where((alpha > 0.5)[..., None], light, light[alpha > 0.5].mean(0))  # or the paint outside the shape shows as a pale rim
    a = light if alpha is None else np.dstack([light, np.clip(alpha, 0, 1)])
    Image.fromarray((a * 255).astype("uint8")).resize((size, size), Image.LANCZOS).save(f"{OUT}/{name}.webp", quality=86, method=6, exact=True)


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(r)), float) / 255


HAIRS = {"HairShort": ("hair/short02", "short02", "short02_diffuse"), "HairSwept": ("hair/short03", "short03", "short03_diffuse"), "HairCrop": ("hair/short04", "short04", "short04_diffuse"), "HairCurly": ("hair/afro01", "afro01", "afro_diffuse"),
         "HairBob": ("hair/bob02", "bob02", "bob02_diffuse"), "HairLong": ("hair/long01", "long01", "long01_diffuse"), "HairTail": ("hair/ponytail01", "ponytail01", "ponytail01_diffuse")}
TEES = {"man": "male_casualsuit06", "woman": "female_casualsuit01"}
if "--textures" in sys.argv or not os.listdir(OUT):
    for name, file in {"man-light": "young_lightskinned_male_diffuse", "man-dark": "young_darkskinned_male_diffuse", "woman-light": "young_lightskinned_female_diffuse", "woman-dark": "young_darkskinned_female_diffuse"}.items():
        Image.open(f"{ASSETS}/skins/textures/{file}.png").convert("RGB").save(f"{OUT}/{name}.webp", quality=86, method=6)
    for name, (folder, _, file) in HAIRS.items():
        lum, alpha, _ = grey(f"{folder}/{file}.png")
        middle = np.median(lum[alpha > 0.9])
        save(name.lower(), 512 if name == "HairCurly" else 1024, 0.62 * (lum / middle) ** 0.8, alpha)
    lum, alpha, _ = grey("eyebrows/eyebrow001/eyebrow001.png")
    save("brow", 256, np.full_like(lum, 0.8), alpha ** 0.55)
    lum, alpha, _ = grey("eyelashes/eyelashes01/eyelashes01.png")
    save("lash", 256, np.full_like(lum, 0.1), alpha)
    lum, _, rgb = grey("eyes/materials/brown_eye.png")
    iris = np.ptp(rgb[..., :3], axis=2) > 0.2 * rgb[..., 0] + 0.02
    save("eye", 256, np.where(iris[..., None], lum[..., None] * [1.9, 1.15, 0.7], rgb[..., :3]))
    for name, suit in {"tee-man": TEES["man"], "tee-woman": TEES["woman"], "sleeves": "male_casualsuit02", "jacket": "male_casualsuit05"}.items():
        shade = grey(f"clothes/{suit}/{suit}_ao.png")[0]
        if name == "jacket":
            lum = grey(f"clothes/{suit}/{suit}_diffuse.png")[0]
            shade = np.where(lum > 0.02, 0.72 + 0.28 * shade, 1) * np.clip(0.75 + 0.9 * (lum - blur(lum, 24)), 0, 1) / 0.75
        else: shade = 0.55 + 0.45 * shade
        save(name, 1024, shade)
        save(f"{name}-bumps", 1024, grey(f"clothes/{suit}/{suit}_normal.png")[2][..., :3])
    lum = grey("clothes/male_casualsuit06/male_casualsuit06_diffuse.png")[0]
    save("pants", 1024, 0.8 + 0.7 * (lum - blur(lum, 40)))
    lum = grey("clothes/shoes05/shoes05_diffuse.png")[0]
    save("shoes", 512, 0.86 + 0.35 * (lum - blur(lum, 12)))


# ---- one person ----
def person(sex, looks):
    body = verts + sum(shape(p, a) for p, a in looks.items())
    top_, low = body[:13380, 1].max(), body[:13380, 1].min()
    size = HEIGHT / (top_ - low)
    def space(p):
        """MakeHuman to Blender, in metres, feet on the floor."""
        p = (p - [0, low, 0]) * size
        return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)

    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
    arm = bpy.data.objects.new("Rig", bpy.data.armatures.new("Rig"))
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    at = lambda end: Vector(space(body[sorted(joints[end["cube_name"]])].mean(0)[None])[0])
    for n in BONES:
        b = arm.data.edit_bones.new(n)
        b.head, b.tail, b.roll = at(rig[n]["head"]), at(rig[n]["tail"]), rig[n]["roll"]
    for n in BONES:
        if rig[n]["parent"] in BONES: arm.data.edit_bones[n].parent = arm.data.edit_bones[rig[n]["parent"]]
    bpy.ops.object.mode_set(mode="OBJECT")

    def add(name, material, place, w, fs, uv, shapes=()):
        used = sorted({v for f, _ in fs for v in f})
        at = {v: i for i, v in enumerate(used)}
        clean = [(list(dict.fromkeys(f)), t) for f, t in fs]
        me = bpy.data.meshes.new(name)
        me.from_pydata(space(place(body)[used]).tolist(), [], [[at[v] for v in f] for f, _ in clean])
        layer = me.uv_layers.new(name="UV")
        i = 0
        for f, t in clean:
            for k in range(len(f)):
                layer.data[i].uv = uv[t[k]]
                i += 1
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        o.data.materials.append(material)
        me.shade_smooth()
        for bone in BONES: o.vertex_groups.new(name=bone)
        for i, b in zip(*np.nonzero(w[used] > 0.01)): o.vertex_groups[b].add([int(i)], float(w[used[i], b]), "REPLACE")
        if shapes:
            o.shape_key_add(name="Basis")
            for n, d in shapes.items():
                key = o.shape_key_add(name=n)
                for p, q in zip(key.data, space(place(body + d)[used])): p.co = q
        o.parent = arm
        o.modifiers.new("Rig", "ARMATURE").object = arm
        return o

    moods = {"Smile": SMILE, "Ouch": OUCH, "Blink": BLINK}
    tee, trousers, sleeves, jacket = (worn(f"clothes/{s}", s) for s in (TEES[sex], TEES["man"], "male_casualsuit02", "male_casualsuit05"))
    shoes = worn("clothes/shoes05", "shoes05")
    waist = body[sorted(joints["joint-pelvis"]), 1].mean()
    def half(suit, top):
        """Just the shirt or just the trousers: each flat piece goes with the half of the body it mostly covers."""
        high = suit["place"](body)[:, 1]
        return [f for g in pieces(suit["faces"], 1) if (np.mean([high[c].mean() for c, _ in g]) > waist) == top for f in g]
    hide = tee["hidden"] | trousers["hidden"] | shoes["hidden"]
    skin = [(f, t) for g, f, t in faces if g == "body" and not all(v in hide for v in f)]
    side = lambda f: BONES[weights[f].sum(0).argmax()]
    groups = {"Head": [], "Hands": [], "Arms": [], "Legs": []}
    for f, t in skin:
        b = side(f)
        k = "Head" if b in ("head", "neck_01") or b.startswith(("spine", "clavicle")) else "Arms" if b.startswith(("upperarm", "lowerarm")) else "Legs" if b.startswith(("thigh", "calf", "foot", "ball", "pelvis")) else "Hands"
        groups[k].append((f, t))
    # Skin well inside the short sleeves would poke through when the arm bends.
    a, b = (body[sorted(joints[j])].mean(0) for j in ("joint-l-shoulder", "joint-l-elbow"))
    down = lambda p: ((np.abs(p) * [1, 0, 0] + p * [0, 1, 1]) - a) @ (b - a) / ((b - a) @ (b - a))
    cloth = tee["place"](body)[[v for v, w in enumerate(tee["weights"]) if BONES[w.argmax()].startswith("upperarm")]]
    groups["Arms"] = [g for g in groups["Arms"] if down(body[g[0]]).mean() > down(cloth).max() - 0.14]
    m = mat("Skin", "#ffffff", 0.55)
    for k in ("Head", "Hands", "Arms"):
        add(k, m, np.asarray, weights, groups[k], uvs, moods if k == "Head" else ())
    for name, folder, file, colour in (("Eyes", "eyes/low-poly", "low-poly", "#ffffff"), ("Brow", "eyebrows/eyebrow001", "eyebrow001", "#ffffff"), ("Lash", "eyelashes/eyelashes01", "eyelashes01", "#ffffff")):
        w = worn(folder, file)
        lift = [0, 0, 0.02 * (name == "Brow")]  # or the skin swallows it
        add(name, mat(name, colour, 0.12 if name == "Eyes" else 0.8), lambda p: w["place"](p) + lift, w["weights"], w["faces"], w["uv"], moods)
    for name, (folder, file, _) in HAIRS.items():
        w = worn(folder, file)
        add(name, mat(name, "#ffffff", 0.5), w["place"], w["weights"], w["faces"], w["uv"])
    add("Tee", mat("Tee", "#ffffff", 0.9), tee["place"], tee["weights"], half(tee, True), tee["uv"])
    add("Pants", mat("Pants", "#ffffff", 0.9), trousers["place"], trousers["weights"], half(trousers, False), trousers["uv"])
    add("Sleeves", mat("Sleeves", "#ffffff", 0.9), sleeves["place"], sleeves["weights"], half(sleeves, True), sleeves["uv"])
    red = np.asarray(Image.open(f"{ASSETS}/clothes/male_casualsuit05/male_casualsuit05_diffuse.png").convert("RGB"), float)
    def kind(t):
        u, v = jacket["uv"][t].mean(0)
        r, g, b = red[int((1 - v) * 2047) % 2048, int(u * 2047) % 2048]
        return "jeans" if b > r + 25 else "shirt" if r > g * 1.3 + 8 else "jacket"
    patches = {}
    for g in pieces(jacket["faces"], 1):
        kinds = [kind(t) for _, t in g]
        patches.setdefault("jeans" if kinds.count("jeans") > len(g) / 2 else "shirt" if kinds.count("shirt") > len(g) / 10 else "jacket", []).extend(g) # the shirt under it is striped, so only some of it reads as red
    add("Jacket", mat("Jacket", "#ffffff", 0.85), jacket["place"], jacket["weights"], patches["jacket"], jacket["uv"])
    add("Under", mat("Under", "#ffffff", 0.9), jacket["place"], jacket["weights"], patches["shirt"], jacket["uv"])
    add("Shoes", mat("Shoes", "#ffffff", 0.6), shoes["place"], shoes["weights"], shoes["faces"], shoes["uv"])
    print({k: len(v) for k, v in patches.items()}, {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"})
    out = os.path.join(os.path.dirname(OUT), f"{sex}.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=False, export_animations=False, export_morph_normal=False, export_skins=True, export_yup=True)
    print(out, os.path.getsize(out) // 1024, "KB")


def young(sex, race, muscle):
    """A blend of MakeHuman's young adult shapes."""
    looks = {f"macrodetails/{r}-{sex}-young": a for r, a in race.items()}
    for m, a in (("averagemuscle", 1 - muscle), ("maxmuscle", muscle)):
        looks[f"macrodetails/universal-{sex}-young-{m}-averageweight"] = a
        looks[f"macrodetails/proportions/{sex}-young-{m}-averageweight-idealproportions"] = a * 0.7
    return looks


person("man", young("male", {"caucasian": 0.45, "asian": 0.3, "african": 0.25}, 0.35))
person("woman", young("female", {"caucasian": 0.4, "asian": 0.35, "african": 0.25}, 0.3))
