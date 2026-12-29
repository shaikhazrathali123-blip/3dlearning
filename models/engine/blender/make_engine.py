"""Models every part of a 2.0-litre inline-four (DOHC, 16 valves).
Run: blender -b -P blender/make_engine.py
Blender axes: X along the crankshaft (front of engine at -X), Y across (intake -Y, exhaust +Y), Z up. Crank centre at 0.
Writes public/engine.glb and src/layout.json (where every copy of every part goes, in website axes).
"""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit

HERE = os.path.dirname(os.path.abspath(__file__))
reset()

CX = [-1.41, -0.47, 0.47, 1.41]        # cylinder centres
MX = [-1.88, -0.94, 0.0, 0.94, 1.88]   # main bearings
R, L, BORE = 0.43, 1.45, 0.43          # crank throw, rod length, bore radius
UP = [1, -1, -1, 1]                    # which crank pins point up at rest
TILT = math.radians(17)
VY, VZ, VX = 0.19, 2.22, 0.18          # valve face position
CAM_BASE, CAM_LIFT, CAM_D = 0.19, 0.09, 1.34
CAMY, CAMZ = VY + CAM_D * math.sin(TILT), VZ + CAM_D * math.cos(TILT)
FIRE = [0, 540, 180, 360]              # firing order 1-3-4-2, crank degrees
DECK, HEAD0 = 2.13, 2.16
CHX = -2.33                            # chain plane

layout = {}
def web(p): return [round(p[0], 5), round(p[2], 5), round(-p[1], 5)]
def place(name, items):
    """items: (position, outward axis or None)."""
    layout[name] = [{"p": web(p), **({"d": web(d)} if d else {})} for p, d in items]
def single(name): layout[name] = [{"p": [0, 0, 0]}]

# ------------------------------------------------------------------ block
b = box(-2.1, 2.1, -0.62, 0.62, 0.8, DECK, "iron")
b = boole(b, [box(-2.1, 2.1, -0.98, 0.98, -0.5, 1.0, "iron")], "UNION")
b = boole(b, [extrude(round_poly([(-1.15, -0.5), (1.15, -0.5), (1.15, 0.6), (0.75, 1.75), (-0.75, 1.75), (-1.15, 0.6)], 0.25), 1.98, 2.12, "iron")], "UNION")
cut = [box(c - 0.36, c + 0.36, -0.85, 0.85, -0.7, 0.84, "iron") for c in CX]
cut += [box(-1.99, 1.97, -0.85, 0.85, -0.7, 0.0, "iron"), cyl(0.3, 5, "iron", (-2.5, 0, 0), "x", 48),
        cyl(0.42, 0.3, "iron", (1.96, 0, 0), "x", 48), cyl(0.3, 0.3, "iron", (-2.2, 0, 0), "x", 48)]
cut += [cyl(BORE, 1.9, "iron", (c, 0, 0.5), seg=64) for c in CX]
cut += [cyl(0.05, 0.9, "iron", (x, s * 0.5, 1.4), seg=12) for x in MX for s in (-1, 1)]
for c in CX:
    for a in (50, 90, 130, 230, 270, 310):
        cut.append(cyl(0.032, 0.25, "iron", (c + 0.53 * math.cos(math.radians(a)), 0.53 * math.sin(math.radians(a)), DECK - 0.2), seg=10))
b = boole(b, cut)
b = bevel(b, 0.014, 2, 50)
ex = [b]
for s in (-1, 1):
    for c in CX:
        ex.append(cyl(0.17, 0.035, "machined", (c, s * 0.6, 1.5), "y" if s > 0 else "-y", 28, 0.01))
        ex.append(tube(0.17, 0.215, 0.05, "iron", (c, s * 0.6, 1.5), "y" if s > 0 else "-y", 28, c=0.01))
    for x in MX:
        ex.append(box(x - 0.045, x + 0.045, min(s * 0.6, s * 0.68), max(s * 0.6, s * 0.68), 0.98, 2.05, "iron", 0.015))
        ex.append(box(x - 0.045, x + 0.045, min(s * 0.96, s * 1.02), max(s * 0.96, s * 1.02), -0.42, 0.92, "iron", 0.012))
    ex.append(box(-1.95, 1.95, min(s * 0.6, s * 0.66), max(s * 0.6, s * 0.66), 1.86, 1.93, "iron", 0.012))
    for x in (-0.5, 0.45):
        ex.append(cyl(0.12, 0.16, "iron", (x, s * 0.95, 0.62), "y" if s > 0 else "-y", 20, 0.02))
ex.append(cyl(0.2, 0.08, "machined", (-0.95, -0.96, 0.42), "-y", 32, 0.01))
part("block", ex); single("block")
part("bore_liner", [tube(BORE - 0.003, BORE + 0.012, 1.25, "machined", (0, 0, DECK - 1.25), seg=64)])
place("bore_liner", [((c, 0, 0), None) for c in CX])

# ------------------------------------------------------------------ crank and main bearings
def half(r1, r2, w, m, top):
    a = (H, 3 * H) if top else (-H, H)  # revolve about X; with this axis map +Z sits at angle 180
    return tube(r1, r2, w, m, (-w / 2, 0, 0), "x", 28, *a)
for nm, top in (("main_shell_upper", True), ("main_shell_lower", False)):
    part(nm, [half(0.272, 0.299, 0.2, "bronze", top)])
    place(nm, [((x, 0, 0), None) for x in MX])

def web_poly(s):
    p = arc(0, s * R, 0.31, 0 if s > 0 else PI, PI if s > 0 else 2 * PI, 14)
    e = arc(0, 0, 0.64, PI + 0.5 if s > 0 else 0.5, 2 * PI - 0.5 if s > 0 else PI - 0.5, 18)
    return p + ([(-0.3, 0.05)] if s > 0 else [(0.3, -0.05)]) + e + ([(0.3, 0.05)] if s > 0 else [(-0.3, -0.05)])
o = [cyl(0.27, 0.26, "machined", (x - 0.13, 0, 0), "x", 48, 0.008) for x in MX]
for c, s in zip(CX, UP):
    o.append(cyl(0.235, 0.42, "machined", (c - 0.21, 0, s * R), "x", 44))
    for d in (-0.27, 0.27):
        o.append(bevel(extrude(web_poly(s), c + d - 0.065, c + d + 0.065, "forged"), 0.016))
o += [cyl(0.2, 0.25, "machined", (-2.2, 0, 0), "x", 40), cyl(0.17, 0.75, "machined", (-2.9, 0, 0), "x", 36, 0.012),
      box(-2.86, -2.3, -0.025, 0.025, 0.15, 0.195, "steel"), cyl(0.36, 0.2, "machined", (2.0, 0, 0), "x", 48, 0.01)]
for i in range(6):
    o.append(cyl(0.035, 0.006, "black", (2.198, 0.25 * math.cos(i * PI / 3), 0.25 * math.sin(i * PI / 3)), "x", 12))
part("crankshaft", o); single("crankshaft")

