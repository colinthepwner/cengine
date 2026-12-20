import json
import os
import struct
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

JOBS = [
    dict(name='carpet2', low=(128, 128), src='carpet.jpg', px=92, size=256, tint=(145, 148, 147), keep=1, avoid=[
        (440, 0, 145, 120), (195, 1050, 85, 150), (555, 1595, 150, 135), (285, 2230, 185, 70), (1260, 110, 89, 90), (15, 90, 140, 110)]),
    dict(name='couch1', low=(64, 64), src='couch.jpg', px=320, size=256, tint=(124, 125, 124), keep=.5, avoid=[]),
    dict(name='blanket1', low=(64, 64), src='blanket.jpg', px=200, size=256, tint=(172, 173, 171), keep=.3, mirror=False, punch=17, avoid=[]),
    dict(name='wool1', low=(64, 64), src='wool.jpg', px=120, size=256, tint=(186, 183, 176), keep=.15, mirror=False, punch=15, patch=40, lap=14, avoid=[(2448, 1675, 97, 84), (561, 84, 64, 58), (168, 1430, 52, 52)]),
    dict(name='ceil1', low=(128, 128), src='ceiling.jpg', px=210, size=256, tint=(190, 191, 189), gain=1.6, mirror=False, patch=72, lap=28, avoid=[]),
    dict(name='jamb1', src='jamb.jpg', strips=[([(52, 0), (286, 0), (300, 760), (80, 760)], 24), ([(291, 0), (604, 0), (586, 760), (304, 760)], 40)], size=(64, 128), tint=(209, 205, 198)),
    dict(name='{strike1', src='jamb.jpg', size=(16, 16), gain=1.15, cut=[(344, 815), (348, 799), (361, 786), (380, 783), (541, 785), (561, 791), (573, 809), (586, 857), (591, 915), (590, 979), (582, 1044), (570, 1092), (557, 1107), (541, 1111), (380, 1111), (361, 1102), (350, 1086), (347, 1044), (345, 915)]),
    dict(name='{vent1', src='vent.jpg', size=(64, 16), gain=1.1, cut=[(46, 90), (82, 49), (1823, 57), (1863, 95), (1863, 610), (1820, 649), (101, 637), (46, 598)]),
    dict(name='tweed1', low=(64, 64), src='tweed.jpg', px=360, size=256, tint=(112, 110, 106), keep=.5, patch=72, lap=24, avoid=[]),
    dict(name='+0swgngs', src='../textures/hometex/+0swgang.png', pic=(0, 0, 64, 128), size=(16, 32), join=2),
    dict(name='+aswgngs', src='../textures/hometex/+Aswgang.png', pic=(0, 0, 64, 128), size=(16, 32), join=2),
    dict(name='swcap1', src='../textures/hometex/+0swgang.png', pic=(0, 0, 64, 128), size=(16, 32), join=8),
    dict(name='{outlts', src='../textures/hometex/{outlet1.png', size=(16, 32), gain=1, cut=[(25, 0), (102, 0), (102, 127), (25, 127)]),
    dict(name='+0~can', src='can_off.jpg', pic=(34, 34, 997, 997), size=(48, 48), tint=(202, 200, 195), keep=.3),
    dict(name='+a~can', src='can_on.jpg', pic=(20, 20, 501, 501), size=(48, 48)),
    dict(name='rugstrp1', low=(48, 48), src='rug.jpg', weave=(318, 151), cells=(4, 8), wide=2500, size=(192, 192), tint=(138, 135, 129), keep=.8),
    dict(name='+0~shade', low=(64, 64), src='linen.jpg', whole=48, size=(256, 240), tint=(188, 175, 160), keep=.25, punch=40, gain=.45, shade=0),
    dict(name='+a~shade', low=(64, 64), src='linen.jpg', whole=48, size=(256, 240), tint=(188, 175, 160), keep=.25, punch=40, gain=.45, shade=1),
    dict(name='+0~shadin', src='linen.jpg', whole=24, size=(64, 64), tint=(196, 182, 172), keep=0, punch=40, gain=.2),
    dict(name='+a~shadin', src='linen.jpg', whole=24, size=(64, 64), tint=(255, 226, 178), keep=0, punch=40, gain=.2),
    dict(name='greywod1', low=(32, 32), src='wood6.jpg', whole=24, size=(160, 128), tint=(122, 102, 88), keep=.4, punch=20),
    dict(name='seagras1', src='seagrass.jpg', size=(64, 96), tint=(146, 121, 92), keep=.7, gain=1.15, braid=[
        (60, 75, 90, 75, 65), (345, 350, 365, 355, 345), (590, 600, 588, 578, 580), (790, 790, 795, 765, 740),
        (1035, 1060, 1048, 1080, 1040), (1320, 1322, 1303, 1323, 1310), (1450, 1530, 1512, 1550, 1560)]),
    dict(name='whtwood1', low=(128, 96), src='wood7.jpg', whole=96, size=(256, 192), tint=(196, 191, 181), keep=.35, punch=4, gain=2.1),
    dict(name='chairpt1', low=(64, 48), src='chairpnt.jpg', whole=96, size=(256, 192), tint=(209, 202, 188), keep=.15, punch=3, gain=1.6),
    dict(name='seatfab1', low=(64, 64), src='seatfab.jpg', px=320, size=256, tint=(168, 159, 147), keep=.35, avoid=[]),
    dict(name='brass1', src='brass.jpg', pic=(14, 90, 34, 170), size=(16, 16), tint=(142, 112, 64), keep=.5),
    dict(name='railwd1', low=(64, 48), src='railwood.jpg', whole=128, size=(256, 192), tint=(104, 70, 45), keep=.5, punch=24),
    dict(name='ltwood1', low=(128, 96), src='wood5.jpg', whole=32, size=(256, 192), tint=(148, 136, 119), keep=.3, punch=15),
    dict(name='matress1', low=(32, 32), src='mattress.jpg', size=(144, 144), tint=(176, 175, 170), keep=.15,
         first=(605, 193), across=(567, -15), down=(-64, 528), cells=(3, 3), start=(-.3, -.25)),
    dict(name='blind1', low=(64, 64), src='blind.jpg', quad=[(160, 613), (1188, 620), (1188, 905), (160, 895)], size=(128, 128), rows=8, tint=(175, 179, 180)),
    dict(name='casing1', low=(64, 32), src='casing.jpg', quad=[(1482, 771), (2564, 773), (2564, 1268), (1482, 1257)], size=(128, 64), rows=1, tint=(209, 205, 198), up=False, stand=True),
    dict(name='crown1', low=(64, 32), src='crown.jpg', quad=[(26, 152), (1404, 131), (1391, 1231), (26, 1262)], size=(128, 64), rows=1, tint=(209, 205, 198), up=False, calm=2),
    dict(name='blindtop', src='blind.jpg', quad=[(110, 16), (1260, 14), (1260, 73), (110, 76)], size=(128, 16), rows=1, tint=(168, 172, 173), up=False),
    dict(name='oakdr1', src='oak1.jpg', face=[(51, 26), (944, 29), (989, 1654), (32, 1663)], size=(64, 128), tint=(163, 122, 78), keep=.6, fix=[(0, .77, .095, .99, .54)], dim=[(1, .695), (.62, 1), (1, 1)]),
    dict(name='oakdr2', src='oak1.jpg', face=[(51, 26), (944, 29), (989, 1654), (32, 1663)], size=(64, 96), tint=(163, 122, 78), keep=.6, fix=[(0, .77, .095, .99, .54)], dim=[(1, .695), (.62, 1), (1, 1)], mid=.6),
    dict(name='oakdr3', src='oak1.jpg', face=[(51, 26), (944, 29), (989, 1654), (32, 1663)], size=(64, 176), tint=(163, 122, 78), keep=.6, fix=[(0, .77, .095, .99, .54)], dim=[(1, .695), (.62, 1), (1, 1)], mid=1.6),
    dict(name='oakdr4', src='oak2.jpg', face=[(283, 88), (1211, 90), (1215, 1018), (267, 1030)], size=(64, 64), tint=(163, 122, 78), keep=.6, fix=[(.85, .48, .97, .73, .25), (.85, .68, .97, .91, .22)]),
    dict(name='oakdrw1', src='oak1.jpg', face=[(51, 26), (944, 29), (989, 1654), (32, 1663)], size=(64, 32), tint=(163, 122, 78), keep=.6, slab=(.2, .12, .42, .5)),
    dict(name='oakdrw2', src='oak1.jpg', face=[(51, 26), (944, 29), (989, 1654), (32, 1663)], size=(128, 32), tint=(163, 122, 78), keep=.6, slab=(.17, .1, .38, .88)),
    dict(name='oakdrw3', src='oak1.jpg', face=[(51, 26), (944, 29), (989, 1654), (32, 1663)], size=(128, 48), tint=(163, 122, 78), keep=.6, slab=(.45, .1, .82, .88)),
    dict(name='oak1', low=(96, 48), src='oak1t.jpg', whole=32, size=(256, 128), tint=(163, 122, 78), keep=.4, punch=17),
    dict(name='brkpan1', src='panel.jpg', face=[(178, 350), (1205, 383), (1130, 2105), (189, 2113)], size=(96, 176), tint=(112, 115, 117), keep=.5),
    dict(name='brkdor1', src='panel_door.jpg', face=[(77, 0), (1031, 26), (1038, 2528), (129, 2574)], size=(64, 176), tint=(128, 130, 128), keep=1),
    dict(name='brkded1', src='panel_open.jpg', face=[(457, 648), (944, 653), (910, 1998), (445, 1992)], size=(64, 176), tint=(98, 100, 102), keep=.5),
    dict(name='brkbod1', src='breakers.jpg', face=[(100, 307), (1292, 286), (1276, 789), (98, 796)], size=(32, 16), tint=(54, 52, 50), keep=.8, hole=(.5, .2, .88, .72)),
    dict(name='brkhnd1', src='breakers.jpg', face=[(1002, 387), (1134, 399), (1116, 608), (1002, 595)], size=(16, 16), tint=(62, 60, 58), keep=.3),
    dict(name='osb2', src='../textures/hometex/osb1.png', px=128, size=256, tint=(141, 100, 66), keep=1, avoid=[]),
    dict(name='fibrgls2', src='../textures/hometex/fibrgls1.png', px=128, size=256, tint=(159, 130, 99), keep=1, avoid=[]),
    dict(name='stud1', low=(80, 32), src='stud.jpg', whole=64, size=(256, 96), tint=(176, 138, 96), keep=.5, punch=17),
    dict(name='gypbak1', low=(64, 64), src='gypback.jpg', px=118, size=256, tint=(150, 122, 96), keep=.5, avoid=[]),
    dict(name='romex1', src='romex.jpg', face=[(1131, 155), (1219, 155), (1166, 1418), (1072, 1418)], size=(16, 64), tint=(196, 160, 48), keep=.3),
    dict(name='romex2', src='romex.jpg', face=[(2070, 619), (2160, 567), (2133, 1418), (2041, 1418)], size=(16, 64), tint=(196, 84, 48), keep=.3),
    dict(name='condut1', src='romex.jpg', face=[(273, 77), (567, 77), (515, 1546), (196, 1546)], size=(16, 64), tint=(142, 142, 140), keep=.2),
    dict(name='drkwood1', low=(128, 128), size=(256, 256), tint=(106, 93, 79), keep=.38, boards=[
        [('wood4.jpg', 30, 480, 975), ('wood2.jpg', 400, 1378, 670)],
        [('wood3.jpg', 0, 10, 995), ('wood1.jpg', 0, 720, 520)],
        [('wood2.jpg', 100, 348, 876), ('wood4.jpg', 900, 0, 520)],
        [('wood1.jpg', 0, 1480, 520), ('wood3.jpg', 200, 1150, 900)]]),
    dict(name='drkwood2', low=(128, 128), size=256, px=240, tint=(106, 93, 79), keep=.38, patch=56, lap=24, solid=[
        ('wood4.jpg', 0, 0, 2576, 660), ('wood1.jpg', 0, 720, 1349, 700), ('wood2.jpg', 1100, 400, 1476, 800), ('wood2.jpg', 1000, 1400, 1576, 650)]),
]


