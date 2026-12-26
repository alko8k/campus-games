"""The player: a toy figure with floating hands. The game moves Head, Body, HandL, HandR, FootL and FootR by name."""
from kit import *

skin, shirt, hair = mat("Skin", SKIN, 0.55), mat("Shirt", YELLOW, 0.6), mat("Hair", "#6b3f23", 0.7)
white, ink, shoe = mat("White", WHITE, 0.5), mat("Ink", INK, 0.35), mat("Shoe", "#f4f1e6", 0.5)
pants, blush, pupil, tongue = mat("Pants", "#24476e", 0.7), mat("Blush", "#ef9a80", 0.8), mat("Glint", "#ffffff", 0.2), mat("Mouth", "#8c2f33", 0.6)

# ---- head ---- (origin at the neck, so it nods and turns there)
N = 1.10
C = N + 0.27  # centre of the skull


def on_face(x, z, out=0.0):
    """A point on the front of the skull."""
    y = math.sqrt(max(0, 1 - (x / 0.30) ** 2 - (z / 0.285) ** 2)) * 0.28 + out
    return (x, -y, C + z)


parts = [ball("skull", skin, (0, 0, C), (0.30, 0.28, 0.285), detail=40)]
for s in (-1, 1):
    parts += [
        ball("ear", skin, (s * 0.295, 0.01, C - 0.02), (0.045, 0.05, 0.065), detail=16),
        ball("eye", ink, on_face(s * 0.095, 0.015, -0.004), (0.030, 0.016, 0.047), detail=16),
        ball("glint", pupil, on_face(s * 0.095 + 0.010, 0.034, 0.011), (0.009, 0.005, 0.011), detail=8),
        ball("cheek", blush, on_face(s * 0.170, -0.070, -0.008), (0.040, 0.011, 0.027), rot=(0, 0, s * 0.62), detail=14),
        tube("brow", hair, [on_face(s * (0.055 + i * 0.016), 0.105 + 0.014 * math.sin(i / 5 * math.pi), 0.004) for i in range(6)], 0.0095),
    ]
parts.append(ball("nose", skin, on_face(0, -0.045, 0.004), (0.026, 0.024, 0.022), detail=14))
head = join("Head", *parts, at=(0, 0, N))

smile = join("Smile", tube("smile", ink, [on_face(0.075 * math.cos(a), -0.095 + 0.045 * math.sin(a), 0.003) for a in [math.pi + i * math.pi / 12 for i in range(13)]], 0.0085), at=(0, 0, N))
ouch = join("Ouch", ball("o", tongue, on_face(0, -0.125, -0.002), (0.042, 0.016, 0.050), detail=18), at=(0, 0, N))

# ---- two hair styles ---- each is a cap cut from a slightly larger skull, plus clumps
def cap(name, point, normal, grow=1.07):
    o = ball(name, hair, (0, 0, 0), (0.30 * grow, 0.28 * grow, 0.285 * grow), detail=40)
    cut(o, point, normal)
    o.location = (0, 0.008, C + 0.008)
    return o


swoop = [cap("cap", (0, 0, 0.075), (0, -0.62, -0.78))]
for i, (x, z, w, turn) in enumerate([(-0.19, 0.155, 0.09, 0.5), (-0.08, 0.195, 0.11, 0.35), (0.05, 0.205, 0.115, 0.1), (0.17, 0.165, 0.09, -0.35)]):
    swoop.append(ball("lock", hair, (x, -0.165 - 0.02 * (i % 2), C + z), (w, 0.075, 0.062), rot=(0.5, turn, 0), detail=18))
swoop.append(ball("tuft", hair, (0.03, 0.02, C + 0.315), (0.05, 0.05, 0.05), detail=14))
hair_a = join("HairA", *swoop, at=(0, 0, N))

