"""Boxing: a big glossy glove, a ring on the deck, and a star burst for hits."""
from kit import *
from mathutils import Matrix

# ---- glove ---- wrist at the origin, punches straight up. Laces on the palm side (+Y), thumb on +X (a right hand).
glove, cuff = mat("Glove", RED, 0.22), mat("Cuff", WHITE, 0.4)
stitch, lace = mat("Stitch", "#fff1cf", 0.6), mat("Lace", INK, 0.5)
shape = [(0, -0.005), (0.072, 0.0), (0.082, 0.035), (0.112, 0.085), (0.135, 0.15), (0.137, 0.205), (0.122, 0.255), (0.09, 0.29), (0.048, 0.31), (0, 0.316)]


def curl(z):
    """The top of the mitt bends over towards the palm."""
    return 0.045 * max(0, (z - 0.11) / 0.2) ** 2


mitt = lathe("mitt", glove, shape)
for v in mitt.data.vertices:
    v.co.y = v.co.y * 0.86 + curl(v.co.z)
thumb = ball("thumb", glove, (0.122, 0.045, 0.125), (0.056, 0.062, 0.096), rot=(0, -0.3, 0))
parts = [mitt, thumb]

# Stitches up one side, over the top and down the other.
line = [(r + 0.002, z) for r, z in shape[2:-1]]
line += [(0, 0.319)] + [(-r, z) for r, z in reversed(line)]
for (x0, z0), (x1, z1) in zip(line, line[1:]):
    n = max(1, round(math.dist((x0, z0), (x1, z1)) / 0.03))
    for i in range(n):
        p = [(x0 + (x1 - x0) * t, curl(z0 + (z1 - z0) * t), z0 + (z1 - z0) * t) for t in ((i + 0.18) / n, (i + 0.78) / n)]
        parts.append(tube("st", stitch, p, 0.0045))
tilt = Matrix.Rotation(-0.3, 3, "Y")


def on_thumb(t):
    x, z = 0.038 * math.cos(t), 0.068 * math.sin(t)
    y = 0.062 * math.sqrt(1 - (x / 0.056) ** 2 - (z / 0.096) ** 2) + 0.001
    return Vector((0.122, 0.045, 0.125)) + tilt @ Vector((x, y, z))


for i in range(12):  # and a ring of them on the thumb
    parts.append(tube("st", stitch, [on_thumb((i + t) * math.tau / 12) for t in (0.2, 0.7)], 0.0038))

parts.append(lathe("cuff", cuff, [(0, -0.135), (0.085, -0.135), (0.098, -0.122), (0.092, -0.07), (0.084, 0.0), (0.086, 0.025), (0, 0.025)]))
for z, r in ((-0.125, 0.096), (0.022, 0.084)):
    parts.append(tube("trim", glove, [(r * math.cos(a), r * math.sin(a), z) for a in [i * math.tau / 32 for i in range(32)]], 0.011, closed=True))


def front(x, z):
    r = 0.084 + max(0, -z) * 0.11
    return (x, math.sqrt(r * r - x * x) + 0.006, z)


for z in (-0.095, -0.06, -0.025):
    parts += [tube("lace", lace, [front(-0.028, z), front(0, z + 0.016), front(0.028, z + 0.032)], 0.0055),
              tube("lace", lace, [front(0.028, z), front(0, z + 0.016), front(-0.028, z + 0.032)], 0.0055)]
parts += [tube("tie", lace, [front(0, -0.09), front(s * 0.035, -0.118), front(s * 0.02, -0.14)], 0.005) for s in (-1, 1)]
join("Glove", *parts)

# ---- ring ---- 5 m square, canvas top at 0.2
canvas, apron, trim = mat("Canvas", "#cfe4ee", 0.85), mat("Apron", "#24476e", 0.6), mat("Trim", WHITE, 0.6)
yellow, coral, steel = mat("PadYellow", YELLOW, 0.35), mat("PadCoral", CORAL, 0.35), mat("Steel", "#2b3f58", 0.35, 0.5)
blue, ink = mat("RopeBlue", "#2f7fd0", 0.4), mat("Ink", INK, 0.6)
H, S = 0.2, 2.5
ring = [box("floor", canvas, (0, 0, H - 0.04), (2 * S + 0.3, 2 * S + 0.3, 0.08), round=0.03),
        box("skirt", apron, (0, 0, (H - 0.08) / 2), (2 * S + 0.24, 2 * S + 0.24, H - 0.08), round=0.01),
        box("band", trim, (0, 0, 0.065), (2 * S + 0.26, 2 * S + 0.26, 0.022), round=0.004),
        cyl("circle", apron, (0, 0, H + 0.001), 1.25, 0.003, round=0, sides=56),
        cyl("inner", canvas, (0, 0, H + 0.002), 1.16, 0.004, round=0, sides=56)]
star = [((0.6 if i % 2 == 0 else 0.26) * math.sin(i * math.pi / 5), (0.6 if i % 2 == 0 else 0.26) * math.cos(i * math.pi / 5)) for i in range(10)]
ring.append(slab("mark", yellow, star, 0.006, (0, 0, H), round=0))
for x in (-1, 1):
    for y in (-1, 1):
        pad = yellow if x < 0 else coral
        px, py = x * S, y * S
        ring += [cyl("post", steel, (px, py, H + 0.66), 0.055, 1.32, sides=16),
                 cyl("pad", pad, (px - x * 0.07, py - y * 0.07, H + 0.8), 0.13, 0.95, round=0.07, sides=24),
                 ball("cap", pad, (px, py, H + 1.36), 0.09, detail=16),
                 box("corner", pad, (px - x * 0.42, py - y * 0.42, H + 0.001), (0.7, 0.7, 0.004), round=0)]
for z, m in ((0.42, blue), (0.74, trim), (1.06, mat("RopeRed", RED, 0.4))):
    for k in range(4):
        c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
        pts = []
        for i in range(17):
            t = i / 16 * 2 - 1
            px, py = S - 0.04, t * (S - 0.04)
            pts.append((px * c - py * s, px * s + py * c, H + z - 0.05 * (1 - t * t)))
        ring.append(tube("rope", m, pts, 0.028))
join("Ring", *ring)


# ---- star burst ---- stands upright, facing -Y
def burst(name, m, r, d):
    pts = [((r if i % 2 == 0 else r * 0.52) * math.sin(i * math.pi / 9), (r if i % 2 == 0 else r * 0.52) * math.cos(i * math.pi / 9)) for i in range(18)]
    o = slab(name, m, pts, d, round=0.012)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, d / 2, 0)
    return bake(o)


join("Star", burst("a", mat("Burst", "#ff6f59", 0.4), 0.42, 0.05), burst("b", mat("BurstMid", "#ffd23d", 0.4), 0.34, 0.09),
     burst("c", mat("BurstCore", "#ffffff", 0.4), 0.21, 0.13))
export()
