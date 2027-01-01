"""Boxing: a leather training glove and a low ring."""
from kit import *

# ---- glove ---- a right hand, real size. The wrist is at the origin, the knuckles point up, the palm faces -Y and the thumb is on +X.
def melt(name, m, lumps, voxel=0.005, keep=0.45):
    """Padding: egg shapes melted into one smooth skin."""
    o = join(name, *[ball("lump", m, at, size, rot, detail=32) for at, size, rot in lumps])
    for kind, settings in (("REMESH", {"mode": "VOXEL", "voxel_size": voxel}), ("SMOOTH", {"factor": 0.5, "iterations": 9}), ("DECIMATE", {"ratio": keep})):
        mod = o.modifiers.new(kind, kind)
        for k, v in settings.items():
            setattr(mod, k, v)
    bpy.context.view_layer.objects.active = o
    for mod in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.data.materials.clear()
    o.data.materials.append(m)
    o.data.shade_smooth()
    return o

leather, strap, trim = mat("Glove", BLUE), mat("LeatherStrap", "#e4e5e3"), mat("LeatherTrim", RUBBER)
mitt = melt("mitt", leather, [((0, 0.012, 0.075), (0.058, 0.046, 0.085), (-0.05, 0, 0)), ((-0.002, 0.006, 0.137), (0.067, 0.056, 0.058), (0, 0, 0)),
                              ((-0.004, -0.034, 0.118), (0.06, 0.038, 0.05), (0.25, 0, 0)), ((0, 0, 0.01), (0.044, 0.04, 0.05), (0, 0, 0))])
thumb = melt("thumb", leather, [((0.052, -0.028, 0.055), (0.024, 0.026, 0.045), (0.25, 0.25, 0)), ((0.058, -0.045, 0.1), (0.0235, 0.025, 0.042), (0.35, -0.12, 0))])
def sleeve(name, m, profile):
    o = lathe(name, m, profile, sides=48)
    for v in o.data.vertices:
        v.co.y *= 0.9
    return o
cuff = sleeve("cuff", leather, [(0.036, -0.088), (0.044, -0.09), (0.0475, -0.082), (0.0455, -0.05), (0.0435, 0.0), (0.041, 0.03)])
band = sleeve("band", strap, [(0.0455, -0.066), (0.0487, -0.064), (0.0475, -0.022), (0.0443, -0.02)])
flap = box("flap", strap, (0.0, 0.0435, -0.043), (0.034, 0.004, 0.041), round=0.0015, steps=2)
edge = tube("edge", trim, [(0.0455 * math.cos(a), 0.041 * math.sin(a), -0.0885) for a in [i * math.tau / 40 for i in range(40)]], 0.0028, closed=True)
join("Glove", mitt, thumb, cuff, band, flap, edge)

# ---- ring ---- 5 m square inside slim ropes, canvas top at 0.2
canvas, skirt, steel = mat("Canvas", "#c6c9c8"), mat("Apron", "#3b4146"), mat("Steel", STEEL, 0.45, 0.3)
pad, rope, tie = mat("LeatherPad", "#dfe0de"), mat("FabricRope", "#e9eae8"), mat("FabricTie", "#5b636b")
H, S = 0.2, 2.5
ring = [box("floor", canvas, (0, 0, H - 0.03), (2 * S + 0.9, 2 * S + 0.9, 0.06), round=0.012),
        box("skirt", skirt, (0, 0, (H - 0.05) / 2), (2 * S + 0.84, 2 * S + 0.84, H - 0.05), round=0.005)]
LEVELS = (0.42, 0.72, 1.02, 1.32)
for x in (-1, 1):
    for y in (-1, 1):
        px, py = x * (S + 0.2), y * (S + 0.2)
        ring += [cyl("post", steel, (px, py, H + 0.72), 0.045, 1.44, sides=28, round=0.008), cyl("plate", steel, (px, py, H + 0.006), 0.11, 0.012, sides=32, round=0.003),
                 box("pad", pad, (px - x * 0.14, py - y * 0.14, H + 0.87), (0.19, 0.07, 1.12), rot=(0, 0, -x * y * math.pi / 4), round=0.028, steps=4)]
        ring += [cyl("buckle", steel, (px - x * 0.07, py - y * 0.07, H + z), 0.012, 0.16, rot=(math.pi / 2, 0, -x * y * math.pi / 4), sides=12, round=0) for z in LEVELS]
for k in range(4):
    c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
    at = lambda t, z: ((S + 0.02) * c - t * S * s, (S + 0.02) * s + t * S * c, H + z - 0.02 * (1 - t * t))
    ring += [tube("rope", rope, [at(i / 8 - 1, z) for i in range(17)], 0.015) for z in LEVELS]
    ring += [tube("tie", tie, [at(t, LEVELS[0] - 0.02), at(t, LEVELS[-1] + 0.02)], 0.008) for t in (-0.36, 0.36)]
join("Ring", *ring)
export()
