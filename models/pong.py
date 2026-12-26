"""Ping pong table, paddle and ball, at real size."""
from kit import *

top, line, frame, net = mat("Top", "#1c6d8c", 0.42), mat("Line", WHITE, 0.5), mat("Frame", "#2b3f58", 0.4, 0.3), mat("Net", "#e9f1f5", 0.8, alpha=0.62)
L, W, T = 2.74, 1.525, 0.76
parts = [box("top", top, (0, 0, T - 0.02), (L, W, 0.04), round=0.012), box("apron", frame, (0, 0, T - 0.075), (L - 0.12, W - 0.12, 0.07), round=0.01)]
for y in (-W / 2 + 0.012, 0, W / 2 - 0.012):
    parts.append(box("line", line, (0, y, T + 0.0008), (L - 0.012, 0.02 if y else 0.008, 0.002), round=0))
for x in (-L / 2 + 0.012, L / 2 - 0.012):
    parts.append(box("line", line, (x, 0, T + 0.0008), (0.02, W - 0.012, 0.002), round=0))
for x in (-0.95, 0.95):
    for y in (-0.55, 0.55):
        parts += [cyl("leg", frame, (x, y, 0.36), 0.032, 0.68), cyl("foot", line, (x, y, 0.02), 0.05, 0.04)]
    parts.append(tube("bar", frame, [(x, -0.55, 0.2), (x, 0.55, 0.2)], 0.018))
parts += [box("net", net, (0, 0, T + 0.076), (0.008, W + 0.2, 0.15), round=0), box("tape", line, (0, 0, T + 0.152), (0.02, W + 0.24, 0.018), round=0.004)]
parts += [cyl("post", frame, (0, s * (W / 2 + 0.12), T + 0.07), 0.016, 0.2) for s in (-1, 1)]
join("Table", *parts)

# The paddle goes straight up from the hand, larger than life so it reads from across a room.
red, black, grip = mat("Rubber", RED, 0.75), mat("Back", "#22262e", 0.75), mat("Grip", "#b98350", 0.55)
face = [(0.155 * math.cos(a), 0.175 * math.sin(a)) for a in [i * math.tau / 40 for i in range(40)]]
def blade(name, m, d, grow, at):
    o = slab(name, m, [(x * grow, y * grow) for x, y in face], d, round=0.006)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, at, 0.27)
    return bake(o)
join("Paddle", blade("wood", grip, 0.022, 1.0, 0.011), blade("front", red, 0.014, 0.95, -0.010), blade("back", black, 0.014, 0.95, 0.024),
     box("handle", grip, (0, 0, 0.045), (0.05, 0.04, 0.19), round=0.016))
ball("Ball", mat("BallWhite", "#ffffff", 0.35), size=0.045)
export()
