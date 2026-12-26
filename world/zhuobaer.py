"""卓巴尔河的上游：从佩特拉要塞南边的码头，到驼峰王国北界（东经 91.84、北纬 24.69）。结果并进 rivers.json 的 zhuobaer 一条，北界以南的一段不动。
用法：python3 world/zhuobaer.py <ETOPO 分块所在目录>。要 N30E090、N45E090、N30E105、N45E105 四块。
依据：过了佩特拉，沿河一直往南就到出海口的银月湾（433）。中间怎么走没有写，全部推测：
河尽量走真实的江谷，只在窄的分水岭上切过去，像雅鲁藏布江大拐弯那样的穿山峡谷。水位顺流只降不升，岭上缺多少就切多深（world/petra.ts 挖）。
"""
import heapq, json, math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); W, E, S, N = 91.4, 101.0, 24.4, 31.0; Q = 2; K = 240 // Q
JOIN = (91.8435, 24.6878)  # 下游从这里接上
# 锚点：经度、纬度、大致的水位。每两点之间找一条切得最少的路
AN = [(100.15, 30.02, 3925), (99.13, 29.2, 2320), (98.87, 28.42, 2140), (98.44, 28.55, 1980), (98.35, 27.9, 1330), (97.75, 27.12, 560), (97.42, 27.0, 400), (96.62, 26.75, 235), (95.62, 27.25, 135), (94.62, 26.72, 98), (93.9, 26.2, 88), (93.02, 25.2, 45), (92.78, 24.86, 20), JOIN + (11.5,)]
# 佩特拉到高原盆地的一段是自己定的：两座尖峰之间的山口往南，顺着一道真实的山谷。world/petra.ts 按同一条线垫高谷底
TOP = [(100.3005, 30.479), (100.300, 30.462), (100.294, 30.44), (100.291, 30.42), (100.296, 30.40), (100.298, 30.375), (100.291, 30.35), (100.294, 30.325), (100.309, 30.30), (100.327, 30.275), (100.334, 30.25), (100.327, 30.225), (100.325, 30.20), (100.312, 30.175), (100.287, 30.15), (100.262, 30.125), (100.235, 30.10), (100.205, 30.075), (100.18, 30.05), (100.15, 30.02)]
TOPLV = (4092, 3936)


