"""Goose chase: a Canada goose, its open wings, coffee, puddle, textbook, lamp, bench, a library hall and a 10 m path tile.

The goose is Bird_Goose_Grey_01 from the Microsoft Rocketbox Avatar Library, MIT License, Copyright (c) 2020 Microsoft
(https://github.com/microsoft/Microsoft-Rocketbox). The licence is in geese-license.txt. It is smoothed, slimmed and repainted here. Before running this script:
    git clone --depth 1 --filter=blob:none --no-checkout https://github.com/microsoft/Microsoft-Rocketbox rb
    cd rb && git checkout HEAD -- Assets/Animals/Bird_Goose_Grey_01
and give the path to rb as the first argument.
"""
import tempfile
import numpy as np
from kit import *

SOURCE = os.path.join(sys.argv[1], "Assets/Animals/Bird_Goose_Grey_01")
SIZE = 1.25  # the source is a small farm goose

# ---- goose ---- bones and skin, feet at the origin
bpy.ops.import_scene.fbx(filepath=os.path.join(SOURCE, "Export/Bird_Goose_Grey_01.fbx"))
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
goose = next(o for o in bpy.data.objects if o.type == "MESH")
for o in [o for o in bpy.data.objects if o.type == "EMPTY"]:
    bpy.data.objects.remove(o)
rig.animation_data_clear()
skin = goose.modifiers[0]
smooth = goose.modifiers.new("smooth", "SUBSURF")
smooth.levels = 1
bpy.context.view_layer.objects.active = goose
bpy.ops.object.modifier_move_to_index(modifier="smooth", index=0)
bpy.ops.object.modifier_apply(modifier="smooth")
place = goose.matrix_world.copy()


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Where on the bird each pixel of its picture lies.
img = bpy.data.images.load(os.path.join(SOURCE, "Textures/goose_gray_color.tga"))
n = img.size[0]
old = np.array(img.pixels[:], dtype=np.float32).reshape(n, n, -1)[:, :, :3]
spot = np.full((n, n, 3), np.nan, np.float32)
me = goose.data
uv = me.uv_layers[0].data
me.calc_loop_triangles()
for tri in me.loop_triangles:
    t = np.array([uv[l].uv for l in tri.loops]) * n - 0.5
    w = np.array([place @ me.vertices[v].co for v in tri.vertices])
    lo, hi = np.maximum(np.floor(t.min(0)).astype(int) - 2, 0), np.minimum(np.ceil(t.max(0)).astype(int) + 3, n)
    gx, gy = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
    (ax, ay), (bx, by), (cx, cy) = t
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-6 or not gx.size:
        continue
    a = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / d
    b = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / d
    inside = (a > -0.15) & (b > -0.15) & (a + b < 1.15)
    spot[gy[inside], gx[inside]] = (a[inside, None] * w[0] + b[inside, None] * w[1] + (1 - a - b)[inside, None] * w[2])
ys, zs = np.nan_to_num(spot[:, :, 1]), np.nan_to_num(spot[:, :, 2])

