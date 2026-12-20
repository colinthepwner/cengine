import numpy as np
from PIL import Image
from glb_out import save

TURN = [(9, .72), (9.7, .42), (10.2, .55), (10.9, .72), (13.2, .46), (13.6, .72), (14.1, .72), (14.5, .5), (15.1, .66)]
SIDES, ROW = 6, 8
wood = np.asarray(Image.open('assets/textures/photos/chairpt1.png').convert('RGB'), float)


def build(tall):
    V, N, T = [], [], []
    H = 64
    v = lambda z: 1 - z / tall
    prof = TURN + [(tall, .42)]

    def quad(p, n, uv):
        for i in (0, 1, 2, 0, 2, 3):
            a, m = p[i], n[i]
            V.append((a[1], a[2], a[0]))
            N.append((m[1], m[2], m[0]))
            T.append(uv[i])

    b = .85
    for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        l, r = np.array([x * b + y * b, y * b - x * b]), np.array([x * b - y * b, y * b + x * b])
        quad([(*l, 0), (*r, 0), (*r, 8.3), (*l, 8.3)], [(x, y, 0)] * 4, [(0, 1), (1, 1), (1, v(8.3)), (0, v(8.3))])
        c = .5
        quad([(*l, 8.3), (*r, 8.3), (*(r * c), 9.2), (*(l * c), 9.2)], [(x * .6, y * .6, .8)] * 4, [(0, v(8.3)), (1, v(8.3)), (1, v(9.2)), (0, v(9.2))])
    for (z0, r0), (z1, r1) in zip(prof, prof[1:]):
        k = (r0 - r1) / (z1 - z0)
        for i in range(SIDES):
            a, c = [(i + q) / SIDES * np.pi * 2 for q in (0, 1)]
            pt = lambda t, r, z: (np.cos(t) * r, np.sin(t) * r, z)
            nr = [np.array([np.cos(t), np.sin(t), k]) / np.hypot(1, k) for t in (a, c, c, a)]
            quad([pt(a, r0, z0), pt(c, r0, z0), pt(c, r1, z1), pt(a, r1, z1)], nr, [(i / SIDES, v(z0)), ((i + 1) / SIDES, v(z0)), ((i + 1) / SIDES, v(z1)), (i / SIDES, v(z1))])
    skin = np.array(wood[np.arange(H) % wood.shape[0]][:, :16])
    z = tall * (1 - (np.arange(H) + .5) / H)
    sh = np.ones(H)
    for at, w, k in ((9.5, .7, .4), (13.1, .5, .35), (14.6, .4, .35), (0, 1.5, .3), (tall, 2.5, .4)):
        sh -= k * np.exp(-((z - at) / w) ** 2)
    return V, N, T, skin * sh[:, None, None]


for nm, tall in (('spindle', 40), ('spindle_m', 38), ('spindle_s', 34)):
    save(f'assets/models/{nm}.glb', nm, *build(tall), copies=ROW)
