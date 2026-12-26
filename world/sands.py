"""落霞行省哪里是沙海、北边哪里是彷徨沼泽：每格 1/16 度的一张小图。
沙往低处、平处积：先从高程算出每一处四周多平，再按大小不同的斑块决定哪些平地积了沙；真实的几片大沙漠一定是沙。山、河堤四周、几片绿洲之间的戈壁不积沙。
用法：python3 world/sands.py [--png=目录]。只读 assets/earth/height_hi.bin 和 world/sites.json，写 src/shared/sands.data.ts。
依据：沙海绵延数千公里（302、359）；靠近河谷中部是荒漠化的丘陵和山谷（431）；3 号和 9 号绿洲之间是戈壁（460）；佩特拉北边是戈壁滩（449），往南走到山脚有沙丘（443）；8 号绿洲北边的行宫在沙丘上（477）；
北部是连片的山，翻过去是灰黄的荒原，再过去才是沼泽（473、475、483）。每片沙的轮廓是推测。
"""
import base64, json, os, sys, zlib
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PNG = next((a[6:] for a in sys.argv if a.startswith('--png=')), '')
W, E, S, N, K = 73, 105, 20, 54, 16; w, h = (E - W) * K, (N - S) * K
def grid(name):
    b = open(f'{ROOT}/assets/earth/{name}.bin', 'rb').read(); n = int.from_bytes(b[4:8], 'little'); m = json.loads(b[8:8 + n]); u = np.frombuffer(zlib.decompress(b[8 + n:]), np.uint8); c = m['w'] * m['h']; d = (u[:c].astype(np.int32) | u[c:2 * c].astype(np.int32) << 8).reshape(m['h'], m['w'])
    if m.get('pred') == 2: a = np.cumsum(np.cumsum(d, 0, dtype=np.int64), 1)
    else: d = d.copy(); d[:, 0] = np.cumsum(d[:, 0]); a = np.cumsum(d, 1, dtype=np.int64)
    return m, ((a + 32768) % 65536 - 32768).astype(np.float32) * m.get('scale', 1)
m, Z = grid('height_hi'); lon = W + (np.arange(w) + .5) / K; lat = N - (np.arange(h) + .5) / K
X = np.clip(((lon - m['lon0']) / (m['lon1'] - m['lon0']) * m['w']).astype(int), 0, m['w'] - 1); Y = np.clip(((m['lat1'] - lat) / (m['lat1'] - m['lat0']) * m['h']).astype(int), 0, m['h'] - 1)
def box(a, r):  # 边长 2r+1 的平均
    for ax in (0, 1): p = np.pad(a, [(r + 1, r) if q == ax else (0, 0) for q in (0, 1)], mode='edge'); c = np.cumsum(p, ax, dtype=np.float64); a = (np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)
    return a
i0, i1, j0, j1 = X.min(), X.max() + 1, Y.min(), Y.max() + 1; z = Z[j0:j1, i0:i1]; mean = box(z, 4); rms = np.sqrt(np.maximum(0, box((z - mean) ** 2, 4))); slope = np.hypot(np.gradient(box(z, 3), axis=0) / 1853, np.gradient(box(z, 3), axis=1) / 1450)
rms, slope, zz = (a[Y - j0][:, X - i0] for a in (rms, slope, z))
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
rng = np.random.default_rng(302)
def noise(wl, sx=1.):  # 波长（公里），−1 到 1
    gw, gh = int((E - W) * 88 / wl / sx) + 4, int((N - S) * 111.2 / wl) + 4; g = rng.uniform(-1, 1, (gh, gw)); u = (lon - W) * 88 / wl / sx + 1; v = (N - lat) * 111.2 / wl + 1; i = u.astype(int); j = v.astype(int); a = u - i; b = v - j; a = a * a * (3 - 2 * a); b = (b * b * (3 - 2 * b))[:, None]; J = j[:, None]; I = i[None]
    return (g[J, I] * (1 - a) + g[J, I + 1] * a) * (1 - b) + (g[J + 1, I] * (1 - a) + g[J + 1, I + 1] * a) * b
kx = 111.2 * np.cos(np.radians(lat))[:, None]
def blob(x, y, a, b, edge=30.):  # 椭圆，里面为 1，边上参差；单位公里
    d = np.hypot((lon[None] - x) * kx / a, (lat[:, None] - y) * 111.2 / b); return ss(1 + edge / min(a, b), 1 - edge / min(a, b), d + .22 * n1 + .16 * n2 + .07 * n3)
