"""Goose chase: the angry goose, coffee, puddle, textbook, lamp post, bench and a 10 m campus path tile."""
from kit import *

brown, dbrown, cream = mat("Brown", "#8b6446", 0.75), mat("DarkBrown", "#5a3f2e", 0.75), mat("Cream", "#e8dcc4", 0.8)
black, white, orange = mat("Black", "#17171c", 0.45), mat("White", WHITE, 0.5), mat("Orange", "#f0892b", 0.5)
ink, mouth, tongue = mat("Ink", "#0a0a0d", 0.3), mat("Mouth", "#7c2430", 0.6), mat("Tongue", "#e8707a", 0.5)


def loft(name, material, path, radii, sides=18):
    """A tapering round tube along a path in the y-z plane."""
    bm = bmesh.new()
    rings = []
    for i, (p, r) in enumerate(zip(path, radii)):
        t = (Vector(path[min(i + 1, len(path) - 1)]) - Vector(path[max(i - 1, 0)])).normalized()
        u = Vector((1, 0, 0))
        v = t.cross(u)
        rings.append([bm.verts.new(Vector(p) + (u * math.cos(a) + v * math.sin(a)) * r) for a in [k * math.tau / sides for k in range(sides)]])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(material)
    me.shade_smooth()
    return o


def taper(o, fn):
    for v in o.data.vertices:
        fn(v.co)
    return o


# ---- goose ---- about 1.3 m of fury
body = [ball("belly", brown, (0, 0.04, 0.55), (0.34, 0.43, 0.31), detail=28),
        ball("chest", cream, (0, -0.17, 0.51), (0.25, 0.25, 0.25), detail=22),
        ball("rump", white, (0, 0.34, 0.54), (0.19, 0.19, 0.17), detail=16)]
for x, z, tilt in ((0, 0.69, 0.55), (-0.09, 0.65, 0.4), (0.09, 0.65, 0.4)):
    body.append(ball("tail", black, (x, 0.50, z), (0.07, 0.2, 0.035), rot=(tilt, 0, -x * 3), detail=14))
for s in (-1, 1):
    x = s * 0.15
    body.append(cyl("leg", orange, (x, 0, 0.17), 0.033, 0.3, sides=10))
    web = [(0, 0.06), (0.05, 0.02), (0.14, -0.17), (0.07, -0.14), (0.0, -0.21), (-0.07, -0.14), (-0.14, -0.17), (-0.05, 0.02)]
    body.append(slab("web", orange, web, 0.035, (x, 0, 0), round=0.012))
    for tx in (-0.13, 0, 0.13):
        body.append(tube("toe", orange, [(x, 0.01, 0.04), (x + tx, -0.17 - (0.035 if tx == 0 else 0), 0.035)], 0.022))
gbody = join("Body", *body, at=(0, 0, 0.55))

H = Vector((0, -0.40, 1.19))
neck = [(0, -0.20, 0.60), (0, -0.33, 0.72), (0, -0.37, 0.85), (0, -0.32, 0.98), (0, -0.30, 1.09), (0, -0.36, 1.18)]
head = [loft("neck", black, neck, [0.15, 0.105, 0.082, 0.078, 0.085, 0.11]),
        ball("skull", black, H, (0.165, 0.18, 0.155), detail=28)]
# chin strap: a white band under the chin that rises up both cheeks
for s in (-1, 1):
    head.append(ball("strap", white, H + Vector((s * 0.12, 0.015, -0.045)), (0.062, 0.095, 0.09), rot=(0.35, s * -0.45, 0), detail=18))
head.append(ball("chin", white, H + Vector((0, -0.035, -0.115)), (0.125, 0.11, 0.055), detail=18))
for s in (-1, 1):
    head += [ball("eye", white, H + Vector((s * 0.075, -0.150, 0.035)), (0.056, 0.034, 0.056), detail=16),
             ball("pupil", ink, H + Vector((s * 0.062, -0.182, 0.028)), (0.025, 0.016, 0.027), detail=12),
             ball("glint", white, H + Vector((s * 0.054, -0.198, 0.04)), 0.007, detail=8),
             # thick eyebrows, low in the middle
             tube("brow", orange, [H + Vector((s * 0.015, -0.185, 0.07)), H + Vector((s * 0.075, -0.180, 0.107)), H + Vector((s * 0.145, -0.125, 0.135))], 0.022)]


def beak(name, m, at, size, open_, up):
    o = ball(name, m, (0, 0, 0), size, detail=20)
    def point(co):
        t = max(0, -co.y / size[1])
        co.x *= 1 - 0.55 * t
        co.z *= (1 - 0.6 * t) * (1 if co.z * up > 0 else 0.35)
    taper(o, point)
    o.rotation_euler = (open_, 0, 0)
    o.location = at
    return bake(o)


