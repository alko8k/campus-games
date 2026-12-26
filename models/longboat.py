"""Longboat race: a voyageur canoe along +X with its waterline at height zero, a paddle, and the things on the bay."""
from kit import *
from kit import _finish

cedar, inner, rail = mat("Cedar", "#8a4f2c", 0.55), mat("Inner", "#d9a66c", 0.7), mat("Rail", "#5a3420", 0.5)
trim, white, orange = mat("Trim", YELLOW, 0.45), mat("White", WHITE, 0.5), mat("Orange", "#ff8a24", 0.45)
wood, blade, ink = mat("Wood", WOOD, 0.55), mat("Blade", "#e3b77c", 0.45), mat("Ink", INK, 0.5)

L, N, M = 3.0, 48, 20
u = lambda x: abs(x) / L
beam = lambda x: 0.03 + 0.56 * max(0, 1 - u(x) ** 2.4) ** 0.75
sheer = lambda x: 0.36 + 0.46 * u(x) ** 4
keel = lambda x: -0.13 + 0.36 * u(x) ** 6


def section(x, th, thick=0.0):
    """A point on the hull; th runs from one gunwale (-1) over the keel (0) to the other (1). thick moves it inwards."""
    a = th * math.pi / 2
    y = (beam(x) - thick) * math.sin(a)
    z = sheer(x) - (sheer(x) - keel(x)) * max(0, math.cos(a)) ** 0.7
    if thick:
        z = max(z + thick, 0.11)  # a raised floor, so the lake never shows inside
    return (x, y, z)


