import io
import json
import struct
import numpy as np
from PIL import Image


def save(path, name, V, N, T, skin, copies=1):
    png = io.BytesIO()
    Image.fromarray(np.asarray(skin).clip(0, 255).astype(np.uint8)).quantize(256, dither=0).convert('RGB').save(png, 'PNG')
    blob, views = b'', []
    for b in [np.array(a, '<f4').tobytes() for a in (V, N, T)] + [png.getvalue()]:
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(b)))
        blob += b + b'\0' * (-len(b) % 4)
    box = dict(min=np.min(V, 0).tolist(), max=np.max(V, 0).tolist())
    doc = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=list(range(copies)))], nodes=[dict(name=f'{name}{i or ""}', mesh=0) for i in range(copies)],
               meshes=[dict(name=name, primitives=[dict(attributes=dict(POSITION=0, NORMAL=1, TEXCOORD_0=2), material=0)])],
               accessors=[dict(bufferView=i, componentType=5126, count=len(V), type=t, **({} if i else box)) for i, t in enumerate(('VEC3', 'VEC3', 'VEC2'))],
               samplers=[dict(magFilter=9728, minFilter=9987, wrapS=33071, wrapT=33071)], images=[dict(name=name, mimeType='image/png', bufferView=3)],
               textures=[dict(sampler=0, source=0)], materials=[dict(name=name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=1))],
               bufferViews=views, buffers=[dict(byteLength=len(blob))])
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
    print(f'{path}: {len(V) // 3} tris, {len(skin[0])}x{len(skin)} skin, {np.round(box["max"], 1)} tall and wide')
