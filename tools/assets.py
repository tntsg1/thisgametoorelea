"""把 assets_src/raw 里的公开素材压成 assets/ 下的运行时格式。
用法：python -I tools/assets.py earth|tex  （在 G:/CODE 里请经 run_limited.py 启动）
来源：NOAA ETOPO 2022（公有领域）、NASA Blue Marble Next Generation 2004-07（公有领域）、ambientCG（CC0）。
"""
import sys, os, io, json, zlib, zipfile, struct
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, OUT = os.path.join(ROOT, 'assets_src', 'raw'), os.path.join(ROOT, 'assets')
BASE = os.path.join(ROOT, 'assets_src', 'earth_base')
# 高清区：小说主要舞台（中国全境、东南亚、印度、青藏高原），保留原始 1 角分精度
HI = dict(lon0=66.0, lon1=136.0, lat0=-2.0, lat1=54.0)

# 运行时材质名 -> (素材, 一个周期对应的米数)
TEX = {
 'grass': ('Grass004', 2.2), 'grass_dry': ('Grass008', 2.2), 'forest': ('Ground037', 2.5), 'litter': ('Ground106', 2.2),
 'dirt': ('Ground054', 2.4), 'sand': ('Ground080', 2.6), 'mud': ('Ground109', 2.4), 'rubble': ('Ground111', 3.0), 'gravel': ('Ground081', 2.0),
 'rock': ('Rock030', 4.0), 'cliff': ('Rock051', 6.0), 'rock_mossy': ('Rock058', 4.0), 'snow': ('Snow010A', 3.0),
 'asphalt': ('Asphalt031', 3.0), 'road_worn': ('Road012A', 4.0), 'concrete': ('Concrete034', 3.0), 'concrete_worn': ('Concrete048', 3.0),
 'concrete_panel': ('Concrete042A', 3.0), 'brick': ('Bricks105', 1.6), 'rust': ('Metal053C', 1.6), 'corrugated': ('CorrugatedSteel007B', 2.4),
 'roof_tile': ('RoofingTiles013A', 2.0), 'paving': ('PavingStones138', 2.0), 'bark': ('Bark012', 1.0), 'plaster': ('PaintedPlaster017', 2.4),
}
CUT = {'leaf_a': 'LeafSet024', 'leaf_b': 'LeafSet014', 'foliage': 'Foliage001'}

def pack_height(a, name, meta):
    """int16 米；先做横向差分再拆高低字节再 deflate，体积约为直接压缩的一半。"""
    a = np.clip(np.rint(a), -32000, 32000).astype(np.int16)
    d = a.astype(np.int32); d[:, 1:] -= a[:, :-1].astype(np.int32); d[1:, 0] -= a[:-1, 0].astype(np.int32)
    u = (d & 0xffff).astype(np.uint16)
    body = zlib.compress(np.concatenate([(u & 255).astype(np.uint8).ravel(), (u >> 8).astype(np.uint8).ravel()]).tobytes(), 9)
    head = json.dumps({**meta, 'w': a.shape[1], 'h': a.shape[0]}).encode()
    with open(os.path.join(BASE, name), 'wb') as f: f.write(struct.pack('<4sI', b'HGT1', len(head)) + head + body)
    print(name, a.shape, len(body) // 1024, 'KB', int(a.min()), int(a.max()), flush=True)

def earth():
    os.makedirs(BASE, exist_ok=True)  # 只写底稿；改动和成品由 world/edit.py 生成
    im = Image.open(os.path.join(RAW, 'etopo_60s_surface.tif')); H = np.empty((im.height, im.width), np.int16)
    for y in range(0, im.height, 540): H[y:y + 540] = np.rint(np.asarray(im.crop((0, y, im.width, y + 540)), dtype=np.float32))  # 分条读，控制内存峰值
    im.close()
    print('etopo', H.shape, int(H.min()), int(H.max()), flush=True)
    assert -11500 < H.min() and H.max() < 9000, '高程超出地球实际范围，源文件可能损坏，请重新下载'
    px = lambda v: int(round(v * 60))
    r0, r1, c0, c1 = px(90 - HI['lat1']), px(90 - HI['lat0']), px(HI['lon0'] + 180), px(HI['lon1'] + 180)
    pack_height(H[r0:r1, c0:c1], 'height_hi.bin', HI)
    g = H.reshape(2700, 4, 5400, 4).mean(axis=(1, 3), dtype=np.float32)
    # 均值会抹平岸线：原始格子多数是陆地就保证为正，反之为负
    land = (H > 0).reshape(2700, 4, 5400, 4).mean(axis=(1, 3)) >= .5
    g = np.where(land, np.maximum(g, 1), np.minimum(g, -1))
    pack_height(g, 'height_lo.bin', dict(lon0=-180, lon1=180, lat0=-90, lat1=90)); del H, g, land
    c = Image.open(os.path.join(RAW, 'bmng_july_21600.jpg')).convert('RGB')
    c.crop((c0, r0, c1, r1)).save(os.path.join(BASE, 'color_hi.webp'), quality=84, method=5)
    c.resize((8192, 4096), Image.LANCZOS).save(os.path.join(BASE, 'color_lo.webp'), quality=82, method=5)

def member(z, suf):
    n = [n for n in z.namelist() if n.endswith(suf)]
    return Image.open(io.BytesIO(z.read(n[0]))) if n else None

def tex():
    d = os.path.join(OUT, 'tex'); os.makedirs(d, exist_ok=True); man = {}
    for name, (src, metres) in TEX.items():
        with zipfile.ZipFile(os.path.join(RAW, src + '.zip')) as z:
            col = member(z, '_Color.jpg').convert('RGB'); s = (1024, 1024)
            if col.size != s: col = col.resize(s, Image.LANCZOS)
            nor = member(z, '_NormalGL.jpg').convert('RGB').resize(s, Image.LANCZOS)
            g = lambda suf, v: (lambda i: i.convert('L').resize((512, 512), Image.LANCZOS) if i else Image.new('L', (512, 512), v))(member(z, suf))
            orm = Image.merge('RGB', (g('_AmbientOcclusion.jpg', 255), g('_Roughness.jpg', 220), g('_Metalness.jpg', 0)))
            hgt = g('_Displacement.jpg', 128)
        col.save(os.path.join(d, name + '_c.webp'), quality=82, method=5); nor.save(os.path.join(d, name + '_n.webp'), quality=88, method=5)
        orm.save(os.path.join(d, name + '_o.webp'), quality=80, method=5); hgt.save(os.path.join(d, name + '_h.webp'), quality=80, method=5)
        a = np.asarray(col, dtype=np.float32) / 255
        man[name] = {'src': src, 'metres': metres, 'avg': [round(float(x), 4) for x in (a ** 2.2).mean(axis=(0, 1))]}
        print(name, src, flush=True)
    for name, src in CUT.items():
        with zipfile.ZipFile(os.path.join(RAW, src + '.zip')) as z:
            col = member(z, '_Color.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS); op = member(z, '_Opacity.jpg').convert('L').resize((1024, 1024), Image.LANCZOS)
            nor = member(z, '_NormalGL.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)
        col.putalpha(op); col.save(os.path.join(d, name + '_c.webp'), quality=85, method=5); nor.save(os.path.join(d, name + '_n.webp'), quality=85, method=5)
        man[name] = {'src': src, 'cutout': True}; print(name, src, flush=True)
    json.dump(man, open(os.path.join(d, 'tex.json'), 'w'), indent=1)

{'earth': earth, 'tex': tex}[sys.argv[1]]()
