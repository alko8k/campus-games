"""Arms: one metre long along their own up axis, so the game can stretch each one from joint to joint."""
from kit import *

skin, shirt = mat("Skin", SKIN, 0.55), mat("Shirt", YELLOW, 0.6)

upper = join("Upper", lathe("sleeve", shirt, [(0, -0.12), (0.045, -0.08), (0.062, 0.02), (0.064, 0.4), (0.060, 0.95), (0.056, 1.02), (0, 1.03)]))
fore = join(
    "Fore",
    lathe("skin", skin, [(0, -0.1), (0.038, -0.06), (0.047, 0.05), (0.049, 0.3), (0.040, 0.75), (0.033, 1.0), (0, 1.02)]),
    lathe("cuff", shirt, [(0.03, -0.12), (0.055, -0.1), (0.060, 0.0), (0.060, 0.16), (0.052, 0.18)]),
)
export()
