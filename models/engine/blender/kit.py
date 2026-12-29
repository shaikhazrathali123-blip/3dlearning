"""Small modelling kit shared by the engine and workshop scripts. 1 unit = 10 cm."""
import bpy, math
from mathutils import Matrix, Vector

PI, H = math.pi, math.pi / 2
COL = {
    "castalu": (0.55, 0.57, 0.59), "machined": (0.78, 0.8, 0.82), "steel": (0.6, 0.62, 0.65), "forged": (0.3, 0.31, 0.33),
    "iron": (0.2, 0.22, 0.25), "bolt": (0.42, 0.43, 0.45), "black": (0.03, 0.03, 0.035), "rubber": (0.02, 0.02, 0.022),
    "gasket": (0.12, 0.2, 0.26), "copper": (0.75, 0.38, 0.2), "bronze": (0.66, 0.5, 0.28), "red": (0.55, 0.03, 0.02),
    "ceramic": (0.9, 0.9, 0.88), "spring": (0.12, 0.2, 0.34), "exhaust": (0.42, 0.34, 0.28), "filter": (0.85, 0.25, 0.03),
    "panel": (0.07, 0.085, 0.1), "panel2": (0.13, 0.15, 0.17), "glow": (0.6, 0.9, 1.0), "glowhot": (1.0, 0.4, 0.1), "chrome": (0.9, 0.9, 0.92),
}
_m = {}


def mat(n):
    if n not in _m:
        m = bpy.data.materials.new(n)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*COL[n], 1)
        b.inputs["Metallic"].default_value = 0 if n in ("black", "rubber", "gasket", "ceramic", "red", "filter", "panel", "panel2") else 1
        b.inputs["Roughness"].default_value = 0.4
        m.diffuse_color = (*COL[n], 1)
        _m[n] = m
    return _m[n]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _m.clear()


def mesh(verts, faces, m):
    me = bpy.data.meshes.new("m")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    o = bpy.data.objects.new("m", me)
    bpy.context.collection.objects.link(o)
    me.materials.append(mat(m))
    return o


def xf(o, M):
    o.data.transform(M)
    if M.determinant() < 0:
        o.data.flip_normals()
    return o


def fix(o):
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()
    return o


AX = {"z": Matrix(), "x": Matrix.Rotation(H, 4, "Y"), "-x": Matrix.Rotation(-H, 4, "Y"), "y": Matrix.Rotation(-H, 4, "X"),
      "-y": Matrix.Rotation(H, 4, "X"), "-z": Matrix.Rotation(PI, 4, "X")}


def put(o, at=(0, 0, 0), ax="z"):
    M = AX[ax] if isinstance(ax, str) else Vector((0, 0, 1)).rotation_difference(Vector(ax)).to_matrix().to_4x4()
    return xf(o, Matrix.Translation(at) @ M)


def lathe(prof, m, at=(0, 0, 0), ax="z", seg=40, a0=0.0, a1=2 * PI, closed=False):
    """Revolve (radius, height) points. closed=True joins the last point to the first (rings, tubes)."""
    full = abs(a1 - a0 - 2 * PI) < 1e-6
    n = seg if full else seg + 1
    k = len(prof)
    v = [(r * math.cos(a0 + (a1 - a0) * i / seg), r * math.sin(a0 + (a1 - a0) * i / seg), z) for i in range(n) for r, z in prof]
    f = []
    for i in range(seg):
        j = (i + 1) % n
        for p in range(k if closed else k - 1):
            q = (p + 1) % k
            f.append((i * k + p, j * k + p, j * k + q, i * k + q))
    if not full and closed:
        f += [tuple(range(k)), tuple(range((n - 1) * k + k - 1, (n - 1) * k - 1, -1))]
    return put(fix(mesh(v, f, m)), at, ax)


def cyl(r, h, m, at=(0, 0, 0), ax="z", seg=32, c=0.0, r2=None):
    """Cylinder from the base point along the axis, c = chamfer."""
    t = r if r2 is None else r2
    p = [(0, 0), (r - c, 0), (r, c), (t, h - c), (t - c, h), (0, h)] if c else [(0, 0), (r, 0), (t, h), (0, h)]
    return lathe(p, m, at, ax, seg)


def tube(r1, r2, h, m, at=(0, 0, 0), ax="z", seg=40, a0=0.0, a1=2 * PI, c=0.0):
    p = [(r1, 0), (r2 - c, 0), (r2, c), (r2, h - c), (r2 - c, h), (r1, h)] if c else [(r1, 0), (r2, 0), (r2, h), (r1, h)]
    return lathe(p, m, at, ax, seg, a0, a1, True)


