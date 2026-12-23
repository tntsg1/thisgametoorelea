"""把 data/dem 分支里的 ETOPO 2022（15 角秒）裁成河谷行省的底图，写 assets_src/dem15.bin，供 province.ts 用。
用法：git worktree add ../dem origin/data/dem && python world/dem.py ../dem
文件：DEM1 | u32 头长 | JSON {w,h,lon0,lon1,lat0,lat1} | int16 小端，每个数 0.25 米，行从北到南。
"""
import sys, os, json, struct
import numpy as np
from PIL import Image
SRC = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = 240; LON0, LON1, LAT0, LAT1 = 102.5, 115.5, 28.5, 46.5
out = np.zeros((round((LAT1 - LAT0) * K), round((LON1 - LON0) * K)), np.float32); got = np.zeros(out.shape, bool)
for name, top, left in (('N45E090', 45, 90), ('N45E105', 45, 105), ('N30E090', 30, 90), ('N30E105', 30, 105)):
    a = np.asarray(Image.open(os.path.join(SRC, f'etopo15_{name}.tif')), np.float32); r, c = round((LAT1 - top) * K), round((left - LON0) * K)
    y0, x0 = max(0, r), max(0, c); y1, x1 = min(out.shape[0], r + a.shape[0]), min(out.shape[1], c + a.shape[1]); out[y0:y1, x0:x1] = a[y0 - r:y1 - r, x0 - c:x1 - c]; got[y0:y1, x0:x1] = True
# 北纬 45 度以北没有下载，用最北一行顶上；province.ts 只用到 45.7 度，那里另外接回全球底图
n = np.argmax(got.any(axis=1)); out[:n] = out[n]; b = np.clip(np.rint(out * 4), -32768, 32767).astype('<i2')
head = json.dumps(dict(w=out.shape[1], h=out.shape[0], lon0=LON0, lon1=LON1, lat0=LAT0, lat1=LAT1, north=round(LAT1 - n / K, 4))).encode()
os.makedirs(os.path.join(ROOT, 'assets_src'), exist_ok=True); open(os.path.join(ROOT, 'assets_src', 'dem15.bin'), 'wb').write(struct.pack('<4sI', b'DEM1', len(head)) + head + b.tobytes()); print(out.shape, out.min(), out.max(), '缺', float(1 - got.mean()))
