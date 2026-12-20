import numpy as np
from PIL import Image
from glb_out import save

TX = .3
OUT = 'assets/models/chair.glb'
quads = []


def add(p, mid, mat='wood', grain=2):
    p = np.array(p, float)
    n = np.cross(p[2] - p[0], p[3] - p[1])
    if n @ (p.mean(0) - mid) < 0:
        p = p[::-1]
    quads.append((p, mat, grain))


def sweep(secs, grain):
    secs = [np.array(s, float) for s in secs]
    for a, b in zip(secs, secs[1:]):
        mid = (a.mean(0) + b.mean(0)) / 2
        for i in range(4):
            j = (i + 1) % 4
            add([a[i], a[j], b[j], b[i]], mid, grain=grain)
    add(secs[0], secs[1].mean(0), grain=(grain + 1) % 3)
    add(secs[-1], secs[-2].mean(0), grain=(grain + 1) % 3)


def stick(a, b, ha, hb=None):
    a, b = np.array(a, float), np.array(b, float)
    ax = int(np.argmax(abs(b - a)))
    o = [k for k in range(3) if k != ax]
    secs = []
    for c, h in ((a, ha), (b, hb or ha)):
        s = []
        for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            q = c.copy()
            q[o[0]] += u * h[0]
            q[o[1]] += v * h[1]
            s.append(q)
        secs.append(s)
    sweep(secs, ax)


PZ = [0, 6, 13, 24, 31, 38.5, 46.3, 52.5]
PX = [-12.7, -11, -9.9, -9.4, -9.9, -11.5, -13.6, -15.5]
PY = [8.3, 8.3, 8.3, 8.3, 8.5, 8.8, 9.1, 9.1]


def back(y, z, bow=1.5):
    return np.interp(z, PZ, PX) - bow * (1 - (y / 9.5) ** 2)


def rail(w0, w1, z0, z1, th, n, bow=1.5):
    secs = []
    for t in np.linspace(-1, 1, n + 1):
        a, b = back(t * w0, z0, bow), back(t * w1, z1, bow)
        secs.append([(a - th, t * w0, z0), (a + th, t * w0, z0), (b + th, t * w1, z1), (b - th, t * w1, z1)])
    sweep(secs, 1)


for e in (-1, 1):
    sweep([[(x - 1.15, e * y - 1, z), (x + 1.15, e * y - 1, z), (x + 1.15, e * y + 1, z), (x - 1.15, e * y + 1, z)] for x, y, z in zip(PX[:-1], PY, PZ)], 2)
    stick((8.4, e * 9, 0), (8.4, e * 9, 27), (.85, .85), (1.15, 1.15))
    stick((-9, e * 8.6, 25.4), (8, e * 9.1, 25.4), (.55, 1.6))
    stick((-9.6, e * 8.4, 10), (8, e * 8.9, 9), (.5, .75))
    secs = []
    for y in np.linspace(-7.9, 7.9, 5):
        z = 40.1 + e * y / 7.9 * 5.2
        x = back(y, z) - .12 * e
        secs.append([(x - .55, y, z - 1.9), (x + .55, y, z - 1.9), (x + .55, y, z + 1.9), (x - .55, y, z + 1.9)])
    sweep(secs, 1)
rail(10.1, 10.8, 46.2, 52.5, 1.15, 6)
rail(7.7, 7.7, 31.2, 34.2, .75, 4)
stick((-9.5, -7.5, 25.4), (-9.5, 7.5, 25.4), (.6, 1.6))
stick((8.7, -8.2, 25.4), (8.7, 8.2, 25.4), (.6, 1.6))
stick((-10.2, -7.5, 10), (-10.2, 7.5, 10), (.5, .75))
stick((8.5, -8.3, 8), (8.5, 8.3, 8), (.5, .75))


def pad(s, t, k, z):
    c = 1 - .07 * (s * t) ** 2
    x = .55 + s * c * 9.9 * k
    return x, t * c * np.interp(x, [-9.4, 10.4], [7.5, 10.9]) * k, z


G = np.linspace(-1, 1, 5)
mid = np.array([.5, 0, 25])
top = lambda s, t: pad(s, t, .86, 30.1 + .9 * (1 - s * s) * (1 - t * t))
for i in range(4):
    for j in range(4):
        add([top(G[i], G[j]), top(G[i + 1], G[j]), top(G[i + 1], G[j + 1]), top(G[i], G[j + 1])], mid, 'seat')
rim = [(s, -1) for s in G[:-1]] + [(1, t) for t in G[:-1]] + [(s, 1) for s in G[:0:-1]] + [(-1, t) for t in G[:0:-1]]
for (k0, z0), (k1, z1) in zip([(.86, 30.1), (1, 28.9), (1, 27.7)], [(1, 28.9), (1, 27.7), (.95, 26.9)]):
    for a, b in zip(rim, rim[1:] + rim[:1]):
        add([pad(*a, k0, z0), pad(*b, k0, z0), pad(*b, k1, z1), pad(*a, k1, z1)], mid + (0, 0, 3), 'seat')
