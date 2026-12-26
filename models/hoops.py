"""Basketball: the ball, a hoop on a rolling stand, its net, and a painted court."""
from kit import *

# ---- ball ---- (radius 0.18, larger than life so it reads from across a room)
R = 0.18
skin, seam = mat("Leather", "#e8792b", 0.6), mat("Seam", "#241c1c", 0.6)
angles = [i * math.tau / 56 for i in range(56)]
parts = [ball("leather", skin, size=R, detail=40)]
r = R * 1.001
parts.append(tube("seam", seam, [(r * math.cos(a), r * math.sin(a), 0) for a in angles], 0.0055, closed=True))
parts.append(tube("seam", seam, [(0, r * math.cos(a), r * math.sin(a)) for a in angles], 0.0055, closed=True))
for s in (-1, 1):
    pts = []
    for a in angles:
        x = 0.76 - 0.34 * math.sin(a) ** 2
        w = math.sqrt(1 - x * x)
        pts.append((s * r * x, r * w * math.cos(a), r * w * math.sin(a)))
    parts.append(tube("seam", seam, pts, 0.0055, closed=True))
join("Ball", *parts)

# ---- stand, backboard and rim ---- origin on the ground under the middle of the rim; the backboard is towards +Y
H, RIM = 2.45, 0.32
steel, pad, rubber = mat("Steel", "#2b3f58", 0.35, 0.4), mat("Pad", "#1f7a8c", 0.75), mat("Tyre", "#1d222b", 0.8)
white, red, orange, weight = mat("Board", WHITE, 0.3), mat("Square", RED, 0.45), mat("Rim", "#ff6a1f", 0.35, 0.2), mat("Weight", "#ffc53d", 0.5)
BY, BW, BH, BZ = RIM + 0.09, 1.34, 0.92, H + 0.27
parts = [box("board", white, (0, BY, BZ), (BW, 0.05, BH), round=0.015)]
for z in (-BH / 2, BH / 2):
    parts.append(box("edge", steel, (0, BY, BZ + z), (BW + 0.09, 0.09, 0.085), round=0.03))
for x in (-BW / 2, BW / 2):
    parts.append(box("edge", steel, (x, BY, BZ + x * 0), (0.085, 0.09, BH + 0.085), round=0.03))
for z in (H + 0.06, H + 0.42):
    parts.append(box("square", red, (0, BY - 0.028, z), (0.54, 0.008, 0.04), round=0.002))
for x in (-0.25, 0.25):
    parts.append(box("square", red, (x, BY - 0.028, H + 0.24), (0.04, 0.008, 0.4), round=0.002))
parts.append(tube("rim", orange, [(RIM * math.cos(a), RIM * math.sin(a), H) for a in angles], 0.026, closed=True))
parts.append(box("bracket", orange, (0, RIM + 0.035, H - 0.02), (0.2, 0.08, 0.09), round=0.015))
for x in (-0.12, 0.12):
    parts.append(tube("brace", orange, [(x * 0.6, BY - 0.02, H - 0.13), (x * 1.6, RIM * 0.82, H - 0.015)], 0.014))
PY = 0.92  # where the pole stands
parts.append(tube("pole", steel, [(0, PY, 0.2), (0, PY, H - 0.15), (0, PY - 0.14, H + 0.12), (0, BY + 0.03, H + 0.18)], 0.065))
parts.append(tube("strut", steel, [(0, PY, H - 0.55), (0, BY + 0.03, H - 0.08)], 0.035))
parts.append(cyl("pad", pad, (0, PY, 1.02), 0.135, 1.35, round=0.05))
for z in (0.62, 1.42):
    parts.append(cyl("band", white, (0, PY, z), 0.139, 0.06, round=0.008))
parts.append(box("base", steel, (0, PY, 0.19), (0.88, 0.62, 0.17), round=0.06))
for x in (-0.24, 0.24):
    parts.append(box("bag", weight, (x, PY, 0.34), (0.36, 0.46, 0.15), round=0.07))
for x in (-0.47, 0.47):
    for y in (PY - 0.24, PY + 0.24):
        parts.append(cyl("wheel", rubber, (x, y, 0.11), 0.11, 0.09, rot=(0, math.pi / 2, 0), round=0.03))
        parts.append(cyl("hub", white, (x * 1.11, y, 0.11), 0.04, 0.02, rot=(0, math.pi / 2, 0), round=0.005))
join("Stand", *parts)

# ---- net ---- diamonds of rope, its own part so it can stretch and sway
rope, N = mat("Rope", "#ffffff", 0.8), 12
rows = [(RIM, 0), (0.27, -0.11), (0.225, -0.22), (0.195, -0.33), (0.205, -0.43)]
def knot(i, j):
    a = (i + j * 0.5) * math.tau / N
    return (rows[j][0] * math.cos(a), rows[j][0] * math.sin(a), H + rows[j][1])
parts = []
for i in range(N):
    parts.append(tube("rope", rope, [knot(i, j) for j in range(5)], 0.0085))
    parts.append(tube("rope", rope, [knot(i - j, j) for j in range(5)], 0.0085))
parts.append(tube("rope", rope, [knot(i, 4) for i in range(N)], 0.0085, closed=True))
join("Net", *parts, at=(0, 0, H))

# ---- court ---- in game terms it runs from z = -3 to 4, and game z is -y here
clay, key, paint_ = mat("Clay", "#a9503a", 0.85), mat("Key", "#8a3d2e", 0.85), mat("Line", WHITE, 0.6)
parts = [box("court", clay, (0, -0.5, 0.004), (4.5, 7, 0.012), round=0.004)]
FT, BASE, T = -0.9, 2.7, 0.012  # free throw line and baseline
parts.append(box("key", key, (0, (FT + BASE) / 2, 0.011), (1.9, BASE - FT, 0.004), round=0))
def stripe(x, y, w, d):
    parts.append(box("line", paint_, (x, y, T), (w, d, 0.006), round=0))
for x in (-2.12, 2.12):
    stripe(x, -0.5, 0.06, 6.7)
for y in (BASE, -3.85):
    stripe(0, y, 4.3, 0.06)
for x in (-0.95, 0.95):
    stripe(x, (FT + BASE) / 2, 0.055, BASE - FT)
    for i in range(3):
        stripe(x * 1.11, FT + 0.8 + i * 0.6, 0.16, 0.055)
stripe(0, FT, 1.9, 0.06)
parts.append(lathe("circle", paint_, [(0.72, T), (0.72, T + 0.004), (0.78, T + 0.004), (0.78, T), (0.72, T)], at=(0, FT, 0), sides=64))
join("Court", *parts)
export()
