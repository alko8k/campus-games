"""Outdoor bowling lane, pin, ball, pin canopy and ball return. Blender +Y runs down the lane, away from the bowler."""
from kit import *

LY, END = 0.08, 4.2  # lane surface height, and where the front pin stands (bowling.js uses the same)


def glow(name, color):
    m = mat(name, color, 0.3)
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Emission Color"].default_value = p.inputs["Base Color"].default_value
    p.inputs["Emission Strength"].default_value = 0.9
    return m


white, red, ink = mat("PinWhite", WHITE, 0.25), mat("PinRed", RED, 0.3), mat("Ink", INK, 0.4)

# ---- pin ---- 0.52 tall, origin at its base
profile = [(0, 0), (0.048, 0), (0.058, 0.012), (0.074, 0.06), (0.087, 0.12), (0.088, 0.165), (0.080, 0.22), (0.062, 0.275), (0.043, 0.32),
           (0.035, 0.345), (0.0345, 0.36), (0.035, 0.375), (0.036, 0.385), (0.038, 0.40), (0.041, 0.42), (0.049, 0.45), (0.052, 0.475), (0.046, 0.50), (0.030, 0.516), (0, 0.522)]
pin = lathe("Pin", white, profile, sides=28)
pin.data.materials.append(red)
for f in pin.data.polygons:
    z = f.center.z
    if 0.33 < z < 0.36 or 0.375 < z < 0.40:
        f.material_index = 1

# ---- ball ---- radius 0.15, origin at the centre, with three finger holes
R = 0.15
skin = mat("BallColor", "#ffc53d", 0.18)
parts = [ball("shell", skin, size=R, detail=24)]
for dx, dz in [(-0.22, 0.62), (0.22, 0.62), (0.0, 0.24)]:
    d = Vector((dx, -0.75, dz)).normalized()
    turn = d.to_track_quat("Z", "Y").to_euler()
    parts.append(ball("hole", ink, d * (R * 0.985), (0.023, 0.023, 0.007), rot=turn, detail=16))
    side = d.orthogonal().normalized()
    other = d.cross(side)
    rim = [d * (R * 0.995) + (side * math.cos(a) + other * math.sin(a)) * 0.025 for a in [i * math.tau / 18 for i in range(18)]]
    parts.append(tube("rim", ink, rim, 0.004, closed=True))
join("Ball", *parts)

# ---- lane on its pier ----
maple, maple2, gutter, rail, trim = mat("Maple", "#f0c682", 0.16), mat("Maple2", "#e2ae68", 0.16), mat("Gutter", "#22324a", 0.55), mat("Rail", "#1f7f8c", 0.35), mat("Trim", WHITE, 0.4)
plank, plank2, post, arrow = mat("Plank", "#b98556", 0.8), mat("Plank2", "#a8744a", 0.8), mat("Post", DARKWOOD, 0.9), mat("Arrow", "#c8503a", 0.4)
parts = []
y = -3.6
i = 0
while y < END + 1.9:
    parts.append(box("plank", plank if i % 3 else plank2, (0, y, -0.05), (5.4, 0.29, 0.1), round=0.012, steps=1))
    y += 0.3
    i += 1
for x in (-2.55, 2.55):
    for py in (-3.2, -0.6, 2.0, 4.6, 5.9):
        parts += [cyl("pile", post, (x, py, -0.4), 0.09, 1.0, sides=10, round=0), cyl("cap", trim, (x, py, 0.11), 0.11, 0.06, sides=14)]
HALF, BACK, FRONT = 0.97, END + 1.15, -2.6
n = 15
w = HALF * 2 / n
for k in range(n):
    parts.append(box("board", maple if k % 2 else maple2, (-HALF + w * (k + 0.5), (BACK + FRONT) / 2, LY / 2), (w - 0.006, BACK - FRONT, LY), round=0, steps=1))
parts.append(box("seam", post, (0, (BACK + FRONT) / 2, LY / 2 - 0.004), (HALF * 2, BACK - FRONT, LY - 0.012), round=0))
parts.append(box("foul", arrow, (0, 0, LY), (HALF * 2, 0.035, 0.004), round=0))
for k in range(-3, 4):
    x, y = k * 0.22, 1.85 - abs(k) * 0.17
    parts.append(slab("arrow", arrow, [(x - 0.045, y), (x, y + 0.2), (x + 0.045, y), (x, y + 0.04)], 0.004, (0, 0, LY - 0.001), round=0))
for k in range(-4, 5):
    parts.append(cyl("dot", arrow, (k * 0.17, 0.6, LY), 0.018, 0.006, round=0, sides=12))