cap = extrude([(-0.42, 0), (-0.42, -0.24), (-0.3, -0.36), (0.3, -0.36), (0.42, -0.24), (0.42, 0)], -0.1, 0.1, "forged")
cap = boole(cap, [cyl(0.3, 1, "forged", (-0.5, 0, 0), "x", 48), box(-1, 1, -0.41, -0.33, -0.5, -0.26, "forged"), box(-1, 1, 0.33, 0.41, -0.5, -0.26, "forged")])
part("main_cap", [bevel(cap, 0.01), text("^", 0.12, 0.004, "machined", Matrix.Translation((0, 0, -0.36)) @ Matrix.Rotation(PI, 4, "X"))])
place("main_cap", [((x, 0, 0), None) for x in MX])
bolt("main_bolt", 0.036, 0.75)
place("main_bolt", [((x, s * 0.365, -0.26), (0, 0, -1)) for x in MX for s in (-1, 1)])

# ------------------------------------------------------------------ pistons and rods (origin: pin centre / crank pin)
g = [(0.24, 0.19), (0.16, 0.12), (0.09, 0.045)]
prof = [(0, 0.24), (0.41, 0.24), (0.424, 0.226)]
for z in (0.185, 0.135, 0.075):
    prof += [(0.424, z + 0.016), (0.385, z + 0.016), (0.385, z - 0.016), (0.424, z - 0.016)]
prof += [(0.424, -0.23), (0.41, -0.25), (0.375, -0.25), (0.375, 0.02), (0.33, 0.06), (0, 0.06)]
p = lathe(prof, "castalu", seg=64)
p = boole(p, [box(s * 0.31 if s > 0 else -0.6, 0.6 if s > 0 else -0.31, -0.29, 0.29, -0.4, 0.03, "castalu") for s in (-1, 1)])
p = boole(p, [cyl(0.15, 0.24, "castalu", (s * 0.25 - 0.12, 0, 0), "x", 28) for s in (-1, 1)], "UNION")
p = boole(p, [cyl(0.101, 2, "castalu", (-1, 0, 0), "x", 32)] + [cyl(0.15, 0.1, "castalu", (x, y, 0.222), seg=28) for x in (-0.18, 0.18) for y in (-0.19, 0.19)])
part("piston", [p])
PZ = [s * R + L for s in UP]
place("piston", [((c, 0, z), None) for c, z in zip(CX, PZ)])
gap = 0.06
part("ring_top", [tube(0.388, 0.4285, 0.026, "chrome", (0, 0, 0.172), seg=72, a0=gap, a1=2 * PI - gap)])
part("ring_second", [tube(0.388, 0.4285, 0.026, "forged", (0, 0, 0.122), seg=72, a0=PI + gap, a1=3 * PI - gap)])
part("ring_oil", [tube(0.39, 0.4285, 0.006, "chrome", (0, 0, 0.061), seg=72, a0=H + gap, a1=5 * H - gap), tube(0.39, 0.4285, 0.006, "chrome", (0, 0, 0.083), seg=72, a0=H + gap, a1=5 * H - gap),
                  *[box(0.392, 0.42, -0.011, 0.011, 0.067, 0.083, "bronze") for _ in range(1)]])
kids = []
for i in range(30):
    kids.append(xf(box(0.392, 0.42, -0.02, 0.02, 0.067, 0.083, "bronze"), Matrix.Rotation(i * 2 * PI / 30, 4, "Z")))
bpy.ops.object.select_all(action="DESELECT")
part("ring_oil", [bpy.data.objects["ring_oil"], *kids])
for n in ("ring_top", "ring_second", "ring_oil"): layout[n] = layout["piston"]
part("wrist_pin", [tube(0.055, 0.0995, 0.66, "chrome", (-0.33, 0, 0), "x", 32, c=0.01)]); layout["wrist_pin"] = layout["piston"]
part("circlip", [tube(0.082, 0.1005, 0.014, "bolt", (-0.007, 0, 0), "x", 32, 0.35, 2 * PI - 0.35)])
place("circlip", [((c + s * 0.342, 0, z), None) for c, z in zip(CX, PZ) for s in (-1, 1)])

def big_end(top):
    s = 1 if top else -1
    if top:
        pl = [(-0.4, 0), (-0.4, 0.14)] + arc(0, 0, 0.36, PI - 0.42, 0.42, 14) + [(0.4, 0.14), (0.4, 0)]
    else:
        pl = [(-0.4, 0), (-0.4, -0.19), (-0.27, -0.21)] + arc(0, 0, 0.35, PI + 0.75, 2 * PI - 0.75, 12) + [(0.27, -0.21), (0.4, -0.19), (0.4, 0)]
    return extrude(pl, -0.17, 0.17, "forged")
rod = big_end(True)
rod = boole(rod, [extrude([(-0.15, 0.25), (0.15, 0.25), (0.095, L - 0.08), (-0.095, L - 0.08)], -0.075, 0.075, "forged"), cyl(0.165, 0.24, "forged", (-0.12, 0, L), "x", 36)], "UNION")
rod = boole(rod, [cyl(0.262, 1, "forged", (-0.5, 0, 0), "x", 48), cyl(0.101, 1, "forged", (-0.5, 0, L), "x", 32)]
            + [extrude([(-0.105, 0.45), (0.105, 0.45), (0.06, L - 0.22), (-0.06, L - 0.22)], x0, x0 + 0.1, "forged") for x0 in (0.035, -0.135)])
part("rod", [bevel(rod, 0.009), tube(0.1, 0.112, 0.245, "bronze", (-0.1225, 0, L), "x", 32)])
RP = [((c, 0, s * R), None) for c, s in zip(CX, UP)]
place("rod", RP)
rc = boole(big_end(False), [cyl(0.262, 1, "forged", (-0.5, 0, 0), "x", 48)])
part("rod_cap", [bevel(rc, 0.009)]); place("rod_cap", RP)
part("rod_shell_upper", [half(0.237, 0.261, 0.3, "bronze", True)]); place("rod_shell_upper", RP)
part("rod_shell_lower", [half(0.237, 0.261, 0.3, "bronze", False)]); place("rod_shell_lower", RP)
bolt("rod_bolt", 0.034, 0.36, head=1.6)
place("rod_bolt", [((c, y, s * R - 0.195), (0, 0, -1)) for c, s in zip(CX, UP) for y in (-0.332, 0.332)])

# ------------------------------------------------------------------ oil system
op = boole(lathe([(0.19, 0), (0.44, 0), (0.44, 0.075), (0.36, 0.095), (0.19, 0.095)], "castalu", (-2.105, 0, 0), "-x", 48, closed=True),
           [cyl(0.13, 0.11, "castalu", (-2.1, 0, -0.46), "-x", 24), box(-2.2, -2.1, -0.3, 0.3, -0.5, -0.3, "castalu")], "UNION")
part("oil_pump", [bevel(op, 0.008), *[cyl(0.03, 0.03, "bolt", (-2.195, 0.37 * math.cos(a), 0.37 * math.sin(a)), "-x", 6) for a in (0.5, 1.6, 2.65, 3.9, 5.5)]]); single("oil_pump")
part("oil_pickup", [pipe([(-1.93, 0, -0.42), (-1.92, 0, -0.75), (-1.75, 0, -0.98), (-1.3, 0, -1.03), (-1.0, 0, -1.08)], 0.055, "steel"),
                    lathe([(0, 0.03), (0.08, 0.03), (0.2, -0.05), (0.2, -0.1), (0, -0.1)], "steel", (-0.98, 0, -1.1), seg=32),
                    *[box(-1.12 + i * 0.045, -1.11 + i * 0.045, -0.15, 0.15, -1.215, -1.2, "black") for i in range(7)],
                    tube(0.05, 0.11, 0.03, "steel", (-1.93, 0, -0.43), seg=20)]); single("oil_pickup")