curls = [cap("cap", (0, 0, 0.055), (0, -0.55, -0.83), 1.04)]
for ring, (z, r, n) in enumerate([(0.10, 0.285, 13), (0.19, 0.235, 11), (0.265, 0.15, 7), (0.30, 0.0, 1)]):
    for i in range(n):
        a = i * math.tau / n + ring * 0.4
        x, y = r * math.cos(a), r * math.sin(a) * 0.95
        if ring == 0 and y < -0.15:
            continue
        curls.append(ball("curl", hair, (x, y + 0.01, C + z), 0.072, detail=12))
for s in (-1, 0, 1):
    curls.append(ball("curl", hair, (s * 0.10, -0.235 + abs(s) * 0.02, C + 0.185), 0.066, detail=12))
for i in range(7):
    a = math.pi * (0.08 + i * 0.14)
    curls.append(ball("curl", hair, (0.27 * math.cos(a), 0.25 * math.sin(a), C + 0.0), 0.066, detail=12))
hair_b = join("HairB", *curls, at=(0, 0, N))

# ---- body ---- a soft bell of a shirt with a stripe and collar
def bell(name, material, lo, hi, grow=0.0):
    shape = [(0.205, 0.44), (0.225, 0.50), (0.222, 0.60), (0.208, 0.72), (0.188, 0.84), (0.158, 0.95), (0.110, 1.04), (0.070, 1.09)]
    def r(z):
        for (r0, z0), (r1, z1) in zip(shape, shape[1:]):
            if z0 <= z <= z1:
                return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
        return shape[-1][0]
    zs = [lo + (hi - lo) * i / 24 for i in range(25)]
    return lathe(name, material, [(0, lo)] + [(r(z) + grow, z) for z in zs] + [(0, hi)])


torso = [bell("shirt", shirt, 0.44, 1.09), bell("stripe", white, 0.675, 0.735, 0.004), lathe("hem", shirt, [(0.19, 0.425), (0.212, 0.428), (0.220, 0.445), (0.214, 0.462), (0.19, 0.464)])]
torso.append(tube("collar", white, [(0.098 * math.cos(a), 0.098 * math.sin(a), 1.055) for a in [i * math.tau / 28 for i in range(28)]], 0.018, closed=True))
torso.append(ball("hips", pants, (0, 0, 0.44), (0.195, 0.175, 0.095), detail=24))
for o in torso:
    o.scale = (1, 0.88, 1)
    bake(o)
body = join("Body", *torso, at=(0, 0, 0.44))

# ---- feet and hands ---- each foot carries its leg
feet = []
for s, name in ((1, "FootL"), (-1, "FootR")):
    leg = cyl("leg", pants, (s * 0.095, 0, 0.25), 0.078, 0.34, 0.088, round=0.02)
    sole = ball("sole", white, (s * 0.095, -0.045, 0.035), (0.088, 0.142, 0.038), detail=20)
    top = ball("shoe", shoe, (s * 0.095, -0.035, 0.062), (0.080, 0.128, 0.062), detail=20)
    toe = ball("toe", shirt, (s * 0.095, -0.098, 0.066), (0.066, 0.068, 0.046), detail=16)
    feet.append(join(name, leg, sole, top, toe, at=(s * 0.095, 0, 0.42)))

# Hands grip along their own up axis: whatever is held goes straight up from the hand's origin.
hands = []
for s, name in ((1, "HandL"), (-1, "HandR")):
    x = s * 0.36
    fist = [ball("palm", skin, (x, 0, 0.72), (0.070, 0.078, 0.080), detail=20), ball("thumb", skin, (x - s * 0.030, -0.066, 0.745), (0.026, 0.040, 0.028), rot=(0, 0, s * 0.5), detail=12)]
    for i in range(4):
        fist.append(ball("finger", skin, (x + s * 0.034, -0.052, 0.678 + i * 0.030), (0.044, 0.030, 0.018), detail=12))
    fist.append(tube("cuff", shirt, [(x + 0.052 * math.cos(a), 0.052 * math.sin(a) + 0.016, 0.648) for a in [i * math.tau / 20 for i in range(20)]], 0.017, closed=True))
    hands.append(join(name, *fist, at=(x, 0, 0.72)))

group("Person", head, smile, ouch, hair_a, hair_b, body, *feet, *hands)
export()
