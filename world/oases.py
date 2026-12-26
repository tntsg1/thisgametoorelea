"""落霞行省五片绿洲的范围：从几座河堤的位置出发，水往低处、平处走，按真实地形一点点铺开，铺到书里写的面积为止。
用法：python3 world/oases.py <ETOPO 分块所在目录> [--png=目录]。要 N45E075、N45E090、N45E105 三块（北纬 30–45 度）。
写出 src/shared/oases.data.ts：每格到绿洲边的距离（里面为正，0.25 公里一级）和归哪一片。
依据：9 号约 10 万平方公里（428），3 号约 5 万（423），2 号不到 7 万（494），4 号 8 万、山清水秀（433、1035）；3 号夹在 2 号和 9 号中间偏北，和 9 号隔着戈壁（460），东南是层层叠叠的山（459）；
2 号离大荒漠最近、最缺水，王都在它西南角（389、439、492），比斯特镇在它外面的平沙地上（486）；8 号在东北，北面是山（418、473）；1 号已经被沙埋掉（431）。轮廓、8 号和 1 号的大小和位置是推测。
4 号绿洲在卓巴尔山脉以南，是另一种地方，不在这里算（sands.ts 的 VALE 和 DELTA）。
"""
import base64, heapq, math, os, sys, zlib
import numpy as np
from PIL import Image
SRC = sys.argv[1]; PNG = next((a[6:] for a in sys.argv if a.startswith('--png=')), ''); ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, E, S, N, K = 83.5, 105.5, 37.5, 43.5, 32; w, h = round((E - W) * K), round((N - S) * K); q = 240 // K; q2 = 240 / K
Image.MAX_IMAGE_PIXELS = None; big = np.zeros((round((N - S) * 240), round((E - W) * 240)), np.float32)
for name, left in (('N45E075', 75), ('N45E090', 90), ('N45E105', 105)):
    a = np.asarray(Image.open(f'{SRC}/etopo15_{name}.tif'), np.float32)[round((45 - N) * 240):round((45 - S) * 240)]; c = round((left - W) * 240); x0, x1 = max(0, c), min(big.shape[1], c + a.shape[1]); big[:, x0:x1] = a[:, x0 - c:x1 - c]
yi = ((np.arange(h) + .5) * q2).astype(int); xi = ((np.arange(w) + .5) * q2).astype(int); y0 = (np.arange(h) * q2).astype(int); x0 = (np.arange(w) * q2).astype(int)
Z = np.add.reduceat(np.add.reduceat(big, y0, 0), x0, 1) / np.add.reduceat(np.add.reduceat(np.ones_like(big), y0, 0), x0, 1); hi = np.maximum.reduceat(np.maximum.reduceat(big, y0, 0), x0, 1); lo = np.minimum.reduceat(np.minimum.reduceat(big, y0, 0), x0, 1); rel = hi - lo
lon = W + (np.arange(w) + .5) / K; lat = N - (np.arange(h) + .5) / K; KY = 111.2; kx = KY * np.cos(np.radians(lat)); area = (kx / K) * (KY / K)
rng = np.random.default_rng(431)
def noise(wl):  # 平滑噪声，波长（公里），−1 到 1
    gw, gh = int((E - W) * 85 / wl) + 4, int((N - S) * KY / wl) + 4; g = rng.uniform(-1, 1, (gh, gw)); u = (lon - W) * 85 / wl + 1; v = (N - lat) * KY / wl + 1; i = u.astype(int); j = v.astype(int); a = u - i; b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); J = j[:, None]; I = i[None]; b = b[:, None]
    return (g[J, I] * (1 - a) + g[J, I + 1] * a) * (1 - b) + (g[J + 1, I] * (1 - a) + g[J + 1, I + 1] * a) * b
rough = 2.1 ** (noise(140) * 1.0 + noise(52) * 1.5 + noise(21) * 1.9 + noise(9) * 1.5)  # 走一公里要费多少劲：一片一片地变，边上就伸出指头、留下缺口
# 名字、水源（河堤所在）、面积（平方公里）、大致的框：越出去越费劲，不是硬边
OASES = [
    (9, [(102.0, 38.9), (100.23, 39.12), (101.1, 39.15), (99.3, 39.7), (103.0, 38.9)], 100000, (98.4, 103.2, 38.2, 39.95)),
    (3, [(94.9, 40.17), (95.9, 40.45), (93.9, 40.25)], 50000, (93.2, 96.5, 39.7, 41.2)),
    (2, [(85.6, 41.3), (86.6, 41.35), (87.7, 40.95), (88.9, 40.75), (90.0, 40.75)], 66000, (85.1, 89.9, 40.55, 42.0)),
    (8, [(103.7, 41.0), (103.0, 41.35), (101.9, 41.7), (101.1, 42.0)], 48000, (100.8, 103.7, 41.0, 42.4)),
    (1, [(88.4, 38.75), (87.6, 38.9)], 26000, (86.8, 90.0, 38.2, 39.2)),
]
def edt(m):  # 到 m 为真处的距离（公里）
    f = np.where(m, 0., 1e6)
    for y in range(h):  # 东西向
        d = kx[y] / K; r = f[y]
        for x in range(1, w): r[x] = min(r[x], r[x - 1] + d)
        for x in range(w - 2, -1, -1): r[x] = min(r[x], r[x + 1] + d)
    o = np.full_like(f, 1e6); R = int(95 / (KY / K)); f2 = f * f
    for k in range(-R, R + 1): a, b = max(0, k), min(h, h + k); o[a - k:b - k] = np.minimum(o[a - k:b - k], f2[a:b] + (k * KY / K) ** 2)
    return np.sqrt(o)
