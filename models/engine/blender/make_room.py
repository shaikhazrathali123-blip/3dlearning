"""The sci-fi workshop. Website axes are Y-up; here Z is up, the bench top is z = 0 and the floor is z = -8. 1 unit = 10 cm."""
import sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
HERE = os.path.dirname(os.path.abspath(__file__))
reset()
random.seed(4)
F = -8.0

# ---- lift pad that the engine floats over
def seg(r1, r2, h0, h1, a0, a1, m, b=0.03):
    return bevel(tube(r1, r2, h1 - h0, m, (0, 0, h0), seg=18, a0=a0, a1=a1), b, 2, 50)
o = [lathe([(0, -0.35), (3.6, -0.35), (3.7, -0.45), (3.7, -0.9), (3.2, -1.2), (2.2, -1.5), (1.9, -2.2), (1.9, -6.6), (2.6, -7.4), (3.6, F), (0, F)], "panel", seg=96)]
for i in range(12):
    a = i * PI / 6
    o.append(seg(2.35, 3.45, -0.36, -0.2, a + 0.03, a + PI / 6 - 0.03, "panel2"))
    o.append(seg(3.75, 4.05, -0.75, -0.4, a + 0.06, a + PI / 6 - 0.06, "steel", 0.05))
for i in range(6):
    a = i * PI / 3 + 0.2
    o.append(xf(box(1.85, 2.15, -0.35, 0.35, -6.4, -2.4, "panel2", 0.08), Matrix.Rotation(a, 4, "Z")))
part("pad", o)
part("pad_glow", [tube(2.2, 2.28, 0.05, "glow", (0, 0, -0.33), seg=96), tube(3.5, 3.56, 0.06, "glow", (0, 0, -0.34), seg=96), tube(3.63, 3.72, 0.05, "glow", (0, 0, -0.98), seg=96), lathe([(0, -0.3), (1.2, -0.3)], "glow", seg=64),
                  *[xf(box(2.16, 2.19, -0.03, 0.03, -6.0, -2.8, "glow"), Matrix.Rotation(i * PI / 3 + 0.2, 4, "Z")) for i in range(6)]])

# ---- walls: ribs, panels, light slots
W, D, T = 34, 24, 20
walls, glow, hot = [], [], []
def bay(M, k):
    w = []
    w.append(box(-3.9, 3.9, 0, 0.5, F, F + 2.2, "panel2", 0.08))
    w.append(box(-3.9, 3.9, 0, 0.35, F + 2.4, F + 9.2, "panel", 0.08))
    if k % 2: w += [box(-3.3, 3.3, 0.3, 0.45, F + 3.0 + i * 1.0, F + 3.7 + i * 1.0, "panel2", 0.05) for i in range(6)]
    else: w += [box(-3.3, -0.2, 0.3, 0.5, F + 3, F + 8.6, "panel2", 0.06), box(0.2, 3.3, 0.3, 0.5, F + 3, F + 5.6, "panel2", 0.06), box(0.2, 3.3, 0.3, 0.42, F + 5.9, F + 8.6, "black", 0.04)]
    w.append(box(-3.9, 3.9, 0, 0.9, F + 9.5, F + 11.2, "panel2", 0.12))
    w.append(box(-3.9, 3.9, 0, 0.3, F + 11.4, T, "panel", 0.08))
    w.append(extrude([(0, F), (1.5, F), (1.1, F + 9), (2.4, F + 16), (2.4, T), (0, T)], -4.25, -3.95, "steel"))
    g = [box(-3.8, 3.8, 0.3, 0.42, F + 9.28, F + 9.42, "glow"), box(-4.14, -4.06, 1.08, 1.2, F + 2, F + 8.6, "glow")]
    for x in w: walls.append(xf(x, M))
    for x in g: glow.append(xf(x, M))
    hot.append(xf(box(-3.6, -2.9, 0.5, 0.54, F + 1.7, F + 1.8, "glowhot"), M))
k = 0
for i in range(8):
    x = -29.5 + i * 8.4
    bay(Matrix.Translation((x, D, 0)) @ Matrix.Rotation(PI, 4, "Z"), k); k += 1
for s in (-1, 1):
    for i in range(5):
        y = D - 4.2 - i * 8.4
        bay(Matrix.Translation((s * W, y, 0)) @ Matrix.Rotation(s * H, 4, "Z"), k); k += 1
part("walls", walls); part("walls_glow", glow); part("walls_hot", hot)

# ---- overhead gantry with soft panels
g, gl = [], []
for x in (-7, 7):
    g.append(box(x - 0.35, x + 0.35, -20, D, 13.6, 14.6, "steel", 0.08))
for y in (-7, 0.5, 8):
    g.append(box(-W, W, y - 0.25, y + 0.25, 14.4, 15.2, "panel2", 0.06))
for x, y in ((0, -4), (0, 4), (-11, 2), (11, 2)):
    g.append(box(x - 3.6, x + 3.6, y - 1.0, y + 1.0, 12.9, 13.3, "panel2", 0.08))
    gl.append(box(x - 3.4, x + 3.4, y - 0.8, y + 0.8, 12.86, 12.9, "glow"))
    g += [box(x + a - 0.04, x + a + 0.04, y - 0.04, y + 0.04, 13.3, 14.4, "steel") for a in (-3, 3)]
part("gantry", g); part("gantry_glow", gl)