def load():
    out = np.zeros((round((N - S) * 240), round((E - W) * 240)), np.float32)
    for top in (45, 30):
        for left in (90, 105):
            if left >= E: continue
            a = np.asarray(Image.open(os.path.join(SRC, f'etopo15_N{top}E{left:03d}.tif')), np.float32); r, c = round((N - top) * 240), round((left - W) * 240)
            y0, x0 = max(0, r), max(0, c); y1, x1 = min(out.shape[0], r + a.shape[0]), min(out.shape[1], c + a.shape[1]); out[y0:y1, x0:x1] = a[y0 - r:y1 - r, x0 - c:x1 - c]
    h, w = out.shape; return out[:h // Q * Q, :w // Q * Q].reshape(h // Q, Q, w // Q, Q).min((1, 3))


Z = load(); H, WD = Z.shape; cell = lambda lo, la: (int((N - la) * K), int((lo - W) * K)); ll = lambda u: (W + (u[1] + .5) / K, N - (u[0] + .5) / K)


def path(a, b, wide=60):
    """最省的路：高出目标水位越多越贵，离两点连线太远也贵"""
    lo, la = np.meshgrid(W + (np.arange(WD) + .5) / K, N - (np.arange(H) + .5) / K); X, Y = (lo - a[0]) * 96, (la - a[1]) * 111; dx, dy = (b[0] - a[0]) * 96, (b[1] - a[1]) * 111
    t = np.clip((X * dx + Y * dy) / (dx * dx + dy * dy), 0, 1); c = 1 + (np.maximum(0, Z - a[2] - (b[2] - a[2]) * t) / 120) ** 1.35 + np.maximum(0, (np.hypot(X - t * dx, Y - t * dy) - wide) / 6) ** 2
    s, e = cell(*a[:2]), cell(*b[:2]); best, prev, heap, done = {s: 0}, {}, [(0, s)], set()
    while heap:
        d, u = heapq.heappop(heap)
        if u in done: continue
        done.add(u)
        if u == e: break
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                v = (u[0] + i, u[1] + j)
                if not (i or j) or v in done or not (0 <= v[0] < H and 0 <= v[1] < WD): continue
                n = d + (1.414 if i and j else 1) * (c[v] + c[u]) / 2
                if n < best.get(v, 1e18): best[v] = n; prev[v] = u; heapq.heappush(heap, (n, v))
    o = [e]
    while o[-1] != s: o.append(prev[o[-1]])
    return o[::-1]


cells = []
for a, b in zip(AN, AN[1:]): cells += path(a, b)[1 if cells else 0:]
i = 0  # 锚点不在江心时会有进去又退出来的一小段，剪掉
while i < len(cells):
    j = len(cells) - 1 - cells[::-1].index(cells[i])
    if j > i: del cells[i + 1:j + 1]
    i += 1
raw = [ll(u) for u in cells]; KY = 111.19; km = lambda p, q: math.hypot((p[0] - q[0]) * KY * math.cos(math.radians((p[1] + q[1]) / 2)), (p[1] - q[1]) * KY)


def even(p, step):
    s = np.concatenate([[0], np.cumsum([km(a, b) for a, b in zip(p, p[1:])])]); t = np.linspace(0, s[-1], round(s[-1] / step) + 1); return np.stack([np.interp(t, s, [q[k] for q in p]) for k in (0, 1)], 1)


def gauss(a, sg):
    """沿线的高斯平滑，sg 是每点各自的宽度（点数），两头不动"""
    o = a.copy(); n = len(a)
    for i in range(n):
        r = min(int(3 * sg[i]) + 1, i, n - 1 - i)
        if r < 1: continue
        w = np.exp(-.5 * (np.arange(-r, r + 1) / max(.3, sg[i])) ** 2); w /= w.sum(); o[i] = (w[:, None] * a[i - r:i + r + 1]).sum(0) if a.ndim > 1 else (w * a[i - r:i + r + 1]).sum()
    return o


STEP = .4; p = even(raw, STEP); n = len(p)
def patch(lo, la, r): y, x = cell(lo, la); return Z[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1]
relief = np.array([np.percentile(q := patch(*u, 5), 85) - np.percentile(q, 10) for u in p]); relief = gauss(relief, np.full(n, 12.)); flat = np.clip((90 - relief) / 70, 0, 1)
p = gauss(p, 1.6 + 8 * flat)
# 平地上的河湾：两种波长叠在一起，相位乱走
rng = np.random.default_rng(433); s = np.arange(n) * STEP; wob = lambda wl: np.interp(s, np.arange(0, s[-1] + wl, wl), rng.uniform(-1, 1, int(s[-1] / wl) + 2)[:len(np.arange(0, s[-1] + wl, wl))])
d = 1.9 * np.sin(2 * np.pi * s / 13 + 2.6 * wob(31)) * (.65 + .5 * wob(44)) + .7 * np.sin(2 * np.pi * s / 5.1 + 2.2 * wob(17)); d *= gauss(flat, np.full(n, 10.)) * np.clip(s / 15, 0, 1) * np.clip((s[-1] - s) / 15, 0, 1)
t = np.gradient(p, axis=0); t[:, 0] *= np.cos(np.radians(p[:, 1])); t /= np.hypot(t[:, 0], t[:, 1])[:, None]; p[:, 0] += -t[:, 1] * d / KY / np.cos(np.radians(p[:, 1])); p[:, 1] += t[:, 0] * d / KY
# 接上佩特拉那一段，再按一公里左右取点
top = even(TOP, STEP); p = np.concatenate([top[:-1], p]); m = len(top) - 1; n = len(p); q = gauss(p, 9. * np.exp(-.5 * ((np.arange(n) - m) / 16.) ** 2) + .1); p = q
# 佩特拉南口的码头前面几公里放平一些，河也宽一些，能停船（433）
floor = np.array([patch(*u, 1).min() for u in p]); lv = np.minimum.accumulate(np.concatenate([np.interp(np.arange(m) * STEP, [0, 4.5, 8, 12, (m - 1) * STEP], [TOPLV[0] - 1, 4084, 4076, 4063, TOPLV[1]]), np.minimum(floor[m:], TOPLV[1])]))
end = JOIN + (11.35,); lv = np.maximum(lv, end[2] + (n - 1 - np.arange(n)) * STEP * .02); lv = np.minimum.accumulate(lv)
soft = gauss(lv, np.full(n, 9.)); lv = np.minimum.accumulate(np.minimum(soft, lv + 25)); lv[-1] = end[2]; lv -= np.linspace(0, 1e-3, n)
cut = floor - lv; s = np.arange(n) * STEP; hw = np.interp(s, [0, 4, 12, 70, 260, 600, 760, 1000, s[-1]], [19, 24, 23, 29, 42, 58, 74, 112, 150]) * (1 - .30 * np.clip(cut / 900, 0, 1)); hw = gauss(hw, np.full(n, 6.))
f = os.path.join(HERE, 'rivers.json'); R = json.load(open(f)); z = next(r for r in R if r['id'] == 'zhuobaer'); tail = np.interp(np.linspace(0, 1, len(z['pts'])), np.linspace(0, 1, len(z['hw'])), z['hw']); j = min(range(len(z['pts'])), key=lambda i: km(z['pts'][i], JOIN)); assert km(z['pts'][j], JOIN) < .3
pick = list(range(0, n - 1, 2)); z['pts'] = [[round(float(p[i][0]), 4), round(float(p[i][1]), 4)] for i in pick] + z['pts'][j:]; z['lv'] = [round(float(lv[i]), 2) for i in pick] + z['lv'][j:]; z['hw'] = [round(float(hw[i]), 1) for i in pick] + [round(float(v), 1) for v in tail[j:]]
# 澜沧江上游的水从这里进了卓巴尔河，原来的头一段去掉
me = next(r for r in R if r['id'] == 'mekong'); me['pts'] = [q for q in me['pts'] if q[1] < 28.3]
# 这条河的折线有几处折出去又原路折回来，两段叠在一起、水位差十几米，河里就有一道断坎：剪掉
def spurs(P):
    km = lambda a, b: math.hypot((a[0] - b[0]) * 111.2 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 111.2); o = []; i = 0
    while i < len(P):
        o.append(P[i]); j = next((j for j in range(min(len(P) - 1, i + 26), i + 2, -1) if km(P[i], P[j]) < 1.9 and sum(km(P[k], P[k + 1]) for k in range(i, j)) > 8), i); i = max(i + 1, j)
    return o
me['pts'] = spurs(me['pts'])
open(f, 'w').write('[' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in R) + ']\n')
print(f'上游 {s[-1]:.0f} 公里，{len(pick)} 点；全程 {len(z["pts"])} 点。最深切 {cut.max():.0f} 米 @ {p[cut.argmax()].round(3)}；切过 300 米以上的共 {(cut > 300).sum() * STEP:.0f} 公里')
for i in range(0, n, max(1, n // 40)): print(f'{s[i]:.0f}km {p[i][0]:.2f},{p[i][1]:.2f} 水位 {lv[i]:.0f} 谷底 {floor[i]:.0f} 半宽 {hw[i]:.0f}', end=' | ')
print()