own = np.zeros((h, w), np.uint8); sd = np.full((h, w), -99., np.float32)
for i, seeds, want, box in OASES:
    cx = lambda p: (min(h - 1, int((N - p[1]) * K)), min(w - 1, int((p[0] - W) * K))); T = np.full((h, w), 1e9); H = []; ok = own == 0
    if own.any(): ok &= edt(own > 0) > 58 + 26 * noise(60)  # 两片绿洲之间总隔着几十公里戈壁
    if i in (2, 1): ok &= np.hypot((lon[None] - 90.79) * kx[:, None], (lat[:, None] - 40.69) * KY) > 24  # 号角堡在绿洲边上，不在里面（499）
    out = np.hypot(np.maximum(0, np.maximum(box[0] - lon, lon - box[1]))[None] * kx[:, None], np.maximum(0, np.maximum(box[2] - lat, lat - box[3]))[:, None] * KY); soft = 1 + (np.maximum(0, out + 14 * noise(70)) / 22) ** 2
    for k, s in enumerate(seeds): c = cx(s); T[c] = 0; heapq.heappush(H, (0., c, Z[c]))
    done = np.zeros((h, w), bool); got = 0.
    while H and got < want:
        t, (y, x), z0 = heapq.heappop(H)
        if done[y, x]: continue
        done[y, x] = True; got += area[y]
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            v, u = y + dy, x + dx
            if not (0 <= v < h and 0 <= u < w) or done[v, u] or not ok[v, u]: continue
            d = math.hypot(dx * kx[y], dy * KY) / K; up = max(0., Z[v, u] - z0 - 60) / 100; c = d * rough[v, u] * soft[v, u] * (1 + (rel[v, u] / 48) ** 2 + up * up * 1.6 + min(up, 3) * .7); 
            if t + c < T[v, u]: T[v, u] = t + c; heapq.heappush(H, (t + c, (v, u), z0))
    own[done] = i; print(f'{i} 号 {got:.0f} 平方公里，东西 {lon[done.any(0)].min():.2f}–{lon[done.any(0)].max():.2f}，南北 {lat[done.any(1)].min():.2f}–{lat[done.any(1)].max():.2f}，海拔 {np.percentile(Z[done], 2):.0f}–{np.percentile(Z[done], 98):.0f}')
# 有符号距离（公里）
m = own > 0; D = np.clip(edt(~m) - edt(m), -31.5, 31.5)
near = own.copy()
for _ in range(40): p = near.copy(); [np.copyto(p, np.roll(near, s, a), where=(p == 0)) for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))]; near = p
D2 = (D[::2, ::2] + D[1::2, ::2] + D[::2, 1::2] + D[1::2, 1::2]) / 4; O2 = near[1::2, 1::2]; u = np.rint(D2 / .25 + 128).astype(np.uint8); u2 = u.copy(); u2[:, 1:] = u[:, 1:] - u[:, :-1]
pack = lambda a: base64.b64encode((c := zlib.compressobj(9, zlib.DEFLATED, -15)).compress(a.tobytes()) + c.flush()).decode()
open(f'{ROOT}/src/shared/oases.data.ts', 'w').write(f"// world/oases.py 生成，不要手改。sd：到绿洲边多少公里，(v−128)×0.25，里面为正；id：离得最近的是哪一片\nexport const OZ = {{ w: {w // 2}, h: {h // 2}, lon0: {W}, lon1: {E}, lat0: {S}, lat1: {N}, sd: '{pack(u2)}', id: '{pack(O2)}' }} as const;\n")
print('数据', os.path.getsize(f'{ROOT}/src/shared/oases.data.ts'), '字节')
if PNG:
    g = np.clip((np.roll(big, 3, 1) - big + np.roll(big, 3, 0) - big) * .8 + 140, 40, 255)[::3, ::3]; im = np.stack([g] * 3, -1) * np.array([1, .93, .8]); O = np.repeat(np.repeat(own, 3, 0), 3, 1)[:im.shape[0], :im.shape[1]]
    yy = (np.arange(im.shape[0]) * 3 / q2).astype(int).clip(0, h - 1); xx = (np.arange(im.shape[1]) * 3 / q2).astype(int).clip(0, w - 1); O = own[yy][:, xx]
    for i, c in ((9, (90, 170, 70)), (3, (90, 170, 70)), (2, (170, 170, 60)), (8, (120, 170, 70)), (1, (150, 110, 80))): im[O == i] = im[O == i] * .55 + np.array(c) * .45
    im = im.astype(np.uint8); pts = {'xs': (102, 38.9), 'fr': (100.23, 39.12), 'mh': (94.9, 40.17), 'bs': (91.4, 40.7), 'ly': (85.6, 41.3), 'hj': (90.79, 40.69), 'o8': (104, 40.2), 'sf': (106.2, 41.51)}
    for p in pts.values():
        y, x = int((N - p[1]) * 80), int((p[0] - W) * 80)
        if 0 <= x < im.shape[1]: im[max(0, y - 4):y + 5, max(0, x - 4):x + 5] = (230, 30, 30)
    Image.fromarray(im).save(f'{PNG}/oases.png')
