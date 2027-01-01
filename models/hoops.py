"""Basketball: a match ball, a hoop on a steel post that slides along a floor rail, its net, and half a court. Real match sizes."""
from kit import *

turn = [i * math.tau / 64 for i in range(64)]

# ---- ball ---- size 7
R = 0.12
skin, seam = mat("Leather", "#a8633d", 0.6), mat("Seam", "#1c1a19", 0.7)
parts = [ball("leather", skin, size=R, detail=48)]
r = R * 0.9995
parts.append(tube("seam", seam, [(r * math.cos(a), r * math.sin(a), 0) for a in turn], 0.0021, closed=True))
parts.append(tube("seam", seam, [(0, r * math.cos(a), r * math.sin(a)) for a in turn], 0.0021, closed=True))
for s in (-1, 1):
    pts = []
    for a in turn:
        x = 0.76 - 0.34 * math.sin(a) ** 2
        w = math.sqrt(1 - x * x)
        pts.append((s * r * x, r * w * math.cos(a), r * w * math.sin(a)))
    parts.append(tube("seam", seam, pts, 0.0021, closed=True))
join("Ball", *parts)

# ---- stand ---- origin on the ground under the middle of the rim; the post is towards +Y. "Mine" takes the owner's colour.
H, RIM, FACE, POST = 3.05, 0.2286, 0.38, 1.25  # rim height and radius, then how far back the board's face and the post are
steel, white, mine, rubber = mat("Steel", STEEL, 0.45, 0.3), mat("Board", WHITE, 0.35), mat("Mine", BLUE, 0.45), mat("Rubber", RUBBER, 0.8)
W, TALL, LOW = 1.4, 0.95, H - 0.15  # the board and its bottom edge
mid = LOW + TALL / 2
parts = [box("board", white, (0, FACE + 0.02, mid), (W, 0.04, TALL), round=0.006, steps=2)]
for s in (-1, 1):
    parts += [box("edge", steel, (0, FACE + 0.022, mid + s * TALL / 2), (W + 0.05, 0.05, 0.025), round=0.005, steps=2),
              box("edge", steel, (s * W / 2, FACE + 0.022, mid), (0.025, 0.05, TALL + 0.025), round=0.005, steps=2),
              box("square", mine, (s * 0.28, FACE - 0.001, H + 0.225), (0.05, 0.004, 0.45), round=0),
              box("square", mine, (0, FACE - 0.001, H + 0.225 + s * 0.2), (0.61, 0.004, 0.05), round=0),
              box("arm", steel, (s * 0.16, (FACE + POST) / 2 + 0.02, H + 0.08), (0.05, POST - FACE - 0.04, 0.08), round=0.006, steps=2),
              tube("brace", mine, [(s * 0.06, FACE, H - 0.1), (s * 0.1, RIM * 0.9, H - 0.008)], 0.007)]
parts += [tube("rim", mine, [(RIM * math.cos(a), RIM * math.sin(a), H) for a in turn], 0.011, closed=True),
          box("bracket", mine, (0, (RIM + FACE) / 2 + 0.005, H - 0.005), (0.15, FACE - RIM, 0.02), round=0.004, steps=2),
          box("plate", mine, (0, FACE - 0.006, H - 0.055), (0.18, 0.012, 0.12), round=0.004, steps=2),
          box("back", steel, (0, FACE + 0.06, H + 0.08), (0.42, 0.04, 0.3), round=0.006, steps=2),
          box("head", steel, (0, POST, H + 0.08), (0.42, 0.16, 0.12), round=0.01, steps=2),
          tube("strut", steel, [(0, POST, H - 0.75), (0, FACE + 0.1, H - 0.02)], 0.025),
          box("post", steel, (0, POST, (H + 0.14) / 2), (0.14, 0.14, H + 0.14), round=0.015),
          box("foot", steel, (0, POST, 0.055), (0.62, 0.42, 0.05), round=0.008, steps=2)]
parts += [cyl("roller", rubber, (x, POST + y, 0.03), 0.03, 0.05, rot=(0, math.pi / 2, 0), round=0.004, sides=20) for x in (-0.24, 0.24) for y in (-0.13, 0.13)]
join("Stand", *parts)

# ---- net ---- diamonds of cord, its own part so it can stretch and sway
rope, N = mat("Rope", "#fbfbfa", 0.9), 12
rows = [(RIM, -0.008), (0.19, -0.1), (0.155, -0.2), (0.135, -0.3), (0.14, -0.42)]
def knot(i, j):
    a = (i + j * 0.5) * math.tau / N
    return (rows[j][0] * math.cos(a), rows[j][0] * math.sin(a), H + rows[j][1])
parts = [tube("rope", rope, [knot(i - k * j, j) for j in range(5)], 0.0048) for i in range(N) for k in (0, 1)]
join("Net", *parts, at=(0, 0, H))

# ---- court ---- painted on the terrace, and game z is -y here. The rims hang at y = 1.6; the baseline and free throw line sit where a real court has them.
paving, key, line, rail = mat("Concrete", "#b4b9b7"), mat("Key", "#7e8a90"), mat("Line", "#f6f6f3", 0.6), mat("Steel1", "#4a5056", 0.4, 0.6)
BASE, FREE, SIDE = 1.6 + 1.575, 1.6 - 4.225, 5.7
parts = [box("court", paving, (0, (BASE - 4.4) / 2 + 0.3, 0.002), (11.7, BASE + 4.4 + 0.6, 0.006), round=0),
         box("key", key, (0, (BASE + FREE) / 2, 0.0035), (4.9, BASE - FREE, 0.007), round=0)]
def stripe(x, y, w, d):
    parts.append(box("line", line, (x, y, 0.005), (w, d, 0.008), round=0))
stripe(0, BASE, 2 * SIDE, 0.05)
stripe(0, FREE, 4.9, 0.05)
for s in (-1, 1):
    stripe(s * 2.45, (BASE + FREE) / 2, 0.05, BASE - FREE)
    stripe(s * SIDE, (BASE - 4.4) / 2, 0.05, BASE + 4.4)
    for y in (0.85, 1.25, 2.1, 2.95):
        stripe(s * 2.53, BASE - y, 0.12, 0.05)
arc = [math.pi + i * math.pi / 48 for i in range(49)]
ring = [(k * math.cos(a), FREE + k * math.sin(a)) for k, way in ((1.8, arc), (1.75, arc[::-1])) for a in way]
parts.append(slab("circle", line, ring, 0.008, (0, 0, 0.001), round=0))
parts += [box("rail", rail, (0, 1.6 + POST + y, 0.008), (5.4, 0.04, 0.016), round=0.003, steps=1) for y in (-0.13, 0.13)]
join("Court", *parts)
export()