# Repaint by place: black stocking and head, white cheeks, pale breast, brown back, white under the tail, black bill, legs and tail.
light = old @ np.array([0.3, 0.59, 0.11], np.float32)
orange = step(0.06, 0.16, old[:, :, 0] - old[:, :, 2])
flat = light[:, :, None]
ruffle = (light - 0.35) * 0.05
body = np.clip(flat * 1.55, 0, 1) * np.array([0.72, 0.60, 0.47])
pale = np.clip(0.42 + flat * 0.75, 0, 1) * np.array([0.86, 0.80, 0.71])
snow = np.clip(0.62 + flat * 0.6, 0, 1) * np.array([0.95, 0.94, 0.91])
black = 0.012 + flat * np.array([0.14, 0.135, 0.13])
mix = lambda p, q, k: p + (q - p) * k[:, :, None]
new = mix(body, pale, step(-0.06, -0.19, ys) * step(0.43, 0.36, zs + ruffle))
new = mix(new, pale, step(0.24, 0.17, zs + ruffle) * 0.8)
new = mix(new, snow, step(0.10, 0.2, ys + ruffle) * step(0.27, 0.22, zs))
new = mix(new, black, step(0.2, 0.25, ys + ruffle) * step(0.28, 0.31, zs))
new = mix(new, black, step(-0.008, 0.008, zs + ruffle * 2 - np.where(ys < -0.06, 0.385 - 0.25 * (ys + 0.2), 9)))
cheek = np.hypot((ys + 0.243 - (zs - 0.6) * 0.25) / 0.026, (zs - 0.602) / 0.046)
new = mix(new, snow, step(1.08, 0.94, cheek + ruffle * 2))
new = mix(new, black * 1.3, orange)
pixels = np.ones((n, n, 4), np.float32)
pixels[:, :, :3] = np.clip(new, 0, 1)
paint = bpy.data.images.new("goose", n, n)
paint.pixels = pixels.ravel()
paint.scale(768, 768)
paint.filepath_raw, paint.file_format = os.path.join(tempfile.mkdtemp(), "goose.png"), "PNG"
paint.save()
feathers = mat("Goose", "#ffffff", 0.78)
node = feathers.node_tree.nodes.new("ShaderNodeTexImage")
node.image = paint
feathers.node_tree.links.new(node.outputs["Color"], feathers.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
me.materials.clear()
me.materials.append(feathers)

# A Canada goose has a longer, thinner neck than a farm goose.
back = place.inverted()
for v in me.vertices:
    p = place @ v.co
    if p.z > 0.38 and p.y < -0.05:
        k = min(1, (p.z - 0.38) / 0.06) * (1 if p.z < 0.56 else max(0.55, 1 - (p.z - 0.56) / 0.05))
        mid = -0.19 - 0.02 * (p.z - 0.4) / 0.15
        p.x *= 1 - 0.24 * k
        if p.z < 0.57:
            p.y = mid + (p.y - mid) * (1 - 0.2 * k)
        v.co = back @ p
me.shade_smooth()
rig.name = "Rig"
group("Goose", rig).scale = (SIZE,) * 3

# ---- wing ---- opened sideways from the shoulder, shown only when the goose is angry. Origin at the shoulder; the left one runs along +X.
quill, covert, lining = mat("Quill", "#2c2621", 0.8), mat("Covert", "#6b5a49", 0.85), mat("Lining", "#8f806e", 0.85)
def feather(m, root, angle, length, width, z):
    """One vane, slightly curved, pointing `angle` from straight back towards the wing's tip."""
    d, s = Vector((math.sin(angle), math.cos(angle), 0)), Vector((math.cos(angle), -math.sin(angle), 0))
    bm = bmesh.new()
    rows = []
    for i in range(7):
        t = i / 6
        w = width * (0.55 + 0.45 * math.sin(min(1, t * 1.6) * math.pi / 2)) * math.sqrt(max(0, 1 - max(0, (t - 0.72) / 0.28) ** 2))
        mid = Vector(root) + d * length * t + Vector((0, 0, z - 0.05 * length * t * t))
        rows.append([bm.verts.new(mid + s * w * 0.5 * k + Vector((0, 0, 0 if k else 0.004))) for k in (-1, 0, 1)])
    for p, q in zip(rows, rows[1:]):
        for k in (0, 1):
            bm.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
    f = bpy.data.meshes.new("feather")
    bm.to_mesh(f)
    bm.free()
    o = bpy.data.objects.new("feather", f)
    bpy.context.collection.objects.link(o)
    f.materials.append(m)
    f.shade_smooth()
    return o
for m in (quill, covert, lining):
    m.use_backface_culling = False
SPAN = 0.72
edge = lambda t: (SPAN * t, -0.10 * math.sin(t * math.pi) * (1 - 0.3 * t) + 0.06 * t * t, 0)  # the leading edge
wing = [feather(quill, edge(0.08 + 0.92 * i / 17), 0.05 + 1.25 * max(0, i / 17 - 0.35) ** 1.3 * 1.55, 0.25 + 0.1 * math.sin(i / 17 * 2.4), 0.062, -0.002 * (i % 2)) for i in range(18)]
wing += [feather(covert, edge(0.04 + 0.9 * i / 14), 0.05 + 0.9 * max(0, i / 14 - 0.35), 0.17, 0.066, 0.008 + 0.002 * (i % 2)) for i in range(15)]
wing += [feather(lining, edge(0.03 + 0.86 * i / 13), 0.05 + 0.7 * max(0, i / 13 - 0.35), 0.1, 0.066, 0.015 + 0.002 * (i % 2)) for i in range(14)]
wing.append(tube("arm", lining, [edge(i / 12) for i in range(12)], 0.016))
join("WingL", *wing)

# ---- coffee ---- a paper cup, three times life size so it can be picked out from far away
paper, sleeve, lid = mat("Paper", "#f2f1ec", 0.6), mat("Sleeve", "#a98a66", 0.9), mat("Lid", "#23272b", 0.35)
k = 3
join("Coffee", lathe("cup", paper, [(0, 0.004 * k), (0.028 * k, 0.004 * k), (0.029 * k, 0), (0.030 * k, 0.001 * k), (0.041 * k, 0.108 * k), (0, 0.108 * k)], sides=48),
     lathe("sleeve", sleeve, [(0.0335 * k, 0.030 * k), (0.0342 * k, 0.030 * k), (0.0398 * k, 0.085 * k), (0.039 * k, 0.085 * k)], sides=48),
     lathe("lid", lid, [(0.0415 * k, 0.106 * k), (0.0435 * k, 0.107 * k), (0.0435 * k, 0.111 * k), (0.041 * k, 0.113 * k), (0.039 * k, 0.121 * k), (0.037 * k, 0.122 * k), (0.035 * k, 0.118 * k), (0, 0.118 * k)], sides=48))

# ---- puddle ---- a film of water on darker, damp paving
def blob(r, n=72):
    wobble = lambda a: 1 + 0.13 * math.sin(3 * a + 1) + 0.07 * math.sin(5 * a) + 0.03 * math.sin(9 * a + 2)
    return [(r * wobble(a) * math.cos(a), r * 0.8 * wobble(a) * math.sin(a)) for a in [i * math.tau / n for i in range(n)]]
join("Puddle", slab("damp", mat("Damp", "#85898a", 0.6), blob(0.47), 0.004, round=0), slab("water", mat("Water", "#3f5059", 0.02), blob(0.41), 0.004, (0, 0, 0.002), round=0)).data.shade_flat()

# ---- textbook ---- held by its spine, which goes straight up
cover, pages, label = mat("Cover", "#2f3a44", 0.55), mat("Pages", "#ece8dd", 0.85), mat("Label", WHITE, 0.6)
T = 0.034
X, Z = 0.088, 0.06  # the middle of the book, from the hand
book = [box("cover", cover, (X, s * (T / 2 - 0.0015), Z), (0.21, 0.003, 0.28), round=0.001, steps=1) for s in (-1, 1)]
book += [box("spine", cover, (X - 0.105, 0, Z), (0.004, T, 0.28), round=0.0015, steps=1), box("pages", pages, (X - 0.002, 0, Z), (0.2, T - 0.006, 0.268), round=0.001, steps=1)]
for s in (-1, 1):
    book += [box("title", label, (X + 0.01, s * (T / 2 + 0.0002), Z + z), (w, 0.0006, h), round=0) for z, w, h in ((0.075, 0.13, 0.014), (0.05, 0.09, 0.006))]
join("Book", *book)

# ---- lamp ---- 4 m, one slim arm
steel = mat("Steel", STEEL, 0.45, 0.3)
join("Lamp", cyl("foot", steel, (0, 0, 0.015), 0.11, 0.03, round=0.005, sides=32), cyl("pole", steel, (0, 0, 2.0), 0.045, 4.0, 0.035, round=0, sides=24),
     box("arm", steel, (0, -0.32, 3.98), (0.09, 0.78, 0.035), round=0.012), box("light", mat("Light", "#f7f6f0", 0.3), (0, -0.44, 3.96), (0.07, 0.46, 0.012), round=0.004, steps=2))

# ---- bench ---- faces -Y like everything else
oak = mat("Oak", OAK)
bench = [box("seat", oak, (0, -0.2 + 0.1 * i, 0.44), (1.8, 0.085, 0.04), round=0.006, steps=2) for i in range(5)]
bench += [box("back", oak, (0, 0.27 + 0.02 * i, 0.62 + 0.11 * i), (1.8, 0.03, 0.085), rot=(-0.17, 0, 0), round=0.006, steps=2) for i in range(2)]
for x in (-0.7, 0.7):
    bench += [box("leg", steel, (x, y, 0.21), (0.05, 0.02, 0.42), round=0.004, steps=1) for y in (-0.2, 0.2)]
    bench += [box("bar", steel, (x, 0, 0.41), (0.05, 0.46, 0.02), round=0.004, steps=1), box("post", steel, (x, 0.28, 0.6), (0.05, 0.02, 0.4), rot=(-0.17, 0, 0), round=0.004, steps=1)]
join("Bench", *bench)

# ---- library hall ---- 8 m along Y, glass between concrete floors and oak fins
concrete, glass = mat("Concrete", CONCRETE), mat("Glass", "#56666f", 0.06)
hall = [box("glass", glass, (0, 0, 2.8), (3.8, 7.8, 5.4), round=0)]
hall[0].data.shade_flat()
hall += [box("floor", concrete, (0, 0, z), (4.3, 8.3, h), round=0.01, steps=1) for z, h in ((0.15, 0.3), (2.9, 0.35), (5.7, 0.5))]
hall += [box("fin", mat("OakFin", OAK), (s * 2.0, -3.9 + 1.3 * i, 2.9), (0.22, 0.06, 5.2), round=0) for s in (-1, 1) for i in range(7)]
join("Hall", *hall)

# ---- path tile ---- 10 m long (along Y), a 3 m concrete path flush with the lawn, top at height zero
paving = [mat("Concrete0", "#c9cac6"), mat("Concrete1", "#c5c6c2"), mat("Concrete2", "#cdcecb")]
tile = [box("slab", paving[(i * 2 + (x > 0)) % 3], (x, -3.75 + 2.5 * i, -0.05), (1.492, 2.492, 0.1), round=0) for i in range(4) for x in (-0.75, 0.75)]
tile += [box("bed", mat("Joint", "#7d8080", 0.95), (0, 0, -0.06), (3.0, 10, 0.1), round=0)]
tile += [box("edge", mat("Steel1", "#6a7075", 0.5, 0.3), (s * 1.506, 0, -0.045), (0.012, 10, 0.1), round=0) for s in (-1, 1)]
blades = mat("GrassBlade", "#86936f", 0.95)
blades.use_backface_culling = False
bm = bmesh.new()
for i in range(1500):
    x, y = random.choice((-1, 1)) * (1.52 + 1.1 * random.random() ** 2), random.uniform(-5, 5)
    a, h, lean = random.uniform(0, math.tau), random.uniform(0.03, 0.085), random.uniform(0, 0.04)
    c, s = math.cos(a) * 0.005, math.sin(a) * 0.005
    bm.faces.new([bm.verts.new(p) for p in ((x - c, y - s, -0.05), (x + c, y + s, -0.05), (x + s * lean * 200, y - c * lean * 200, h - 0.04))])
g = bpy.data.meshes.new("blades")
bm.to_mesh(g)
bm.free()
o = bpy.data.objects.new("blades", g)
bpy.context.collection.objects.link(o)
g.materials.append(blades)
tile.append(o)
join("Tile", *tile)
box("Lawn", mat("Grass", "#7d8a6e"), size=(1, 1, 0.01), round=0)  # only lends its material

for o in bpy.data.objects:
    if o.type == "MESH" and o is not goose:
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
out = os.path.splitext(os.path.abspath(__file__))[0] + ".glb"
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=False, export_animations=False, export_image_format="WEBP", export_image_quality=82, export_all_influences=False)
print(os.path.getsize(out) // 1024, "KB", {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"})