def box(x0, x1, y0, y1, z0, z1, m, b=0.0):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    o = fix(mesh(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m))
    return bevel(o, b) if b else o


def extrude(poly, a, b, m, ax="x"):
    """Extrude a 2D outline: along x the outline is (y, z), along y it is (x, z), along z it is (x, y)."""
    n = len(poly)
    P = {"x": lambda u, w, t: (t, u, w), "y": lambda u, w, t: (u, t, w), "z": lambda u, w, t: (u, w, t)}[ax]
    v = [P(u, w, a) for u, w in poly] + [P(u, w, b) for u, w in poly]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    return fix(mesh(v, f, m))


def arc(cx, cy, r, a0, a1, n=12):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def round_poly(pts, r, n=5):
    """Round the corners of an outline."""
    out = []
    for i, p in enumerate(pts):
        p, a, b = Vector(p), Vector(pts[i - 1]), Vector(pts[(i + 1) % len(pts)])
        d1, d2 = (a - p), (b - p)
        k = min(r, d1.length * 0.45, d2.length * 0.45)
        s, e = p + d1.normalized() * k, p + d2.normalized() * k
        for j in range(n + 1):
            t = j / n
            out.append(tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e))
    return out


def _apply(o, name):
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=name)


def bevel(o, w, seg=2, ang=40):
    m = o.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = w, seg, "ANGLE", math.radians(ang)
    m.use_clamp_overlap = True
    _apply(o, "b")
    return o


def boole(o, cutters, op="DIFFERENCE"):
    for c in cutters:
        m = o.modifiers.new("c", "BOOLEAN")
        m.object, m.operation, m.solver = c, op, "EXACT"
        _apply(o, "c")
        bpy.data.objects.remove(c, do_unlink=True)
    return o


def pipe(pts, r, m, res=10, seg=14, smooth=True):
    cu = bpy.data.curves.new("c", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", r, max(1, seg // 4), True
    cu.resolution_u = res
    s = cu.splines.new("BEZIER" if smooth else "POLY")
    if smooth:
        s.bezier_points.add(len(pts) - 1)
        for bp_, p in zip(s.bezier_points, pts):
            bp_.co = p
            bp_.handle_left_type = bp_.handle_right_type = "AUTO"
    else:
        s.points.add(len(pts) - 1)
        for sp, p in zip(s.points, pts):
            sp.co = (*p, 1)
    c = bpy.data.objects.new("c", cu)
    bpy.context.collection.objects.link(c)
    me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(c)
    me.materials.clear()
    me.materials.append(mat(m))
    o = bpy.data.objects.new("m", me)
    bpy.context.collection.objects.link(o)
    return o


def text(s, size, depth, m, M):
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = s, size, depth, "CENTER", "CENTER"
    cu.resolution_u = 3
    c = bpy.data.objects.new("t", cu)
    bpy.context.collection.objects.link(c)
    me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(c)
    me.materials.clear()
    me.materials.append(mat(m))
    o = bpy.data.objects.new("t", me)
    bpy.context.collection.objects.link(o)
    return xf(o, M)


def part(name, objs, smooth=38):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth))
    return o


def bolt(name, r, length, m="bolt", head=1.75, flange=True, socket=False):
    """Seat of the head at the origin, head towards +Z, threads towards -Z."""
    hr, hh = r * head, r * 1.5
    pitch = max(r * 0.42, length / 26)
    n = max(3, int(length * 0.62 / pitch))
    prof = [(0, -length), (r * 0.7, -length)]
    for i in range(n):
        z = -length + pitch * (i + 0.3)
        prof += [(r * 0.82, z), (r, z + pitch * 0.5)]
    prof += [(r * 0.9, -length + pitch * (n + 0.4)), (r * 0.9, 0), (0, 0)]
    objs = [lathe(prof, m, seg=12)]
    z0 = r * 0.35 if flange else 0
    if flange:
        objs.append(cyl(hr * 1.22, z0, m, seg=20, r2=hr * 1.05))
    if socket:
        objs.append(tube(hr * 0.5, hr, hh, m, (0, 0, z0), seg=24, c=r * 0.12))
        objs.append(cyl(hr * 0.55, hh * 0.35, m, (0, 0, z0), seg=6))
    else:
        objs.append(cyl(hr, hh, m, (0, 0, z0), seg=6, c=r * 0.16))
    return part(name, objs)


def export(path):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True, export_yup=True, export_texcoords=False)