def flatten(im):
    a = np.asarray(im, np.float32)
    pad = im.width // 3
    big = Image.fromarray(np.pad(a, ((pad, pad), (pad, pad), (0, 0)), 'reflect').astype(np.uint8))
    low = np.asarray(big.filter(ImageFilter.GaussianBlur(im.width / 7)), np.float32)[pad:-pad, pad:-pad]
    return np.clip(a * a.mean((0, 1)) / np.maximum(low, 1), 0, 255)


def even_out(t):
    fy, fx = np.fft.fftfreq(t.shape[0]), np.fft.fftfreq(t.shape[1])
    g = np.exp(-2 * (np.pi * 7) ** 2 * (fy[:, None] ** 2 + fx[None] ** 2))
    low = np.fft.ifft2(np.fft.fft2(t, axes=(0, 1)) * g[..., None], axes=(0, 1)).real
    return t - .85 * (low - t.mean((0, 1)))


LAP = 16


def unwarp(im, quad, w, h):
    k = 8
    W, H = w * k, h * k
    m, r = [], []
    for (x, y), (u, v) in zip(quad, [(0, 0), (W, 0), (W, H), (0, H)]):
        m += [[u, v, 1, 0, 0, 0, -x * u, -x * v], [0, 0, 0, u, v, 1, -y * u, -y * v]]
        r += [x, y]
    c = np.linalg.solve(np.array(m, float), np.array(r, float))
    return im.transform((W, H), Image.Transform.PERSPECTIVE, c, Image.Resampling.BICUBIC).resize((w, h), Image.Resampling.BOX)


