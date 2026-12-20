import numpy as np
from PIL import Image
from glb_out import save

COPIES = 24
TX = .3


def pic(p, n=None):
    im = Image.open(p).convert('RGB')
    return np.asarray(im.resize(n, Image.LANCZOS) if n else im, float)


class Mesh:
    def __init__(self):
        self.V, self.N, self.T = [], [], []

    def quad(self, p, uv, n=None):
        p = [np.array(q, float) for q in p]
        n = np.cross(p[1] - p[0], p[3] - p[0]) if n is None else np.array(n, float)
        n = n / np.linalg.norm(n)
        for i in (0, 1, 2, 0, 2, 3):
            a = p[i]
            self.V.append((a[1], a[2], a[0]))
            self.N.append((n[1], n[2], n[0]))
            self.T.append(uv[i])

    def block(self, a, b, uv):
        a, b = np.array(a, float), np.array(b, float)
        for k in range(3):
            u, v = (k + 1) % 3, (k + 2) % 3
            if v != 2 and k != 2:
                u, v = v, u
            for s in (0, 1):
                c = []
                for x, y in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    q = np.zeros(3)
                    q[k], q[u], q[v] = (a, b)[s][k], (a, b)[x][u], (a, b)[y][v]
                    c.append(q)
                n = np.zeros(3)
                n[k] = 1 if s else -1
                x0, y0, x1, y1 = uv(k, b[u] - a[u], b[v] - a[v])
                t = [(x0, y1), (x1, y1), (x1, y0), (x0, y0)]
                if np.cross(c[1] - c[0], c[3] - c[0]) @ n < 0:
                    c, t = c[::-1], t[::-1]
                self.quad(c, t, n)


def box():
    S = 128
    skin = np.zeros((S, S * 2, 3))
    skin[:, :S] = pic('assets/textures/hometex/osb1_s.png', (S, S)) * .82
    plank = pic('assets/textures/photos/ltwood1.png')
    skin[:, S:] = plank[np.arange(S) % plank.shape[0]][:, np.arange(S) % plank.shape[1]] * .95
    m, B, H, L, w = Mesh(), 15.3, 17.3, 16, 4
    rnd = np.random.default_rng(4)

    def osb(k, u, v):
        return 0, 0, u / TX / S / 2, v / TX / S

    def wood(k, u, v):
        x, y = rnd.integers(0, 20), rnd.integers(0, S - 16)
        return (S + x) / S / 2, y / S, (S + x + min(u / TX, S - 21)) / S / 2, (y + min(v / TX, 15)) / S
    m.block((-B, -B, -H), (B, B, H), osb)
    for z0, z1 in ((-18, -18 + w), (18 - w, 18)):
        for s in (-1, 1):
            m.block((-L, min(s * L, s * (L - 1.2)), z0), (L, max(s * L, s * (L - 1.2)), z1), wood)
            m.block((min(s * L, s * (L - 1.2)), -L + 1.2, z0), (max(s * L, s * (L - 1.2)), L - 1.2, z1), wood)

    def up(k, u, v):
        x0, y0, x1, y1 = wood(k, u, v)
        return x0, y0, x0 + (x1 - x0) * .4, y0 + .12
    for x in (-1, 1):
        for y in (-1, 1):
            for wx, wy in ((w, 1.2), (1.2, w)):
                a, b = np.array([x * L, y * L]), np.array([x * (L - wx), y * (L - wy)])
                m.block((*np.minimum(a, b), -18 + w), (*np.maximum(a, b), 18 - w), up)
    save('assets/models/box.glb', 'box', m.V, m.N, m.T, skin)


def plug():
    skin = np.zeros((16, 16, 3))
    skin[:, :8] = (198, 192, 180)
    skin[12:, :8] = (172, 166, 154)
    skin[:, 8:] = pic('assets/textures/photos/brass1.png', (8, 16))
    brs = lambda *_: (.55, .1, .95, .9)
    m = Mesh()

    def ring(x, w, h, c):
        return [(x, y, z) for y, z in ((w, h - c), (w - c, h), (c - w, h), (-w, h - c), (-w, c - h), (c - w, -h), (w - c, -h), (w, c - h))]
    prof = [(0, 1.05, .9, .4), (-.35, 1.05, .9, .4), (-.5, .85, .72, .32), (-1.05, .8, .68, .32), (-1.35, .95, .75, .35), (-2, .5, .48, .25), (-2.05, .4, .4, .2), (-2.25, .46, .46, .22),
            (-2.4, .36, .36, .18), (-2.6, .42, .42, .2), (-2.75, .32, .32, .16), (-3.1, .28, .28, .14)]
    for a, b in zip(prof, prof[1:]):
        ra, rb = ring(*a), ring(*b)
        for i in range(8):
            k = (i + 1) % 8
            dark = .78 if b[0] < -2.02 else .05 if i % 4 in (1, 3) else .4
            u, v = (.05, dark) if dark < .78 else (.05, .8)
            q = [np.array(s, float) for s in (ra[i], rb[i], rb[k], ra[k])]
            mid = sum(q) / 4
            n = np.cross(q[1] - q[0], q[3] - q[0])
            if n @ (mid - np.array([(a[0] + b[0]) / 2, 0, 0])) < 0:
                q = q[::-1]
            m.quad(q, [(u, v), (u + .3, v), (u + .3, v + .12), (u, v + .12)])
    f = ring(*prof[0])
    for i in (0, 2, 4):
        m.quad([f[0], f[i + 1], f[i + 2], f[(i + 3) % 8]], [(.1, .3), (.4, .3), (.4, .6), (.1, .6)], (1, 0, 0))
    for y in (-.42, .42):
        m.block((0, y - .08, -.05), (.85, y + .08, .42), brs)
    m.block((0, -.14, -.55), (.8, .14, -.28), brs)
    save('assets/models/plug.glb', 'plug', m.V, m.N, m.T, skin)