fr = box(-2.13, 2.13, -1.02, 1.02, -0.53, -0.5, "gasket")
part("pan_gasket", [boole(fr, [box(-1.97, 1.97, -0.85, 0.85, -1, 0, "gasket")])]); single("pan_gasket")
PB = [(x, s * 0.935) for s in (-1, 1) for x in (-1.95, -1.3, -0.65, 0, 0.65, 1.3, 1.95)]
side = [(-2.05, -0.55), (2.05, -0.55), (2.02, -0.93), (0.35, -0.98), (0.0, -1.38), (-1.85, -1.38), (-2.05, -1.15)]
inner = [(-1.99, -0.4), (1.99, -0.4), (1.96, -0.87), (0.31, -0.92), (-0.04, -1.32), (-1.81, -1.32), (-1.99, -1.12)]
pan = boole(bevel(extrude(round_poly(side, 0.12, 4), -0.9, 0.9, "castalu", "y"), 0.05, 3, 60), [box(-2.13, 2.13, -1.02, 1.02, -0.58, -0.53, "castalu")], "UNION")
pan = boole(pan, [extrude(inner, -0.84, 0.84, "castalu", "y"), box(-3, 3, -2, 2, -0.53, 0, "castalu")])
part("oil_pan", [pan, *[box(-1.65 + i * 0.22, -1.61 + i * 0.22, -0.72, 0.72, -1.43, -1.36, "castalu", 0.01) for i in range(8)], cyl(0.1, 0.05, "castalu", (-0.02, 0.45, -1.2), (0.75, 0, -0.65), 20)]); single("oil_pan")
bolt("pan_bolt", 0.026, 0.2)
place("pan_bolt", [((x, y, -0.58), (0, 0, -1)) for x, y in PB])
bolt("drain_plug", 0.055, 0.12, "bronze"); d = (0.75, 0, -0.65); n = math.hypot(d[0], d[2])
place("drain_plug", [((-0.02 + 0.05 * d[0] / n, 0.45, -1.2 + 0.05 * d[2] / n), (d[0] / n, 0, d[2] / n))])

# ------------------------------------------------------------------ cylinder head
hg = box(-2.1, 2.1, -0.655, 0.655, DECK, HEAD0, "gasket")
hg = boole(hg, [cyl(0.445, 1, "gasket", (c, 0, 1.7), seg=56) for c in CX] + [cyl(0.055, 1, "gasket", (x, s * 0.5, 1.7), seg=12) for x in MX for s in (-1, 1)])
part("head_gasket", [hg, *[tube(0.436, 0.462, 0.034, "copper", (c, 0, DECK - 0.002), seg=56) for c in CX]]); single("head_gasket")

hp = [(-0.66, HEAD0), (0.66, HEAD0), (0.92, 2.36), (0.92, CAMZ), (-0.92, CAMZ), (-0.92, 2.36)]
h = extrude(hp, -2.1, 2.15, "castalu")
h = boole(h, [box(-1.95, 2.0, -0.8, 0.8, 2.8, 4, "castalu")])
add = []
for s in (-1, 1):
    ax = (0, s * math.sin(TILT), math.cos(TILT))
    for c in CX:
        add.append(box(c - 0.075, c + 0.075, s * CAMY - 0.235, s * CAMY + 0.235, 2.7, CAMZ, "castalu"))
        rail = box(-0.355, 0.355, -0.19, 0.19, 0.93, 1.09, "castalu")
        add.append(put(rail, (c, s * VY, VZ), ax))
h = boole(h, add, "UNION")
cut = [cyl(0.137, 3.95, "castalu", (-2.4, s * CAMY, CAMZ), "x", 40) for s in (-1, 1)]
for c in CX:
    cut += [lathe([(0, 0.1), (0.2, 0.09), (0.425, 0.03), (0.425, -0.1), (0, -0.1)], "castalu", (c, 0, HEAD0), seg=48), cyl(0.095, 1, "castalu", (c, 0, 2.0), seg=24)]
    cut += [box(c - 0.24, c + 0.24, -1, -0.4, 2.45, 2.71, "castalu", 0.06), cyl(0.15, 0.6, "castalu", (c, 0.4, 2.58), "y", 32)]
    for s in (-1, 1):
        ax = (0, s * math.sin(TILT), math.cos(TILT))
        for x in (-VX, VX):
            cut.append(put(cyl(0.153, 0.72, "castalu", (0, 0, 0.45), seg=32), (c + x, s * VY, VZ), ax))
cut += [cyl(0.055, 2, "castalu", (x, s * 0.5, 2), seg=14) for x in MX for s in (-1, 1)]
h = boole(h, cut)
ex = [bevel(h, 0.01, 1, 50)]
for s in (-1, 1):
    for x in MX[1:4]:
        ex.append(box(x - 0.03, x + 0.03, min(s * 0.9, s * 0.97), max(s * 0.9, s * 0.97), 2.45, 3.42, "castalu", 0.01))
part("cylinder_head", ex); single("cylinder_head")
bolt("head_bolt", 0.045, 1.35, socket=True)
place("head_bolt", [((x, s * 0.5, 2.8), (0, 0, 1)) for x in MX for s in (-1, 1)])

# valves share one origin: centre of the valve face, stem along the axis
def ax(s): return (0, s * math.sin(TILT), math.cos(TILT))
IN = [((c + x, -VY, VZ), ax(-1)) for c in CX for x in (-VX, VX)]
EX = [((c + x, VY, VZ), ax(1)) for c in CX for x in (-VX, VX)]
def valve(nm, r, m):
    part(nm, [lathe([(0, 0), (r - 0.012, 0), (r, 0.012), (r, 0.026), (r - 0.03, 0.05), (0.07, 0.1), (0.035, 0.19), (0.028, 0.3), (0.028, 0.97), (0.021, 0.975), (0.021, 0.985), (0.028, 0.99), (0.028, 1.012), (0.022, 1.02), (0, 1.02)], m, seg=40)])
valve("valve_intake", 0.158, "chrome"); place("valve_intake", IN)
valve("valve_exhaust", 0.136, "exhaust"); place("valve_exhaust", EX)
part("valve_seal", [lathe([(0.03, 0.47), (0.055, 0.47), (0.06, 0.55), (0.045, 0.59), (0.03, 0.59)], "filter", seg=20, closed=True)]); place("valve_seal", IN + EX)
pts = []
T = 6.5
for i in range(int(T * 16) + 1):
    t = i / (T * 16)
    e = 0.5 + 0.43 * (t if 0.12 < t < 0.88 else (t * 0.75 if t <= 0.12 else 1 - (1 - t) * 0.75))
    pts.append((0.1 * math.cos(t * T * 2 * PI), 0.1 * math.sin(t * T * 2 * PI), e))
part("valve_spring", [pipe(pts, 0.0155, "spring", seg=8, smooth=False)]); place("valve_spring", IN + EX)
part("spring_retainer", [lathe([(0.05, 0.93), (0.085, 0.915), (0.09, 0.935), (0.118, 0.935), (0.118, 0.955), (0.07, 0.975), (0.055, 0.975)], "steel", seg=32, closed=True)]); place("spring_retainer", IN + EX)
part("valve_keeper", [tube(0.024, 0.05, 0.05, "bronze", (0, 0, 0.93), seg=12, a0=a + 0.12, a1=a + PI - 0.12) for a in (0, PI)]); place("valve_keeper", IN + EX)
part("lifter", [lathe([(0, 1.15), (0.135, 1.15), (0.15, 1.135), (0.15, 0.975), (0.137, 0.975), (0.137, 1.125), (0, 1.125)], "chrome", seg=36)]); place("lifter", IN + EX)

