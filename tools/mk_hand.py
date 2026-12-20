import os
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import binary_erosion, distance_transform_edt

W, H, FW = 512, 256, 102
SS = 4
HAND, FORE = np.array((206., 148, 121)), np.array((194., 145, 121))
OUT = 'assets/textures/skins/hand.png'
BACK = [
    [(0, 1075, 900, 100), (.2, 1042, 810, 100), (.52, 1008, 675, 112), (.7, 985, 520, 98), (.82, 970, 450, 84), (1, 968, 386, 62)],
    [(0, 1212, 900, 100), (.2, 1215, 800, 100), (.52, 1228, 630, 112), (.7, 1235, 460, 98), (.82, 1248, 374, 86), (1, 1250, 311, 64)],
    [(0, 1345, 930, 95), (.2, 1375, 835, 100), (.52, 1410, 720, 106), (.7, 1436, 555, 94), (.82, 1448, 480, 84), (1, 1450, 420, 62)],
    [(0, 1440, 975, 90), (.2, 1495, 920, 88), (.52, 1560, 860, 84), (.7, 1622, 755, 74), (.82, 1664, 690, 60), (1, 1670, 636, 42)],
    [(0, 890, 1180, 110), (.45, 858, 1080, 105), (.69, 808, 955, 105), (.83, 774, 862, 88), (1, 764, 794, 62)]]
PALM = [
    [(0, 985, 830, 150), (.2, 1030, 700, 140), (.52, 1095, 555, 145), (.7, 1140, 360, 135), (.82, 1165, 240, 130), (1, 1180, 130, 90)],
    [(0, 805, 840, 140), (.2, 805, 720, 135), (.52, 805, 480, 148), (.7, 795, 265, 136), (.82, 790, 130, 135), (1, 785, 10, 95)],
    [(0, 625, 890, 140), (.2, 600, 780, 130), (.52, 560, 600, 138), (.7, 515, 395, 128), (.82, 497, 240, 125), (1, 487, 118, 85)],
    [(0, 400, 930, 130), (.2, 345, 845, 125), (.52, 285, 755, 112), (.7, 210, 670, 100), (.82, 160, 540, 98), (1, 118, 415, 65)],
    [(0, 1150, 1230, 200), (.45, 1290, 1080, 170), (.69, 1392, 905, 150), (.83, 1450, 790, 140), (1, 1512, 692, 90)]]
HAND_B = [(0, 1260, 1480, 330), (.7, 1235, 1390, 330), (1, 1215, 960, 420)]
HAND_P = [(0, 815, 1500, 430), (.7, 810, 1400, 430), (1, 735, 900, 560)]
ARM = [
    (.5, [(0, 1289, 2197, 630), (.36, 1130, 1719, 478), (.72, 949, 1347, 300), (.85, 926, 1184, 350), (1, 940, 955, 400)]),
    (.25, [(0, 1284, 2254, 600), (.3, 1192, 1815, 478), (.6, 1045, 1400, 220), (.72, 1007, 1242, 226), (.85, 978, 1070, 235), (1, 978, 936, 180)]),
    (0, [(0, 959, 2197, 765), (.33, 978, 1719, 640), (.55, 959, 1337, 395), (.72, 988, 1070, 300), (.85, 974, 840, 410), (1, 917, 590, 420)]),
    (.75, [(0, 1065, 1000, 440), (.3, 1055, 850, 360), (.6, 1057, 700, 225), (.72, 1047, 615, 185), (1, 1047, 600, 185)])]


def load(p, red=27, want=HAND):
    im = Image.open(p).convert('RGB')
    im = im.resize((2000, round(im.height * 2000 / im.width)), Image.LANCZOS)
    a, s = np.asarray(im, float), np.asarray(im.filter(ImageFilter.GaussianBlur(5)), float)
    skin = binary_erosion(s[..., 0] - s[..., 1] > red, iterations=6)
    a = a * (want / a[skin].mean(0))
    return a[tuple(distance_transform_edt(~skin, return_distances=False, return_indices=True))]


def grab(im, k, v, lat, level=False):
    t, x, y, r = np.array(k, float).T
    cx, cy, wd = (np.interp(v, t, q) for q in (x, y, r))
    dx, dy = np.gradient(cx, axis=0), np.gradient(cy, axis=0)
    n = np.hypot(dx, dy) + 1e-9
    sx, sy = -dy / n, dx / n
    if level:
        sx, sy = np.ones_like(sx), np.zeros_like(sy)
    f = np.where(sx < 0, -1, 1)
    X, Y = cx + sx * f * lat * wd / 2, cy + sy * f * lat * wd / 2
    return im[Y.clip(0, im.shape[0] - 1).astype(int), X.clip(0, im.shape[1] - 1).astype(int)]


def uv(w, h):
    v, u = np.mgrid[0:h * SS, 0:w * SS]
    return ((u / SS - .5) / (w - 2)).clip(0, 1), (v + .5) / (h * SS)


def shrink(o, w, h):
    return o.reshape(h, SS, w, SS, 3).mean((1, 3))


def strip(back, palm, kb, kp, w, h):
    u, v = uv(w, h)
    a = grab(back, kb, v, np.sin((u - .5) * 2 * np.pi) * .9)
    b = grab(palm, kp, v, np.sin(u * 2 * np.pi) * .9)
    k = ((np.abs(u - .5) - .2) / .12).clip(0, 1)[..., None]
    return shrink(a * (1 - k) + b * k, w, h)


def wrap(ims, w, h):
    u, v = uv(w, h)
    o, tot = 0, 0
    for im, (at, k) in zip(ims, ARM):
        a = (u - at) * 2 * np.pi
        g = ((np.cos(a) + .2) / 1.2).clip(0, 1) ** 3
        if at == .75:
            g = g * ((.72 - v) / .2).clip(0, 1)
        g = g[..., None] + 1e-6
        o, tot = o + grab(im, k, v, np.sin(a) * .88, True) * g, tot + g
    return shrink(o / tot, w, h)


back, palm = load(sys.argv[1]), load(sys.argv[2])
arm = [load(p, 10, FORE) for p in sys.argv[3:7]]
o = np.zeros((H, W, 3))
for i in range(5):
    o[:H // 2, i * FW:i * FW + FW] = strip(back, palm, BACK[i], PALM[i], FW, H // 2)
o[:H // 2, 5 * FW:] = o[:H // 2, 5 * FW - 1:5 * FW]
k = ((uv(W, H // 2)[1][::SS, ::SS] - .66) / .14).clip(0, 1)[..., None]
o[H // 2:] = wrap(arm, W, H // 2) * (1 - k) + strip(back, palm, HAND_B, HAND_P, W, H // 2) * k
o = o.clip(0, 255)
n = H // 4
o[:n, 4 * FW:5 * FW] += (o[H // 2 + 100:H // 2 + 116, 64:192].mean((0, 1)) - o[:n, 4 * FW:5 * FW].mean(1, keepdims=True)) * (1 - np.arange(n) / n)[:, None, None]
o = o.clip(0, 255)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
Image.fromarray(o.astype(np.uint8)).save(OUT)
print(OUT, o.mean((0, 1)).round())
