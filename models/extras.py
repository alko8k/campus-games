"""The things in the ten split-screen games (extras/). Held items start at the hand and go straight up.
The game repaints Glaze, Cover, Plastic, Team and Shell."""
from kit import *
from kit import _apply, _finish

TEAM = mat("Team", BLUE, 0.45)
steel, bare, white, oak = mat("Steel", STEEL, 0.45, 0.3), mat("SteelBare", "#a9aeb2", 0.3, 0.9), mat("White", WHITE, 0.5), mat("Oak", OAK)
rubber, ink, slate, dark_oak = mat("Rubber", RUBBER, 0.8), mat("Ink", INK, 0.3), mat("Slate", "#56626c", 0.6), mat("OakDark", OAK_DARK)
concrete, paper, glass = mat("Concrete", CONCRETE), mat("Paper", "#f4f2ec", 0.85), mat("Glass", "#5f7a72", 0.08, 0.1)
canvas = mat("Canvas", "#d9d5ca", 0.9)


def turned(o, rot=(0, 0, 0), at=(0, 0, 0)):
    o.rotation_euler, o.location = rot, at
    return bake(o)


def hull(name, material, profile, size=(1, 1, 1), sides=28):
    """A lathe lying along x, from tail (-) to nose (+)."""
    o = lathe(name, material, [(r, x) for x, r in profile], sides=sides)
    o.rotation_euler = (0, math.pi / 2, 0)
    bake(o)
    o.scale = size
    return bake(o)


def tube(name, material, points, r=0.02, closed=False):
    """kit's tube with six sides instead of ten: these are thin, and there are many."""
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = "3D", r, 1, True
    s = c.splines.new("POLY")
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points):
        p.co = (*q, 1)
    s.use_cyclic_u = closed
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    return _finish(bpy.context.object, name, material)


