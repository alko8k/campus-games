"""Longboat race: a wooden racing canoe along +X with its waterline at height zero, its paddle and drum, and the things on the water."""
from kit import *
from kit import _finish
from mathutils import noise

cedar, inner, rail = mat("Cedar", "#a0704a"), mat("Oak1", "#c9a679"), mat("OakDark", "#6b4b33")
trim, white, steel, ink = mat("Trim", BLUE, 0.4), mat("White", WHITE, 0.45), mat("Steel", STEEL, 0.45, 0.3), mat("Ink", INK, 0.5)

L, N, M = 3.0, 48, 28
u = lambda x: abs(x) / L
beam = lambda x: 0.012 + 0.44 * max(0, 1 - u(x) ** 2.4) ** 0.75
sheer = lambda x: 0.34 + 0.3 * u(x) ** 5
keel = lambda x: -0.13 + 0.3 * u(x) ** 8


def section(x, th, thick=0.0):
    """A point on the hull; th runs from one gunwale (-1) over the keel (0) to the other (1). thick moves it inwards."""
    a = th * math.pi / 2
    y = max(0, beam(x) - thick) * math.sin(a)
    z = sheer(x) - (sheer(x) - keel(x)) * max(0, math.cos(a)) ** 0.7
    return (x, y, max(z + thick, 0.1) if thick else z)  # a raised floor, so the sea never shows inside


bm = bmesh.new()
xs = [-L + 2 * L * i / N for i in range(N + 1)]
ths = [-1 + 2 * j / M for j in range(M + 1)]
out, ins = ([[bm.verts.new(section(x, t, k)) for t in ths] for x in xs] for k in (0.0, 0.02))
for i in range(N):
    for j in range(M):
        bm.faces.new((out[i][j], out[i + 1][j], out[i + 1][j + 1], out[i][j + 1])).material_index = 1 if j in (2, M - 3) else 0
        bm.faces.new((ins[i][j], ins[i][j + 1], ins[i + 1][j + 1], ins[i + 1][j])).material_index = 2
for i in (0, N):
    for j in range(M):
        bm.faces.new((out[i][j], out[i][j + 1], ins[i][j + 1], ins[i][j]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("shell")
bm.to_mesh(me)
bm.free()
shell = bpy.data.objects.new("shell", me)
bpy.context.collection.objects.link(shell)
for m in (cedar, trim, inner):
    me.materials.append(m)
parts = [_finish(shell, "shell", None)]
for s in (-1, 1):
    parts += [tube("gunwale", rail, [section(x, s) for x in xs], 0.017), tube("stem", rail, [(s * (L + 0.005), 0, z) for z in (0.1, 0.35, 0.655)], 0.017),
              slab("deck", rail, [(s * 2.5, -beam(2.5)), (s * 2.99, 0), (s * 2.5, beam(2.5))], 0.014, at=(0, 0, sheer(2.6) - 0.01), round=0)]
for i in range(13):
    x = -2.4 + i * 0.4
    parts.append(tube("rib", rail, [section(x, -1 + j / 8, 0.026) for j in range(17)], 0.009))
for x in (-1.95, -0.85, 0.3, 1.45):
    parts.append(box("seat", inner, (x, 0, 0.285), (0.24, 2 * beam(x) - 0.04, 0.025), round=0.006, steps=2))
join("Canoe", *parts)

# Held low on the shaft, blade straight up from that hand; the top grip is 0.56 below. The blade is flat to the front.
leaf = [(0.014, 0.26), (0.04, 0.33), (0.082, 0.42), (0.1, 0.54), (0.1, 0.68), (0.085, 0.74), (0.05, 0.765), (0, 0.77)]
leaf += [(-x, z) for x, z in reversed(leaf[:-1])]
face = slab("leaf", inner, leaf, 0.014, round=0.005)
face.rotation_euler, face.location = (math.pi / 2, 0, 0), (0, 0.007, 0)
bake(face)
tip = slab("tip", trim, [(-0.101, 0.66), (0.101, 0.66), (0.101, 0.69), (-0.101, 0.69)], 0.016, round=0)
tip.rotation_euler, tip.location = (math.pi / 2, 0, 0), (0, 0.008, 0)
bake(tip)
join("Paddle", face, tip, cyl("shaft", cedar, (0, 0, -0.11), 0.0145, 0.9, round=0, sides=16), cyl("grip", mat("OakGrip", "#6b4b33"), (0, 0, -0.56), 0.016, 0.12, rot=(0, math.pi / 2, 0), round=0.006, sides=16),
     box("spine", cedar, (0, 0, 0.42), (0.018, 0.022, 0.3), round=0.005, steps=2))

join("Buoy", ball("float", white, (0, 0, 0.04), 0.11, detail=24), cyl("ring", steel, (0, 0, 0.15), 0.014, 0.04, round=0.004, sides=16))

# The finish: two slim masts on floats with a plain chequered banner. It runs along Blender Y, across both lanes.
arch = []
for y in (-4.2, 4.2):
    arch += [cyl("mast", steel, (0, y, 1.8), 0.045, 3.7, round=0.01, sides=20), cyl("float", white, (0, y, 0.06), 0.42, 0.3, round=0.06, sides=36)]
arch += [box("banner", white, (0, 0, 3.3), (0.04, 8.4, 0.56), round=0.004, steps=1)]
arch += [box("check", ink, (0, -4.06 + 0.28 * i, 3.16 + 0.28 * (i % 2)), (0.044, 0.28, 0.28), round=0) for i in range(30)]
join("Arch", *arch)

skin, drumwood = mat("DrumSkin", "#e9e2d4", 0.7), mat("OakDrum", OAK)
join("Drum", cyl("shell", drumwood, (0, 0, 0.16), 0.17, 0.32, sides=40), cyl("head", skin, (0, 0, 0.325), 0.172, 0.014, round=0.005, sides=40),
     *[cyl("hoop", steel, (0, 0, z), 0.176, 0.022, round=0.004, sides=40) for z in (0.02, 0.305)])

# A breaking wave across one lane, travelling towards -X: a long back and a steep face. The game adds the foam.
bm = bmesh.new()
AX, AY = 40, 30
def swell(i, j):
    x, y = -1.3 + 3.0 * i / AX, -1.55 + 3.1 * j / AY
    bend = x + 0.14 * math.sin(y * 2.1) + 0.06 * noise.noise(Vector((y * 3, 0, 5)))
    tall = 0.58 * (1 - (abs(y) / 1.55) ** 4) * (0.9 + 0.2 * noise.noise(Vector((y * 2, 3, 0))))
    up = tall * (math.exp(-(bend / 0.34) ** 2) if bend < 0 else math.exp(-(bend / 0.75) ** 2))
    rough = 0.03 * noise.noise(Vector((x * 5, y * 5, 0))) * (up / 0.58)
    return bm.verts.new((x - 0.12 * max(0, up - 0.3), y, up + rough - 0.05))
grid = [[swell(i, j) for j in range(AY + 1)] for i in range(AX + 1)]
for i in range(AX):
    for j in range(AY):
        bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("Wave")
bm.to_mesh(me)
bm.free()
wave = bpy.data.objects.new("Wave", me)
bpy.context.collection.objects.link(wave)
_finish(wave, "Wave", mat("Sea", "#567c90", 0.3))

ball("Drop", mat("Drop", "#e6edf0", 0.1), size=0.016, detail=8)
export()
