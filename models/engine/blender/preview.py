"""Quick look at the parts. blender -b blender/engine.blend -P blender/preview.py -- <view>"""
import bpy, json, os, sys, math
from mathutils import Vector, Matrix
H = os.path.dirname(os.path.abspath(__file__))
lay = json.load(open(os.path.join(H, "..", "src", "layout.json")))
view = sys.argv[-1]
back = lambda p: Vector((p[0], -p[2], p[1]))
src = {o.name: o for o in bpy.data.objects}
for o in src.values(): o.hide_render = True
SHELL = {"block", "timing_cover", "valve_cover", "oil_pan", "cylinder_head", "intake_manifold", "exhaust_manifold", "head_gasket", "pressure_plate", "clutch_disc", "bore_liner"}
def add(n, off=(0, 0, 0)):
    for it in lay[n]:
        o = bpy.data.objects.new("i", src[n].data); bpy.context.collection.objects.link(o)
        q = Vector((0, 0, 1)).rotation_difference(back(it["d"])).to_matrix().to_4x4() if "d" in it else Matrix()
        o.matrix_world = Matrix.Translation(back(it["p"]) + Vector(off)) @ q
names = [n for n in lay if n[0] != "_"]
if view.startswith("full"): [add(n) for n in names]
elif view == "inside": [add(n) for n in names if n not in SHELL]
elif view == "parts":
    for i, n in enumerate(["block", "crankshaft", "piston", "rod", "cylinder_head", "cam_intake", "timing_cover", "intake_manifold", "alternator", "oil_pan", "valve_cover", "pressure_plate", "exhaust_manifold", "throttle_body", "main_cap", "spark_plug", "head_bolt", "lifter", "valve_intake", "rod_cap"]):
        o = bpy.data.objects.new("i", src[n].data); bpy.context.collection.objects.link(o)
        bb = [Vector(c) for c in src[n].bound_box]; c = sum(bb, Vector()) / 8; s = 1.7 / max((max(b[k] for b in bb) - min(b[k] for b in bb)) for k in range(3))
        o.matrix_world = Matrix.Translation(((i % 5) * 2.1, 0, -(i // 5) * 1.7)) @ Matrix.Rotation(math.radians(20), 4, "X") @ Matrix.Rotation(math.radians(35), 4, "Z") @ Matrix.Scale(s, 4) @ Matrix.Translation(-c)
sc = bpy.context.scene
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); bpy.context.collection.objects.link(cam); sc.camera = cam
tgt, d, dist = {"full1": ((0, 0, 1.4), (-0.75, -1, 0.45), 15), "full2": ((0, 0, 1.4), (0.8, 1, 0.4), 15), "inside": ((0, 0, 1.6), (-0.7, -1, 0.35), 14), "parts": ((4.2, 0, -2.5), (0, -1, 0), 19)}[view]
cam.location = Vector(tgt) + Vector(d).normalized() * dist
cam.rotation_euler = (Vector(tgt) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 60
sc.render.engine = "BLENDER_WORKBENCH"
sh = sc.display.shading; sh.light = "STUDIO"; sh.color_type = "MATERIAL"; sh.show_cavity = True; sh.show_shadows = True; sh.show_specular_highlight = True
sc.render.resolution_x, sc.render.resolution_y = 1300, 950
sc.render.filepath = os.path.join(H, "preview", view + ".png"); bpy.ops.render.render(write_still=True)
