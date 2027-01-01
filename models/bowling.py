"""One bowling lane set into a concrete floor, a match pin and ball, and a ball return. Blender +Y runs down the lane, away from the bowler.
The lane is wider and much shorter than a real one, because the rules aim across twice the width of the pins. bowling.js uses the same numbers."""
from kit import *

HALF, END, GUTTER = 0.8, 6.0, 0.24  # half the lane's width, where the front pin stands, and each gutter's width
white, steel, ink = mat("PinWhite", WHITE, 0.22), mat("Steel", STEEL, 0.45, 0.3), mat("Ink", INK, 0.5)

# ---- pin ---- 0.381 m tall, origin at its base
shape = [(0.0258, 0), (0.0359, 0.019), (0.0496, 0.057), (0.0572, 0.086), (0.0605, 0.114), (0.0579, 0.149), (0.0467, 0.184), (0.0314, 0.219), (0.0250, 0.238),
         (0.0228, 0.254), (0.0237, 0.273), (0.0280, 0.298), (0.0323, 0.343), (0.0277, 0.362), (0.0165, 0.376), (0, 0.381)]
profile = [(0, 0)]
for i in range(len(shape) - 1):  # smooth between the measured points
    p, a, b, n = (Vector(shape[max(0, min(len(shape) - 1, i + k))]) for k in (-1, 0, 1, 2))
    for t in (0, 0.5):
        profile.append(tuple(0.5 * (2 * a + (b - p) * t + (2 * p - 5 * a + 4 * b - n) * t * t + (3 * a - p - 3 * b + n) * t ** 3)))
pin = lathe("Pin", white, profile + [(0, 0.381)], sides=32)
pin.data.materials.append(mat("PinBand", STEEL, 0.4))
for f in pin.data.polygons:
    if 0.262 < f.center.z < 0.272:
        f.material_index = 1

# ---- ball ---- radius 0.108, origin at the centre, with three finger holes
R = 0.108
parts = [ball("shell", mat("BallColor", "#1b2433", 0.08), size=R, detail=48)]
for dx, dz, r in [(-0.13, 0.55, 0.0125), (0.13, 0.55, 0.0125), (0.0, 0.0, 0.0145)]:
    d = Vector((dx, -0.8, dz)).normalized()
    parts.append(cyl("hole", ink, d * (R - 0.0006), r, 0.003, rot=d.to_track_quat("Z", "Y").to_euler(), round=0, sides=24))
join("Ball", *parts)

# ---- lane ---- its top is at height zero, level with the floor
oak, dark, gutter, black = [mat("Oak0", OAK), mat("Oak1", "#c4a87f")], mat("Mark", "#3d3328", 0.5), mat("GutterSteel", "#3b4147", 0.5, 0.2), mat("Pit", "#0d0f11", 0.9)
concrete, approach = mat("Concrete", CONCRETE), [mat("OakFloor2", "#c0a37a"), mat("OakFloor3", "#b99c73")]
BACK, NEAR, FAR, SIDE = END + 0.85, -4.6, 8.4, 4.6
EDGE = HALF + GUTTER
n = 28
w = 2 * HALF / n
parts = [box("board", oak[(k * 5 // 3) % 2], (-HALF + w * (k + 0.5), BACK / 2, -0.03), (w - 0.0015, BACK, 0.06), round=0) for k in range(n)]
parts += [box("plank", approach[(k * 5 // 3) % 2], (-1.995 + 0.07 * (k + 0.5), NEAR / 2, -0.03), (0.0685, -NEAR, 0.06), round=0) for k in range(57)]
parts.append(box("foul", dark, (0, 0.01, 0.0005), (2 * HALF, 0.02, 0.001), round=0))
for k in range(-3, 4):
    x, y = k * HALF * 0.25, 2.5 - abs(k) * 0.16
    parts.append(slab("arrow", dark, [(x - 0.022, y), (x, y + 0.15), (x + 0.022, y), (x, y + 0.018)], 0.001, round=0))
    parts.append(cyl("dot", dark, (x, 1.2, 0.0005), 0.01, 0.001, round=0, sides=16))
for s in (-1, 1):
    # A half-round gutter.
    bm = bmesh.new()
    rings = [[bm.verts.new((s * (HALF + GUTTER / 2) - math.cos(a) * GUTTER / 2, y, -math.sin(a) * 0.085)) for a in [i * math.pi / 14 for i in range(15)]] for y in (0, BACK)]
    for a, b, c, d in zip(rings[0], rings[0][1:], rings[1][1:], rings[1]):
        bm.faces.new((a, b, c, d))
    me = bpy.data.meshes.new("gutter")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("gutter", me)
    bpy.context.collection.objects.link(o)
    me.materials.append(gutter)
    me.shade_smooth()
    parts.append(o)
    parts += [box("floor", concrete, (s * (EDGE + SIDE) / 2, (0.0 + FAR) / 2, -0.5), (SIDE - EDGE, FAR, 1), round=0),
              box("floor", concrete, (s * (1.995 + SIDE) / 2, NEAR / 2, -0.5), (SIDE - 1.995, -NEAR, 1), round=0),
              # The pin deck's white sides and the wall around the pit.
              box("cheek", white, (s * (EDGE + 0.05), END + 0.55, 0.3), (0.1, 1.9, 0.6), round=0.01, steps=2)]
parts += [box("base", concrete, (0, (NEAR + FAR) / 2, -0.62), (2 * EDGE + 2, FAR - NEAR, 0.8), round=0),
          box("pit", black, (0, BACK + 0.4, -0.15), (2 * EDGE, 0.8, 0.1), round=0), box("curtain", black, (0, BACK + 0.62, 0.35), (2 * EDGE, 0.04, 1.1), round=0),
          box("mask", white, (0, END + 0.55, 0.8), (2 * EDGE + 0.2, 1.9, 0.4), round=0.012, steps=2), box("shade", black, (0, END + 0.56, 0.59), (2 * EDGE, 1.84, 0.03), round=0),
          box("end", white, (0, BACK + 0.66, 0.495), (2 * EDGE + 0.2, 0.04, 1.0), round=0)]
join("Lane", *parts)

# ---- ball return ---- origin on the floor, runs along the lane
parts = [box("foot", steel, (0, 0, 0.02), (0.3, 1.0, 0.04), round=0.008, steps=2), box("stem", steel, (0, 0, 0.26), (0.12, 0.8, 0.46), round=0.01, steps=2),
         box("tray", white, (0, 0, 0.52), (0.34, 1.2, 0.07), round=0.03)]
parts += [tube("rail", steel, [(x, -0.56, 0.575), (x, 0.56, 0.575)], 0.011) for x in (-0.075, 0.075)]
for i, c in enumerate(["#1b2433", "#34383d", "#4a201a"]):
    parts.append(ball("spare", mat(f"Spare{i}", c, 0.08), (0, -0.4 + i * 0.235, 0.575 + 0.085), size=R, detail=36))
join("Return", *parts)
export()