def retint(a, tint, keep=0):
    g = a @ np.array([.299, .587, .114])
    c = a / np.maximum(g, 1)[..., None]
    c = 1 + (c / c.mean((0, 1)) - 1) * keep
    t = np.array(tint, float)
    out = g[..., None] * c * t / g.mean()
    return (out * t / out.mean((0, 1))).clip(0, 255)


def stripes(a, rows, calm=0):
    h, w = a.shape[:2]
    c = a.reshape(rows, h // rows, w, 3)
    prof = c.mean((0, 2), keepdims=True)
    grain = c - c.mean(2, keepdims=True)
    if calm:
        grain = grain.clip(-calm, calm)
    w -= LAP
    k = (np.arange(LAP) / LAP)[None, None, :, None]
    grain, over = grain[:, :, :w].copy(), grain[:, :, w:]
    grain[:, :, :LAP] = grain[:, :, :LAP] * k + over * (1 - k)
    f = np.fft.fft(grain, axis=2)
    f[:, :, :5] = 0
    f[:, :, -4:] = 0
    return (prof + np.fft.ifft(f, axis=2).real).reshape(h, w, 3)


def level(a):
    g = a @ np.array([.299, .587, .114])
    z = (g - g.mean()) / g.std()
    z = np.where(z > 1.3, 1.3 + np.tanh(z - 1.3) * .5, z)
    return a / a.mean((0, 1)) / np.maximum(g / g.mean(), .1)[..., None], z


def slab(j):
    w, sheet, bad = j['px'], [], []
    for src, x, y, cw, ch in j['solid']:
        im = Image.open('assets/photos/' + src).convert('RGB').crop((x, y, x + cw, y + ch))
        k = w / 2576
        a, z = level(flatten(im.resize((round(cw * k), round(ch * k)), Image.Resampling.LANCZOS)))
        a = a * np.maximum(94 + 19 * np.maximum(z, -2.2), 12)[..., None]
        for q in (a, a[:, ::-1]):
            pad = w - q.shape[1]
            sheet.append(np.pad(q, ((0, 1), (0, pad), (0, 0))))
            b = np.zeros(q.shape[:2], bool)
            bad.append(np.pad(b, ((0, 1), (0, pad)), constant_values=True))
    sheet, bad = np.vstack(sheet).astype(np.float32), np.vstack(bad)
    tries = [even_out(quilt(sheet, bad, j['size'], np.random.default_rng(i), j['patch'], j['lap'])) for i in range(16)]
    return min(tries, key=edge_z)


def lattice(im, j):
    g = im.convert('L')
    k = im.width / 644
    sm = g.resize((644, round(im.height / k)), Image.Resampling.BOX)
    v = np.asarray(sm, float)
    dark = np.maximum(np.asarray(sm.filter(ImageFilter.GaussianBlur(5)), float) - v - 14, 0)
    dots = np.asarray(Image.fromarray(np.clip(dark * 8, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), float)
    f, ac, dn = (np.array(j[q], float) for q in ('first', 'across', 'down'))
    src, dst = [], []
    for v2 in range(-2, 10):
        for u2 in range(-4, 12):
            if (u2 + v2) % 2:
                continue
            p = (f + ac * u2 / 2 + dn * v2 / 2) / k
            x, y = p.round().astype(int)
            if not (30 < x < dots.shape[1] - 30 and 30 < y < dots.shape[0] - 30):
                continue
            w = dots[y - 16:y + 17, x - 16:x + 17]
            if w.max() < 8:
                continue
            w = np.maximum(w - w.max() * .5, 0)
            yy, xx = np.mgrid[-16:17, -16:17]
            src.append((u2 / 2, v2 / 2))
            dst.append(((x + (w * xx).sum() / w.sum()) * k, (y + (w * yy).sum() / w.sum()) * k))
    m, q = [], []
    for (a, b), (x, y) in zip(src, dst):
        m += [[a, b, 1, 0, 0, 0, -x * a, -x * b], [0, 0, 0, a, b, 1, -y * a, -y * b]]
        q += [x, y]
    c = np.linalg.lstsq(np.array(m), np.array(q), rcond=None)[0]
    err = np.abs(np.array(m) @ c - q)
    print(f"  {len(src)} dimples, off by {err.mean():.0f}px on average")
    W, H = j['size']
    n, o = j['cells'], 6
    sx, sy = n[0] / (W * o), n[1] / (H * o)
    h = np.append(c, 1).reshape(3, 3) @ np.array([[sx, 0, j['start'][0]], [0, sy, j['start'][1]], [0, 0, 1]])
    h /= h[2, 2]
    for x, y in ((0, 0), (1, 0), (0, 1), (1, 1)):
        q = h @ (x * (W + LAP) * o, y * (H + LAP) * o, 1)
        q = q[:2] / q[2]
        assert 0 <= q[0] <= im.width and 0 <= q[1] <= im.height, f"{j['name']} hangs off the photo at {q.round()}"
    a = im.transform(((W + LAP) * o, (H + LAP) * o), Image.Transform.PERSPECTIVE, h.ravel()[:8], Image.Resampling.BICUBIC)
    a = np.asarray(flatten(a.resize((W + LAP, H + LAP), Image.Resampling.BOX)), float)
    t = np.arange(LAP) / LAP
    a[:LAP] = a[:LAP] * t[:, None, None] + a[H:] * (1 - t)[:, None, None]
    a = a[:H]
    a[:, :LAP] = a[:, :LAP] * t[None, :, None] + a[:, W:] * (1 - t)[None, :, None]
    return even_out(a[:, :W])


def whole(im, j):
    (w, h), n = j['size'], j['whole']
    a = np.asarray(Image.fromarray(flatten(im).astype(np.uint8)).resize((w + n, h + n), Image.Resampling.LANCZOS), np.float32)
    a = even_punch(a, j['punch'])
    m = a.mean((0, 1))
    t = np.arange(n) / n
    up, dn = np.sqrt(t)[:, None, None], np.sqrt(1 - t)[:, None, None]
    a -= m
    a[:n] = a[:n] * up + a[h:] * dn
    a = a[:h].transpose(1, 0, 2)
    a[:n] = a[:n] * up + a[w:] * dn
    return even_out(a[:w].transpose(1, 0, 2) + m)


def face(im, j):
    w, h = j['size']
    if 'slab' in j:
        w, h = 64, 128
    K = 6
    W, H = w * K, (round(h / (1 if 'mid' not in j else (2 * MID + j['mid'] * (1 - 2 * MID))))) * K
    a = np.asarray(flatten(unwarp(im, j['face'], W, H)), float)
    for x0, y0, x1, y1, f in j.get('fix', []):
        x0, x1, y0, y1, f = round(x0 * W), round(x1 * W), round(y0 * H), round(y1 * H), round(f * H)
        new = a[f:f + y1 - y0, x0:x1].copy()
        n = np.arange(y1 - y0)
        t = (np.minimum(n, n[::-1]) / (2 * K)).clip(0, 1)[:, None, None] * (np.minimum(np.arange(x1 - x0), x1 - x0 - 1 - np.arange(x1 - x0)) / K).clip(0, 1)[None, :, None]
        a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - t) + new * t
    if 'dim' in j:
        m = Image.new('L', (W, H))
        ImageDraw.Draw(m).polygon([(x * W, y * H) for x, y in j['dim']], fill=255)
        a *= 1 + .24 * np.asarray(m.filter(ImageFilter.GaussianBlur(K * .6)), float)[..., None] / 255
    if 'hole' in j:
        x0, y0, x1, y1 = j['hole']
        a[round(y0 * H):round(y1 * H), round(x0 * W):round(x1 * W)] = 14
    if 'mid' in j:
        c, m = round(MID * H), j['mid']
        b = a[c:H - c]
        L = h * K - 2 * c
        if m < 1:
            t = np.linspace(0, 1, L)[:, None, None]
            b = b[:L] * np.sqrt(1 - t) ** 2 + b[-L:] * t
        else:
            b = np.asarray(Image.fromarray(b.astype(np.uint8)).resize((W, L), Image.Resampling.BICUBIC), float)
        a = np.vstack([a[:c], b, a[H - c:]])
    if 'slab' in j:
        x0, y0, x1, y1 = j['slab']
        a = np.rot90(a[round(y0 * H):round(y1 * H), round(x0 * W):round(x1 * W)])
    w, h = j['size']
    a = np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).resize((w, h), Image.Resampling.LANCZOS), float)
    if 'slab' in j:
        for d, k in ((0, 1.14), (1, 1.08), (2, .74), (3, .92)):
            a[d, d:w - d] *= k
            a[d:h - d, d] *= k * .97
            a[h - 1 - d, d:w - d] *= [.62, .86, 1.06, 1][d]
            a[d:h - d, w - 1 - d] *= [.7, .9, 1.04, 1][d]
    return a


