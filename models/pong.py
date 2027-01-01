"""Ping pong table, paddle and ball. The table is the size used in matches."""
from kit import *

top, line, frame, net = mat("Top", "#26333d", 0.65), mat("Line", WHITE, 0.5), mat("Steel", STEEL, 0.45, 0.3), mat("Net", "#dfe3e5", 0.9)
L, W, T = 2.74, 1.525, 0.76
parts = [box("top", top, (0, 0, T - 0.0125), (L, W, 0.025), round=0.003, steps=2)]
for y in (-W / 2 + 0.011, 0, W / 2 - 0.011):
    parts.append(box("line", line, (0, y, T + 0.0004), (L - 0.004, 0.02 if y else 0.004, 0.001), round=0))
for x in (-L / 2 + 0.011, L / 2 - 0.011):
    parts.append(box("line", line, (x, 0, T + 0.0004), (0.02, W - 0.004, 0.001), round=0))
# A steel apron set in from the edge, and two square-tube legs at each end joined by a rail near the floor.
for s in (-1, 1):
    parts.append(box("apron", frame, (0, s * (W / 2 - 0.09), T - 0.05), (L - 0.2, 0.03, 0.05), round=0.003, steps=2))
    parts.append(box("apron", frame, (s * (L / 2 - 0.1), 0, T - 0.05), (0.03, W - 0.15, 0.05), round=0.003, steps=2))
    x = s * (L / 2 - 0.34)
    for y in (-0.56, 0.56):
        parts += [box("leg", frame, (x, y, 0.365), (0.045, 0.045, 0.69), round=0.005, steps=2), cyl("foot", mat("Rubber", RUBBER, 0.8), (x, y, 0.012), 0.034, 0.024, round=0.004, sides=20)]
    parts.append(box("rail", frame, (x, 0, 0.16), (0.03, 1.08, 0.03), round=0.004, steps=2))
parts.append(box("spine", frame, (0, 0, T - 0.05), (0.04, W - 0.2, 0.05), round=0.003, steps=2))

# The net is real thread, a 2 cm mesh, with a white tape on top and slim clamps at the sides.
H, HALF = 0.1525, W / 2 + 0.1525
def thread(a, b):
    a, b = Vector(a), Vector(b)
    size = [max(0.0014, abs(q)) for q in b - a]
    return box("thread", net, (a + b) / 2, size, round=0)
across, up = round(2 * HALF / 0.02), 7
parts += [thread((0, -HALF + i * 2 * HALF / across, T + 0.004), (0, -HALF + i * 2 * HALF / across, T + H - 0.01)) for i in range(1, across)]
parts += [thread((0, -HALF, T + 0.004 + k * 0.02), (0, HALF, T + 0.004 + k * 0.02)) for k in range(up)]
parts.append(box("tape", line, (0, 0, T + H - 0.007), (0.006, 2 * HALF, 0.015), round=0.002, steps=2))
for s in (-1, 1):
    parts += [cyl("post", frame, (0, s * HALF, T + 0.055), 0.009, 0.205, round=0.003, sides=20), box("arm", frame, (0, s * (HALF - 0.075), T - 0.038), (0.022, 0.17, 0.014), round=0.003, steps=2),
              box("clamp", frame, (0, s * (W / 2 - 0.02), T - 0.03), (0.05, 0.05, 0.012), round=0.003, steps=2)]
join("Table", *parts)

# The paddle goes straight up from the hand, a quarter larger than life so it reads from across the table.
G = 1.25
red, black, ply, grip, seam = mat("RubberRed", "#a8322b"), mat("RubberBlack", RUBBER), mat("OakPly", OAK), mat("Oak1", "#b8946a"), mat("OakDark", "#6e5238")
R, NECK, LOW = 0.077 * G, 0.0145 * G, 0.092 * G  # half the blade's width, half the neck's width, and how far below the middle the neck is
def outline(grow=0.0, flat=None):
    """The blade: nearly round, a touch taller than wide, running into the neck in a smooth curve. flat cuts the rubber off straight."""
    side = []
    for i in range(41):
        a = math.pi / 2 - (math.pi / 2 + 0.92) * i / 40
        side.append((R * math.cos(a), R * 1.04 * math.sin(a)))
    (x0, y0), n = side[-1], 8
    side += [(NECK + (x0 - NECK) * (1 - t) ** 2.2, y0 + (-LOW - y0) * t) for t in [k / n for k in range(1, n + 1)]]
    side = [(x + (grow if x > 0 else 0), y + grow * (y / R)) for x, y in side if flat is None or y > flat]
    return side + [(-x, y) for x, y in reversed(side) if x > 1e-6]
C = 0.075 * G + LOW  # height of the blade's middle above the hand
def blade(name, m, depth, at, round=0.001, **shape):
    o = slab(name, m, outline(**shape), depth, round=round)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, at, C)
    return bake(o)
w, r = 0.0062 * G, 0.004 * G  # thickness of the wood and of each rubber
handle = slab("handle", grip, [(0.0142 * G, 0.05 * G), (0.0135 * G, 0.0), (0.017 * G, -0.05 * G), (-0.017 * G, -0.05 * G), (-0.0135 * G, 0.0), (-0.0142 * G, 0.05 * G)], 0.023 * G, round=0.006)
handle.rotation_euler, handle.location = (math.pi / 2, 0, 0), (0, 0.0115 * G, 0.03 * G)
join("Paddle", blade("wood", ply, w, w / 2), blade("front", black, r, -w / 2, grow=-0.0012, flat=-0.068 * G), blade("back", red, r, w / 2 + r, grow=-0.0012, flat=-0.068 * G),
     bake(handle), box("stripe", seam, (0, 0, 0.03 * G), (0.0035, 0.0245 * G, 0.075 * G), round=0.001, steps=1))
ball("Ball", mat("BallWhite", "#fbfbf8", 0.45), size=0.028, detail=32)
export()
