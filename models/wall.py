"""Climbing wall: a stackable plywood section, holds, the top, a finish flag, a crash mat and the arrow badge."""
from kit import *
from mathutils import noise

W, H, D = 4.1, 3.0, 1.3
ply = [mat("Oak0", "#dfd5c1"), mat("Oak1", "#dacfb9")]
shell, dark, steel, white = mat("ConcreteShell", "#dfe0dd"), mat("Dark", "#3a3f44", 0.8), mat("Steel", STEEL, 0.45, 0.3), mat("White", WHITE, 0.5)

# ---- one section ---- front face on y = 0, solid back to y = D, bottom on z = 0
parts = [box("shell", shell, (0, D / 2 + 0.02, H / 2), (W, D, H), round=0), box("gap", dark, (0, 0.016, H / 2), (W, 0.01, H), round=0)]
COLS, ROWS = 3, 2
w, h = W / COLS, H / ROWS
for i in range(COLS):
    for j in range(ROWS):
        parts.append(box("sheet", ply[(i + j) % 2], (-W / 2 + (i + 0.5) * w, 0.01, (j + 0.5) * h), (w - 0.005, 0.02, h - 0.005), round=0.0015, steps=1))
# The grid of sockets that holds are bolted to.
step = w / 6
bm = bmesh.new()
for i in range(COLS * 6):
    for j in range(round(H / 0.25)):
        x, z = -W / 2 + (i + 0.5) * step, (j + 0.5) * 0.25
        bm.faces.new([bm.verts.new((x + 0.007 * math.cos(a), -0.0006, z + 0.007 * math.sin(a))) for a in [k * math.tau / 10 for k in range(10)]])
me = bpy.data.meshes.new("sockets")
bm.to_mesh(me)
bm.free()
sockets = bpy.data.objects.new("sockets", me)
bpy.context.collection.objects.link(sockets)
me.materials.append(dark)
join("Wall", *parts, sockets)

# ---- holds ---- origin where they meet the wall, top edge about 4 cm up, 7 cm deep. The game colours them, so they are white here.
resin, bolt = mat("ConcreteHold", "#ffffff"), mat("Bolt", "#8b9093", 0.35, 0.8)
def hold(name, size, lip, seed, bolt_at=0.0):
    """A lump of resin, flat where it meets the wall. lip scoops the top, so fingers have an edge to curl over."""
    o = ball(name, resin, size=size, detail=30)
    sx, sy, sz = size
    for v in o.data.vertices:
        x, y, z = v.co
        n = noise.noise(Vector((x * 11 + seed, y * 11, z * 11))) * 0.2 + noise.noise(Vector((x * 30 + seed, y * 30, z * 30))) * 0.05
        v.co = Vector((x * (1 + n), min(0, y) * (1 + n * 0.6), z * (1 + n)))
        if z > 0:
            v.co.z -= lip * (z / sz) * max(0, 1 - abs(-y / sy - 0.25) * 2.2)
        v.co.z = max(-sz * 0.95, min(0.042, v.co.z))
    depth = max(-v.co.y for v in o.data.vertices if abs(v.co.x - bolt_at) < 0.02 and abs(v.co.z + 0.008) < 0.02)
    join(name, o, cyl("bolt", bolt, (bolt_at, -depth + 0.002, -0.008), 0.01, 0.012, rot=(math.pi / 2, 0, 0), sides=12, round=0.002))

hold("HoldA", (0.095, 0.078, 0.055), 0.035, 3)
hold("HoldB", (0.075, 0.082, 0.07), 0.03, 11)
hold("HoldC", (0.115, 0.07, 0.048), 0.025, 23)
hold("HoldD", (0.085, 0.076, 0.085), 0.03, 31, 0.01)
hold("HoldFoot", (0.055, 0.062, 0.042), 0.008, 47)

# ---- the top ---- a landing at z = 0 with a slim steel rail behind
parts = [box("floor", mat("Concrete0", CONCRETE), (0, D / 2, -0.03), (W, D + 0.04, 0.06), round=0.006, steps=2)]
back = D - 0.06
parts += [cyl("post", steel, ((i - 2) * W / 5, back, 0.55), 0.016, 1.1, sides=16, round=0) for i in range(5)]
parts += [tube("rail", steel, [(-W / 2, back, z), (W / 2, back, z)], r) for z, r in ((0.3, 0.006), (0.55, 0.006), (0.8, 0.006), (1.1, 0.02))]
join("Top", *parts)

# ---- finish flag ---- the pole goes straight up from the hand
cloth = mat("Flag", VERMILION)
bm = bmesh.new()
cols = [[bm.verts.new((0.01 + u * 0.42, 0.04 * math.sin(u * 7.5) * u, z - 0.05 * u * u)) for z in (0.52, 0.66, 0.8)] for u in [i / 16 for i in range(17)]]
for a, b in zip(cols, cols[1:]):
    for k in range(2):
        bm.faces.new([a[k], b[k], b[k + 1], a[k + 1]])
me = bpy.data.meshes.new("cloth")
bm.to_mesh(me)
bm.free()
me.shade_smooth()
o = bpy.data.objects.new("cloth", me)
bpy.context.collection.objects.link(o)
o.data.materials.append(cloth)
cloth.use_backface_culling = False
join("Flag", cyl("pole", white, (0, 0, 0.36), 0.009, 0.92, sides=16, round=0.003), o)

# ---- crash mat ---- two thick pads side by side, the top at 0.3
pad, seam = mat("LeatherMat", "#4a5157"), mat("Seam", "#8b9093", 0.7)
parts = [box("pad", pad, (x, -1.2, 0.15), (W / 2 - 0.01, 2.4, 0.3), round=0.03, steps=3) for x in (-W / 4, W / 4)]
parts += [box("seam", seam, (x, -2.4, 0.15), (W / 2 - 0.08, 0.004, 0.012), round=0) for x in (-W / 4, W / 4)]
join("Mat", *parts)

# ---- arrow badge ---- arrow points up, so the game only has to turn it
face = (math.pi / 2, 0, 0)
disc = cyl("disc", mat("Badge", BLUE, 0.5), (0, 0, 0), 0.4, 0.03, rot=face, round=0.008, sides=64)
arrow = slab("arrow", white, [(0, 0.24), (0.21, 0.03), (0.155, -0.025), (0.038, 0.095), (0.038, -0.23), (-0.038, -0.23), (-0.038, 0.095), (-0.155, -0.025), (-0.21, 0.03)], 0.02, round=0.004)
arrow.rotation_euler, arrow.location = face, (0, -0.012, 0)
join("Badge", disc, bake(arrow))
export()