# ------------------------------------------------------------------ camshafts
def camshaft(nm, s, centre):
    cy = s * CAMY
    o = [cyl(0.085, 3.95, "machined", (-2.3, cy, CAMZ), "x", 28)]
    o += [cyl(0.13, 0.15, "machined", (c - 0.075, cy, CAMZ), "x", 36, 0.006) for c in CX] + [cyl(0.13, 0.14, "machined", (-2.1, cy, CAMZ), "x", 36)]
    contact = math.pi - s * TILT * (1 if s > 0 else 1)
    k = 1.2
    for c, f in zip(CX, FIRE):
        nose = contact - math.radians((f + centre) / 2)
        pl = []
        for i in range(72):
            d = -PI + 2 * PI * i / 72
            on = abs(d) < H / k
            hh = CAM_BASE + (CAM_LIFT * math.cos(k * d) ** 2 if on else 0)
            dh = -CAM_LIFT * k * math.sin(2 * k * d) if on else 0
            a = nose + d
            # angle a is measured from +Z towards -Y, the way the shaft turns
            nrm, tan = (-math.sin(a), math.cos(a)), (-math.cos(a), -math.sin(a))
            pl.append((cy + hh * nrm[0] + dh * tan[0], CAMZ + hh * nrm[1] + dh * tan[1]))
        for x in (-VX, VX):
            o.append(bevel(extrude(pl, c + x - 0.06, c + x + 0.06, "machined"), 0.006, 1, 60))
    part(nm, o); single(nm)
camshaft("cam_intake", -1, 470)
camshaft("cam_exhaust", 1, 250)
cc = extrude([(-0.235, 0), (-0.235, 0.15), (-0.13, 0.2), (0.13, 0.2), (0.235, 0.15), (0.235, 0)], -0.07, 0.07, "castalu")
cc = boole(cc, [cyl(0.132, 1, "castalu", (-0.5, 0, 0), "x", 36), box(-1, 1, -0.3, -0.142, 0.13, 0.4, "castalu"), box(-1, 1, 0.142, 0.3, 0.13, 0.4, "castalu")])
part("cam_cap", [bevel(cc, 0.007)])
CAPX = [-2.025] + CX
place("cam_cap", [((x, s * CAMY, CAMZ), None) for s in (-1, 1) for x in CAPX])
bolt("cam_cap_bolt", 0.024, 0.32)
place("cam_cap_bolt", [((x, s * CAMY + q, CAMZ + 0.13), (0, 0, 1)) for s in (-1, 1) for x in CAPX for q in (-0.186, 0.186)])

# ------------------------------------------------------------------ timing drive
def sprocket(nm, teeth, rp, bore, slots):
    pl = []
    for i in range(teeth * 8):
        a = 2 * PI * i / (teeth * 8)
        pl.append(((rp + 0.018 * math.cos(teeth * a) - 0.012) * math.cos(a), (rp + 0.018 * math.cos(teeth * a) - 0.012) * math.sin(a)))
    o = extrude(pl, -0.03, 0.03, "steel")
    c = [cyl(bore, 1, "steel", (-0.5, 0, 0), "x", 28)]
    for i in range(slots):
        a = 2 * PI * i / slots
        c.append(cyl(rp * 0.2, 1, "steel", (-0.5, rp * 0.6 * math.cos(a), rp * 0.6 * math.sin(a)), "x", 24))
    o = boole(o, c)
    part(nm, [bevel(o, 0.005, 1, 60), tube(bore, bore + 0.06, 0.1, "machined", (-0.05, 0, 0), "x", 28, c=0.008)])
sprocket("crank_sprocket", 18, 0.24, 0.171, 0); place("crank_sprocket", [((CHX, 0, 0), None)])
sprocket("cam_sprocket", 36, 0.48, 0.05, 6); place("cam_sprocket", [((CHX, s * CAMY, CAMZ), None) for s in (-1, 1)])
bolt("cam_sprocket_bolt", 0.05, 0.3); place("cam_sprocket_bolt", [((CHX - 0.05, s * CAMY, CAMZ), (-1, 0, 0)) for s in (-1, 1)])
def guide(s, bow, z0, z1, off):
    f = lambda z: s * (0.24 + (CAMY + 0.48 - 0.24) * z / CAMZ + off)
    n = 14
    zs = [z0 + (z1 - z0) * i / n for i in range(n + 1)]
    a = [(f(z) - s * bow * math.sin(PI * i / n), z) for i, z in enumerate(zs)]
    b = [(y + s * 0.035, z) for y, z in a]
    c = [(y + s * (0.05 + 0.07 * math.sin(PI * i / n)), z) for i, (y, z) in enumerate(a)]
    return [extrude(a + b[::-1], CHX - 0.06, CHX + 0.06, "black"), extrude(b + c[::-1], CHX - 0.035, CHX + 0.035, "castalu")]
part("chain_guide", guide(1, 0, 0.55, 3.1, 0.045)); single("chain_guide")
part("tensioner_arm", [*guide(-1, 0.0, 0.55, 3.1, 0.045), cyl(0.05, 0.16, "bolt", (CHX - 0.08, -1.05, 3.12), "x", 20)]); single("tensioner_arm")
part("chain_tensioner", [box(CHX - 0.08, CHX + 0.14, -1.12, -0.93, 1.62, 1.88, "castalu", 0.02), cyl(0.045, 0.15, "chrome", (CHX, -0.95, 1.75), "y", 24, 0.01),
                         *[cyl(0.028, 0.03, "bolt", (CHX - 0.08, -1.03, z), "-x", 6) for z in (1.67, 1.83)]]); single("chain_tensioner")