def cord():
    skin = np.full((8, 8, 3), (188., 182., 170.))
    skin[::2] *= .93
    m, r = Mesh(), .3
    for i in range(5):
        a, b = [(i + q) / 5 * 2 * np.pi for q in (0, 1)]
        pt = lambda x, t: (x, np.cos(t) * r, np.sin(t) * r)
        m.quad([pt(0, a), pt(0, b), pt(1, b), pt(1, a)][::-1], [(0, 0), (0, 1), (1, 1), (1, 0)], (0, np.cos((a + b) / 2), np.sin((a + b) / 2)))
    save('assets/models/cord.glb', 'cord', m.V, m.N, m.T, skin, copies=COPIES)



def lathe(m, prof, y0=0, z0=0, n=8):
    pt = lambda x, r, i: np.array((x, y0 + np.cos((i + .5) / n * 2 * np.pi) * r, z0 + np.sin((i + .5) / n * 2 * np.pi) * r))
    for (xa, ra, _), (xb, rb, sw) in zip(prof, prof[1:]):
        for i in range(n):
            q = [pt(xa, ra, i), pt(xa, ra, i + 1), pt(xb, rb, i + 1), pt(xb, rb, i)]
            if ra < .01:
                q[0] = q[1] = pt(xa, 0, 0)
            c = np.cross(q[2] - q[0], q[3] - q[1])
            if np.linalg.norm(c) < 1e-6:
                continue
            mid = sum(q) / 4
            out = np.array(((xb - xa) and 0, mid[1] - y0, mid[2] - z0)) if abs(xb - xa) > .01 else np.array(((1 if rb < ra else -1) * np.sign(prof[-1][0] - prof[0][0]), 0, 0))
            if c @ out < 0:
                q, c = q[::-1], -c
            u, v = (sw % 4) / 4, sw // 4 / 2
            t = [(u + .03 + (i % 2) * .1, v + .05), (u + .12 + (i % 2) * .1, v + .05), (u + .12 + (i % 2) * .1, v + .45), (u + .03 + (i % 2) * .1, v + .45)]
            m.quad(q, t, c)


def swatches(cols):
    s = np.zeros((16, 32, 3))
    rnd = np.random.default_rng(9)
    for i, c in enumerate(cols):
        s[i // 4 * 8:i // 4 * 8 + 8, i % 4 * 8:i % 4 * 8 + 8] = np.array(c) * rnd.uniform(.86, 1.06, (8, 8, 1))
    return s.clip(0, 255)


def flashlight():
    skin = swatches([(196, 150, 40), (38, 37, 36), (214, 214, 200), (150, 150, 146), (150, 40, 32)])
    m = Mesh()
    lathe(m, [(-4.6, 0, 1), (-4.6, .7, 1), (-4.4, .82, 1), (-3.9, .82, 1), (-3.9, .72, 0), (1.6, .72, 0), (2.7, 1.2, 0), (3.5, 1.2, 0), (3.5, 1.32, 1), (4.2, 1.32, 1), (4.2, 1.08, 3), (4.05, 0, 2)], 0, 1.32, 10)
    m.block((-.37, -.28, 1.8), (1.07, .28, 2.13), lambda *_: (.28, .05, .45, .45))
    save('assets/models/flashlight.glb', 'flashlight', m.V, m.N, m.T, skin)


def rocker():
    skin = swatches([(172, 40, 32), (138, 30, 25), (112, 24, 21)])
    m, w = Mesh(), .19
    top = [(-.6, .2), (0, .05), (.6, .2)]
    uv = lambda s: [(s / 4 + .04, .05), (s / 4 + .2, .05), (s / 4 + .2, .45), (s / 4 + .04, .45)]
    for (xa, za), (xb, zb) in zip(top, top[1:]):
        m.quad([(xa, -w, za), (xb, -w, zb), (xb, w, zb), (xa, w, za)], uv(0))
        for s in (-1, 1):
            q = [(xa, s * w, -.3), (xb, s * w, -.3), (xb, s * w, zb), (xa, s * w, za)]
            m.quad(q if s < 0 else q[::-1], uv(1))
        m.quad([(xa, w, -.3), (xb, w, -.3), (xb, -w, -.3), (xa, -w, -.3)], uv(2))
    for s in (-1, 1):
        q = [(s * .6, -w, -.3), (s * .6, w, -.3), (s * .6, w, .2), (s * .6, -w, .2)]
        m.quad(q if s > 0 else q[::-1], uv(2))
    save('assets/models/rocker.glb', 'rocker', m.V, m.N, m.T, skin)


def cell():
    skin = swatches([(34, 34, 36), (176, 104, 48), (190, 188, 182)])
    m = Mesh()
    lathe(m, [(-1.25, 0, 2), (-1.25, .62, 2), (-1.2, .7, 2), (.45, .7, 0), (1.15, .7, 1), (1.2, .62, 2), (1.2, .26, 2), (1.4, .26, 2), (1.4, 0, 2)], 0, .7)
    save('assets/models/cell.glb', 'cell', m.V, m.N, m.T, skin)


box()
plug()
cord()
flashlight()
rocker()
cell()