MID = .22


def shade(t, on):
    h = len(t)
    y = (np.arange(h) + .5) / h
    d = np.minimum(y, 1 - y) * h
    hem, pipe = d < 4, (d >= 4) & (d < 5)
    if on:
        t = t / t.mean((0, 1)) * np.array([255, 216, 160]) * (.72 + .4 * np.exp(-((y - .56) / .3) ** 2))[:, None, None]
        t[hem] *= .8
    else:
        t[hem] *= 1.04
    t[pipe] = np.array([64, 44, 28]) if on else np.array([30, 28, 27])
    return t.clip(0, 255)


def braid(im, j):
    a = flatten(im)
    g, (h, w, _) = a.mean(2), a.shape
    cuts = []
    for c in j['braid']:
        y0 = np.interp(np.arange(w), np.linspace(0, w, 5), c).astype(int)
        cost = np.stack([g[(y0 + d).clip(0, h - 1), np.arange(w)] for d in range(-35, 36)])
        best, back = cost[:, 0], []
        for x in range(1, w):
            p = np.pad(best, 1, constant_values=1e9)
            o = np.stack([p[:-2] + 4, p[1:-1], p[2:] + 4])
            back.append(o.argmin(0) - 1)
            best = o.min(0) + cost[:, x]
        k = [int(best.argmin())]
        for b in back[::-1]:
            k.append(k[-1] + b[k[-1]])
        cuts.append(y0 + np.array(k[::-1]) - 35)
    W, H = j['size']
    R, lap, rows = 64, 160, []
    for p, q in zip(cuts, cuts[1:]):
        t = (np.arange(R) + .5) / R
        r = a[(p + (q - p) * t[:, None]).astype(int).clip(0, h - 1), np.arange(w)]
        e = [(np.abs(r[:, s:s + lap] - r[:, :lap]).mean(), s) for s in range(1500, w - lap, 4)]
        s = min(e)[1]
        f = np.linspace(0, 1, lap)[None, :, None]
        f = f * f * (3 - 2 * f)
        r[:, :lap] = r[:, :lap] * f + r[:, s:s + lap] * (1 - f)
        rows.append(np.asarray(Image.fromarray(r[:, :s].clip(0, 255).astype(np.uint8)).resize((W * 8, R), Image.Resampling.LANCZOS), float))
    rows = [r * np.mean([q.mean() for q in rows]) / r.mean() for r in rows]
    rows += [np.roll(rows[i][:, ::-1] if i in (0, 3) else rows[i], W * 3 + i * 40, 1) for i in (3, 5, 1, 4, 0, 2)]
    t = crush(np.vstack([np.roll(r, i * 197, 1) for i, r in enumerate(rows)]), W, H)
    return min((np.roll(t, i, 1) for i in range(W)), key=lambda q: edge_z(q, up=False))