TC = round_poly([(-1.02, -0.5), (1.02, -0.5), (1.02, 0.7), (1.2, 2.3), (1.2, 3.75), (0.85, 4.12), (-0.85, 4.12), (-1.2, 3.75), (-1.2, 2.3), (-1.02, 0.7)], 0.3, 6)
def shrink(p, k): return [(y - math.copysign(k, y) * min(1, abs(y) / 0.3), z - (k if z > 1.8 else -k) * min(1, abs(z - 1.8) / 1.0)) for y, z in p]
tc = bevel(extrude(TC, -2.52, -2.16, "castalu"), 0.05, 3, 60)
tc = boole(tc, [extrude(shrink(TC, 0.1), -2.45, -2.0, "castalu"), cyl(0.3, 1, "castalu", (-3, 0, 0), "x", 48)])
tc = boole(tc, [boole(extrude(TC, -2.2, -2.16, "castalu"), [extrude(shrink(TC, 0.12), -3, -2, "castalu")])], "UNION")
TB = [(-0.97, -0.38), (0.97, -0.38), (-0.99, 0.35), (0.99, 0.35), (-1.06, 1.15), (1.06, 1.15), (-1.13, 1.95), (1.13, 1.95), (-1.15, 2.75), (1.15, 2.75), (-1.14, 3.6), (1.14, 3.6), (-0.6, 4.07), (0.6, 4.07)]
bp = extrude(TC, -2.16, -2.1, "castalu")
part("timing_plate", [bevel(boole(bp, [cyl(0.45, 1, "castalu", (-2.6, 0, 0), "x", 48)] + [cyl(0.137, 1, "castalu", (-2.6, s * CAMY, CAMZ), "x", 36) for s in (-1, 1)]), 0.006, 1)]); single("timing_plate")
det = [tc, tube(0.3, 0.38, 0.05, "castalu", (-2.51, 0, 0), "-x", 48, c=0.012)]
det += [tube(0.52, 0.56, 0.03, "castalu", (-2.51, s * CAMY, CAMZ), "-x", 48, c=0.01) for s in (-1, 1)]
det += [box(-2.545, -2.5, y - 0.02, y + 0.02, 1.95, 2.85, "castalu", 0.01) for y in (-0.6, -0.3, 0, 0.3, 0.6)]
det += [cyl(0.075, 0.37, "castalu", (-2.16, y, z), "-x", 20, 0.01) for y, z in TB]
part("timing_cover", det); single("timing_cover")
bolt("cover_bolt", 0.028, 0.42); place("cover_bolt", [((-2.53, y, z), (-1, 0, 0)) for y, z in TB])
part("front_seal", [tube(0.172, 0.3, 0.07, "rubber", (-2.5, 0, 0), "-x", 44, c=0.012), tube(0.2, 0.215, 0.075, "steel", (-2.5, 0, 0), "-x", 44)]); single("front_seal")

# ------------------------------------------------------------------ front pulleys
PX = -2.75
def ribbed(r, w, inner, m="steel", ribs=6):
    pr = [(inner, -w / 2), (r + 0.015, -w / 2), (r + 0.015, -w / 2 + 0.012)]
    for i in range(ribs):
        z = -w / 2 + 0.02 + (w - 0.04) * i / ribs
        pr += [(r, z), (r - 0.022, z + (w - 0.04) / ribs / 2)]
    return pr + [(r, w / 2 - 0.02), (r + 0.015, w / 2 - 0.012), (r + 0.015, w / 2), (inner, w / 2)]
part("crank_pulley", [lathe(ribbed(0.48, 0.17, 0.4), "forged", (PX, 0, 0), "x", 64, closed=True), tube(0.35, 0.402, 0.13, "rubber", (PX - 0.065, 0, 0), "x", 56),
                      boole(tube(0.172, 0.352, 0.09, "steel", (PX - 0.045, 0, 0), "x", 56, c=0.01), [cyl(0.045, 1, "steel", (-3.2, 0.265 * math.cos(a * PI / 3), 0.265 * math.sin(a * PI / 3)), "x", 16) for a in range(6)]),
                      tube(0.172, 0.23, 0.2, "steel", (PX - 0.05, 0, 0), "x", 40)]); single("crank_pulley")
bolt("crank_bolt", 0.085, 0.4); place("crank_bolt", [((-2.9, 0, 0), (-1, 0, 0))])
WP = (0.38, 1.5)
part("water_pump", [lathe([(0, 0), (0.42, 0), (0.42, 0.05), (0.36, 0.08), (0.24, 0.1), (0.13, 0.12), (0.13, 0.17), (0, 0.17)], "castalu", (-2.53, *WP), "-x", 48),
                    pipe([(-2.6, WP[0] + 0.25, WP[1] - 0.1), (-2.6, WP[0] + 0.6, WP[1] - 0.25), (-2.55, WP[0] + 0.95, WP[1] - 0.22)], 0.11, "castalu"), tube(0.09, 0.13, 0.05, "castalu", (-2.55, WP[0] + 0.93, WP[1] - 0.22), "y", 24),
                    *[cyl(0.034, 0.035, "bolt", (-2.58, WP[0] + 0.375 * math.cos(a), WP[1] + 0.375 * math.sin(a)), "-x", 6) for a in (0.9, 1.9, 2.9, 3.9, 4.9)], cyl(0.05, 0.2, "chrome", (-2.66, *WP), "-x", 20)]); single("water_pump")
def pulley(nm, r, at):
    o = [lathe(ribbed(r, 0.14, r - 0.05), "steel", (0, 0, 0), "x", 56, closed=True), cyl(r - 0.04, 0.025, "steel", (0.02, 0, 0), "x", 48), cyl(0.09, 0.09, "steel", (-0.05, 0, 0), "x", 24, 0.01)]
    o += [cyl(0.026, 0.025, "bolt", (0.022, 0.14 * math.cos(a), 0.14 * math.sin(a)), "-x", 6) for a in (0.8, 2.37, 3.94, 5.5)] if r > 0.25 else []
    part(nm, o); place(nm, [((PX, *at), None)])
pulley("water_pump_pulley", 0.34, WP)
AL = (-1.35, 1.38)
al = [lathe([(0, 0), (0.3, 0), (0.4, 0.05), (0.42, 0.12), (0.42, 0.28)], "castalu", (-2.6, *AL), "x", 48), tube(0.36, 0.41, 0.2, "forged", (-2.33, *AL), "x", 48), lathe([(0.42, 0), (0.42, 0.22), (0.36, 0.3), (0, 0.3)], "castalu", (-2.14, *AL), "x", 48)]
for i in range(16):
    a = 2 * PI * i / 16
    al.append(xf(box(-0.012, 0.012, 0.16, 0.34, -0.003, 0.003, "black"), Matrix.Translation((-1.838, *AL)) @ Matrix.Rotation(a, 4, "X") @ Matrix.Rotation(H, 4, "Y") @ Matrix.Scale(3, 4, (1, 0, 0))))
    al.append(xf(box(-2.61, -2.585, 0.18, 0.33, -0.018, 0.018, "black"), Matrix.Translation((0, *AL)) @ Matrix.Rotation(a, 4, "X")))
    al.append(xf(box(-2.31, -2.15, 0.4, 0.425, -0.012, 0.012, "copper"), Matrix.Translation((0, *AL)) @ Matrix.Rotation(a, 4, "X")))
al += [box(-2.5, -2.3, AL[0] + 0.3, -0.6, AL[1] - 0.47, AL[1] - 0.35, "castalu", 0.02), cyl(0.09, 0.45, "castalu", (-2.55, AL[0], AL[1] - 0.47), "x", 20, 0.01), box(-1.9, -1.75, AL[0] - 0.1, AL[0] + 0.1, AL[1] + 0.2, AL[1] + 0.36, "black", 0.02), cyl(0.05, 0.2, "chrome", (-2.75, *AL), "x", 20)]
part("alternator", al); single("alternator")
pulley("alternator_pulley", 0.19, AL)
TN = (0.98, 0.55)
part("belt_tensioner", [lathe(ribbed(0.19, 0.14, 0.08, ribs=1), "black", (PX, *TN), "x", 40, closed=True), cyl(0.09, 0.1, "steel", (PX - 0.05, *TN), "x", 24, 0.01),
                        bevel(extrude(arc(TN[0], TN[1], 0.12, 0, PI, 10) + arc(0.8, 0.12, 0.15, PI, 2 * PI, 10), -2.67, -2.6, "castalu"), 0.01), cyl(0.15, 0.17, "castalu", (-2.53, 0.8, 0.12), "-x", 32, 0.015), cyl(0.045, 0.03, "bolt", (-2.7, 0.8, 0.12), "-x", 6)]); single("belt_tensioner")

