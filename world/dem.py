"""把 data/dem 分支里的 ETOPO 2022（15 角秒）按省裁成底图，供 province.ts（河谷）和 plain.ts（云间）用。
用法：git worktree add ../dem origin/data/dem && python world/dem.py ../dem [省，默认 hegu]
要用到的分块按范围自己找，缺的会报出来。文件名是左上角的纬度和经度。
文件：DEM1 | u32 头长 | JSON {w,h,lon0,lon1,lat0,lat1} | int16 小端，每个数 0.25 米，行从北到南。
"""
import sys, os, json, struct
import numpy as np
from PIL import Image
# 每个省：西、东、南、北、输出文件。比省界宽出半度以上，边上的侵蚀和坡度才不受影响
AREAS = {'hegu': (102.5, 115.5, 28.5, 46.5, 'dem15.bin'), 'yunjian': (116, 124.5, 28, 38.5, 'dem15_yunjian.bin'), 'haiya': (104, 118.2, 19.2, 30.4, 'dem15_haiya.bin'), 'baiyue': (98.2, 108.4, -3.4, 7.4, 'dem15_baiyue.bin'), 'tuofeng': (90.1, 94.7, 19.4, 25.2, 'dem15_tuofeng.bin'), 'zhuobaer': (91.6, 103, 23.5, 33, 'dem15_zhuobaer.bin'), 'poluo': (71.7, 84.1, 15, 21.9, 'dem15_poluo.bin'), 'mengma': (83.6, 91.4, 18.4, 27.6, 'dem15_mengma.bin'), 'yuema': (113.8, 117.8, 28.7, 33.3, 'dem15_yuema.bin')}  # 锦川和海涯一起算，底图也是一份
# 海岸在 1 角分底图上推过的省：推的时候用的窗口（西、东、南、北）和要读的分块
PUSH = {'yunjian': ((109, 127, 18, 38.5), (('N45E105', 45, 105), ('N45E120', 45, 120), ('N30E105', 30, 105), ('N30E120', 30, 120))), 'haiya': ((103, 120, 17, 28), (('N30E090', 30, 90), ('N30E105', 30, 105)))}
SRC = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = 240; LON0, LON1, LAT0, LAT1, OUT = AREAS[sys.argv[2] if len(sys.argv) > 2 else 'hegu']
out = np.zeros((round((LAT1 - LAT0) * K), round((LON1 - LON0) * K)), np.float32); got = np.zeros(out.shape, bool)
for top in range(45, -46, -15):
  for left in range(-180, 180, 15):
    if top <= LAT0 or top - 15 >= LAT1 or left >= LON1 or left + 15 <= LON0: continue
    name = f"{'N' if top >= 0 else 'S'}{abs(top):02d}{'E' if left >= 0 else 'W'}{abs(left):03d}"; f = os.path.join(SRC, f'etopo15_{name}.tif')
    if not os.path.exists(f): print('缺', name); continue
    a = np.asarray(Image.open(f), np.float32); r, c = round((LAT1 - top) * K), round((left - LON0) * K)
    y0, x0 = max(0, r), max(0, c); y1, x1 = min(out.shape[0], r + a.shape[0]), min(out.shape[1], c + a.shape[1]); out[y0:y1, x0:x1] = a[y0 - r:y1 - r, x0 - c:x1 - c]; got[y0:y1, x0:x1] = True
# 云间一带的海岸在 1 角分底图上被整体往东推过，海涯往南推过（edit.py 的 coast）。这里在 15 角秒上用同一套偏移再推一遍，港湾、沙洲、岛屿都保住真实的细节
if len(sys.argv) > 2 and sys.argv[2] in PUSH:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import edit as E
    B = E.Win(*PUSH[sys.argv[2]][0], K); big = np.zeros((B.h, B.w), np.float32)
    for name, top, left in PUSH[sys.argv[2]][1]:
        a = np.asarray(Image.open(os.path.join(SRC, f'etopo15_{name}.tif')), np.float32); r, c = round((B.lat1 - top) * K), round((left - B.lon0) * K); y0, x0 = max(0, r), max(0, c); y1, x1 = min(B.h, r + a.shape[0]), min(B.w, c + a.shape[1]); big[y0:y1, x0:x1] = a[y0 - r:y1 - r, x0 - c:x1 - c]
    q = K // 60; sx, sy, z = E.shift(B); lake = E.small(big <= 0, 4000 * q * q); src = np.where(lake, np.minimum(big, .9), big); c = E.pick(src, B, sx, sy); L0 = (big > 0) | lake; near = np.clip(E.gblur(L0.astype(np.float32), 5 * q) * 2, 0, 1); near = near * near * (3 - 2 * near)
    on = (z > .5) & ~L0; land = on & (c > 0); new = big.copy(); new[land] = (c * (1 - near) + np.minimum(c, 6 + c * .06) * near)[land]; sea = ~L0 & ~land; new[sea] = np.minimum(-1, (big * (1 - z) + np.minimum(c, -2) * z))[sea]; new[lake] = big[lake]
    r = round((B.lat1 - LAT1) * K); t = new[max(0, r):, round((LON0 - B.lon0) * K):][:, :out.shape[1]]; r = max(0, -r); t = t[:out.shape[0] - r]; out[r:r + t.shape[0]] = t  # 窗口以北都是内陆，照原样
# 北纬 45 度以北没有下载，用最北一行顶上；province.ts 只用到 45.7 度，那里另外接回全球底图
n = np.argmax(got.any(axis=1)); out = out.copy(); out[:n] = out[n]; SC = 4 if OUT == 'dem15.bin' else 10; HIGH = SC == 10 and out.max() > 3200; b = np.rint(out * SC).astype('<f4') if HIGH else np.clip(np.rint(out * SC), -32768, 32767).astype('<i2')  # 河谷 0.25 米一级；平原多的省 0.1 米一级，才认得出湖面那种完全平的格子；高山省两个字节装不下，存成浮点数
head = json.dumps(dict(w=out.shape[1], h=out.shape[0], lon0=LON0, lon1=LON1, lat0=LAT0, lat1=LAT1, north=round(LAT1 - n / K, 4), **({} if SC == 4 else dict(scale=1 / SC)), **(dict(float=1) if HIGH else {}))).encode()
os.makedirs(os.path.join(ROOT, 'assets_src'), exist_ok=True); open(os.path.join(ROOT, 'assets_src', OUT), 'wb').write(struct.pack('<4sI', b'DEM1', len(head)) + head + b.tobytes()); print(out.shape, out.min(), out.max(), '缺', float(1 - got.mean()))
