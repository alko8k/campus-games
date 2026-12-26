"""Climbing wall: a stackable tower section, holds, the top platform, a finish flag, a crash mat and the arrow badge."""
from kit import *

boards = [mat(f"Board{i}", c, 0.72) for i, c in enumerate(["#c9925a", "#bd864f", "#d49f66", "#c28c57"])]
beam, dark, bolt = mat("Beam", "#8a5a34", 0.75), mat("Dark", "#6b4427", 0.8), mat("Bolt", "#9aa6b2", 0.3, 0.8)
white, ink, navy = mat("White", WHITE, 0.4), mat("Ink", INK, 0.35), mat("Navy", "#2b4a75", 0.6)
W, H, D = 3.8, 3.0, 1.1


def stud(x, y, z, r=0.035):
    return cyl("bolt", bolt, (x, y, z), r, 0.04, rot=(math.pi / 2, 0, 0), round=0.01, sides=10)


# ---- one section ---- front face on y = 0, the frame runs back to y = D, bottom on z = 0
parts = []
n = 10
for i in range(n):
    x = -W / 2 + (i + 0.5) * W / n
    parts.append(box("board", boards[(i * 3 + i // 3) % 4], (x, 0.05, H / 2), (W / n - 0.018, 0.1, H - 0.01), round=0.018, steps=2))
parts.append(box("back", dark, (0, 0.12, H / 2), (W - 0.04, 0.05, H - 0.02), round=0))
parts.append(box("cross", beam, (0, -0.012, 0.07), (W + 0.04, 0.05, 0.14), round=0.014, steps=2))
for x in (-1.75, -0.95, 0.95, 1.75):
    parts += [stud(x, -0.04, 0.07), stud(x, -0.005, 1.55, 0.024), stud(x, -0.005, 2.9, 0.024)]
for s in (-1, 1):
    x = s * (W / 2 + 0.07)
    for y in (0.07, D):
        parts.append(box("post", beam, (x, y, H / 2), (0.17, 0.17, H), round=0.025, steps=2))
    for z in (0.08, 1.55):
        parts.append(box("rung", beam, (x, D / 2, z), (0.1, D, 0.13), round=0.016, steps=2))
        parts += [cyl("pin", bolt, (x + s * 0.09, y, z), 0.04, 0.04, rot=(0, math.pi / 2, 0), sides=10) for y in (0.07, D)]
    parts.append(tube("brace", dark, [(x, 0.1, 0.15), (x, D - 0.03, 1.48)], 0.05))
    parts.append(tube("brace", dark, [(x, D - 0.03, 1.62), (x, 0.1, H - 0.06)], 0.05))
    parts.append(tube("brace", dark, [(x, D, 0.1), (0, D, H - 0.1)], 0.045))
parts.append(box("rung", beam, (0, D, 0.08), (W, 0.1, 0.13), round=0.016, steps=2))
join("Wall", *parts)

# ---- holds ---- origin where they meet the wall, bulging towards the climber
def hold(name, color, blobs):
    m = mat(name + "M", color, 0.35)
    bits = [ball("b", m, at, size, rot=(0, turn, 0), detail=16) for at, size, turn in blobs]
    top = min(at[1] - size[1] for at, size, _ in blobs)
    at = blobs[0][0]
    bits.append(stud(at[0], top + 0.008, at[2], 0.03))
    join(name, *bits)


hold("HoldA", "#22b8b0", [((0, -0.035, 0), (0.15, 0.085, 0.085), 0.25), ((0.07, -0.03, 0.035), (0.07, 0.06, 0.06), 0)])
hold("HoldB", "#e8559a", [((0, -0.04, 0), (0.12, 0.09, 0.11), 0), ((0, -0.07, 0.055), (0.13, 0.065, 0.045), 0)])
hold("HoldC", "#7ccf3f", [((0, -0.03, -0.01), (0.13, 0.08, 0.075), -0.3), ((-0.05, -0.03, 0.05), (0.075, 0.065, 0.07), 0), ((0.085, -0.025, -0.035), (0.07, 0.055, 0.05), 0.4)])
hold("HoldD", "#3f7be0", [((0, -0.04, 0), (0.17, 0.08, 0.06), 0.1), ((-0.12, -0.03, -0.012), (0.065, 0.075, 0.07), 0), ((0.12, -0.03, 0.012), (0.065, 0.075, 0.07), 0)])

# ---- the top ---- platform at z = 0 with a rail behind and at the sides
parts = [box("floor", boards[i % 4], (-W / 2 - 0.1 + (i + 0.5) * 0.4, 0.6, -0.05), (0.385, 1.3, 0.1), round=0.015, steps=2) for i in range(10)]
parts.append(box("lip", beam, (0, -0.07, -0.08), (W + 0.3, 0.1, 0.18), round=0.035))
parts += [stud(x * 0.6, -0.125, -0.08) for x in range(-3, 4)]
posts = [(-1.98, 0.1), (-1.98, 1.18), (-0.66, 1.18), (0.66, 1.18), (1.98, 1.18), (1.98, 0.1)]
for x, y in posts:
    parts += [box("post", beam, (x, y, 0.5), (0.13, 0.13, 1.0), round=0.022, steps=2), ball("cap", white, (x, y, 1.04), 0.085, detail=14)]
for z in (0.55, 0.92):
    parts.append(tube("rail", white, [(x, y, z) for x, y in posts], 0.038))
flags = [mat(f"Bunt{i}", c, 0.6) for i, c in enumerate(["#e8559a", "#22b8b0", "#3f7be0", "#7ccf3f"])]
for i in range(14):
    x = -1.82 + i * 0.28
    o = slab("bunt", flags[i % 4], [(-0.1, 0), (0, -0.22), (0.1, 0)], 0.012, round=0)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (x, 1.12, 0.9)
    parts.append(bake(o))
join("Top", *parts)

# ---- finish flag ---- the pole goes straight up from the hand
cloth = mat("Flag", CORAL, 0.55)
bm = bmesh.new()
cols = [[bm.verts.new((0.02 + u * 0.72, 0.07 * math.sin(u * 7.5) * u, z)) for z in (0.96 + 0.3 * u, 1.42 - 0.06 * u)] for u in [i / 16 for i in range(17)]]
for a, b in zip(cols, cols[1:]):
    bm.faces.new([a[0], b[0], b[1], a[1]])
me = bpy.data.meshes.new("cloth")
bm.to_mesh(me)
bm.free()
o = bpy.data.objects.new("cloth", me)
bpy.context.collection.objects.link(o)
o.data.materials.append(cloth)
cloth.use_backface_culling = False
join("Flag", cyl("pole", white, (0, 0, 0.66), 0.026, 1.6, sides=14), ball("knob", mat("Gold", "#ffd766", 0.25, 0.6), (0, 0, 1.49), 0.065, detail=16), o)

# ---- crash mat ----
pad, seam = mat("Pad", "#3f7be0", 0.6), mat("Seam", "#dbe8ff", 0.6)
parts = [box("pad", pad, (x, -0.85, 0.15), (1.34, 1.7, 0.3), round=0.11, steps=4) for x in (-1.36, 0, 1.36)]
for x in (-1.36, 0, 1.36):
    parts += [box("band", seam, (x, -1.701, 0.15), (0.9, 0.02, 0.07), round=0.008), box("patch", navy, (x, -0.85, 0.3), (0.7, 0.9, 0.012), round=0.005)]
parts += [tube("strap", ink, [(x, -1.6, 0.29), (x, -0.1, 0.29)], 0.022) for x in (-0.68, 0.68)]
join("Mat", *parts)

# ---- arrow badge ---- arrow points up, so the game only has to turn it
face = (math.pi / 2, 0, 0)
disc = cyl("disc", mat("Badge", YELLOW, 0.22), (0, 0, 0), 0.4, 0.12, rot=face, round=0.045, sides=48)
rim = tube("rim", white, [(0.385 * math.cos(a), -0.055, 0.385 * math.sin(a)) for a in [i * math.tau / 48 for i in range(48)]], 0.035, closed=True)
shape = [(0, 0.29), (0.27, 0.0), (0.11, 0.0), (0.11, -0.26), (-0.11, -0.26), (-0.11, 0.0), (-0.27, 0.0)]
arrows = []
for name, m, grow, d, y in (("edge", white, 1.14, 0.05, -0.04), ("arrow", ink, 1.0, 0.07, -0.06)):
    o = slab(name, m, [(px * grow, py * grow - (grow - 1) * 0.02) for px, py in shape], d, round=0.02)
    o.rotation_euler = face
    o.location = (0, y, 0)
    arrows.append(bake(o))
join("Badge", disc, rim, *arrows)
export()