# ------------------------------------------------------------------ top end
vg = box(-2.1, 2.15, -0.92, 0.92, CAMZ, CAMZ + 0.03, "gasket")
part("valve_cover_gasket", [boole(vg, [box(-1.98, 2.03, -0.82, 0.82, 3, 4, "gasket")])]); single("valve_cover_gasket")
part("plug_tube", [tube(0.108, 0.125, 1.16, "steel", (0, 0, 2.79), seg=32), tube(0.105, 0.14, 0.05, "rubber", (0, 0, 3.92), seg=32, c=0.01)]); place("plug_tube", [((c, 0, 0), None) for c in CX])
z0 = CAMZ + 0.03
vp = [(-0.92, z0), (0.92, z0), (0.92, z0 + 0.09), (0.82, z0 + 0.13), (0.78, z0 + 0.36), (0.6, z0 + 0.45), (0.25, z0 + 0.45), (0.2, z0 + 0.4), (-0.2, z0 + 0.4), (-0.25, z0 + 0.45), (-0.6, z0 + 0.45), (-0.78, z0 + 0.36), (-0.82, z0 + 0.13), (-0.92, z0 + 0.09)]
vc = extrude(vp, -2.1, 2.15, "red")
vc = boole(vc, [extrude([(-0.76, z0 - 0.1), (0.76, z0 - 0.1), (0.71, z0 + 0.32), (0.56, z0 + 0.39), (0.2, z0 + 0.34), (-0.2, z0 + 0.34), (-0.56, z0 + 0.39), (-0.71, z0 + 0.32)], -2.07, 2.07, "red")]
           + [cyl(0.142, 1, "red", (c, 0, 3.5), seg=36) for c in CX] + [cyl(0.13, 0.5, "red", (0.94, -0.5, 3.8), seg=32)])
o = [bevel(vc, 0.022, 3, 35)]
for y in (-0.62, -0.5, -0.38):
    o.append(box(-1.95, 0.55, y - 0.018, y + 0.018, z0 + 0.43, z0 + 0.475, "red", 0.008))
for y in (0.38, 0.62):
    o.append(box(-1.95, 1.95, y - 0.014, y + 0.014, z0 + 0.43, z0 + 0.47, "red", 0.008))
o += [text("TWIN CAM 16V", 0.19, 0.016, "machined", Matrix.Translation((0, 0.5, z0 + 0.452)) @ Matrix.Rotation(PI, 4, "Z") @ Matrix.Rotation(PI, 4, "Z")), tube(0.13, 0.17, 0.07, "red", (0.94, -0.5, z0 + 0.43), seg=36, c=0.01)]
VB = [(x, s * 0.87) for s in (-1, 1) for x in (-2.02, -0.94, 0, 0.94, 2.02)]
o += [cyl(0.075, 0.1, "red", (x, y, z0 + 0.03), seg=20, c=0.012) for x, y in VB]
part("valve_cover", o); single("valve_cover")
bolt("valve_cover_bolt", 0.026, 0.2); place("valve_cover_bolt", [((x, y, z0 + 0.13), (0, 0, 1)) for x, y in VB])
part("oil_cap", [boole(cyl(0.18, 0.09, "black", (0, 0, 0), seg=40, c=0.02), [cyl(0.03, 0.3, "black", (0.19 * math.cos(a * PI / 6), 0.19 * math.sin(a * PI / 6), -0.1), seg=10) for a in range(12)]), box(-0.14, 0.14, -0.025, 0.025, 0.08, 0.14, "black", 0.01), cyl(0.11, 0.15, "black", (0, 0, -0.15), seg=28)])
place("oil_cap", [((0.94, -0.5, z0 + 0.5), (0, 0, 1))])
part("spark_plug", [bpy.data.objects.new("x", None)] if False else [lathe([(0, -0.6), (0.02, -0.6), (0.025, -0.54), (0.06, -0.54), *[(0.066 if i % 2 else 0.055, -0.53 + i * 0.02) for i in range(24)], (0.055, -0.03), (0.085, -0.02), (0.085, 0.0)], "steel", seg=20), cyl(0.09, 0.13, "steel", (0, 0, 0), seg=6, c=0.012),
                    lathe([(0.06, 0.12), (0.06, 0.18), (0.045, 0.2), (0.05, 0.215), (0.045, 0.23), (0.05, 0.245), (0.045, 0.26), (0.04, 0.42), (0, 0.42)], "ceramic", seg=24), cyl(0.024, 0.09, "machined", (0, 0, 0.42), seg=16, c=0.006),
                    pipe([(0.045, 0, -0.55), (0.045, 0, -0.62), (0.0, 0, -0.64)], 0.011, "steel", seg=6)])
place("spark_plug", [((c, 0, 2.81), (0, 0, 1)) for c in CX])
part("ignition_coil", [cyl(0.075, 0.72, "rubber", (0, 0, -0.72), seg=24, c=0.01), box(-0.13, 0.13, -0.17, 0.2, 0.0, 0.17, "black", 0.025), box(-0.08, 0.08, 0.18, 0.32, 0.03, 0.14, "black", 0.015), box(-0.06, 0.06, 0.315, 0.325, 0.045, 0.125, "copper"), cyl(0.1, 0.02, "filter", (0, -0.01, 0.17), seg=28)])
place("ignition_coil", [((c, 0, z0 + 0.42), (0, 0, 1)) for c in CX])

# ------------------------------------------------------------------ intake
def port_plate(y0, y1, m, rects, z=(2.4, 2.79)):
    o = box(-1.95, 1.95, min(y0, y1), max(y0, y1), *z, m)
    c = [box(c - 0.235, c + 0.235, y0 - 1, y1 + 1, 2.455, 2.705, m) if rects else cyl(0.155, 3, m, (c, y0 - 1.5, 2.58), "y", 32) for c in CX]
    return boole(o, c)
part("intake_gasket", [port_plate(-0.945, -0.92, "gasket", True)]); single("intake_gasket")
o = [bevel(port_plate(-1.02, -0.945, "castalu", True), 0.01, 1)]
for c in CX:
    n, rings = 18, []
    path = [(-0.98, 2.58), (-1.25, 2.57), (-1.55, 2.62), (-1.82, 2.78), (-1.96, 3.02), (-1.98, 3.3)]
    vs, fs = [], []
    for i, (y, z) in enumerate(path):
        t = i / (len(path) - 1)
        y2, z2 = path[min(i + 1, len(path) - 1)]; y1, z1 = path[max(i - 1, 0)]
        a = math.atan2(z2 - z1, y2 - y1)
        wx, wz = 0.27 - 0.07 * t, 0.155 + 0.045 * t
        for j in range(n):
            q = 2 * PI * j / n
            ex_ = lambda v: math.copysign(abs(v) ** (0.55 + 0.45 * t), v)
            u, w = wx * ex_(math.cos(q)), wz * ex_(math.sin(q))
            vs.append((c + u, y - w * math.sin(a), z + w * math.cos(a)))
    m_ = len(path)
    fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m_ - 1) for j in range(n)]
    r_ = fix(mesh(vs, fs, "castalu"))
    s_ = r_.modifiers.new("s", "SUBSURF"); s_.levels = 1; kit._apply(r_, "s")
    o.append(r_)
    o.append(put(cyl(0.085, 0.16, "castalu", seg=20, c=0.012), (c, -1.13, 2.68), (0, -0.42, 0.91)))
