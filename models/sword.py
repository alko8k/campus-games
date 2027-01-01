"""Sword fight: a padded training sword, the platform over the sea, and the splash."""
from kit import *

# ---- sword ---- origin in the fist, blade straight up, broad side facing front and back. 1.1 m from end to end.
BASE, TIP, ROUND = 0.085, 0.95, 0.03
def foam(name, m, low, high, grow=0.0):
    """A length of padded blade: an oval tube, domed at the tip."""
    top = [(1, high), (0, high)] if high < TIP else [(math.cos(a), TIP - ROUND + ROUND * math.sin(a)) for a in [i / 8 * math.pi / 2 for i in range(9)]]
    o = lathe(name, m, [(0, low), (1, low)] + top, sides=28)
    for v in o.data.vertices:
        v.co.x *= 0.0235 + grow - 0.003 * (v.co.z - BASE)
        v.co.y *= 0.0165 + grow
    o.data.set_sharp_from_angle(angle=0.9)
    return o

blade, tint, seam = mat("Blade", "#dcdedd"), mat("FabricTint", BLUE), mat("Seam", STEEL, 0.6)
wrap, rubber = mat("LeatherGrip", "#26282b"), mat("RubberGuard", RUBBER)
guard = cyl("guard", rubber, (0, 0, 0.078), 0.043, 0.014, round=0.005, sides=40)
for v in guard.data.vertices:
    v.co.y *= 0.8
join("Sword", foam("blade", blade, BASE, TIP - 0.24), foam("tint", tint, TIP - 0.24, TIP), foam("seam", seam, TIP - 0.243, TIP - 0.237, 0.0006), foam("cuff", seam, BASE, BASE + 0.05, 0.0012), guard,
     cyl("grip", wrap, (0, 0, -0.03), 0.0145, 0.21, sides=20, round=0.003),
     tube("turns", wrap, [(0.0145 * math.cos(a), 0.0145 * math.sin(a), 0.065 - 0.19 * a / (22 * math.pi)) for a in [i * math.tau / 12 for i in range(133)]], 0.0016),
     cyl("pommel", rubber, (0, 0, -0.143), 0.019, 0.022, round=0.006, sides=24))

# ---- platform ---- a concrete slab 2.2 m wide on steel piles, top at zero, long along Y, with a fencing strip on it
HALF, WIDE = 2.75, 2.2
concrete, core, steel, strip, line = [mat("Concrete0", CONCRETE), mat("Concrete1", "#d2d3d0")], mat("ConcreteBase", "#a9acab"), mat("Steel", STEEL, 0.45, 0.3), mat("RubberStrip", "#7d858a"), mat("Line", WHITE, 0.6)
part = HALF * 2 / 3
pier = [box("slab", concrete[i % 2], (0, -HALF + part * (i + 0.5), -0.09), (WIDE, part - 0.006, 0.18), round=0.012, steps=2) for i in range(3)]
pier += [box("core", core, (0, 0, -0.11), (WIDE - 0.03, HALF * 2 - 0.03, 0.13), round=0),
         box("strip", strip, (0, 0, 0.002), (1.5, HALF * 2 - 0.16, 0.008), round=0.003, steps=1)]
for y, w in ((0, 0.05), (-0.95, 0.03), (0.95, 0.03), (-HALF + 0.6, 0.03), (HALF - 0.6, 0.03)):
    pier.append(box("line", line, (0, y, 0.0064), (1.5, w, 0.001), round=0))
for s in (-1, 1):
    pier += [box("line", line, (s * 0.735, 0, 0.0064), (0.03, HALF * 2 - 0.16, 0.001), round=0),
             box("beam", steel, (s * 0.8, 0, -0.28), (0.12, HALF * 2 - 0.5, 0.2), round=0.008, steps=2)]
    pier += [cyl("pile", steel, (s * 0.8, y, -1.9), 0.09, 3.1, round=0, sides=28) for y in (-1.9, 1.9)]
join("Pier", *pier)

# ---- splash ---- a handful of droplets thrown up together, and the foam where someone went in
white = mat("Foam", "#f3f6f7", 0.25)
def bead():
    r = random.uniform(0.006, 0.02)
    return ball("bead", white, Vector([random.gauss(0, 1) for _ in range(3)]).normalized() * random.uniform(0.02, 0.17), (r, r, r * 1.25), detail=8)
join("Drop", *[bead() for _ in range(18)])
ring = lathe("Ring", mat("Ripple", "#f3f6f7", 0.25, alpha=0.5), [(0.95, 0), (0.98, 0.008), (1.0, 0.01), (1.02, 0)], sides=72)
for v in ring.data.vertices:
    a = math.atan2(v.co.y, v.co.x)
    v.co *= 1 + 0.03 * math.sin(a * 7) + 0.02 * math.sin(a * 17 + 1)
export()
