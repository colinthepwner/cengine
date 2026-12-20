import glob, re, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT, WIDE, PAD, CAP = 'assets/textures/sheet.png', 2400, 24, 40
GRP = [
    ('SWITCHES, OUTLETS, VENTS', r'sw|outl|vent|strike'),
    ('LAMPS AND LIGHTS', r'~'),
    ('DOORS AND TRIM', r'door|trim|base|jamb'),
    ('CABINETS', r'cab'),
    ('WOOD', r'wood|wod|osb'),
    ('TILE AND STONE', r'tile|bathtl|granite|cntr'),
    ('WALLS AND CEILING', r'paint|ceil|fibr'),
    ('CARPET, RUGS, FABRIC', r'carpet|rug|terry|couch|blanket|wool|tweed|matress|seagras|blind'),
    ('OTHER', r''),
]

def rd_wad(path):
    b = open(path, 'rb').read()
    n, o = struct.unpack('<ii', b[4:12])
    for i in range(n):
        e = b[o + i * 32:o + i * 32 + 32]
        p, = struct.unpack('<i', e[:4])
        name = e[16:].split(b'\0')[0].decode('latin1')
        w, h, m0, _, _, m3 = struct.unpack('<6I', b[p + 16:p + 40])
        px = np.frombuffer(b, np.uint8, w * h, p + m0).reshape(h, w)
        pal = np.frombuffer(b, np.uint8, 768, p + m3 + (w // 8) * (h // 8) + 2).reshape(256, 3)
        a = np.where((px == 255) & (name[0] == '{'), 0, 255).astype(np.uint8)
        yield name, Image.fromarray(np.dstack([pal[px], a]))

def checker(w, h):
    y, x = np.mgrid[:h, :w] // 8
    return Image.fromarray(np.where((x + y) % 2, 92, 72).astype(np.uint8)).convert('RGB')

tex = {}
for f in sorted(glob.glob('wads/*.wad')): tex.update(rd_wad(f))
grps = {g: [] for g, _ in GRP}
for n in sorted(tex, key=lambda n: (n.strip('{+0aA'), n.lower())):
    grps[next(g for g, r in GRP if re.search(r, n))].append(n)

big, mid, sml = (ImageFont.truetype('arialbd.ttf' if s > 20 else 'arial.ttf', s) for s in (30, 17, 14))
spots, heads, y = [], [], PAD
for g, names in grps.items():
    if not names: continue
    heads.append((g, y)); y += 48
    x = PAD; row = 0
    for n in names:
        im = tex[n]; k = max(1, min(8, 256 // max(im.size)))
        w, h = im.width * k, im.height * k
        cw = max(w, int(mid.getlength(n)) + 4, 76)
        if x + cw > WIDE - PAD: x = PAD; y += row + CAP + 20; row = 0
        spots.append((n, x, y, w, h)); x += cw + 20; row = max(row, h)
    y += row + CAP + 36

sheet = Image.new('RGB', (WIDE, y), (34, 35, 38)); d = ImageDraw.Draw(sheet)
for g, gy in heads:
    d.text((PAD, gy), g, (238, 190, 110), big); d.line((PAD, gy + 38, WIDE - PAD, gy + 38), (80, 80, 84))
for n, x, ty, w, h in spots:
    im = tex[n].resize((w, h), 0); bg = checker(w, h); bg.paste(im, (0, 0), im); sheet.paste(bg, (x, ty))
    d.text((x, ty + h + 4), n, (235, 235, 235), mid)
    d.text((x, ty + h + 23), f'{tex[n].width}x{tex[n].height}', (150, 150, 155), sml)
sheet.save(OUT, optimize=True)
print(OUT, sheet.size, len(spots), 'textures')