def sheet(name, material, rows):
    """A thin surface through a grid of points, seen from both sides."""
    bm = bmesh.new()
    grid = [[bm.verts.new(p) for p in row] for row in rows]
    for a, b in zip(grid, grid[1:]):
        for i in range(len(a) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    material.use_backface_culling = False
    return _finish(o, name, material)


def ribbon(name, material, line, thick, wide, round=0.003):
    """A bent strip: line is (y, z) points, thick is its depth at each one, wide is its size along x."""
    left, right = [], []
    for i, ((y, z), t) in enumerate(zip(line, thick)):
        (y0, z0), (y1, z1) = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
        n = Vector((z1 - z0, y0 - y1)).normalized() * t / 2
        left.append((y + n.x, z + n.y))
        right.append((y - n.x, z - n.y))
    o = slab(name, material, left + right[::-1], wide, round=round)
    for v in o.data.vertices:
        y, z, x = v.co
        v.co = (x - wide / 2, y, z)
    o.data.flip_normals()
    return o


def circle(r, n=40):
    return [(r * math.cos(i * math.tau / n), r * math.sin(i * math.tau / n)) for i in range(n)]


# ---- coffee run ---- a stoneware mug, held by its handle, and a pier with steel frames to walk through
glaze, inside = mat("Glaze", BLUE, 0.28), mat("WhiteGlaze", "#f3f1ec", 0.25)
M = 0.096  # from the grip to the middle of the mug
join("Mug", lathe("cup", glaze, [(0, -0.058), (0.046, -0.058), (0.054, -0.05), (0.057, -0.03), (0.058, 0.066), (0.0575, 0.0685)], (M, 0, 0), 48),
     lathe("in", inside, [(0.0575, 0.0685), (0.0555, 0.07), (0.0535, 0.0685), (0.053, 0.06), (0.052, -0.045), (0.04, -0.052), (0, -0.052)], (M, 0, 0), 48),
     tube("ear", glaze, [(M - 0.05 - 0.046 * math.sin(a) ** 0.6, 0, 0.005 + 0.043 * math.cos(a)) for a in [0.02 + i * (math.pi - 0.04) / 18 for i in range(19)]], 0.0085))
join("Coffee", cyl("coffee", mat("Coffee", "#4a2e20", 0.12), (0, 0, 0), 0.0525, 0.002, round=0, sides=40), cyl("crema", mat("Crema", "#6b452e", 0.35), (0, 0, 0.0006), 0.0525, 0.0012, r2=0.0505, round=0, sides=40))
ball("Drop", mat("Coffee", ""), size=(0.0045, 0.0045, 0.0055), detail=10)
frame = [box("post", steel, (s * 0.58, 0, 1.06), (0.06, 0.06, 2.12), round=0.006, steps=2) for s in (-1, 1)]
frame += [box("foot", steel, (s * 0.58, 0, 0.008), (0.16, 0.16, 0.016), round=0.004, steps=2) for s in (-1, 1)]
join("Gate", *frame, box("lintel", steel, (0, 0, 2.15), (1.22, 0.06, 0.06), round=0.006, steps=2), box("sign", TEAM, (0, -0.034, 1.96), (1.1, 0.012, 0.2), round=0.004, steps=2),
     box("sill", TEAM, (0, 0, 0.004), (1.1, 0.1, 0.008), round=0))
# It repeats every 6 m, so the game can slide it along without a visible jump.
tones = [concrete, mat("Concrete1", "#d1d2cf"), mat("Concrete2", "#dadbd8")]
parts = [box("slab", tones[[0, 2, 1][i % 3]], (0, 20 - 2 * i, -0.06), (4, 1.992, 0.12), round=0) for i in range(21)]
parts.append(box("beam", mat("ConcreteBase", "#8b8e8d"), (0, 0, -0.35), (3.7, 42, 0.46), round=0))
for s in (-1, 1):
    parts += [box("post", steel, (s * 1.93, 20 - 2 * i, 0.5), (0.035, 0.05, 1.0), round=0) for i in range(21)]
    parts += [box("rail", oak, (s * 1.93, 0, 1.01), (0.07, 42, 0.035), round=0.006, steps=2)] + [cyl("wire", bare, (s * 1.93, 0, z), 0.004, 42, rot=(math.pi / 2, 0, 0), round=0, sides=8) for z in (0.25, 0.5, 0.75)]
join("Pier", *parts)

# ---- book stack, and the books of the dorm cleanup ---- clothbound, spine to the reader
cover, pages = mat("FabricCover", BLUE), mat("Pages", "#ece6d8", 0.9)
BW, BD, BH = 0.26, 0.2, 0.04
book = [box("pages", pages, (0, 0.004, 0), (BW - 0.014, BD - 0.014, BH - 0.007), round=0.001, steps=1),
        ribbon("spine", cover, [(-BD / 2 - 0.007 * math.cos(a), math.sin(a) * (BH / 2 - 0.0015)) for a in [-1.5 + i * 3 / 10 for i in range(11)]], [0.003] * 11, BW, round=0)]
book += [box("board", cover, (0, 0.001, s * (BH / 2 - 0.0015)), (BW, BD, 0.003), round=0.001, steps=2) for s in (-1, 1)]
book += [box("title", mat("Foil", "#d9d3c3", 0.4), (x, -BD / 2 - 0.0078, 0), (w, 0.002, h), round=0) for x, w, h in ((-0.02, 0.095, 0.006), (0.08, 0.025, 0.004), (-0.112, 0.002, 0.03), (0.112, 0.002, 0.03))]
join("Book", *book)
T = 0.75
desk = [box("top", oak, (0, 0, T - 0.016), (1.5, 0.7, 0.032), round=0.005), box("plinth", white, (0, 0, T + 0.01), (BW, BD, 0.02), round=0.003)]
desk += [box("leg", steel, (x, y, 0.36), (0.04, 0.04, 0.72), round=0.004, steps=2) for x in (-0.68, 0.68) for y in (-0.29, 0.29)]
desk += [box("rail", steel, (x, 0, 0.7), (0.03, 0.56, 0.04), round=0.003, steps=1) for x in (-0.68, 0.68)] + [box("rail", steel, (0, y, 0.7), (1.34, 0.03, 0.04), round=0.003, steps=1) for y in (-0.29, 0.29)]
join("Desk", *desk)

# ---- fly swatter ---- the head's middle is 0.42 m above the hand
plastic, W2, H2, C = mat("Plastic", BLUE, 0.4), 0.085, 0.1, 0.42
rim = [(math.copysign(abs(math.cos(a)) ** 0.45, math.cos(a)) * W2, 0, C + math.copysign(abs(math.sin(a)) ** 0.45, math.sin(a)) * H2) for a in [i * math.tau / 48 for i in range(48)]]
swat = [tube("rim", plastic, rim, 0.0035, closed=True), cyl("stick", plastic, (0, 0, 0.19), 0.0055, 0.27, r2=0.0045, round=0, sides=14),
        box("neck", plastic, (0, 0, C - H2 - 0.004), (0.05, 0.007, 0.022), round=0.003, steps=2), cyl("grip", rubber, (0, 0, 0), 0.0115, 0.14, round=0.004, sides=20)]
swat += [box("bar", plastic, (i * 0.0155, 0, C), (0.0021, 0.0016, 2 * H2 * (1 - (abs(i) * 0.0155 / W2) ** 4.44) ** 0.225), round=0) for i in range(-5, 6)]
swat += [box("bar", plastic, (0, 0, C + i * 0.0155), (2 * W2 * (1 - (abs(i) * 0.0155 / H2) ** 4.44) ** 0.225, 0.0016, 0.0021), round=0) for i in range(-6, 7)]
join("Swatter", *swat)
# A fly seen from behind, climbing.
shell, hair = mat("Shell", "#23292e", 0.32, 0.5), mat("Legs", "#15181a", 0.7)
fly = [ball("thorax", shell, (0, 0, 0.004), (0.0135, 0.012, 0.0155), detail=16), ball("tail", shell, (0, 0.002, -0.02), (0.0145, 0.0115, 0.02), detail=16),
       ball("head", hair, (0, 0, 0.0225), (0.0105, 0.008, 0.007), detail=20)]
fly += [ball("eye", mat("Eye", "#5b2a22", 0.25), (s * 0.0085, -0.001, 0.0235), (0.0062, 0.0075, 0.0072), detail=12) for s in (-1, 1)]
fly += [cyl("band", hair, (0, 0.002, z), r, 0.0014, round=0, sides=24) for z, r in ((-0.014, 0.0142), (-0.022, 0.0146), (-0.03, 0.0127))]
fly += [tube("leg", hair, [(s * 0.008, 0.005, z), (s * 0.022, 0.006, z + d), (s * 0.03, 0.01, z + 2.1 * d)], 0.0011) for s in (-1, 1) for z, d in ((0.012, 0.009), (0.002, -0.002), (-0.006, -0.012))]
join("Fly", *fly)
wing = slab("Wing", mat("Wing", "#dfe6ea", 0.2, 0, 0.5), [(0, 0), (0.008, 0.002), (0.016, -0.014), (0.0175, -0.03), (0.012, -0.04), (0.005, -0.037), (0.0005, -0.018)], 0.0004, round=0)
turned(wing, (math.pi / 2, 0, 0))

# ---- fishing ---- a 1.75 m rod; fish swim towards +x
cork, carbon = mat("Cork", "#b99a73", 0.85), mat("Carbon", "#1d2023", 0.25, 0.2)
rod = [cyl("blank", carbon, (0, 0, 0.83), 0.0068, 1.84, r2=0.0016, round=0, sides=14), lathe("grip", cork, [(0, -0.26), (0.013, -0.26), (0.015, -0.25), (0.0125, -0.12), (0.0135, 0), (0.0125, 0.09), (0.0085, 0.13), (0, 0.13)], sides=24),
       cyl("band", TEAM, (0, 0, 0.17), 0.0085, 0.07, round=0.002, sides=20), cyl("butt", rubber, (0, 0, -0.265), 0.0155, 0.02, round=0.004, sides=20),
       box("foot", steel, (0, -0.02, 0.06), (0.012, 0.012, 0.07), round=0.003, steps=1), cyl("stem", steel, (0, -0.045, 0.06), 0.006, 0.06, rot=(math.pi / 2, 0, 0), round=0, sides=12),
       turned(lathe("spool", bare, [(0, -0.022), (0.026, -0.022), (0.026, -0.018), (0.02, -0.014), (0.02, 0.012), (0.026, 0.016), (0.026, 0.02), (0, 0.022)], sides=28), (0, 0, 0), (0, -0.088, 0.075)),
       tube("crank", steel, [(0.01, -0.088, 0.045), (0.05, -0.088, 0.045), (0.05, -0.088, 0.0)], 0.0035), ball("knob", rubber, (0.05, -0.088, -0.006), 0.01, detail=14)]
rod += [tube("eye", bare, [(r * math.cos(a), -r - 0.004 + r * math.sin(a), z) for a in [i * math.tau / 14 for i in range(14)]], 0.0009, closed=True) for z, r in ((0.5, 0.013), (0.85, 0.01), (1.15, 0.007), (1.42, 0.005), (1.62, 0.004), (1.74, 0.003))]
join("Rod", *rod)
cyl("Line", mat("Line", "#eceeee", 0.4), r=0.0022, h=1, round=0, sides=6)
join("Float", lathe("top", TEAM, [(0.06, 0), (0.056, 0.03), (0.036, 0.054), (0.012, 0.062), (0.01, 0.13), (0, 0.13)], sides=28), lathe("low", white, [(0, -0.055), (0.03, -0.05), (0.055, -0.022), (0.06, 0)], sides=28))
tube("Ripple", mat("Ripple", "#ffffff", 0.4, 0, 0.55), [(*p, 0) for p in circle(0.16, 48)], 0.004, closed=True)


def eyes_at(x, y, z, r):
    return [ball("white", white, (x, s * y, z), (r, r * 0.5, r), detail=14) for s in (-1, 1)] + [ball("pupil", ink, (x + r * 0.15, s * (y + r * 0.35), z + r * 0.1), (r * 0.6, r * 0.35, r * 0.6), detail=12) for s in (-1, 1)]


def fin(name, material, outline, h, flat, at):
    """An outline in x and y. flat lies level; otherwise it stands up along x."""
    return turned(slab(name, material, outline, h, round=h * 0.3), (0 if flat else math.pi / 2, 0, 0), at)


scale_, fins, belly = mat("Scales", "#6d7f86", 0.3, 0.45), mat("Fins", "#4c5a60", 0.5), mat("Belly", "#c9ced0", 0.4)
join("Minnow", hull("body", scale_, [(-0.15, 0.0), (-0.14, 0.014), (-0.05, 0.036), (0.04, 0.05), (0.11, 0.04), (0.155, 0.018), (0.165, 0)], (1, 0.62, 1)),
     fin("tail", fins, [(0, 0.012), (-0.09, 0.07), (-0.065, 0), (-0.09, -0.07), (0, -0.012)], 0.006, False, (-0.135, 0.003, 0)), fin("back", fins, [(0.04, 0), (-0.01, 0.045), (-0.05, 0.035), (-0.05, 0)], 0.005, False, (0, 0.0025, 0.04)),
     *[fin("side", fins, [(0.02, 0), (-0.03, s * 0.055), (-0.04, s * 0.01)], 0.004, True, (0.06, s * 0.025, -0.01)) for s in (-1, 1)], *eyes_at(0.118, 0.019, 0.012, 0.009))
leather, sole = mat("Leather", "#6a4d38"), mat("RubberSole", "#2b2724")
last = [(0.17 + 0.0, 0.0), (0.16, 0.035), (0.11, 0.055), (0.03, 0.045), (-0.06, 0.04), (-0.11, 0.045), (-0.135, 0.02), (-0.135, -0.02), (-0.11, -0.045), (-0.06, -0.04), (0.03, -0.045), (0.11, -0.055), (0.16, -0.035)]
join("Boot", slab("sole", sole, [(x * 1.06, y * 1.12) for x, y in last], 0.022, (0, 0, -0.1), round=0.005), box("heel", sole, (-0.085, 0, -0.108), (0.1, 0.085, 0.02), round=0.006),
     hull("toe", leather, [(-0.13, 0), (-0.12, 0.03), (-0.05, 0.05), (0.06, 0.056), (0.13, 0.045), (0.165, 0.02), (0.17, 0)], (1, 0.95, 1)) , turned(lathe("shaft", leather, [(0.054, -0.1), (0.056, 0), (0.06, 0.12), (0.064, 0.15), (0.06, 0.155), (0.055, 0.13), (0.05, 0.02), (0, 0.01)], sides=28), at=(-0.075, 0, 0.02)),
     *[tube("lace", canvas, [(x, -0.032, z), (x + 0.012, 0, z + 0.012), (x, 0.032, z)], 0.0035) for x, z in ((0.055, 0.045), (0.03, 0.054), (0.005, 0.066), (-0.008, 0.095), (-0.01, 0.125))])
puff, spine = mat("Puffer", "#a98f63", 0.5), mat("Spine", "#e4dcc8", 0.5)
spikes = []
for i in range(54):
    z = 1 - 2 * (i + 0.5) / 54
    n = Vector((math.sqrt(1 - z * z) * math.cos(i * 2.39996), math.sqrt(1 - z * z) * math.sin(i * 2.39996), z))
    if n.x > 0.82:
        continue
    o = cyl("spike", spine, r=0.008, h=0.055, r2=0.0, round=0, sides=5)
    o.rotation_euler = n.to_track_quat("Z", "Y").to_euler()
    o.location = Vector((n.x * 0.175, n.y * 0.145, n.z * 0.14))
    spikes.append(bake(o))
join("Puffer", ball("body", puff, size=(0.17, 0.14, 0.135), detail=16), ball("belly", belly, (0.005, 0, -0.02), (0.16, 0.134, 0.122), detail=22), ball("lips", mat("Lips", "#8c7350", 0.5), (0.168, 0, 0), (0.018, 0.03, 0.02), detail=16), *spikes, *eyes_at(0.118, 0.096, 0.055, 0.026),
     fin("tail", fins, [(0, 0.02), (-0.08, 0.045), (-0.09, 0), (-0.08, -0.045), (0, -0.02)], 0.006, False, (-0.155, 0.003, 0)), *[fin("side", fins, [(0.02, 0), (-0.02, s * 0.07), (-0.06, s * 0.055), (-0.03, 0)], 0.005, True, (0.03, s * 0.13, 0)) for s in (-1, 1)])
hide = mat("Hide", "#3f4d57", 0.35)
join("Whale", hull("body", hide, [(-0.5, 0), (-0.48, 0.022), (-0.36, 0.05), (-0.18, 0.115), (0.03, 0.165), (0.2, 0.17), (0.34, 0.135), (0.43, 0.08), (0.465, 0)], (1, 1, 0.9), 28), turned(hull("belly", belly, [(-0.2, 0), (-0.1, 0.09), (0.05, 0.14), (0.22, 0.155), (0.36, 0.12), (0.45, 0.055), (0.462, 0)], (1, 0.98, 0.92), 24), at=(0, 0, -0.03)),
     fin("fluke", hide, [(0.05, 0), (-0.02, 0.05), (-0.09, 0.19), (-0.13, 0.2), (-0.1, 0.06), (-0.085, 0), (-0.1, -0.06), (-0.13, -0.2), (-0.09, -0.19), (-0.02, -0.05)], 0.018, True, (-0.47, 0, -0.006)),
     *[fin("side", hide, [(0.06, 0), (0.0, s * 0.11), (-0.1, s * 0.19), (-0.12, s * 0.17), (-0.05, 0)], 0.016, True, (0.17, s * 0.13, -0.05)) for s in (-1, 1)],
     fin("back", hide, [(0.06, 0), (-0.02, 0.05), (-0.05, 0.045), (-0.04, 0)], 0.014, False, (-0.17, 0.007, 0.095)), *eyes_at(0.33, 0.118, 0.0, 0.014), ball("blow", ink, (0.24, 0, 0.143), (0.018, 0.007, 0.004), detail=12))

# ---- pizza toss ---- a wooden peel, its middle 0.42 m past the hand, and a 32 cm pizza
peel = slab("peel", oak, [(0.175 * math.sin(a), 0.175 * math.cos(a)) for a in [-2.85 + i * 5.7 / 48 for i in range(49)]], 0.012, round=0.004)
join("Peel", turned(peel, (math.pi / 2, 0, 0), (0, 0.006, 0.42)), cyl("handle", oak, (0, 0, 0.07), 0.0125, 0.4, round=0.004, sides=24), cyl("band", TEAM, (0, 0, -0.12), 0.0135, 0.05, round=0.003, sides=24))
rng = random.Random(3)
dough = lathe("dough", mat("Dough", "#c99e66", 0.85), [(0, 0), (0.135, 0), (0.153, 0.004), (0.16, 0.012), (0.157, 0.021), (0.147, 0.025), (0.136, 0.02), (0.13, 0.012), (0, 0.012)], sides=54)
for v in dough.data.vertices:  # a hand-made crust
    a, r = math.atan2(v.co.y, v.co.x), math.hypot(v.co.x, v.co.y)
    if r > 0.12:
        k = 0.6 * math.sin(5 * a + 1) + 0.4 * math.sin(11 * a) + 0.3 * math.sin(23 * a + 2)
        v.co.x *= 1 + 0.014 * k; v.co.y *= 1 + 0.014 * k
        v.co.z *= 1 + 0.14 * math.sin(7 * a + 1) + 0.1 * math.sin(17 * a)
def melted(name, m, r, z, lump):
    o = lathe(name, m, [(0, z)] + [(r * k / 7, z) for k in range(1, 8)], sides=54)
    for v in o.data.vertices:
        a, d = math.atan2(v.co.y, v.co.x), math.hypot(v.co.x, v.co.y)
        v.co.z += lump * math.sin(v.co.x * 95 + 1) * math.sin(v.co.y * 110)
        k = 1 + 0.03 * math.sin(6 * a) * d / r + 0.02 * math.sin(13 * a + 1) * d / r
        v.co.x *= k; v.co.y *= k
    return o
top = [melted("sauce", mat("Sauce", "#8f3a26", 0.5), 0.136, 0.0135, 0), melted("cheese", mat("Cheese", "#e2c486", 0.5), 0.126, 0.0155, 0.0013)]
for i in range(9):
    a, r = (0, 0.012) if i == 0 else (i * math.tau / 8 + 0.25 * math.sin(i * 5), 0.082 + 0.012 * math.sin(i * 7))
    x, y = r * math.cos(a), r * math.sin(a)
    top += [lathe("salami", mat("Salami", "#93402f", 0.45), [(0, 0.0182), (0.014, 0.0182), (0.0195, 0.0205), (0.021, 0.015)], (x, y, 0), 14)]
for i in range(6):
    a, r = i * 2.4 + 0.7, 0.045 + 0.014 * i
    leaf = ball("basil", mat("Basil", "#56693f", 0.6), size=(0.013, 0.0075, 0.0016), detail=8)
    top.append(turned(leaf, (0.15, -0.1, i * 1.9), (r * math.cos(a), r * math.sin(a), 0.0195)))
join("Pizza", dough, *top)
cyl("Shade", mat("Shade", "#14171a", 0.9, 0, 0.28), r=0.16, h=0.001, round=0, sides=48)
K = 0.9
join("Counter", box("top", concrete, (0, 0, K - 0.02), (2.2, 0.62, 0.04), round=0.004), box("front", white, (0, 0.02, K / 2), (2.1, 0.52, K - 0.08), round=0.006), box("kick", steel, (0, 0.04, 0.05), (2.06, 0.46, 0.1), round=0))

# ---- archery ---- rings at the three scoring distances, on a straw butt and a steel mast
face = [("rim", canvas, 0.64, 0.1, 0.05), ("outer", white, 0.594, 0.004, -0.002), ("line", ink, 0.39, 0.004, -0.003), ("inner", slate, 0.383, 0.004, -0.004), ("middle", TEAM, 0.185, 0.004, -0.007)]
parts = [cyl(n, m, (0, y, 0), r, h, rot=(math.pi / 2, 0, 0), round=0, sides=48) for n, m, r, h, y in face]
parts += [cyl("mast", steel, (0, 0.14, -1.4), 0.032, 3, round=0.004, sides=24), box("arm", steel, (0, 0.12, 0), (0.5, 0.04, 0.06), round=0.005, steps=2)]
join("Target", *parts)
B = 0.62  # half the bow's height
limb = [(-0.012, 0.15), (-0.021, 0.2), (-0.024, 0.26), (-0.018, 0.33), (0.0, 0.4), (0.028, 0.47), (0.058, 0.53), (0.075, 0.57), (0.078, 0.595), (0.07, B)]
bow = [ribbon("riser", TEAM, [(0.0, -0.17), (-0.02, -0.12), (-0.012, -0.06), (0.002, 0), (-0.012, 0.06), (-0.02, 0.12), (0.0, 0.17)], [0.022, 0.032, 0.03, 0.026, 0.03, 0.032, 0.022], 0.026, round=0.006), cyl("grip", mat("LeatherGrip", "#3b3430"), (0, 0.002, 0), 0.0165, 0.1, round=0.006, sides=22)]
for s in (-1, 1):
    bow.append(ribbon("limb", oak, [(y + 0.015, s * z) for y, z in limb], [0.018, 0.016, 0.014, 0.013, 0.012, 0.011, 0.01, 0.009, 0.009, 0.007], 0.03, round=0.002))
bow += [cyl("string", mat("String", "#ece9e0", 0.7), (0, 0.0855, 0), 0.0016, 2 * 0.57, round=0, sides=8), box("rest", steel, (0.016, -0.002, 0.066), (0.02, 0.012, 0.004), round=0.001, steps=1)]
join("Bow", *bow)
# The tip is at the origin and the shaft trails behind, towards the archer.
arrow = [cyl("shaft", carbon, (0, -0.37, 0), 0.0036, 0.68, rot=(math.pi / 2, 0, 0), round=0, sides=12), cyl("tip", bare, (0, -0.016, 0), 0.0045, 0.036, r2=0.0004, rot=(-math.pi / 2, 0, 0), round=0, sides=14), cyl("nock", white, (0, -0.715, 0), 0.0045, 0.02, rot=(math.pi / 2, 0, 0), round=0.001, sides=12)]
for i in range(3):
    vane = slab("vane", TEAM if i == 0 else white, [(-0.69, 0), (-0.685, 0.016), (-0.665, 0.017), (-0.61, 0)], 0.0012, round=0)
    for v in vane.data.vertices:
        v.co = (v.co.z - 0.0006, v.co.x, v.co.y + 0.003)
    vane.data.flip_normals()
    vane.rotation_euler = (0, i * math.tau / 3, 0)
    arrow.append(bake(vane))
join("Arrow", *arrow)
join("Sight", tube("light", mat("Glow", "#ffffff", 0.5), [(x, 0, z) for x, z in circle(0.13, 40)], 0.012, closed=True), tube("dark", ink, [(x, -0.004, z) for x, z in circle(0.148, 40)], 0.007, closed=True), ball("dot", ink, size=0.014, detail=14))

# ---- curling ---- the rings match the three scores
ice = mat("Ice", "#e4ebee", 0.22)
sheet_ = [box("ice", ice, (0, 0, 0.01), (4.4, 8.6, 0.02), round=0)] + [box("line", mat("Painted", "#8c989f", 0.3), (0, y, 0.0204), (4.4, w, 0.0008), round=0) for y, w in ((-1.5, 0.07), (-0.35, 0.02))]
sheet_ += [box("centre", mat("Painted", ""), (0, 0, 0.0203), (0.015, 8.6, 0.0006), round=0)] + [box("board", oak, (s * 2.23, 0, 0.07), (0.06, 8.6, 0.14), round=0.008) for s in (-1, 1)] + [box("cap", rubber, (s * 2.23, 0, 0.144), (0.066, 8.6, 0.012), round=0.003, steps=1) for s in (-1, 1)]
join("Rink", *sheet_)
join("House", *[cyl("ring", mat(n, c, 0.3), (0, 0, z), r, 0.001, round=0, sides=64) for n, c, r, z in (("RingOuter", "#7d93a1", 0.84, 0.022), ("RingWhite", "#eef2f3", 0.507, 0.0228), ("Team", "", 0.234, 0.0236))], cyl("pin", white, (0, 0, 0.0244), 0.05, 0.001, round=0, sides=32))
granite = mat("Granite", "#70767a", 0.25)
S = [(0, 0), (0.075, 0), (0.12, 0.012), (0.147, 0.035), (0.15, 0.048)]
join("Stone", lathe("low", granite, S, sides=56), lathe("band", mat("StoneBand", "#9a9fa2", 0.9), [(0.15, 0.048), (0.1515, 0.05), (0.1515, 0.076), (0.15, 0.078)], sides=56), lathe("high", granite, [(0.15, 0.078), (0.146, 0.092), (0.118, 0.115), (0.07, 0.124), (0, 0.125)], sides=56),
     lathe("cap", TEAM, [(0.064, 0.122), (0.064, 0.13), (0.058, 0.135), (0, 0.137)], sides=40), tube("handle", TEAM, [(0, 0.045, 0.13), (0, 0.045, 0.165), (0, 0.035, 0.185), (0, 0.01, 0.192), (0, -0.05, 0.194), (0, -0.095, 0.192)], 0.0125))
cyl("Mark", TEAM, r=0.028, h=0.002, round=0, sides=28)

# ---- goose defense ---- a Canada goose, 0.77 m tall, and the lunch it wants
brown, pale, black, cheek = mat("Feather", "#7b6a5a", 0.85), mat("FeatherPale", "#cfc6b8", 0.9), mat("FeatherBlack", "#1b1c1e", 0.6), mat("FeatherWhite", "#f1efe9", 0.8)
body = hull("body", brown, [(-0.34, 0), (-0.32, 0.03), (-0.2, 0.11), (-0.02, 0.165), (0.14, 0.16), (0.25, 0.11), (0.3, 0.05), (0.31, 0)], (1, 0.92, 1.0), 26)
chest = hull("chest", pale, [(-0.1, 0), (0, 0.11), (0.14, 0.15), (0.25, 0.115), (0.31, 0.055), (0.325, 0)], (1, 0.9, 0.98), 22)
rump = hull("rump", cheek, [(-0.3, 0), (-0.27, 0.05), (-0.18, 0.1), (-0.06, 0.12), (0, 0)], (1, 0.9, 0.95), 18)
turn = -math.pi / 2  # from nose at +x to nose at -y
goose = [turned(body, (0, -0.14, turn), (0, 0, 0.33)), turned(chest, (0, -0.14, turn), (0, -0.01, 0.315)), turned(rump, (0, -0.14, turn), (0, 0, 0.295))]
for i in range(-2, 3):
    goose.append(turned(slab("tail", black, [(-0.022, 0), (-0.03, 0.15), (0, 0.17), (0.03, 0.15), (0.022, 0)], 0.008, round=0.002), (-0.1, 0, -i * 0.2), (i * 0.018, 0.27, 0.29 - abs(i) * 0.004)))
spline = [(0, -0.2, 0.37), (0, -0.275, 0.44), (0, -0.305, 0.52), (0, -0.295, 0.6), (0, -0.285, 0.655), (0, -0.305, 0.7)]
radii = [0.085, 0.062, 0.043, 0.036, 0.035, 0.038]
bm = bmesh.new()
rings = []
for i, (p, r) in enumerate(zip(spline, radii)):
    t = (Vector(spline[min(i + 1, 5)]) - Vector(spline[max(i - 1, 0)])).normalized()
    u, w = Vector((1, 0, 0)), t.cross(Vector((1, 0, 0)))
    rings.append([bm.verts.new(Vector(p) + (u * math.cos(a) + w * math.sin(a)) * r) for a in [k * math.tau / 16 for k in range(16)]])
for a, b in zip(rings, rings[1:]):
    for k in range(16):
        bm.faces.new((a[k], a[(k + 1) % 16], b[(k + 1) % 16], b[k]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("neck")
bm.to_mesh(me); bm.free()
neck = bpy.data.objects.new("neck", me)
bpy.context.collection.objects.link(neck)
_finish(neck, "neck", black)
s2 = neck.modifiers.new("s", "SUBSURF"); s2.levels = s2.render_levels = 1
_apply(neck)
HD = Vector((0, -0.325, 0.725))
goose += [neck, turned(hull("skull", black, [(-0.06, 0), (-0.045, 0.03), (0, 0.045), (0.04, 0.036), (0.07, 0.018), (0.075, 0)], (1, 0.85, 1), 24), (0, 0.12, turn), HD),
          turned(hull("bill", mat("Bill", "#26282a", 0.4), [(-0.02, 0), (-0.015, 0.02), (0.02, 0.0165), (0.05, 0.0125), (0.062, 0.006), (0.064, 0)], (1, 1, 0.72), 18), (0, 0.2, turn), HD + Vector((0, -0.07, -0.012)))]
goose += [turned(ball("cheek", cheek, size=(0.012, 0.024, 0.032), detail=18), (0.35, 0, s * 0.12), HD + Vector((s * 0.0315, 0.008, -0.012))) for s in (-1, 1)] + [ball("chin", cheek, HD + Vector((0, 0.006, -0.036)), (0.03, 0.024, 0.012), detail=16)]
goose += [ball("eye", ink, HD + Vector((s * 0.033, -0.022, 0.012)), 0.0065, detail=12) for s in (-1, 1)]
legs = mat("Shank", "#33322f", 0.6)
goose += [cyl("leg", legs, (s * 0.075, 0.0, 0.11), 0.013, 0.2, round=0, sides=12) for s in (-1, 1)]
goose += [slab("web", legs, [(0, 0.03), (0.02, 0.0), (0.05, -0.085), (0.02, -0.078), (0, -0.1), (-0.02, -0.078), (-0.05, -0.085), (-0.02, 0.0)], 0.008, (s * 0.075, 0, 0), round=0.003) for s in (-1, 1)]
join("Goose", *goose)
for s, name in ((1, "WingL"), (-1, "WingR")):
    parts = [turned(ball("arm", brown, size=(0.17, 0.085, 0.022), detail=22), (0, 0, s * 0.1), (s * 0.14, 0.0, 0)),
             turned(ball("covert", pale, size=(0.14, 0.05, 0.012), detail=20), (0, 0, s * 0.1), (s * 0.13, 0.055, -0.004))]
    for i in range(11):  # flight feathers, swept further back towards the body
        t = i / 10
        long = 0.17 + 0.09 * math.sin(t * 2.4)
        f = slab("feather", black if t > 0.45 else mat("FeatherDark", "#4d433a", 0.85), [(-0.016, 0), (-0.02, long * 0.7), (0, long), (0.02, long * 0.7), (0.016, 0)], 0.003, round=0)
        parts.append(turned(f, (0.0, 0.0, -s * (0.08 + 1.15 * t ** 2)), (s * (0.03 + 0.27 * t), 0.02 - 0.02 * t, -0.004 + 0.0012 * i)))
    join(name, *parts)
L = 1.6  # from the hand to the foot of the bristles
broom = [cyl("pole", oak, (0, 0, 0.52), 0.0125, 1.94, round=0.004, sides=20), cyl("cap", rubber, (0, 0, -0.45), 0.0145, 0.03, round=0.005, sides=20), box("block", TEAM, (0, 0, L - 0.11), (0.36, 0.06, 0.045), round=0.01)]
for i in range(16):
    for j in range(3):
        x, y = (i - 7.5) * 0.022, (j - 1) * 0.018
        broom.append(cyl("tuft", mat(f"Bristle{(i + j) % 2}", ("#3b342c", "#4d4439")[(i + j) % 2], 0.95), (x * 1.06, y * 1.3, L - 0.045), 0.0085, 0.09, r2=0.0125, round=0, sides=5))
join("Broom", *broom)
bread, crust = mat("Bread", "#e6d6b4", 0.95), mat("Crust", "#a8794a", 0.9)
half = [(-0.075, -0.045), (0.075, -0.045), (0.0, 0.05)]
lunch = [lathe("plate", mat("Plate", "#f6f5f1", 0.2), [(0, 0.004), (0.085, 0.004), (0.095, 0.008), (0.145, 0.019), (0.147, 0.0165), (0.09, 0), (0, 0)], sides=48)]
for k, (x, y, r) in enumerate(((-0.02, 0.028, 0.15), (0.022, -0.045, 0.15 + math.pi))):
    for z, m, grow, h in ((0.006, bread, 1, 0.014), (0.02, mat("Lettuce", "#74875a", 0.7), 1.1, 0.004), (0.024, mat("Ham", "#c98f80", 0.6), 1.03, 0.006), (0.03, mat("Cheddar", "#dcb868", 0.5), 1.05, 0.004), (0.034, bread, 1, 0.014)):
        lunch.append(turned(slab("slice", m, [(a * grow, b * grow) for a, b in half], h, round=0.002 if m is bread else 0), (0, 0, r), (x, y, z)))
        if m is bread:
            lunch.append(box("crust", crust, (x + 0.0455 * math.sin(r), y - 0.0455 * math.cos(r), z + h / 2), (0.148, 0.004, h), (0, 0, r), round=0.0015, steps=1))
join("Lunch", *lunch)
join("Cloth", box("cloth", canvas, (0, 0, 0.004), (2.7, 0.46, 0.008), round=0.003, steps=1), *[box("hem", mat("FabricHem", "#8f989e"), (0, s * 0.19, 0.0084), (2.7, 0.012, 0.0006), round=0) for s in (-1, 1)])

# ---- dorm cleanup ---- three open bins, 0.55 m tall, each made of what goes in it
def shell_(name, m, r, h, wall, sides=4, turn=0):
    o = lathe(name, m, [(0, 0), (r * 0.9, 0), (r, h), (r - wall, h), (r * 0.9 - wall, wall), (0, wall)], sides=sides)
    return turned(o, (0, 0, turn))
hamper = [shell_("bag", canvas, 0.24, 0.53, 0.01, 48), tube("rim", oak, [(*p, 0.535) for p in circle(0.237, 48)], 0.013, closed=True), tube("base", oak, [(*p, 0.02) for p in circle(0.218, 48)], 0.013, closed=True)]
hamper += [cyl("pole", oak, (0.232 * math.cos(a), 0.232 * math.sin(a), 0.275), 0.011, 0.53, round=0, sides=12) for a in [math.pi / 4 + i * math.pi / 2 for i in range(4)]]
join("Hamper", *hamper)
crate = [box("floor", oak, (0, 0, 0.05), (0.46, 0.36, 0.016), round=0)]
for k in range(5):
    z = 0.075 + k * 0.108
    m = mat(f"Oak{k % 3}", ("#cbb08a", "#c4a87f", "#d0b792")[k % 3])
    crate += [box("slat", m, (0, s * 0.18, z), (0.48, 0.014, 0.088), round=0.003, steps=1) for s in (-1, 1)] + [box("slat", m, (s * 0.233, 0, z), (0.014, 0.35, 0.088), round=0.003, steps=1) for s in (-1, 1)]
crate += [box("corner", dark_oak, (x * 0.213, y * 0.16, 0.28), (0.028, 0.028, 0.52), round=0.003, steps=1) for x in (-1, 1) for y in (-1, 1)]
join("Crate", *crate)
join("Bin", shell_("bin", steel, 0.225, 0.54, 0.008, 48), tube("rim", bare, [(*p, 0.542) for p in circle(0.222, 48)], 0.008, closed=True), *[tube("hoop", steel, [(*p, z) for p in circle(r, 48)], 0.005, closed=True) for z, r in ((0.12, 0.208), (0.42, 0.221))])
slab("Ring", TEAM, circle(0.31, 48), 0.006, round=0)
# A T-shirt held up by the collar: the grip is at the origin and the cloth hangs below.
cloth = mat("FabricTee", "#b9c0c4")
def tee(u, v, back):  # u -1..1 across, v 0..1 down
    x = u * (0.145 + 0.012 * v)
    fold = (0.012 * math.sin(x * 40 + v * 2) + 0.005 * math.sin(x * 85 + v * 5)) * (0.25 + v)
    return (x, fold + back * 0.03 * (1 - u * u) ** 0.5, -0.42 * v - 0.06 * abs(u) ** 1.5 * (1 - v) + 0.012)
def sleeve(a, t, s):  # round the arm, and along it from the shoulder
    wide = 0.062 - 0.006 * t
    return (s * (0.125 + 0.085 * t + wide * 0.75 * math.cos(a)), (0.03 - 0.004 * t) * math.sin(a), -0.075 - 0.125 * t + wide * 0.75 * math.cos(a) * 0.75)
join("Tee", *[sheet("side", cloth, [[tee(-1 + 2 * i / 22, j / 12, k) for i in range(23)] for j in range(13)]) for k in (-1, 1)],
     *[sheet("sleeve", cloth, [[sleeve(i * math.tau / 20, j / 4, s) for i in range(21)] for j in range(5)]) for s in (-1, 1)],
     tube("collar", mat("FabricCollar", "#8f989e"), [(0.062 * math.cos(a), 0.03 * math.sin(a), 0.006 - 0.014 * math.cos(a) ** 2) for a in [i * math.tau / 28 for i in range(28)]], 0.006, closed=True))
join("Bottle", lathe("glass", glass, [(0, -0.1), (0.028, -0.1), (0.034, -0.094), (0.035, -0.085), (0.035, 0.03), (0.032, 0.055), (0.018, 0.085), (0.0135, 0.1), (0.013, 0.145), (0.015, 0.147), (0.015, 0.153), (0.013, 0.155), (0, 0.155)], sides=24), cyl("label", paper, (0, 0, -0.03), 0.0358, 0.07, round=0, sides=24),
     cyl("stripe", slate, (0, 0, -0.03), 0.0362, 0.014, round=0, sides=24), cyl("lid", steel, (0, 0, 0.158), 0.0155, 0.012, round=0.002, sides=24))

# ---- paper plane ---- a folded dart, nose at +y, with one coloured fold
fold = TEAM
nose, n = 0.2, 0.0016
wings = [sheet("wing", paper, [[(s * 0.007, nose, 0), (s * 0.007, -0.16, 0.0)], [(s * 0.01, nose - 0.01, 0.0008), (s * 0.135, -0.16, 0.03)]]) for s in (-1, 1)]
flaps = [sheet("flap", fold, [[(s * 0.0075, nose - 0.02, n), (s * 0.0075, -0.16, n)], [(s * 0.011, nose - 0.03, n + 0.0008), (s * 0.055, -0.16, 0.0115 + n)]]) for s in (-1, 1)]
keel = [sheet("keel", TEAM, [[(s * 0.007, nose, 0), (s * 0.007, -0.16, 0)], [(0, nose - 0.02, -0.006), (0, -0.16, -0.05)]]) for s in (-1, 1)]
join("Dart", *wings, *flaps, *keel)
join("Hoop", tube("ring", TEAM, [(x, 0, z) for x, z in circle(0.327, 56)], 0.018, closed=True), cyl("pole", steel, (0, 0, -1.84), 0.012, 3, round=0, sides=12), cyl("joint", steel, (0, 0, -0.345), 0.02, 0.05, round=0.005, sides=16))
join("Post", cyl("post", white, (0, 0, 0), 0.06, 2, round=0, sides=20), cyl("cap", steel, (0, 0, 1.02), 0.07, 0.05, round=0.008, sides=20))
for o in bpy.data.objects:  # thins out the round things
    if o.type == "MESH" and o.name not in ("Pier", "Tee", "Broom", "Lunch", "Crate", "Target", "Bottle", "House") and len(o.data.polygons) > 450:
        o.modifiers.new("d", "DECIMATE").ratio = 0.5
        _apply(o)
export()
