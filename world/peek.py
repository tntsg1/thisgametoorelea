"""把某个经纬度窗口按素材最高精度画出来，左为原始、右为改动后。python world/peek.py 输出.jpg lon0 lon1 lat0 lat1 [lo]"""
import sys, os, numpy as np
from PIL import Image
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'edit.py'), encoding='utf8').read().rsplit('\n{', 1)[0]; g = {'__file__': os.path.abspath(__file__)}; exec(src, g)
o, x0, x1, y0, y1 = sys.argv[1], *map(float, sys.argv[2:6]); t = 'lo' if len(sys.argv) > 6 else 'hi'; ims = []
for d in (g['BASE'], g['OUT']):
    h, m = g['load'](os.path.join(d, f'height_{t}.bin')); w = g['Win'](x0, x1, y0, y1, m['w'] / (m['lon1'] - m['lon0'])); h = h[w.of(m)].astype(np.float32); C = Image.open(os.path.join(d, f'color_{t}.webp')).convert('RGB'); k = C.width / (m['lon1'] - m['lon0']); s = max(1, round(900 / w.h))
    c = np.asarray(C.crop(tuple(round(v) for v in ((x0 - m['lon0']) * k, (m['lat1'] - y1) * k, (x1 - m['lon0']) * k, (m['lat1'] - y0) * k))).resize((w.w * s, w.h * s), Image.BICUBIC), np.float32) * 1.55 + 6; c = np.where(c > 165, 165 + (c - 165) * .42, c)
    H = np.asarray(Image.fromarray(h).resize((w.w * s, w.h * s), Image.BICUBIC)); z = 60 / w.k / s * 1.85; sh = np.clip(1 + (np.gradient(H, axis=1) + np.gradient(H, axis=0)) / (z * 130), .45, 1.6)[..., None]; dp = np.clip(-H / 4500, 0, 1)[..., None] ** .45; sea = np.array((62, 128, 140)) * (1 - dp) + np.array((13, 36, 62)) * dp
    ims.append(Image.fromarray(np.clip(np.where(H[..., None] > 0, c * sh, sea), 0, 255).astype(np.uint8)))
a = Image.new('RGB', (ims[0].width * 2 + 10, ims[0].height), 'white'); a.paste(ims[0], (0, 0)); a.paste(ims[1], (ims[0].width + 10, 0)); a.save(o, quality=88); print(o, a.size)