n0, n1, n2, n3 = noise(420), noise(150), noise(56, 1.5), noise(22, 1.5)
flat = ss(62, 20, rms) * ss(.016, .006, slope); high = ss(37.2, 36.4, lat)[:, None]; flat = np.maximum(flat, high * ss(135, 45, rms) * ss(.034, .013, slope))  # 高原上丘陵多，沙漫过矮坡
# 真实的大沙漠：塔克拉玛干、库姆塔格、巴丹吉林、腾格里、古尔班通古特、柴达木
seas = [(82.6, 39.0, 400, 165), (86.9, 39.6, 170, 110), (92.6, 40.0, 130, 42), (102.0, 40.35, 130, 62), (104.3, 38.4, 90, 75), (88.0, 45.0, 210, 70), (93.0, 37.4, 210, 60)]
big = np.max([blob(*q) for q in seas], 0)
west = ss(104.3, 100.5, lon)[None] * 1.0; bias = .06 + .30 * west - .55 * ss(42.6, 44.2, lat)[:, None] + .16 * high
q = n0 * .42 + n1 * .5 + n2 * .34 + n3 * .22 + bias; sand = np.maximum((ss(-.12, .30, q) * (1 - high) + .82 * ss(-.30, .62, q + .25 * noise(11)) * high) * flat, big * np.maximum(flat, ss(200, 90, rms) * .9))
# 戈壁：绿洲之间、佩特拉以北、号角堡和比斯特镇一带的平沙地（薄薄一层，不起大沙丘）
gobi = np.maximum.reduce([blob(97.2, 40.4, 55, 130), blob(101.0, 31.3, 78, 62, 20), blob(100.4, 30.9, 45, 45, 15)]); sand *= 1 - gobi
sand = np.maximum(sand, .16 * blob(91.0, 40.7, 60, 35, 15))
# 失落谷西北和东边几片浅沙；往南的山脚有沙丘；行宫所在的沙丘
STREAK = noise(9, 1.) * .5 + noise(5, 1.) * .3  # 每一片都被风拉成东北—西南的条子，边上散开
wu, wv = (lon[None] - 101) * kx, (lat[:, None] - 31) * 111.2; al = wu * -.82 + wv * -.572; ac = wv * -.82 + wu * .572; band = np.sin(ac / 2.6 + 1.6 * n3 + .9 * n2) * .28 + STREAK * .5
for x, y, a, b, s in [(100.55, 31.88, 34, 15, .62), (100.90, 32.06, 20, 9, .55), (101.72, 31.72, 27, 12, .58), (101.98, 31.40, 17, 9, .6), (101.62, 31.18, 13, 6, .5), (100.60, 31.36, 15, 8, .48), (101.18, 31.93, 14, 6, .45), (100.78, 31.0, 24, 9, .85), (103.0, 42.35, 45, 20, .75)]:
    p, q = (lon[None] - x) * kx, (lat[:, None] - y) * 111.2; d = np.hypot((p * -.82 + q * -.572) / a, (q * -.82 + p * .572) / b); sand = np.maximum(sand, s * ss(1.35, .15, d + .35 * n3 + .2 * n2 + band))
for k, (x, y) in json.load(open(f'{ROOT}/world/sites.json'))['sites'].items():  # 河堤和城四周二十几公里各城自己压平，不起沙丘
    if W < x < E and S < y < N: sand *= ss(21, 33, np.hypot((lon[None] - x) * kx, (lat[:, None] - y) * 111.2) + 3 * n3)
# 彷徨沼泽：北边的山往北，先是荒原，再是一片片水洼
edge = 45.6 + 1.0 * n0 + .5 * n1 + .2 * n2 - .02 * (lon[None] - 100); bog = ss(-.25, .9, lat[:, None] - edge) * ss(190, 70, box(rms, 2)) * ss(.04, .016, box(slope, 2)) * ss(-1.1, -.1, n1 * .45 + n2 * .5 + n3 * .35 + .35 * ss(46, 49, lat)[:, None]) * ss(91.5, 95.5, lon[None] + 1.2 * n1) * ss(104.7, 102.6, lon[None] + 1.1 * n1 + .5 * n2)
sand *= 1 - bog
# 卓巴尔山脉以南不要（sands.ts 的 DIVIDE 再精确地裁一次）
sand *= (lat[:, None] > np.interp(lon, [73, 76, 79, 82, 85, 91, 95.4, 100.3, 105], [36.6, 34.6, 32, 30.2, 28.6, 28.35, 29.9, 30.4, 31.9])[None] - .1); sand = np.rint(sand * 16) / 16
u = [np.rint(np.clip(a, 0, 1) * 31).astype(np.uint8) for a in (sand, bog)]; pack = lambda a: base64.b64encode((c := zlib.compressobj(9, zlib.DEFLATED, -15)).compress(np.diff(a.astype(np.int16), axis=1, prepend=0).astype(np.uint8).tobytes()) + c.flush()).decode()
open(f'{ROOT}/src/shared/sands.data.ts', 'w').write(f"// world/sands.py 生成，不要手改。0–31：sea 沙有多厚，bog 沼泽有多湿\nexport const SG = {{ w: {w}, h: {h}, lon0: {W}, lon1: {E}, lat0: {S}, lat1: {N}, sea: '{pack(u[0])}', bog: '{pack(u[1])}' }} as const;\n")
print('数据', os.path.getsize(f'{ROOT}/src/shared/sands.data.ts'), '字节')
if PNG:
    g = np.clip(150 + (np.roll(zz, 1, 1) - zz + np.roll(zz, 1, 0) - zz) * .18, 40, 255); im = np.stack([g] * 3, -1); im = im * (1 - sand[..., None] * .75) + np.array([235, 160, 60]) * sand[..., None] * .75; im = im * (1 - bog[..., None] * .75) + np.array([50, 90, 110]) * bog[..., None] * .75
    Image.fromarray(im.astype(np.uint8)).resize((w * 2, h * 2)).crop((0, 100, w * 2, 840)).save(f'{PNG}/sea.png')