o += [lathe([(0, -1.85), (0.2, -1.83), (0.31, -1.75), (0.35, -1.62), (0.35, 1.62), (0.33, 1.75), (0.27, 1.8), (0.27, 1.9), (0, 1.9)], "castalu", (0, -1.98, 3.38), "x", 48)]
o += [tube(0.345, 0.365, 0.04, "castalu", (x, -1.98, 3.38), "x", 48) for x in (-1.4, -0.94, -0.47, 0, 0.47, 0.94, 1.4)]
o += [text("2.0", 0.24, 0.01, "machined", Matrix.Translation((-0.235, -2.333, 3.38)) @ Matrix.Rotation(H, 4, "X"))]
part("intake_manifold", o); single("intake_manifold")
IB = [(x, z) for x in MX for z in ((2.6,) if abs(x) > 1.8 else (2.75,))]
bolt("intake_bolt", 0.03, 0.3); place("intake_bolt", [((x, -1.02, z), (0, -1, 0)) for x, z in [(-1.88, 2.6), (-0.94, 2.74), (-0.94, 2.45), (0, 2.74), (0, 2.45), (0.94, 2.74), (0.94, 2.45), (1.88, 2.6)]])
part("throttle_body", [tube(0.225, 0.3, 0.42, "machined", (1.9, -1.98, 3.38), "x", 44, c=0.02), *[box(1.9, 1.95, -1.98 + a - 0.07, -1.98 + a + 0.07, 3.38 + b - 0.07, 3.38 + b + 0.07, "machined", 0.02) for a in (-0.205, 0.205) for b in (-0.205, 0.205)],
                       xf(cyl(0.222, 0.012, "bronze", (0, 0, -0.006), "z", 40), Matrix.Translation((2.12, -1.98, 3.38)) @ Matrix.Rotation(math.radians(70), 4, "Y")), cyl(0.02, 0.66, "steel", (2.12, -2.31, 3.38), "y", 14),
                       box(1.98, 2.28, -2.5, -2.28, 3.24, 3.52, "black", 0.03)]); single("throttle_body")
INJ = (0, -0.42 / 1.0022, 0.91 / 1.0022)
part("injector", [cyl(0.03, 0.12, "machined", (0, 0, -0.12), seg=16), cyl(0.055, 0.12, "filter", (0, 0, 0), seg=24, c=0.01), cyl(0.045, 0.12, "black", (0, 0, 0.12), seg=20), box(-0.035, 0.035, -0.15, -0.03, 0.12, 0.21, "black", 0.01), cyl(0.05, 0.05, "filter", (0, 0, 0.24), seg=20, c=0.012), cyl(0.03, 0.06, "machined", (0, 0, 0.27), seg=16)])
BASE = (-1.13 + INJ[1] * 0.16, 2.68 + INJ[2] * 0.16)
place("injector", [((c, *BASE), INJ) for c in CX])
RY, RZ = BASE[0] + INJ[1] * 0.36, BASE[1] + INJ[2] * 0.36
part("fuel_rail", [cyl(0.075, 3.4, "chrome", (-1.7, RY, RZ), "x", 32, 0.02), *[put(cyl(0.062, 0.12, "chrome", (0, 0, 0), seg=20), (c, BASE[0] + INJ[1] * 0.26, BASE[1] + INJ[2] * 0.26), INJ) for c in CX],
                   *[box(x - 0.05, x + 0.05, RY, RY + 0.16, RZ - 0.05, RZ - 0.01, "chrome", 0.006) for x in (-0.94, 0.94)], cyl(0.045, 0.14, "bronze", (1.7, RY, RZ), "x", 6, 0.008), cyl(0.09, 0.12, "chrome", (-1.82, RY, RZ), "x", 32, 0.02)]); single("fuel_rail")

# ------------------------------------------------------------------ exhaust
part("exhaust_gasket", [port_plate(0.92, 0.945, "copper", False)]); single("exhaust_gasket")
o = [bevel(port_plate(0.945, 1.03, "exhaust", False), 0.01, 1)]
for i, c in enumerate(CX):
    jx, jy = 0.0 + (-0.13 if i < 2 else 0.13), 1.62 + (0.12 if i in (0, 3) else -0.12)
    o.append(pipe([(c, 0.99, 2.58), (c, 1.3, 2.55), (c * 0.86, 1.62, 2.25), (c * 0.45 + jx * 0.5, 1.68, 1.7), (jx, jy, 1.2), (jx * 0.9, jy, 1.0)], 0.165, "exhaust", 12, 20))
o += [lathe([(0.33, 0), (0.34, 0.02), (0.3, 0.2), (0.22, 0.42), (0.2, 0.62)], "exhaust", (0, 1.62, 1.12), "-z", 36), tube(0.16, 0.36, 0.06, "exhaust", (0, 1.62, 0.5), "-z", 32, c=0.01), cyl(0.33, 0.04, "exhaust", (0, 1.62, 1.09), seg=36)]
part("exhaust_manifold", o); single("exhaust_manifold")
part("exhaust_nut", [cyl(0.055, 0.05, "copper", seg=6, c=0.006), cyl(0.028, 0.11, "bolt", seg=12), cyl(0.07, 0.012, "copper", seg=20)])
place("exhaust_nut", [((x, 1.03, z), (0, 1, 0)) for x, z in [(-1.88, 2.6), (-0.94, 2.72), (-0.94, 2.46), (0, 2.72), (0, 2.46), (0.94, 2.72), (0.94, 2.46), (1.88, 2.6)]])
part("oxygen_sensor", [cyl(0.06, 0.1, "steel", seg=6, c=0.008), cyl(0.045, 0.12, "chrome", (0, 0, -0.12), seg=18), cyl(0.045, 0.2, "chrome", (0, 0, 0.1), seg=20, c=0.01), pipe([(0, 0, 0.3), (0.02, 0, 0.45), (0.12, 0, 0.55), (0.3, 0, 0.5)], 0.02, "rubber", seg=8)])
place("oxygen_sensor", [((0, 1.86, 0.82), (0, 1, 0))])