def hull():
    bm = bmesh.new()
    xs = [-L + 2 * L * i / N for i in range(N + 1)]
    ths = [-1 + 2 * j / M for j in range(M + 1)]
    out, ins = ([[bm.verts.new(section(x, t, k)) for t in ths] for x in xs] for k in (0.0, 0.025))
    for i in range(N):
        for j in range(M):
            f = bm.faces.new((out[i][j], out[i + 1][j], out[i + 1][j + 1], out[i][j + 1]))
            f.material_index = 1 if j in (1, 2, 3, M - 4, M - 3, M - 2) else 0
            bm.faces.new((ins[i][j], ins[i][j + 1], ins[i + 1][j + 1], ins[i + 1][j])).material_index = 2
        for j in (0, M):
            bm.faces.new((out[i][j], out[i + 1][j], ins[i + 1][j], ins[i][j])).material_index = 2
    for i in (0, N):
        for j in range(M):
            bm.faces.new((out[i][j], out[i][j + 1], ins[i][j + 1], ins[i][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("shell")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("shell", me)
    bpy.context.collection.objects.link(o)
    for m in (cedar, trim, inner):
        me.materials.append(m)
    return _finish(o, "shell", None)


along = [-L + 2 * L * i / 40 for i in range(41)]
parts = [hull()]
for s in (-1, 1):
    parts.append(tube("gunwale", rail, [section(x, s) for x in along], 0.038))
    # Bow and stern curl up and back in.
    end = [(s * (L + dx), 0, z) for dx, z in [(-0.55, -0.06), (-0.2, 0.12), (0.04, 0.45), (0.15, 0.78), (0.12, 0.98), (-0.02, 1.07), (-0.14, 1.01)]]
    parts.append(tube("stem", rail, end, 0.055))
    parts.append(ball("knob", trim, end[-1], 0.085, detail=12))
    parts.append(slab("deck", rail, [(s * 2.45, -beam(2.45)), (s * 3.0, 0), (s * 2.45, beam(2.45))], 0.03, at=(0, 0, sheer(2.6) - 0.03)))
for i in range(11):
    x = -2.25 + i * 0.45
    parts.append(tube("rib", rail, [section(x, -1 + j / 8, 0.035) for j in range(17)], 0.017))
for x in (-2.15, -1.0, 0.15, 1.3):
    parts.append(box("seat", wood, (x, 0, 0.27), (0.24, 2 * beam(x) - 0.05, 0.045), round=0.012, steps=2))
join("Canoe", *parts)

# Held in the hand, going straight up: grip, shaft, then a leaf blade.
leaf = [(0.02, 0.56), (0.075, 0.66), (0.135, 0.82), (0.15, 0.98), (0.11, 1.14), (0.04, 1.25), (0, 1.29)]
leaf += [(-x, z) for x, z in reversed(leaf[:-1])]
face = slab("leaf", blade, leaf, 0.035, round=0.012)
face.rotation_euler = (math.pi / 2, 0, math.pi / 2)
face.location = (0.0175, 0, 0)
bake(face)
join("Paddle", face, cyl("shaft", wood, (0, 0, 0.28), 0.028, 0.72, sides=12), tube("grip", rail, [(0, -0.07, -0.09), (0, 0.07, -0.09)], 0.032),
     cyl("band", trim, (0, 0, 0.6), 0.045, 0.07, sides=12), tube("spine", wood, [(0, 0, 0.6), (0, 0, 1.18)], 0.024))

buoy = [(0, -0.12), (0.2, -0.08), (0.27, 0.06), (0.25, 0.2), (0.19, 0.34), (0.11, 0.45), (0.05, 0.5), (0, 0.5)]
join("Buoy", lathe("low", orange, buoy[:4], sides=20), lathe("mid", white, buoy[3:5], sides=20), lathe("top", orange, buoy[4:], sides=20),
     cyl("stick", rail, (0, 0, 0.6), 0.02, 0.24, sides=8), ball("tip", white, (0, 0, 0.72), 0.055, detail=10))

# The finish arch spans the lanes: it runs along Blender Y, from the near side (-) to the far side (+).
arch = []
for y in (-4.4, 4.4):
    arch += [cyl("pole", rail, (0, y, 1.8), 0.09, 3.6, sides=14), lathe("float", orange, [(0, -0.1), (0.4, -0.02), (0.36, 0.2), (0.14, 0.34), (0, 0.34)], at=(0, y, 0), sides=20),
             ball("top", trim, (0, y, 3.7), 0.16, detail=14)]
for i in range(22):
    for j in range(2):
        arch.append(box("check", [ink, white][(i + j) % 2], (0, -4.2 + 0.4 * i, 3.05 + 0.27 * j), (0.05, 0.4, 0.27), round=0))
arch += [tube("rope", rail, [(0, -4.4, z), (0, 4.4, z)], 0.025) for z in (2.91, 3.47)]
join("Arch", *arch)

skin, shell = mat("DrumSkin", "#f2dfb8", 0.7), mat("DrumShell", "#b5452f", 0.5)
drum = [cyl("shell", shell, (0, 0, 0.17), 0.22, 0.34, sides=24), cyl("head", skin, (0, 0, 0.355), 0.235, 0.04, sides=24)]
drum += [tube("hoop", rail, [(0.232 * math.cos(a), 0.232 * math.sin(a), z) for a in [i * math.tau / 24 for i in range(24)]], 0.022, closed=True) for z in (0.03, 0.34)]
drum.append(tube("lace", white, [(0.228 * math.cos(i * math.tau / 20), 0.228 * math.sin(i * math.tau / 20), 0.05 if i % 2 else 0.32) for i in range(20)], 0.009, closed=True))
join("Drum", *drum)

grass, sand, stone = mat("Grass", "#4f9a5e", 0.95), mat("Sand", "#d8c08c", 0.95), mat("Stone", "#8b939c", 0.9)
isle = [lathe("shore", sand, [(3.3, -0.2), (3.0, 0.08), (2.6, 0.18), (0, 0.2)], sides=18),
        lathe("mound", grass, [(2.8, 0.05), (2.5, 0.32), (1.7, 0.62), (0.8, 0.78), (0, 0.82)], sides=18)]
isle += [ball("rock", stone, at, size, rot=(0, 0, at[0]), detail=10) for at, size in [((2.5, -1.2, 0.2), (0.5, 0.38, 0.34)), ((2.9, -0.6, 0.1), 0.24), ((-2.6, -0.9, 0.15), (0.42, 0.5, 0.3))]]
join("Island", *isle)

foam = ball("Foam", mat("Foam", "#ffffff", 0.9), size=(0.3, 0.22, 0.035), detail=12)
for v in foam.data.vertices:
    a = math.atan2(v.co.y, v.co.x)
    v.co.x *= 1 + 0.13 * math.sin(a * 5)
    v.co.y *= 1 + 0.13 * math.sin(a * 5)
ball("Drop", mat("Drop", "#dff4ff", 0.25), size=(0.055, 0.055, 0.075), detail=10)
export()
