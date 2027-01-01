"""Shared Blender helpers. Every model script does `from kit import *`, builds objects, then calls export().

Run one with Blender's Python (pip install bpy): python models/person.py
Blender is Z up, and models face -Y. In the game that becomes Y up, facing +Z. One unit is one metre.

The first word of a material's name picks its surface in the game (SURFACES in world.js), which adds a fine texture at real
size and sets the roughness. Colour and metalness come from here. Anything may follow the word: Oak, Oak1, OakLegs.
    Oak       timber, grain along the longer side of each face     OAK, OAK_DARK
    Concrete  paving, courts, walls                                CONCRETE, GREY
    Steel     painted metal; metal=0.6 or more for bare metal      STEEL, WHITE
    Fabric    knitted or woven cloth, nets of cloth, mats          any
    Leather   gloves, balls, wrapped grips                         any
    Rubber    matt rubber, tyres, floor tiles                      RUBBER
    Grass     lawn                                                 GRASS
    Stone     rock, bark                                           GREY
Any other name stays perfectly smooth, with the roughness given here: right for paint, plastic, glass, lines and lettering.
For two shades of one thing, use Oak0 and Oak1: the last letter also moves the texture, so neighbours never match.
BLUE and VERMILION are for the two players only. Everything else stays in the quiet colours below.

models/sky.bin, the light in every scene, is "Blouberg Sunrise 2" by Greg Zaal, Poly Haven, CC0
(https://polyhaven.com/a/blouberg_sunrise_2), made cooler and shrunk to 256 x 128 pixels of RGB9E5, bottom row first.
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Vector

CONCRETE, WHITE, OAK, STEEL = "#d6d7d4", "#efefec", "#cbb08a", "#2a2e33"
OAK_DARK, RUBBER, GRASS, GREY, INK = "#8c7354", "#1e2124", "#66755a", "#8b9093", "#14171a"
BLUE, VERMILION = "#1f5fe0", "#d9411e"  # side 0 and side 1
SKIN = "#f0c39c"
# The names from before, until every model has moved over.
YELLOW, CORAL, WOOD, DARKWOOD, GREEN, RED = BLUE, VERMILION, OAK, OAK_DARK, GRASS, VERMILION

bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(7)


def mat(name, color, rough=0.5, metal=0.0, alpha=1.0):
    """A plain material. Names matter: the game recolours Shirt, Skin and Hair for each player."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    rgb = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Alpha"].default_value = alpha
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    return m


def _finish(o, name, material, smooth=True):
    o.name = o.data.name = name
    if material:
        o.data.materials.append(material)
    if smooth:
        o.data.shade_smooth()
    return o


def _apply(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return o


def bake(o):
    """Fold rotation and scale into the mesh, keeping the origin where it is."""
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


def ball(name, material, at=(0, 0, 0), size=(1, 1, 1), rot=(0, 0, 0), detail=28):
    """A sphere or ellipsoid. size is the radius on each axis."""
    size = (size,) * 3 if isinstance(size, (int, float)) else size
    bpy.ops.mesh.primitive_uv_sphere_add(segments=detail, ring_count=max(6, detail // 2), location=at, rotation=rot)
    o = bpy.context.object
    o.scale = size
    return bake(_finish(o, name, material))


def box(name, material, at=(0, 0, 0), size=(1, 1, 1), rot=(0, 0, 0), round=0.02, steps=3):
    """A box with rounded edges. size is the full width on each axis."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bake(_finish(o, name, material))
    if round:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method, b.harden_normals = round, steps, "NONE", True
        _apply(o)
    return o


def cyl(name, material, at=(0, 0, 0), r=0.5, h=1.0, r2=None, rot=(0, 0, 0), round=0.01, sides=32):
    """An upright cylinder, or a cone if r2 (the top radius) differs. `at` is its centre."""
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r, radius2=r if r2 is None else r2, depth=h, location=at, rotation=rot)
    o = bake(_finish(bpy.context.object, name, material))
    if round:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit, b.harden_normals = round, 3, "ANGLE", 0.7, True
        _apply(o)
    return o


def lathe(name, material, profile, at=(0, 0, 0), sides=36):
    """Spin a list of (radius, height) points around the vertical axis. Best for pins, cups, bodies and bells."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in [i * math.tau / sides for i in range(sides)]] if r > 1e-5 else [bm.verts.new((0, 0, z))] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            corners = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            corners = list(dict.fromkeys(corners))
            if len(corners) > 2:
                bm.faces.new(corners)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = at
    bpy.context.collection.objects.link(o)
    return _finish(o, name, material)


def tube(name, material, points, r=0.02, at=(0, 0, 0), closed=False):
    """A round rod through a list of points. Use it for smiles, handles, rims, ropes and nets."""
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = "3D", r, 3, True
    s = c.splines.new("POLY")
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points):
        p.co = (*q, 1)
    s.use_cyclic_u = closed
    o = bpy.data.objects.new(name, c)
    o.location = at
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    return _finish(bpy.context.object, name, material)


def slab(name, material, outline, h, at=(0, 0, 0), round=0.01):
    """A flat shape from (x, y) outline points, `h` thick, standing up from `at`."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in outline])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in top["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = at
    bpy.context.collection.objects.link(o)
    _finish(o, name, material)
    if round:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit, b.harden_normals = round, 3, "ANGLE", 0.5, True
        _apply(o)
    return o


def cut(o, point, normal):
    """Slice off everything on the side the normal points to, and cap the hole. Point is in the object's own space."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=point, plane_no=normal, clear_outer=True)
    edges = [e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    bmesh.ops.holes_fill(bm, edges=edges)
    bm.to_mesh(o.data)
    bm.free()
    return o


def join(name, *parts, at=None):
    """Merge parts into one object, keeping their materials. `at` sets its origin, which is what it turns around."""
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.context.scene.cursor.location = at if at is not None else (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return o


def group(name, *children, at=(0, 0, 0)):
    """An empty that holds children, so the game can move them together and still find each one by name."""
    e = bpy.data.objects.new(name, None)
    e.location = at
    bpy.context.collection.objects.link(e)
    bpy.context.view_layer.update()
    for c in children:
        c.parent = e
        c.matrix_parent_inverse = e.matrix_world.inverted()
    return e


def export():
    """Write <script name>.glb next to the script."""
    out = os.path.splitext(os.path.abspath(sys.argv[0]))[0] + ".glb"
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_animations=False, export_texcoords=False)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"{os.path.basename(out)}: {os.path.getsize(out) // 1024} KB, {tris} triangles, parts: {', '.join(o.name for o in bpy.data.objects)}")
