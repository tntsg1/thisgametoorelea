"""河谷行省 500 米底图 assets/earth/color_pv.webp：从 NASA 原图裁出，南部平原带（corridor.ts）改成平原的颜色。
书里写的是漫山遍野的翠绿森林和草原（438），城东近百公里是缺水的荒地（304）。原图这里是带山影的林区，山压平以后不能还印着山影；汉江、丹江上的现代水库也抹掉。
用法：npx esbuild world/corridor_mask.ts --bundle --platform=node --format=esm --outfile=assets_src/mask.mjs
      node assets_src/mask.mjs <streams.bin 所在目录> assets_src/corridor.msk && python world/corridor_color.py <原图目录> [输出]
原图：data/dem 分支的 bmng_july_500m_E75-130_N16-54.jpg。"""
import os, sys, struct
import numpy as np
from PIL import Image, ImageFilter
from color_seam import seam
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = 240; LON0, LAT1, W, H = 103.2, 45.7, 2760, 3984
src = Image.open(os.path.join(sys.argv[1], 'bmng_july_500m_E75-130_N16-54.jpg')).convert('RGB'); x0, y0 = round((LON0 - 75) * K), round((54 - LAT1) * K); im = src.crop((x0, y0, x0 + W, y0 + H))
b = open(os.path.join(ROOT, 'assets_src', 'corridor.msk'), 'rb').read(); w, h = struct.unpack('<II', b[:8]); m = np.frombuffer(b[8:], np.uint8).reshape(3, h, w).astype(np.float32); pw, hill, riv = m[0] / 255, m[1] / 255, m[2] * 20.0
cx, cy = round((106 - LON0) * K), round((LAT1 - 33.75) * K); box = (cx, cy, cx + w, cy + h); a = np.asarray(im.crop(box)).astype(np.float32)
lon = 106 + (np.arange(w) + .5) / K; X = (lon - 109.6011) * 93.52
rng = np.random.default_rng(404)
def noise(cell, seed):
    """双三次放大的格点噪声，约 -1..1，cell 是像素"""
    r = np.random.default_rng(seed); g = r.normal(0, 1, (int(h / cell) + 5, int(w / cell) + 5)).astype(np.float32); o = Image.fromarray(g).resize((int(g.shape[1] * cell), int(g.shape[0] * cell)), Image.BICUBIC); o = np.asarray(o)[int(cell * 1.5):int(cell * 1.5) + h, int(cell * 1.5):int(cell * 1.5) + w]; return o / o.std() * .5
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def blur(v, r):
    """三次盒式模糊，近似高斯；边缘夹住"""
    n = max(1, round(r)); v = v.astype(np.float32)
    for ax in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * v.ndim; pad[ax] = (n + 1, n); c = np.cumsum(np.pad(v, pad, 'edge').astype(np.float64), axis=ax); m1 = np.take(c, range(2 * n + 1, c.shape[ax]), ax); m0 = np.take(c, range(0, c.shape[ax] - 2 * n - 1), ax); v = ((m1 - m0) / (2 * n + 1)).astype(np.float32)
    return v
# 现代水库：蓝绿色的水面，用周围的地面颜色补上
wat = ((a[..., 2] > a[..., 0] + 6) & (a[..., 1] > a[..., 0] + 6) & (X[None, :] > 120)).astype(np.float32); wat = np.asarray(Image.fromarray((wat * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))).astype(np.float32) / 255
k = 1 - wat; fill = blur(a * k[..., None], 14) / np.maximum(blur(k, 14), .02)[..., None]; a = a * (1 - blur(wat, 1.2)[..., None]) + (fill + noise(2.2, 5)[..., None] * 5) * blur(wat, 1.2)[..., None]
# 平原：林地和草地相间，过渡柔和；细节取自同一张原图里松嫩平原的真实纹理（大小相同的一块，只留二十公里以下的变化）
real = np.asarray(src.crop((round((124.2 - 75) * K), round((54 - 49.6) * K), round((124.2 - 75) * K) + w, round((54 - 49.6) * K) + h))).astype(np.float32)[:, ::-1]; tex = np.clip(real / np.maximum(1, blur(real, 18)), .76, 1.32)
east = sm(25, 50, X)[None, :] * (1 - sm(118, 145, X))[None, :]; lum = blur(tex.mean(2), 1.5) - 1
f = noise(60, 1) * .55 + noise(21, 2) * .5 + noise(8, 3) * .42 + noise(3.2, 4) * .3 - lum * 2.2
f = sm(-1.5, 1.5, f + .25 + 1.1 * np.exp(-riv / 520) + 1.0 * hill - .75 * east); lush, dry = np.array([57, 72, 32], np.float32), np.array([78, 76, 43], np.float32); d = np.clip(east * .75 + noise(40, 6) * .3 + noise(11, 9) * .15, 0, 1)[..., None]
open_ = lush * (1 - d) + dry * d; wood = np.array([33, 50, 17], np.float32) * (1 - d * .3) + np.array([50, 58, 26], np.float32) * d * .3; c = open_ * (1 - f[..., None]) + wood * f[..., None]
tone = blur(a, 26); c = c * (.65 + .35 * tone / np.maximum(1, blur(c, 26))) * (1 + (tex - 1) * .85)
q = pw[..., None] ** .8; res = a * (1 - q) + c * q; im.paste(Image.fromarray(np.clip(res + .5, 0, 255).astype(np.uint8)), box)
im = seam(im)
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'assets', 'earth', 'color_pv.webp'); im.save(out, quality=86, method=6); print(out, os.path.getsize(out))
