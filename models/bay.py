"""Scenery shared by every game: a concrete terrace, a conifer and a rock."""
from kit import *
from kit import _finish
from mathutils import noise

# A conifer: a thin trunk, and whorls of drooping boughs, each a spine with hanging sprays on both sides.
bark, needles = mat("Trunk", "#5d5047", 0.9), [mat("Needle0", "#35463a", 0.95), mat("Needle1", "#415443", 0.95)]
parts = [cyl("trunk", bark, (0, 0, 1.66), 0.085, 3.32, 0.006, sides=8, round=0)]
for shade in (0, 1):
    bm = bmesh.new()
    for i in range(shade, 34, 2):
        t = i / 33
        z, reach = 0.5 + 2.9 * t, 0.98 * (1 - t) ** 0.85 + 0.09
        for k in range(round(11 - 4 * t)):
            a, out = random.uniform(0, math.tau), reach * random.uniform(0.65, 1.12)
            side, ahead = Vector((-math.sin(a), math.cos(a), 0)), Vector((math.cos(a), math.sin(a), 0))
            spine = lambda s: ahead * (out * s) + Vector((0, 0, z + 0.10 * out * s - 0.42 * out * s * s))
            for j in range(3):
                s, w = j / 3, (0.19 * out + 0.035) * (1 - 0.25 * j)
                for d in (-1, 1):
                    tip = spine(min(1, s + 0.5)) + side * (d * w) - Vector((0, 0, w * random.uniform(0.35, 0.9)))
                    bm.faces.new([bm.verts.new(p) for p in ((spine(s), tip, spine(s + 1 / 3)) if d > 0 else (spine(s + 1 / 3), tip, spine(s)))])
    me = bpy.data.meshes.new("boughs")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("boughs", me)
    bpy.context.collection.objects.link(o)
    needles[shade].use_backface_culling = False
    parts.append(_finish(o, "boughs", needles[shade], smooth=False))
join("Fir", *parts)

stone = ball("Rock", mat("Rock", GREY, 0.9), (0, 0, 0.18), (0.6, 0.45, 0.4), detail=28)
for v in stone.data.vertices:
    v.co *= 1 + 0.26 * noise.noise(v.co * 2.6) + 0.07 * noise.noise(v.co * 9)

# A 12 x 9 m terrace of 1.5 m paving slabs, top at height zero, centred on the origin, on a base that goes down into the water.
paving = [mat("Concrete0", CONCRETE), mat("Concrete1", "#d2d3d0"), mat("Concrete2", "#dadbd8")]
slabs = [box("slab", random.choice(paving), (-5.25 + 1.5 * x, -3.75 + 1.5 * y, -0.05), (1.495, 1.495, 0.1), round=0) for x in range(8) for y in range(6)]
join("Deck", *slabs, box("base", mat("ConcreteBase", "#8b8e8d"), (0, 0, -1.004), (11.98, 8.98, 2), round=0))
export()
