"""抹掉 NASA 原图里的一道拼接缝：东经 111.83°、北纬 32.7–33.05°，左右两景影像色差一截，从五百公里高看是一条竖线。
每一行量出缝两侧的色差，抹平后往两边各四十公里摊开，纹理不动。corridor_color.py 出图前会调用；单独运行时直接改 assets/earth/color_pv.webp。"""
import os
import numpy as np
from PIL import Image

LON, LAT0, LAT1, K, WIDE = 111.827, 32.70, 33.06, 240, 90


def seam(im, lon0=103.2, lat1=45.7):
    a = np.asarray(im).astype(np.float32).copy(); x = round((LON - lon0) * K); y0, y1 = round((lat1 - LAT1) * K), round((lat1 - LAT0) * K); m = 24
    r = a[y0 - m:y1 + m]; n = r.shape[0]; d = r[:, x + 2:x + 16].mean(1) - r[:, x - 16:x - 2].mean(1)
    k = np.exp(-.5 * (np.arange(-15, 16) / 6.) ** 2); k /= k.sum(); d = np.stack([np.convolve(np.pad(d[:, c], 15, 'edge'), k, 'valid') for c in range(3)], 1)
    t = np.clip(np.minimum(np.arange(n), n - 1 - np.arange(n)) / (m * 1.5), 0, 1); d *= (t * t * (3 - 2 * t))[:, None]
    u = np.arange(-WIDE, WIDE) + .5; w = np.where(u < 0, .5, -.5) * (1 - np.abs(u) / WIDE) ** 1.6; r[:, x - WIDE:x + WIDE] += d[:, None] * w[None, :, None]
    # 缝正中三四个像素里还留着硬边，沿行抹一下
    c = r[:, x - 5:x + 5].copy(); s = np.stack([r[:, x - 5 + i - 2:x - 5 + i + 3].mean(1) for i in range(10)], 1); q = (1 - np.abs(np.arange(10) - 4.5) / 5)[None, :, None] * t[:, None, None]; r[:, x - 5:x + 5] = c + (s - c) * q
    return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8))


if __name__ == '__main__':
    p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'earth', 'color_pv.webp'); seam(Image.open(p).convert('RGB')).save(p, quality=88, method=6); print(p, os.path.getsize(p))