head += [beak("upper", orange, H + Vector((0, -0.25, -0.015)), (0.09, 0.16, 0.075), -0.12, 1),
         beak("lower", orange, H + Vector((0, -0.215, -0.09)), (0.072, 0.125, 0.052), 0.42, -1),
         ball("gape", mouth, H + Vector((0, -0.17, -0.052)), (0.066, 0.05, 0.045), detail=12),
         ball("tongue", tongue, H + Vector((0, -0.24, -0.09)), (0.03, 0.08, 0.014), rot=(0.4, 0, 0), detail=10)]
for s in (-1, 1):
    head.append(ball("nostril", ink, H + Vector((s * 0.028, -0.3, 0.018)), (0.01, 0.022, 0.006), detail=8))
ghead = join("Head", *head, at=(0, -0.22, 0.62))

wings = []
for s, name in ((1, "WingL"), (-1, "WingR")):
    x = s * 0.33
    w = [ball("cover", dbrown, (x, 0.04, 0.60), (0.075, 0.30, 0.19), rot=(-0.12, 0, 0), detail=20),
         ball("shoulder", brown, (x + s * 0.03, -0.07, 0.65), (0.07, 0.17, 0.13), detail=16)]
    for i, (dy, dz, ln) in enumerate(((0.30, 0.66, 0.22), (0.30, 0.59, 0.24), (0.27, 0.52, 0.21), (0.21, 0.47, 0.18))):
        w.append(ball("feather", black if i < 2 else dbrown, (x + s * 0.02, dy, dz), (0.03, ln, 0.045), rot=(0.22 - i * 0.16, 0, 0), detail=12))
    wings.append(join(name, *w, at=(s * 0.28, -0.08, 0.70)))
group("Goose", gbody, ghead, *wings)

# ---- coffee ----
paper, sleeve, lid = mat("Paper", "#fbf7ee", 0.6), mat("Sleeve", "#b9814f", 0.85), mat("Lid", "#3b2a22", 0.35)
cup = [lathe("cup", paper, [(0, 0), (0.13, 0), (0.14, 0.015), (0.18, 0.44), (0.188, 0.455), (0, 0.455)]),
       lathe("sleeve", sleeve, [(0.146, 0.13), (0.157, 0.135), (0.178, 0.33), (0.172, 0.335)]),
       lathe("lid", lid, [(0.19, 0.445), (0.202, 0.455), (0.202, 0.485), (0.178, 0.49), (0.17, 0.53), (0.155, 0.545), (0.12, 0.545), (0.11, 0.532), (0, 0.532)]),
       ball("sip", ink, (0, -0.135, 0.548), (0.035, 0.018, 0.006), detail=10)]
for s in (-1, 1):  # a bean on the front and back of the sleeve
    cup += [ball("bean", lid, (0, s * 0.167, 0.232), (0.04, 0.015, 0.055), rot=(0, 0.5, 0), detail=14),
            tube("crease", sleeve, [(-0.018, s * 0.184, 0.19), (0.006, s * 0.186, 0.232), (0.018, s * 0.184, 0.274)], 0.005)]
join("Coffee", *cup)

# ---- puddle ----
water, rim, shine = mat("Water", "#2f9fe0", 0.04, 0.25), mat("Rim", "#a9dcf2", 0.15), mat("Shine", "#ffffff", 0.1)


def blob(r, n=56):
    return [(r * (1 + 0.14 * math.sin(3 * a + 1) + 0.09 * math.sin(5 * a)) * math.cos(a),
             r * 0.82 * (1 + 0.14 * math.sin(3 * a + 1) + 0.09 * math.sin(5 * a)) * math.sin(a)) for a in [i * math.tau / n for i in range(n)]]


pud = [slab("rim", rim, blob(0.48), 0.012, round=0.004), slab("water", water, blob(0.43), 0.012, (0, 0, 0.006), round=0.004),
       tube("gleam", shine, [(-0.26 + 0.05 * math.cos(a), 0.04 + 0.16 * math.sin(a), 0.02) for a in [2.0 + i * 0.2 for i in range(9)]], 0.012),
       ball("dot", shine, (0.17, -0.12, 0.018), (0.04, 0.03, 0.006), detail=10)]
for x, y in ((0.55, 0.18), (-0.5, -0.3), (0.34, -0.44)):
    pud.append(ball("drop", water, (x, y, 0.008), (0.06, 0.05, 0.014), detail=10))
join("Puddle", *pud)

