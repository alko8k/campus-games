"""Scenery shared by every game: mountains, a fir tree, a cloud, a rock, and a deck."""
from kit import *
from kit import _finish
from mathutils import noise

far, near, snow = mat("Far", "#75869a", 0.95), mat("Near", "#5f8a5c", 0.95), mat("Snow", "#ffffff", 0.9)
trunk, rock = mat("Trunk", "#6a4a34", 0.9), mat("Rock", "#7f8288", 0.9)


def range_(name, material, radius, tall, seed, snowline, start, sweep):
    """A curved wall of peaks around the bay, with snow on top."""
    steps, rows = 220, 17
    bm = bmesh.new()
    grid = []
    for i in range(steps + 1):
        a = start + sweep * i / steps
        peak = tall * (0.40 + 0.75 * abs(noise.noise((i * 0.055, seed, 0))) + 0.28 * abs(noise.noise((i * 0.17, seed, 3)))) * min(1, 0.25 + 3 * min(i, steps - i) / steps)
        line = []
        # ridged noise gives sharp crests and gullies
        for j in range(rows + 1):
            t = j / rows
            out = radius - t * tall * 1.1 + 2.2 * noise.noise((i * 0.12, j * 0.35, seed)) * (1 - t * 0.5) * tall / 16
            line.append(bm.verts.new((out * math.sin(a), out * math.cos(a), peak * t ** 0.85 + sum(0.6 ** k * (0.5 - abs(noise.noise((i * 0.09 * 2 ** k, j * 0.22 * 2 ** k, seed + 9)))) for k in range(3)) * min(1, 3 * t) * (1 - 0.6 * t) * tall / 5)))
        grid.append(line)
    for a, b in zip(grid, grid[1:]):
        for j in range(rows):
            bm.faces.new((a[j], a[j + 1], b[j + 1]))
            bm.faces.new((a[j], b[j + 1], b[j]))
    # split the faces exactly along the snowline, or its edge would be a row of teeth
    above = lambda v: v.co.z - snowline - 5 * noise.noise((v.co.x * 0.09, v.co.y * 0.09, v.co.z * 0.2))
    height = {v: above(v) for v in bm.verts}
    line = []
    for e in list(bm.edges):
        p, q = (height[v] for v in e.verts)
        if p * q < 0:
            v = bmesh.utils.edge_split(e, e.verts[0], p / (p - q))[1]
            height[v] = 0
            line.append(v)
    bmesh.ops.connect_verts(bm, verts=line)
    for f in bm.faces:
        f.material_index = int(sum(height[v] for v in f.verts) > 0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    middle = bm.faces[len(bm.faces) // 2]
    if middle.normal.dot(-middle.calc_center_median()) < 0:  # they must face the player to catch the light
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(material)
    me.materials.append(snow)
    return o


range_("FarPeaks", far, 150, 27, 2, 15, -1.75, 3.5)
range_("NearPeaks", near, 95, 9.5, 6, 99, -1.8, 3.6)

# A fir is a dark core with whorls of drooping boughs, each a flat eight-sided dart.
greens = [mat("Fir0", "#2f6b45", 0.85), mat("Fir1", "#3f7f4c", 0.85)]
parts = [cyl("trunk", trunk, (0, 0, 0.35), 0.13, 0.9, 0.1, sides=10), cyl("core", greens[0], (0, 0, 1.95), 0.5, 2.9, 0.01, sides=9, round=0)]
for i in range(15):
    t = i / 14
    z, r, n = 0.62 + 2.75 * t ** 0.95, 1.08 * (1 - t) + 0.1, round(15 - 9 * t)
    bm = bmesh.new()
    for k in range(n):
        a, out, w = math.tau * (k + 0.5 * (i % 2)) / n + random.uniform(-0.12, 0.12), r * random.uniform(0.84, 1.1), 1.55 * r / n + 0.035
        sag = 0.2 + 0.24 * out
        shape = [(0.03, 0, 0.12), (out * 0.62, w, -sag * 0.55), (out * 0.62, 0, 0.09 - sag * 0.4), (out * 0.62, -w, -sag * 0.55), (out * 0.62, 0, -0.05 - sag * 0.5), (out, 0, -sag)]
        v = [bm.verts.new((x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z + h + 0.1)) for x, y, h in shape]
        for p in range(4):
            q = 1 + (p + 1) % 4
            bm.faces.new((v[0], v[q], v[p + 1]))
            bm.faces.new((v[5], v[p + 1], v[q]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("whorl")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("whorl", me)
    bpy.context.collection.objects.link(o)
    parts.append(_finish(o, "whorl", greens[i % 2]))
join("Fir", *parts)

# A lumpy islet with a stony shore, for a fir to stand on.
turf, shore = mat("Grass", "#5f8f4a", 0.95), ball("shore", rock, (0, 0, -0.22), (2.02, 1.82, 0.5), detail=26)
isle = ball("isle", turf, (0, 0, 0), (1.9, 1.7, 0.75), detail=30)
for o in (shore, isle):
    for v in o.data.vertices:
        v.co *= 1 + 0.16 * noise.noise(v.co * 1.6)
join("Isle", isle, shore)

cloud = mat("Cloud", "#ffffff", 1.0)
join("Cloud", *[ball("puff", cloud, (x, y, z), (r, r * 0.8, r * 0.72), detail=16) for x, y, z, r in [(0, 0, 0, 1.3), (1.4, 0.1, -0.15, 0.95), (-1.35, 0.1, -0.2, 0.9), (0.6, -0.1, 0.55, 0.9), (-0.6, 0.1, 0.4, 0.75), (2.3, 0, -0.35, 0.5), (-2.2, 0, -0.4, 0.45)]])

stone = ball("Rock", rock, (0, 0, 0.18), (0.6, 0.45, 0.4), detail=14)
for v in stone.data.vertices:
    v.co *= 1 + 0.28 * noise.noise(v.co * 3.1)
stone.data.shade_flat()

# A 12 x 9 m deck, top at height zero, centred on the origin.
planks = [mat("Plank0", "#d3a878", 0.7), mat("Plank1", "#c99c6b", 0.7), mat("Plank2", "#dab488", 0.7)]
boards = [box("plank", random.choice(planks), (0, -4.5 + 0.15 + i * 0.3, -0.06), (12, 0.28, 0.12), round=0.014, steps=2) for i in range(30)]
boards.append(box("beam", trunk, (0, -4.52, -0.26), (12, 0.14, 0.3), round=0.02))
for x in range(-5, 6, 2):
    boards.append(cyl("post", trunk, (x, -4.3, -1.0), 0.13, 1.8, sides=14))
join("Deck", *boards)
export()