for s in (-1, 1):
    mid = (BACK + FRONT) / 2
    parts += [box("trough", gutter, (s * 1.10, mid, 0.012), (0.26, BACK - FRONT, 0.024), round=0.005, steps=1),
              box("lip", gutter, (s * 0.985, mid, 0.045), (0.028, BACK - FRONT, 0.07), round=0.01),
              box("wall", rail, (s * 1.29, mid, 0.08), (0.13, BACK - FRONT, 0.17), round=0.04),
              box("cap", trim, (s * 1.29, mid, 0.185), (0.06, BACK - FRONT, 0.05), round=0.02, steps=2),
              ball("end", trim, (s * 1.29, FRONT, 0.19), size=0.055, detail=10)]
parts.append(box("pit", gutter, (0, BACK + 0.2, 0.012), (2.7, 0.42, 0.024), round=0))
join("Lane", *parts)

# ---- canopy over the pin deck ---- origin on the deck, under the middle of the back curtain
navy, curtain, sun, coral, bulb = mat("Navy", INK, 0.5), mat("Curtain", "#17405e", 0.85), mat("Sun", YELLOW, 0.4), mat("Coral", CORAL, 0.4), glow("Bulb", "#fff0b0")
parts = [box("back", curtain, (0, 0.04, 0.42), (2.7, 0.08, 0.84), round=0.02)]
for k in range(13):
    parts.append(cyl("fold", curtain, (-1.2 + k * 0.2, 0.0, 0.42), 0.05, 0.8, sides=10, round=0))
for s in (-1, 1):
    parts += [cyl("post", trim, (s * 1.42, 0, 0.62), 0.075, 1.24), ball("knob", coral, (s * 1.42, 0, 1.3), size=0.11, detail=16)]
    parts += [cyl("band", coral, (s * 1.42, 0, z), 0.082, 0.09, sides=20, round=0) for z in (0.25, 0.55, 0.85)]


def arch(x):
    return 1.30 + 0.30 * math.cos(x / 1.36 * math.pi / 2)


def board(name, m, outline, depth, y):
    o = slab(name, m, outline, depth, round=0.02)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, y, 0)
    return bake(o)


xs = [-1.36 + i * 2.72 / 24 for i in range(25)]
parts.append(board("sign", coral, [(-1.36, 0.88), (1.36, 0.88)] + [(x, arch(x)) for x in reversed(xs)], 0.09, 0.03))
parts.append(board("panel", navy, [(-1.2, 0.98), (1.2, 0.98)] + [(x * 1.2 / 1.36, arch(x) - 0.11) for x in reversed(xs)], 0.04, -0.04))
star = [((0.22 if i % 2 == 0 else 0.10) * math.sin(i * math.pi / 5), 1.23 + (0.22 if i % 2 == 0 else 0.10) * math.cos(i * math.pi / 5)) for i in range(10)]
parts.append(board("star", sun, star, 0.05, -0.07))
for s in (-1, 1):
    parts += [ball("dot", sun, (s * 0.46, -0.09, 1.23), (0.085, 0.03, 0.085), detail=14), ball("dot", trim, (s * 0.76, -0.09, 1.19), (0.065, 0.025, 0.065), detail=14), ball("dot", coral, (s * 0.99, -0.09, 1.15), (0.045, 0.02, 0.045), detail=14)]
for i in range(19):
    x = -1.30 + i * 2.6 / 18
    parts.append(ball("bulb", bulb, (x, -0.075, arch(x) - 0.052), size=0.033, detail=8))
for i in range(15):
    parts.append(ball("bulb", bulb, (-1.19 + i * 0.17, -0.075, 0.93), size=0.028, detail=8))
join("Canopy", *parts)

# ---- ball return ---- origin on the deck, runs along the lane
parts = [box("base", rail, (0, 0, 0.11), (0.36, 1.0, 0.22), round=0.07), box("stripe", trim, (0, 0, 0.15), (0.372, 0.9, 0.035), round=0.008)]
for x in (-0.09, 0.09):
    parts.append(tube("track", trim, [(x, -0.5, 0.30), (x, 0.2, 0.30)], 0.022))
    parts += [cyl("strut", trim, (x, py, 0.25), 0.018, 0.1) for py in (-0.45, 0.15)]
parts.append(ball("hood", coral, (0, 0.38, 0.26), (0.19, 0.20, 0.21), detail=18))
parts.append(ball("mouth", ink, (0, 0.22, 0.30), (0.12, 0.06, 0.12), detail=14))
for i, c in enumerate([CORAL, "#7b5cd6", "#3fae6a"]):
    parts.append(ball("spare", mat(f"Spare{i}", c, 0.18), (0, -0.40 + i * 0.245, 0.405), size=0.12, detail=20))
    parts += [ball("h", ink, (dx, -0.40 + i * 0.245 - 0.03, 0.517), (0.017, 0.017, 0.008), detail=8) for dx in (-0.03, 0.03)]
join("Return", *parts)
export()