# ---- benches, drawers, tool wall
b, bg = [], []
for s in (-1, 1):
    x0, x1 = (-27, -9) if s < 0 else (9, 27)
    b.append(box(x0, x1, 17.6, 22.6, F + 5.3, F + 5.7, "panel2", 0.08))
    bg.append(box(x0 + 0.2, x1 - 0.2, 17.56, 17.6, F + 5.36, F + 5.44, "glow"))
    n = 5
    for i in range(n):
        a = x0 + (x1 - x0) * i / n + 0.12; c = x0 + (x1 - x0) * (i + 1) / n - 0.12
        for j, (z0, z1) in enumerate(((0.5, 1.9), (2.0, 3.1), (3.2, 4.1), (4.2, 5.1))):
            b.append(box(a, c, 17.9, 22, F + z0, F + z1, "red" if (i + (s > 0)) % 3 == 0 else "panel2", 0.05))
            b.append(box(a + 0.5, c - 0.5, 17.72, 17.9, F + z1 - 0.32, F + z1 - 0.2, "chrome", 0.02))
    for i in range(9):  # spanners, longest first
        x = x0 + 2 + i * 0.75; ln = 3.0 - i * 0.2
        b += [box(x - 0.1, x + 0.1, 23.2, 23.3, F + 10.2 - ln - 1.5, F + 8.7, "chrome", 0.03), tube(0.12, 0.24, 0.12, "chrome", (x, 23.3, F + 8.8), "-y", 20), tube(0.12, 0.26, 0.12, "chrome", (x, 23.3, F + 8.5 - ln + 1.2), "-y", 6)]
    for i in range(6):  # sockets on a rail
        b.append(cyl(0.16 + i * 0.03, 0.5, "chrome", (x1 - 6 + i * 0.8, 20.8, F + 5.7), seg=20, c=0.03))
    b += [cyl(0.9, 2.2, "panel", (x1 - 9.5, 20.5, F + 5.7), seg=32, c=0.1), box(x0 + 9, x0 + 12, 19, 21.6, F + 5.7, F + 7.2, "panel", 0.12), cyl(0.5, 1.4, "filter", (x0 + 13.5, 20, F + 5.7), seg=28, c=0.08)]
    bg.append(box(x0 + 9.3, x0 + 11.7, 18.97, 19.0, F + 6.0, F + 6.9, "glow"))
part("benches", b); part("benches_glow", bg)
# spare wheels and crates for scale
c = []
for i, (x, y) in enumerate(((-20, 9), (-20, 9), (-20, 9))):
    c += [tube(1.7, 3.0, 1.9, "rubber", (x, y, F + i * 2.0), seg=56, c=0.25), cyl(1.7, 0.5, "chrome", (x, y, F + i * 2.0 + 1.0), seg=40)]
for x, y, h, a in ((21, 8, 4, 0.2), (21.3, 7.8, 0, 0.1), (26, 6, 0, -0.3)):
    c.append(xf(box(-2.4, 2.4, -1.9, 1.9, F + h, F + h + 3.8, "panel2", 0.12), Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, "Z")))
    c.append(xf(box(-2.45, 2.45, -0.25, 0.25, F + h - 0.0, F + h + 3.85, "filter", 0.05), Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, "Z")))
part("clutter", c)

# ---- robot arm. Each link's joint is its origin and the link points up (+Z)
part("arm_base", [lathe([(0, 0), (1.5, 0), (1.5, 0.4), (1.1, 0.7), (1.0, 3.2), (1.15, 3.4), (1.15, 4.0), (0, 4.0)], "panel2", seg=48), tube(1.0, 1.06, 0.12, "glowhot", (0, 0, 3.5), seg=48)])
part("arm_yoke", [cyl(0.95, 0.5, "steel", (0, 0, 0), seg=40, c=0.06), box(-0.75, -0.45, -0.6, 0.6, 0.4, 2.2, "filter", 0.12), box(0.45, 0.75, -0.6, 0.6, 0.4, 2.2, "filter", 0.12), cyl(0.5, 1.9, "chrome", (-0.95, 0, 1.6), "x", 36, 0.05)])
part("arm_upper", [cyl(0.42, 0.8, "panel2", (-0.4, 0, 0), "x", 32), box(-0.38, 0.38, -0.42, 0.42, 0.2, 6.4, "filter", 0.14), box(-0.42, 0.42, -0.2, 0.2, 1.2, 5.4, "panel", 0.06), cyl(0.55, 1.0, "steel", (-0.5, 0, 6.6), "x", 36, 0.05), pipe([(0.5, 0.2, 0.4), (0.6, 0.55, 2.4), (0.55, 0.5, 4.6), (0.5, 0.2, 6.4)], 0.07, "rubber", seg=8)])
part("arm_fore", [cyl(0.4, 0.8, "panel2", (-0.4, 0, 0), "x", 32), lathe([(0, 0.2), (0.4, 0.2), (0.4, 1.2), (0.26, 1.5), (0.24, 5.0), (0.32, 5.1), (0.32, 5.6), (0, 5.6)], "filter", seg=32), tube(0.25, 0.3, 0.5, "steel", (0, 0, 2.6), seg=32, c=0.02)])
part("arm_head", [cyl(0.34, 0.7, "steel", (-0.35, 0, 0), "x", 28, 0.04), lathe([(0, 0.1), (0.22, 0.1), (0.3, 0.4), (0.3, 1.0), (0.2, 1.15), (0, 1.15)], "panel2", seg=32), *[xf(box(0.24, 0.34, -0.06, 0.06, 0.5, 1.45, "chrome", 0.02), Matrix.Rotation(i * 2 * PI / 3, 4, "Z")) for i in range(3)], cyl(0.12, 0.05, "glow", (0, 0, 1.15), seg=20)])
export(os.path.join(HERE, "..", "public", "room.glb"))
print("ROOM", sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects))