# ------------------------------------------------------------------ ancillaries
of = lathe([(0, 0.8), (0.2, 0.8), (0.27, 0.76), (0.29, 0.7), (0.3, 0.6), (0.3, 0.05), (0.28, 0.02), (0.28, 0), (0, 0)], "filter", seg=48)
part("oil_filter", [of, *[xf(box(0.27, 0.305, -0.018, 0.018, 0.6, 0.77, "filter", 0.006), Matrix.Rotation(i * PI / 9, 4, "Z")) for i in range(18)], tube(0.12, 0.26, 0.03, "rubber", (0, 0, -0.025), seg=40), tube(0.295, 0.303, 0.2, "ceramic", (0, 0, 0.25), seg=48)])
place("oil_filter", [((-0.95, -1.065, 0.42), (0, -1, 0))])
part("thermostat_housing", [box(2.15, 2.21, -0.62, -0.18, 2.4, 2.8, "castalu", 0.03), lathe([(0.17, 0), (0.17, 0.12), (0.13, 0.2)], "castalu", (2.2, -0.4, 2.6), "x", 28), pipe([(2.36, -0.4, 2.6), (2.55, -0.4, 2.63), (2.66, -0.42, 2.78), (2.68, -0.44, 3.0)], 0.13, "castalu", seg=20), tube(0.1, 0.145, 0.05, "castalu", (2.68, -0.44, 2.98), seg=28, c=0.01), *[cyl(0.035, 0.035, "bolt", (2.21, y, z), "x", 6) for y, z in ((-0.56, 2.46), (-0.24, 2.74))]]); single("thermostat_housing")
part("dipstick", [pipe([(0, -0.9, 0.3), (0, -1.1, 0.5), (0, -1.12, 1.4), (0, -1.12, 2.2), (0, -1.28, 2.75), (0, -1.42, 3.3), (0, -1.45, 3.7)], 0.03, "steel", seg=10), cyl(0.045, 0.06, "filter", (0, -1.45, 3.7), seg=16), xf(tube(0.05, 0.085, 0.035, "filter", (0, 0, -0.017), "z", 24), Matrix.Translation((0, -1.45, 3.83)) @ Matrix.Rotation(H, 4, "Y")), box(-0.05, 0.05, -1.13, -0.98, 0.98, 1.0, "steel")]); single("dipstick")
SY, SZ = 1.29, 0.42
part("starter", [cyl(0.27, 0.72, "black", (1.02, SY, SZ), "x", 44, 0.03), tube(0.27, 0.28, 0.05, "steel", (1.2, SY, SZ), "x", 44), lathe([(0, 0), (0.28, 0), (0.28, 0.1), (0.2, 0.28), (0, 0.28)], "castalu", (1.72, SY, SZ), "x", 40), cyl(0.13, 0.5, "chrome", (1.25, SY + 0.03, SZ + 0.37), "x", 32, 0.02), cyl(0.13, 0.05, "black", (1.2, SY + 0.03, SZ + 0.37), "x", 32), *[cyl(0.025, 0.09, "copper", (1.12, SY + 0.03 + a, SZ + 0.37), "x", 10) for a in (-0.06, 0.06)],
                 box(1.72, 1.8, SY - 0.42, SY + 0.32, SZ - 0.1, SZ + 0.1, "castalu", 0.02), cyl(0.09, 0.14, "steel", (2.0, SY, SZ), "x", 11)]); single("starter")
part("knock_sensor", [tube(0.03, 0.09, 0.08, "black", seg=24, c=0.01), box(0.05, 0.22, -0.045, 0.045, 0.01, 0.075, "black", 0.012), cyl(0.045, 0.04, "bolt", (0, 0, 0.08), seg=6)]); place("knock_sensor", [((0.94, -0.68, 1.2), (0, -1, 0))])
part("oil_pressure_switch", [cyl(0.055, 0.05, "bronze", seg=6, c=0.006), cyl(0.05, 0.12, "black", (0, 0, 0.05), seg=20, c=0.01), cyl(0.012, 0.06, "copper", (0, 0, 0.17), seg=8)]); place("oil_pressure_switch", [((-0.3, -0.98, 0.3), (0, -1, 0))])

# ------------------------------------------------------------------ flywheel end
part("rear_seal", [tube(0.362, 0.42, 0.09, "rubber", (2.03, 0, 0), "x", 52, c=0.012), tube(0.38, 0.395, 0.095, "steel", (2.03, 0, 0), "x", 52)]); single("rear_seal")
fw = lathe([(0.12, 0), (1.2, 0), (1.24, 0.02), (1.24, 0.15), (1.2, 0.17), (0.42, 0.17), (0.4, 0.09), (0.12, 0.09)], "steel", (2.2, 0, 0), "x", 96, closed=True)
fw = boole(fw, [cyl(0.042, 1, "steel", (1.9, 0.25 * math.cos(i * PI / 3), 0.25 * math.sin(i * PI / 3)), "x", 14) for i in range(6)])
gear = []
for i in range(110):
    for k_, rr in ((0, 1.29), (0.45, 1.29), (0.55, 1.33), (0.9, 1.33)):
        a = 2 * PI * (i + k_) / 110
        gear.append((rr * math.cos(a), rr * math.sin(a)))
part("flywheel", [fw, boole(extrude(gear, 2.24, 2.33, "forged"), [cyl(1.235, 1, "forged", (1.9, 0, 0), "x", 96)])]); single("flywheel")
bolt("flywheel_bolt", 0.042, 0.28); place("flywheel_bolt", [((2.29, 0.25 * math.cos(i * PI / 3), 0.25 * math.sin(i * PI / 3)), (1, 0, 0)) for i in range(6)])
part("clutch_disc", [tube(0.62, 1.02, 0.07, "bronze", (2.375, 0, 0), "x", 80), tube(0.13, 0.64, 0.02, "steel", (2.4, 0, 0), "x", 64), tube(0.09, 0.19, 0.14, "machined", (2.35, 0, 0), "x", 32), *[put(cyl(0.065, 0.2, "spring", seg=16), (2.41, 0.4 * math.cos(a * H + 0.4) + 0.1 * math.sin(a * H + 0.4), 0.4 * math.sin(a * H + 0.4) - 0.1 * math.cos(a * H + 0.4)), (0, -math.sin(a * H + 0.4), math.cos(a * H + 0.4))) for a in range(4)]]); single("clutch_disc")
pp = lathe([(0.45, 0.28), (0.8, 0.26), (1.0, 0.18), (1.04, 0.0), (1.2, 0.0), (1.2, 0.03), (1.08, 0.03), (1.03, 0.21), (0.82, 0.3), (0.45, 0.31)], "forged", (2.37, 0, 0), "x", 80, closed=True)
fing = [xf(extrude([(0.2, -0.02), (0.62, -0.085), (0.62, 0.085), (0.2, 0.02)], 2.62, 2.635, "chrome"), Matrix.Rotation(i * 2 * PI / 18, 4, "X")) for i in range(18)]
part("pressure_plate", [pp, *fing, tube(0.6, 1.0, 0.08, "steel", (2.445, 0, 0), "x", 64)]); single("pressure_plate")
bolt("pressure_plate_bolt", 0.034, 0.18); place("pressure_plate_bolt", [((2.4, 1.14 * math.cos(i * PI / 3 + 0.3), 1.14 * math.sin(i * PI / 3 + 0.3)), (1, 0, 0)) for i in range(6)])

# made in the browser because they move: timing chain and drive belt
layout["_drive"] = {"chain": {"x": CHX, "wheels": [[0, 0, 0.24], [CAMZ, -CAMY, 0.48], [CAMZ, CAMY, 0.48]]},
                    "belt": {"x": PX, "wheels": [[0, 0, 0.48], [TN[1], -TN[0], 0.19], [WP[1], -WP[0], 0.34], [AL[1], -AL[0], 0.19]]}}
layout["_kin"] = {"R": R, "L": L, "cx": CX, "up": UP, "fire": FIRE, "tilt": TILT, "camBase": CAM_BASE, "camLift": CAM_LIFT, "camY": CAMZ, "camZ": CAMY}
json.dump(layout, open(os.path.join(HERE, "..", "src", "layout.json"), "w"))
export(os.path.join(HERE, "..", "public", "engine.glb"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "engine.blend"))
tot = 0
for o in bpy.data.objects:
    k = len(layout.get(o.name, [])); t = sum(len(p.vertices) - 2 for p in o.data.polygons); tot += t * k
    if t > 9000 or not k: print("BIG", o.name, t, "x", k)
print("TYPES", len(bpy.data.objects), "PIECES", sum(len(v) for k, v in layout.items() if k[0] != "_"), "TRIS", tot)