def crush(t, w, h):
    p = np.asarray(Image.fromarray(np.tile(t, (3, 3, 1)).clip(0, 255).astype(np.uint8)).resize((w * 3, h * 3), Image.Resampling.LANCZOS), float)[h:h * 2, w:w * 2]
    m = p.mean((0, 1))
    return (m + (p - m) * np.clip(.8 * t.std((0, 1)).mean() / p.std((0, 1)).mean(), 1, 2)).clip(0, 255)


def weave(im, j):
    k = 4
    g = np.asarray(im.convert('L').crop((0, 0, j['wide'], im.height)).resize((j['wide'] // k, im.height // k), Image.Resampling.BOX), float)
    g -= g.mean()
    yy, xx = np.mgrid[:g.shape[0], :g.shape[1]]
    ph = []
    for per, t in zip(j['weave'], (xx, yy)):
        per /= k
        w = np.exp(-(np.arange(-int(per * 2), int(per * 2) + 1) / per / .8) ** 2 / 2)
        z = g * np.exp(-2j * np.pi * t / per)
        for _ in range(2):
            z = np.stack([np.convolve(q, w, 'same') for q in z]).T
        a = np.unwrap(np.unwrap(np.angle(z), axis=1), axis=0)
        ph.append(t / per + a / 2 / np.pi)
    m = int(min(j['weave']) / k)
    u, v = (q[m:-m:6, m:-m:6].ravel() for q in ph)
    x, y = (q[m:-m:6, m:-m:6].ravel() * float(k) for q in (xx, yy))
    poly = lambda a, b: np.stack([a ** p * b ** q for p in range(4) for q in range(4 - p)], -1)
    fit = [np.linalg.lstsq(poly(u, v), q, rcond=None)[0] for q in (x, y)]
    print('  straightened to within %.0fpx' % max(np.abs(poly(u, v) @ f - q).mean() for f, q in zip(fit, (x, y))))
    (W, H), (nu, nv), lap, o = j['size'], j['cells'], 10, 4
    u0, v0 = np.ceil((u.min() + u.max() - nu) / 2 - .5), (v.min() + v.max() - nv) / 2
    gu, gv = np.meshgrid(u0 + (np.arange((W + lap) * o) + .5) / o * nu / W, v0 + (np.arange((H + lap) * o) + .5) / o * nv / H)
    px, py = (poly(gu, gv) @ f for f in fit)
    print('  uses x %d..%d y %d..%d' % (px.min(), px.max(), py.min(), py.max()))
    a = np.asarray(flatten(im), float)[py.round().astype(int).clip(0, im.height - 1), px.round().astype(int).clip(0, im.width - 1)]
    a = a.reshape(H + lap, o, W + lap, o, 3).mean((1, 3))
    t = (np.arange(lap) + .5) / lap
    a[:lap] = a[:lap] * t[:, None, None] + a[H:] * (1 - t)[:, None, None]
    a = a[:H]
    a[:, :lap] = a[:, :lap] * t[None, :, None] + a[:, W:] * (1 - t)[None, :, None]
    return a[:, :W]


def planks(rows, w, h):
    n = h // len(rows)
    out = []
    for b, row in enumerate(rows):
        long = [156, 138, 164, 146][b % 4] * w // 256
        strip = []
        for i, (src, x, y, ht) in enumerate(row):
            pw = w - long if i else long
            im = Image.open('assets/photos/' + src).convert('RGB').crop((x, y, x + round(ht * pw / n), y + ht))
            a = flatten(im.resize((pw, n), Image.Resampling.LANCZOS))
            a, z = level(a)
            a *= np.maximum(94 + 20 * z, 12)[..., None] * [1.06, .92, .97, 1.04, .95, 1.07, 1.02, .94][(b * 2 + i) % 8]
            a[:, 0] *= .4
            a[:, -1] *= .75
            strip.append(a)
        strip = np.roll(np.hstack(strip), [0, 92, 40, 170][b % 4] * w // 256, 1)
        strip[0] *= .35
        strip[1] *= .65
        strip[2] *= 1.1
        strip[-1] *= .7
        out.append(strip)
    return np.vstack(out)


def edge_z(a, rows=0, up=True):
    zs = []
    for lv in range(4):
        for ax in (0, 1) if up else (1,):
            d = np.abs(a - np.roll(a, 1, ax)).mean((1 - ax, 2))
            if rows and ax == 0:
                d = d[::len(d) // rows]
            zs.append((d[0] - d[1:].mean()) / max(d[1:].std(), .3))
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    return max(zs)


def even_punch(a, amt):
    k = np.exp(-(np.arange(-24, 25) / 12) ** 2 / 2)
    k /= k.sum()

    def blur(v):
        for _ in range(2):
            v = np.stack([np.convolve(q, k, 'valid') for q in np.pad(v, ((0, 0), (24, 24)), 'reflect')]).T
        return v
    g = a.mean(2)
    d = g - blur(g)
    z = d / np.sqrt(blur(d * d) + 1)
    return (a / np.maximum(g, 1)[..., None] * np.clip(g.mean() + z * amt, 1, 254)[..., None]).astype(np.float32)


def seam(err):
    c = err.copy()
    for y in range(1, len(c)):
        p = np.pad(c[y - 1], 1, constant_values=1e9)
        c[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    cut = [int(c[-1].argmin())]
    for y in range(len(c) - 2, -1, -1):
        x = cut[-1]
        lo = max(0, x - 1)
        cut.append(lo + int(c[y, lo:x + 2].argmin()))
    return np.array(cut[::-1])


def quilt(src, bad, n, rng, ps=48, ov=16):
    st = ps - ov
    out, full = np.zeros((n, n, 3), np.float32), np.zeros((n, n), bool)
    h, w = src.shape[:2]
    spots = [(y, x) for y in range(0, h - ps, 3) for x in range(0, w - ps, 3) if not bad[y:y + ps, x:x + ps].any()]
    if len(spots) > 5000:
        spots = [spots[i] for i in rng.choice(len(spots), 2500, replace=False)]
    pats = np.stack([src[y:y + ps, x:x + ps] for y, x in spots])
    used = np.zeros(len(spots))
    for gy in range(0, n, st):
        for gx in range(0, n, st):
            iy, ix = np.arange(gy, gy + ps) % n, np.arange(gx, gx + ps) % n
            old, have = out[np.ix_(iy, ix)], full[np.ix_(iy, ix)]
            if have.any():
                ys, xs = np.nonzero(have)
                ys, xs = ys[::5], xs[::5]
                cost = ((pats[:, ys, xs] - old[ys, xs]) ** 2).mean((1, 2))
            else:
                cost = rng.random(len(spots))
            cost = cost * (1 + used) ** 2
            k = rng.choice(np.argsort(cost)[:4])
            y, x = spots[k]
            for i, (a, b) in enumerate(spots):
                d = abs(a - y) + abs(b - x)
                if d < ps:
                    used[i] += .6 * (1 - d / ps)
            new = src[y:y + ps, x:x + ps]
            e = ((new - old) ** 2).sum(2)
            m = np.ones((ps, ps), bool)
            r = np.arange(ps)
            if have[ps // 2, 0]:
                m &= r[None] >= seam(e[:, :ov])[:, None]
            if have[ps // 2, -1]:
                m &= r[None] < ps - ov + seam(e[:, -ov:])[:, None]
            if have[0, ps // 2]:
                m &= r[:, None] >= seam(e[:ov].T)[None]
            if have[-1, ps // 2]:
                m &= r[:, None] < ps - ov + seam(e[-ov:].T)[None]
            m |= ~have
            out[np.ix_(iy, ix)] = np.where(m[..., None], new, old)
            full[np.ix_(iy, ix)] = True
    return out


def miptex(name, im):
    hole = np.asarray(im)[:, :, 3] / 255. if im.mode == 'RGBA' else None
    im = im.convert('RGB')
    q = im.quantize(256 if hole is None else 255, kmeans=3, dither=Image.Dither.NONE)
    pal = np.array((q.getpalette() + [0] * 768)[:768], np.uint8).reshape(256, 3)
    if hole is not None:
        pal[255] = 0, 0, 255
    a, mips = np.asarray(im, np.float32), []
    for lv in range(4):
        d = ((a[:, :, None] - pal[None, None].astype(np.float32)) ** 2).sum(3)
        if hole is not None:
            d = np.where(np.arange(256) == 255, 1e9, d)
        ix = d.argmin(2)
        if hole is not None:
            ix[hole < .5] = 255
            hole = (hole[::2, ::2] + hole[1::2, ::2] + hole[::2, 1::2] + hole[1::2, 1::2]) / 4
        mips.append(ix.astype(np.uint8).tobytes())
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    ofs, o = [], 40
    for b in mips:
        ofs.append(o)
        o += len(b)
    return struct.pack('<16sII4I', name.encode(), im.width, im.height, *ofs) + b''.join(mips) + struct.pack('<H', 256) + pal.tobytes() + b'\0\0'


DONE = 'assets/textures/photos/done.json'
done = json.load(open(DONE)) if os.path.exists(DONE) else {}
lumps = []
for j in JOBS:
    png = f"assets/textures/photos/{j['name']}.png"
    if done.get(j['name']) == repr(j) and os.path.exists(png):
        lumps.append((j['name'], miptex(j['name'], Image.open(png))))
        continue
    im = Image.open('assets/photos/' + j['src']).convert('RGB') if 'src' in j else None
    if 'boards' in j:
        t = retint(planks(j['boards'], *j['size']), j['tint'], j['keep'])
        z = edge_z(t, len(j['boards']))
    elif 'strips' in j:
        t = np.hstack([np.asarray(unwarp(im, q, w, j['size'][1]), float) for q, w in j['strips']])
        t = retint(t * t.mean() / t.mean((1, 2), keepdims=True), j['tint'])
        z = 0
    elif 'pic' in j:
        t = np.asarray(im.crop(j['pic']).resize(j['size'], Image.Resampling.LANCZOS), float)
        t = retint(t, j['tint'], j['keep']) if 'tint' in j else t
        if 'join' in j:
            im = Image.open('assets/textures/hometex/+0swgang.png').convert('RGB').resize(j['size'], Image.Resampling.LANCZOS)
            a = np.asarray(im, float)[:, [1, 2, 13, 14]].mean(1, keepdims=True)
            x = np.arange(j['size'][0])
            k = (np.minimum(x, x[::-1]) / j['join']).clip(0, 1)[None, :, None] if j['join'] < 8 else 0
            t = a * (1 - k) + t * k
        z = 0
    elif 'face' in j:
        t = retint(face(im, j), j['tint'], j['keep'])
        z = 0
    elif 'cut' in j:
        m = Image.new('L', im.size)
        ImageDraw.Draw(m).polygon(j['cut'], fill=255)
        box = m.getbbox()
        t = np.asarray(im.crop(box).resize(j['size'], Image.Resampling.LANCZOS), float) * j['gain']
        t = np.dstack([t.clip(0, 255), np.asarray(m.crop(box).resize(j['size'], Image.Resampling.BOX))])
        z = 0
    elif 'whole' in j:
        t = whole(im, j)
        t = retint((t.mean() + (t - t.mean()) * j.get('gain', 1)).clip(4, 255), j['tint'], j['keep'])
        z = edge_z(t)
    elif 'braid' in j:
        t = braid(im, j)
        t = retint((t.mean() + (t - t.mean()) * j['gain']).clip(4, 255), j['tint'], j['keep'])
        z = edge_z(t, up=False)
    elif 'weave' in j:
        t = retint(weave(im, j), j['tint'], j['keep'])
        z = edge_z(t)
    elif 'cells' in j:
        t = retint(lattice(im, j), j['tint'], j['keep'])
        z = edge_z(t)
    elif 'solid' in j:
        t = retint(slab(j), j['tint'], j['keep'])
        z = edge_z(t)
    elif 'quad' in j:
        t = retint(stripes(np.asarray(unwarp(im, j['quad'], j['size'][0] + LAP, j['size'][1]), float), j['rows'], j.get('calm', 0)), j['tint'], j.get('keep', 0))
        z = edge_z(t, j['rows'], j.get('up', True))
    else:
        k = j['px'] / im.width
        a = Image.fromarray(flatten(im).astype(np.uint8)).resize((j['px'], round(im.height * k)), Image.Resampling.LANCZOS)
        bad = np.zeros((a.height, a.width), bool)
        for x, y, w, h in j['avoid']:
            bad[int(y * k):int((y + h) * k) + 1, int(x * k):int((x + w) * k) + 1] = True
        a = np.asarray(a, np.float32)
        if 'punch' in j:
            a = even_punch(a, j['punch'])
        if j.get('mirror', True):
            a, bad = np.hstack([a, a[:, ::-1]]), np.hstack([bad, bad[:, ::-1]])
            bad[:, j['px'] - 1:j['px'] + 1] = True
        tries = [even_out(quilt(a, bad, j['size'], np.random.default_rng(i), j.get('patch', 48), j.get('lap', 16))).clip(0, 255) for i in range(12)]
        t = min(tries, key=edge_z)
        t = retint(t.mean() + (t - t.mean()) * j.get('gain', 1), j['tint'], j.get('keep', 0))
        z = edge_z(t)
    print(f"{j['name']}: worst edge {z:+.1f} sd from normal")
    if z > 2:
        raise SystemExit(j['name'] + ' has a seam, not writing it')
    if 'low' in j:
        t = crush(t, *j['low'])
    if 'shade' in j:
        t = shade(t, j['shade'])
    if 'stand' in j:
        t = np.asarray(t).transpose(1, 0, 2)
    t = Image.fromarray(t.astype(np.uint8))
    t.save(png)
    done[j['name']] = repr(j)
    lumps.append((j['name'], miptex(j['name'], t)))
    print(j['name'], t.size, 'avg', np.asarray(t).mean((0, 1)).round())

json.dump(done, open(DONE, 'w'), indent=1)
body, ents, o = b'', b'', 12
for n, b in lumps:
    ents += struct.pack('<iiibbh16s', o, len(b), len(b), 67, 0, 0, n.encode())
    body += b
    o += len(b)
open('wads/photos.wad', 'wb').write(struct.pack('<4sii', b'WAD3', len(lumps), o) + body + ents)