# ---- textbook ---- held by its bottom edge, straight up
cover, pages, gold = mat("Cover", "#7b4bb3", 0.45), mat("Pages", "#f3ead3", 0.8), mat("Gold", "#ffd56a", 0.35, 0.4)
book = [box("front", cover, (0, -0.062, 0.30), (0.40, 0.03, 0.54), round=0.012), box("back", cover, (0, 0.062, 0.30), (0.40, 0.03, 0.54), round=0.012),
        box("spine", cover, (-0.19, 0, 0.30), (0.045, 0.15, 0.54), round=0.02), box("pages", pages, (0.008, 0, 0.30), (0.37, 0.10, 0.505), round=0.006)]
for s in (-1, 1):
    book += [box("label", white, (0.015, s * 0.079, 0.40), (0.25, 0.008, 0.13), round=0.004),
             box("line", ink, (0.015, s * 0.084, 0.42), (0.18, 0.004, 0.022), round=0), box("line", ink, (0.015, s * 0.084, 0.38), (0.13, 0.004, 0.018), round=0),
             box("band", gold, (0.012, s * 0.079, 0.13), (0.37, 0.006, 0.035), round=0.002), box("band", gold, (0.012, s * 0.079, 0.08), (0.37, 0.006, 0.014), round=0)]
join("Book", *book)

# ---- lamp post ----
iron, glow = mat("Iron", "#2b3f58", 0.4, 0.5), mat("Glow", "#ffe9a8", 0.2)
lamp = [cyl("base", iron, (0, 0, 0.12), 0.17, 0.24, 0.12, sides=14), cyl("pole", iron, (0, 0, 1.6), 0.065, 2.9, 0.05, sides=12),
        cyl("collar", iron, (0, 0, 2.98), 0.1, 0.1, sides=14), cyl("lantern", glow, (0, 0, 3.2), 0.13, 0.34, 0.2, sides=8),
        cyl("cap", iron, (0, 0, 3.45), 0.27, 0.18, 0.06, sides=8), ball("knob", iron, (0, 0, 3.58), 0.055, detail=10)]
join("Lamp", *lamp)

# ---- bench ---- faces -Y like everything else
wood = mat("Wood", "#b97f4a", 0.65)
bench = [box("seat", wood, (0, y, 0.45), (1.6, 0.13, 0.055), round=0.015, steps=2) for y in (-0.16, 0, 0.16)]
bench += [box("back", wood, (0, 0.27 + i * 0.025, 0.66 + i * 0.17), (1.6, 0.05, 0.13), rot=(-0.14, 0, 0), round=0.015, steps=2) for i in range(2)]
for x in (-0.68, 0.68):
    bench += [box("leg", iron, (x, -0.18, 0.22), (0.07, 0.07, 0.44)), box("leg", iron, (x, 0.24, 0.45), (0.07, 0.07, 0.9)), box("arm", iron, (x, 0.02, 0.64), (0.09, 0.5, 0.05)), box("post", iron, (x, -0.18, 0.54), (0.06, 0.06, 0.18))]
join("Bench", *bench)

# ---- path tile ---- 10 m long (along Y), 5 m wide, top of the paving at height zero
slabs = [mat("Slab0", "#d9c9ab", 0.85), mat("Slab1", "#cdbb9b", 0.85), mat("Slab2", "#e2d5bb", 0.85)]
kerb, grass, grout = mat("Kerb", "#eef0ee", 0.7), mat("Grass", "#5f9e5a", 0.95), mat("Grout", "#94876f", 0.95)
tile = [box("bed", grout, (0, 0, -0.07), (3.0, 10, 0.1), round=0)]
for row in range(10):
    y = -4.5 + row
    cuts = [-1.5, -0.5, 0.5, 1.5] if row % 2 else [-1.5, -0.9, 0.2, 0.9, 1.5]
    for a, b in zip(cuts, cuts[1:]):
        tile.append(box("slab", random.choice(slabs), ((a + b) / 2, y, -0.04), (b - a - 0.03, 0.97, 0.08), round=0.015, steps=1))
for s in (-1, 1):
    tile += [box("kerb", kerb, (s * 1.58, -4.5 + i, -0.02), (0.15, 0.98, 0.14), round=0.03, steps=2) for i in range(10)]
    tile.append(box("lawn", grass, (s * 2.075, 0, -0.06), (0.85, 10, 0.1), round=0))
    for i in range(22):
        x, y = s * random.uniform(1.75, 2.45), random.uniform(-4.9, 4.9)
        for k in (-1, 0, 1):
            tile.append(cyl("blade", grass, (x + k * 0.035, y, 0.05), 0.028, 0.13 - abs(k) * 0.03, 0.002, rot=(0, k * 0.45, 0), round=0, sides=4))
        if i % 3 == 0:
            tile.append(ball("flower", white if i % 2 else gold, (x + 0.09, y + 0.12, 0.045), 0.035, detail=8))
join("Tile", *tile)
export()