add([pad(s, t, .95, 26.9) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))], mid + (0, 0, 4), 'seat')

tri = np.array([[p[a], p[b], p[c]] for p, *_ in quads for a, b, c in ((0, 1, 2), (0, 2, 3))])
E1, E2 = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]


def occ(P, n, rays=40, far=11):
    i = np.arange(rays) + .5
    r, a = np.sqrt(i / rays), i * 2.39996
    u = np.cross(n, [1, 0, 0] if abs(n[0]) < .8 else [0, 1, 0])
    u /= np.linalg.norm(u)
    D = (r * np.cos(a))[:, None] * u + (r * np.sin(a))[:, None] * np.cross(n, u) + np.sqrt(1 - r * r)[:, None] * n
    O = P + n * .03
    tot = np.zeros(len(P))
    for d in D:
        h = np.cross(d, E2)
        det = (E1 * h).sum(1)
        ok = abs(det) > 1e-9
        f = np.where(ok, 1 / np.where(ok, det, 1), 0)
        S = O[:, None] - tri[None, :, 0]
        U = (S * h).sum(2) * f
        Q = np.cross(S, E1[None])
        V = Q @ d * f
        T = (Q * E2).sum(2) * f
        T = np.where(ok & (U >= 0) & (V >= 0) & (U + V <= 1) & (T > 0), T, 99).min(1)
        if d[2] < 0:
            T = np.minimum(T, -O[:, 2] / d[2])
        tot += np.clip(1 - T / far, 0, 1) ** .7
    return tot / rays


SRC = {m: np.asarray(Image.open(f'assets/textures/photos/{t}.png').convert('RGB'), float) for m, t in (('wood', 'chairpt1'), ('seat', 'seatfab1'))}
SRC['seat'] = SRC['seat'] * .6 + SRC['seat'].mean((0, 1)) * .4
charts = []
for p, mat, grain in quads:
    n = np.cross(p[2] - p[0], p[3] - p[1])
    n /= np.linalg.norm(n)
    w = max(1, round(max(np.linalg.norm(p[1] - p[0]), np.linalg.norm(p[2] - p[3])) / TX))
    h = max(1, round(max(np.linalg.norm(p[3] - p[0]), np.linalg.norm(p[2] - p[1])) / TX))
    s, t = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    s, t = s[..., None], t[..., None]
    P = np.where(s > t, p[0] + (p[1] - p[0]) * s + (p[2] - p[1]) * t, p[0] + (p[3] - p[0]) * t + (p[2] - p[3]) * s)
    o = occ(P.reshape(-1, 3), n).reshape(h, w)
    if o.min() > .93:
        continue
    k = int(np.argmax(abs(n)))
    if mat == 'seat':
        a, b = (P[..., 1], P[..., 0]) if k == 2 else (P[..., 1 - k], P[..., 2])
    else:
        rest = [q for q in range(3) if q != k]
        g = grain if grain in rest else rest[0]
        a, b = P[..., g], P[..., rest[0] + rest[1] - g]
    im = SRC[mat]
    c = im[np.floor(b / TX).astype(int) % im.shape[0], np.floor(a / TX + k * 17).astype(int) % im.shape[1]]
    c = c * (1 - .62 * np.clip(o, 0, 1) ** 1.2)[..., None]
    charts.append((p, n, mat, np.pad(c, ((1, 1), (1, 1), (0, 0)), 'edge')))

W = 256
order, x, y, row, pos = sorted(range(len(charts)), key=lambda i: -charts[i][3].shape[0]), 0, 0, 0, {}
for i in order:
    h, w = charts[i][3].shape[:2]
    if x + w > W:
        x, y, row = 0, y + row, 0
    pos[i] = (x, y)
    x += w
    row = max(row, h)
H = next(q for q in (64, 128, 256, 512) if q >= y + row)
skin = np.zeros((H, W, 3))

V, N, T = [], [], []
near = {}
for p, n, mat, _ in charts:
    for v in p:
        near.setdefault((mat, *np.round(v, 2)), []).append(n)
for i, (p, n, mat, c) in enumerate(charts):
    x, y = pos[i]
    h, w = c.shape[:2]
    skin[y:y + h, x:x + w] = c
    uv = [(x + 1, y + 1), (x + w - 1, y + 1), (x + w - 1, y + h - 1), (x + 1, y + h - 1)]
    for q in (0, 1, 2, 0, 2, 3):
        m = sum(a for a in near[(mat, *np.round(p[q], 2))] if a @ n > .7)
        m = m / np.linalg.norm(m)
        g = p[q]
        V.append((g[1], g[2], g[0]))
        N.append((m[1], m[2], m[0]))
        T.append((uv[q][0] / W, uv[q][1] / H))

save(OUT, 'chair', V, N, T, skin)
print(f'{len(quads) - len(charts)} hidden faces dropped')
