"""Sword fight: a foam practice sword, the pier it happens on, and the splash."""
from kit import *

# ---- sword ---- origin in the fist, blade straight up, broad side facing front and back
blade_m, ridge_m = mat("Blade", "#ffd978", 0.55), mat("Ridge", "#fbfaf5", 0.55)
wrap, band, metal = mat("Grip", "#8a5a34", 0.7), mat("Wrap", "#4f3120", 0.7), mat("Guard", YELLOW, 0.4)
BASE, TIP, ROUND = 0.11, 0.97, 0.09
half = [(1, 0), (0.9, 0.62), (0.62, 0.86), (0.2, 0.92), (0, 1)]
ring = half + [(-x, y) for x, y in half[-2::-1]] + [(-x, -y) for x, y in half[1:]] + [(x, -y) for x, y in half[-2:0:-1]]
zs = [BASE + (TIP - ROUND - BASE) * i / 6 for i in range(7)] + [TIP - ROUND + ROUND * math.sin(i / 8 * math.pi / 2) for i in range(1, 9)]
bm = bmesh.new()
rows = []
for z in zs:
    k = math.sqrt(max(0.012, 1 - (max(0, z - TIP + ROUND) / ROUND) ** 2))
    w = (0.074 - 0.01 * (z - BASE)) * k
    rows.append([bm.verts.new((x * w, y * 0.032 * min(1, k * 1.6), z)) for x, y in ring])
for a, b in zip(rows, rows[1:]):
    for i in range(len(ring)):
        bm.faces.new((a[i], a[i - 1], b[i - 1], b[i]))
bm.faces.new(rows[0])
bm.faces.new(rows[-1][::-1])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("blade")
bm.to_mesh(me)
bm.free()
blade = bpy.data.objects.new("blade", me)
bpy.context.collection.objects.link(blade)
me.materials.append(blade_m)
me.shade_smooth()
me.set_sharp_from_angle(angle=0.7)

sword = [blade,
         box("ridge", ridge_m, (0, 0, (BASE + TIP - 0.12) / 2), (0.018, 0.070, TIP - BASE - 0.14), round=0.008),
         box("guard", metal, (0, 0, 0.11), (0.25, 0.085, 0.055), round=0.024),
         cyl("grip", wrap, (0, 0, -0.01), 0.033, 0.21, sides=16),
         ball("pommel", metal, (0, 0, -0.14), 0.05, detail=16)]
sword += [ball("knob", metal, (s * 0.128, 0, 0.11), 0.038, detail=14) for s in (-1, 1)]
sword += [tube("band", band, [(0.034 * math.cos(a), 0.034 * math.sin(a), z + 0.008 * math.cos(a)) for a in [i * math.tau / 14 for i in range(14)]], 0.008, closed=True) for z in (-0.095, -0.06, -0.025, 0.01, 0.045, 0.078)]
join("Sword", *sword)

# ---- pier ---- 2 m wide, deck top at zero, long along Y
planks = [mat("Plank0", "#d3a878", 0.75), mat("Plank1", "#c4935f", 0.75), mat("Plank2", "#ddb98d", 0.75)]
dark, rope, iron = mat("Trunk", "#6a4a34", 0.9), mat("Rope", "#e8d6ac", 0.95), mat("Iron", "#2b3f58", 0.4, 0.3)
HALF = 2.75
pier = [box("plank", random.choice(planks), (random.uniform(-0.02, 0.02), -HALF + 0.125 + i * 0.25, -0.045), (2.04, 0.232, 0.09), round=0.018, steps=2) for i in range(22)]
pier += [box("nail", iron, (s * 0.84, -HALF + 0.125 + i * 0.25, 0.001), (0.03, 0.03, 0.006), round=0.002, steps=1) for i in range(22) for s in (-1, 1)]
pier += [box("beam", dark, (s * 0.9, 0, -0.19), (0.14, HALF * 2 - 0.04, 0.2), round=0.025) for s in (-1, 1)]
ys = [-HALF + 0.06, -0.9, 0.9, HALF - 0.06]
for s in (-1, 1):
    x = s * 1.1
    for y in ys:
        pier += [cyl("post", dark, (x, y, -0.75), 0.095, 2.5, round=0.02, sides=14), cyl("cap", planks[2], (x, y, 0.53), 0.115, 0.07, round=0.025, sides=14),
                 tube("tie", rope, [(x + 0.102 * math.cos(a), y + 0.102 * math.sin(a), 0.4) for a in [i * math.tau / 16 for i in range(16)]], 0.022, closed=True)]
    for a, b in zip(ys, ys[1:]):
        pier.append(tube("rail", rope, [(x, a + (b - a) * i / 12, 0.41 - 0.14 * math.sin(math.pi * i / 12)) for i in range(13)], 0.022))
join("Pier", *pier)

# ---- splash ----
foam = mat("Foam", "#eaf7ff", 0.3)
lathe("Drop", foam, [(0, -0.06), (0.045, -0.045), (0.06, -0.01), (0.045, 0.03), (0.018, 0.075), (0, 0.11)], sides=10)
tube("Ring", foam, [(math.cos(a), math.sin(a), 0) for a in [i * math.tau / 40 for i in range(40)]], 0.04, closed=True)
export()
