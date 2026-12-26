"""Scenery shared by every game: mountains, a fir tree, a cloud, a rock, and a deck."""
from kit import *
from mathutils import noise

far, near, snow = mat("Far", "#a9c6de", 0.95), mat("Near", "#86b58f", 0.95), mat("Snow", "#f4f8fb", 0.9)
trunk, rock = mat("Trunk", "#6a4a34", 0.9), mat("Rock", "#8b939c", 0.9)


def range_(name, material, radius, tall, seed, snowline, start, sweep):
    """A curved wall of peaks around the bay, with snow on top."""
    steps, rows = 200, 12
    bm = bmesh.new()
    grid = []
    for i in range(steps + 1):
        a = start + sweep * i / steps
        peak = tall * (0.40 + 0.75 * abs(noise.noise((i * 0.055, seed, 0))) + 0.28 * abs(noise.noise((i * 0.17, seed, 3)))) * min(1, 0.25 + 3 * min(i, steps - i) / steps)
        line = []
        for j in range(rows + 1):
            t = j / rows
            out = radius - t * tall * 1.1 + 2.2 * noise.noise((i * 0.12, j * 0.35, seed)) * (1 - t * 0.5) * tall / 16
            line.append(bm.verts.new((out * math.sin(a), out * math.cos(a), peak * t ** 0.85 + 0.55 * noise.noise((i * 0.3, j * 0.6, seed + 9)) * t * (1 - t) * tall / 6)))
        grid.append(line)
    for a, b in zip(grid, grid[1:]):
        for j in range(rows):
            f = bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
            top = sum(v.co.z for v in f.verts) / 4
            f.material_index = 1 if top > snowline + 1.6 * noise.noise((f.verts[0].co.x * 0.25, f.verts[0].co.y * 0.25, 1)) else 0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    middle = bm.faces[len(bm.faces) // 2]
    if middle.normal.dot(-middle.calc_center_median()) < 0:  # they must face the player to catch the light
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(material)
    me.materials.append(snow)
    return o


range_("FarPeaks", far, 150, 27, 2, 13, -1.75, 3.5)
range_("NearPeaks", near, 95, 9.5, 6, 99, -1.8, 3.6)

parts = [cyl("trunk", trunk, (0, 0, 0.35), 0.16, 0.8, 0.11, sides=10)]
for i in range(5):
    r, z = 1.05 - i * 0.175, 0.75 + i * 0.56
    skirt = lathe("skirt", mat(f"Fir{i % 2}", ["#22614c", "#2c7a58"][i % 2], 0.85), [(0, z + 0.10), (r * 0.72, z + 0.03), (r, z - 0.05), (r * 0.97, z + 0.02), (r * 0.52, z + 0.42), (0.05, z + 0.98), (0, z + 1.0)], sides=11)
    for v in skirt.data.vertices:
        a = math.atan2(v.co.y, v.co.x) + i
        if math.hypot(v.co.x, v.co.y) > r * 0.6:
            v.co.z -= 0.07 * math.cos(a * 5.5)
    parts.append(skirt)
join("Fir", *parts)

cloud = mat("Cloud", "#ffffff", 1.0)
join("Cloud", *[ball("puff", cloud, (x, y, z), (r, r * 0.8, r * 0.72), detail=16) for x, y, z, r in [(0, 0, 0, 1.3), (1.4, 0.1, -0.15, 0.95), (-1.35, 0.1, -0.2, 0.9), (0.6, -0.1, 0.55, 0.9), (-0.6, 0.1, 0.4, 0.75), (2.3, 0, -0.35, 0.5), (-2.2, 0, -0.4, 0.45)]])

stone = ball("Rock", rock, (0, 0, 0.18), (0.6, 0.45, 0.4), detail=14)
for v in stone.data.vertices:
    v.co *= 1 + 0.28 * noise.noise(v.co * 3.1)
stone.data.shade_flat()

# A 12 x 9 m deck, top at height zero, centred on the origin.
planks = [mat("Plank0", "#d3a878", 0.7), mat("Plank1", "#c99c6b", 0.7), mat("Plank2", "#dab488", 0.7)]
boards = [box("plank", random.choice(planks), (0, -4.5 + 0.15 + i * 0.3, -0.06), (12, 0.285, 0.12), round=0.014, steps=2) for i in range(30)]
boards.append(box("beam", trunk, (0, -4.52, -0.26), (12, 0.14, 0.3), round=0.02))
for x in range(-5, 6, 2):
    boards.append(cyl("post", trunk, (x, -4.3, -1.0), 0.13, 1.8, sides=14))
join("Deck", *boards)
export()
