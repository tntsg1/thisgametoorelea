"""全部势力的徽章。跑一遍重新生成 data/emblems.json。
每个图形写成“到边界的距离”，合并、挖空都是取最大最小值，再描出零线。24×24 画布，单色，一条路径，evenodd，y 朝下。
用法：python -X utf8 tools/emblem/draw.py [编号…] [--sheet 预览图.png]；不写编号就全画。
画法按类别分：避难所是齿轮加编号（第 409、506 章），国家是厚重的纹章，公司是抽象商标，掠夺者边缘粗糙。why 里写明哪些有原文依据，其余是推测。"""
import numpy as np, os, sys
from math import pi, sin, cos, atan2, hypot
from PIL import Image, ImageDraw, ImageFont
sys.stdout.reconfigure(encoding='utf8'); N = 560; TAU = 2 * pi
ax = (np.arange(N + 1) / N) * 24.6 - .3; X, Y = np.meshgrid(ax.astype(np.float32), ax.astype(np.float32))
U = lambda *a: np.minimum.reduce(a); S = lambda a, *b: np.maximum.reduce([a] + [-x for x in b]); I = lambda *a: np.maximum.reduce(a)
C = lambda x, y, r: np.hypot(X - x, Y - y) - r
def E(x, y, rx, ry, rot=0): c, s = cos(rot), sin(rot); u, v = (X - x) * c + (Y - y) * s, -(X - x) * s + (Y - y) * c; k = np.hypot(u / rx, v / ry); return (k - 1) * min(rx, ry)
def B(x, y, w, h, rot=0, r=0): c, s = cos(rot), sin(rot); u, v = abs((X - x) * c + (Y - y) * s) - w / 2 + r, abs(-(X - x) * s + (Y - y) * c) - h / 2 + r; return np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0) - r
def P(p, r=0):
    """多边形。只在它附近算距离，远处填一个大数"""
    q = np.array(p, np.float32); k = lambda v: int(np.clip((v + .3) / 24.6 * N, 0, N)); x0, y0, x1, y1 = k(q[:, 0].min() - 1), k(q[:, 1].min() - 1), k(q[:, 0].max() + 1) + 1, k(q[:, 1].max() + 1) + 1; x, y = X[y0:y1, x0:x1], Y[y0:y1, x0:x1]; d = np.full(x.shape, 1e9, np.float32); w = np.zeros(x.shape, bool)
    for a, b in zip(q, np.roll(q, -1, 0)):
        e = b - a; L = float(e @ e)
        if L < 1e-9: continue
        px, py = x - a[0], y - a[1]; t = np.clip((px * e[0] + py * e[1]) / L, 0, 1); d = np.minimum(d, (px - e[0] * t) ** 2 + (py - e[1] * t) ** 2)
        if e[1]: w ^= ((a[1] > y) != (b[1] > y)) & (px < e[0] / e[1] * py)
    o = np.full(X.shape, 9., np.float32); d = np.sqrt(d); o[y0:y1, x0:x1] = np.where(w, -d, d) - r; return o
def bez(s):
    """写法和 SVG 路径一样：M x y C …  L …"""
    t = s.replace(',', ' ').split(); p = []; i = 0; m = ''
    while i < len(t):
        if t[i] in 'MLC': m = t[i]; i += 1; continue
        if m in 'ML': p.append((float(t[i]), float(t[i + 1]))); i += 2
        else:
            q = [float(v) for v in t[i:i + 6]]; i += 6; x0, y0 = p[-1]
            for k in range(1, 15): u = k / 14; v = 1 - u; p.append((v ** 3 * x0 + 3 * v * v * u * q[0] + 3 * v * u * u * q[2] + u ** 3 * q[4], v ** 3 * y0 + 3 * v * v * u * q[1] + 3 * v * u * u * q[3] + u ** 3 * q[5]))
    return p
M = lambda p: p + [(24 - x, y) for x, y in reversed(p)]  # 左右对称：只写左半边，从上到下
R = lambda r, a: (12 + sin(a) * r, 12 - cos(a) * r)
def gear(R0=11.4, d=1.55, cx=12, cy=12, n=12): return P([(cx + sin((i + a) / n * TAU) * q, cy - cos((i + a) / n * TAU) * q) for i in range(n) for a, q in ((-.44, R0 - d), (-.265, R0 - d), (-.2, R0), (.2, R0), (.265, R0 - d), (.44, R0 - d))])
def trace(f):
    """描零线：外圈和里圈都是闭合折线"""
    f = np.maximum(f, np.maximum(abs(X - 12), abs(Y - 12)) - 12.15); s = f < 0; H = {}; seg = {}
    pt = lambda i, j, k: H.setdefault((i, j, k), (ax[j] + (ax[1] - ax[0]) * (f[i, j] / (f[i, j] - f[i, j + 1])), ax[i]) if k == 0 else (ax[j], ax[i] + (ax[1] - ax[0]) * (f[i, j] / (f[i, j] - f[i + 1, j]))))
    c = s[:-1, :-1] * 1 + s[:-1, 1:] * 2 + s[1:, 1:] * 4 + s[1:, :-1] * 8; T = {1: 'LT', 2: 'TR', 3: 'LR', 4: 'RB', 6: 'TB', 7: 'LB', 8: 'BL', 9: 'BT', 11: 'BR', 12: 'RL', 13: 'RT', 14: 'TL', 5: 'LTRB', 10: 'TRBL'}
    for i, j in zip(*np.nonzero((c > 0) & (c < 15))):
        k = {'T': (i, j, 0), 'B': (i + 1, j, 0), 'L': (i, j, 1), 'R': (i, j + 1, 1)}; q = T[int(c[i, j])]
        for a, b in zip(q[::2], q[1::2]): pt(*k[a]); pt(*k[b]); seg[k[a]] = k[b]
    out = []
    while seg:
        a, b = seg.popitem(); L = [a]
        while b != L[0]: L.append(b); b = seg.pop(b)
        out.append(np.array([H[k] for k in L]))
    return [simp(q) for q in out if len(q) > 12]
TOL = .0045
def simp(p, tol=None):
    tol = tol or TOL
    p = p[np.lexsort((p[:, 0], p[:, 1]))[0]:].tolist() + p[:np.lexsort((p[:, 0], p[:, 1]))[0]].tolist(); p = np.array(p + p[:1]); keep = {0, len(p) - 1}; m = int(np.argmax(np.hypot(*(p - p[0]).T))); keep.add(m); st = [(0, m), (m, len(p) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        e = p[b] - p[a]; L = np.hypot(*e) + 1e-12; d = abs((p[a + 1:b, 0] - p[a, 0]) * e[1] - (p[a + 1:b, 1] - p[a, 1]) * e[0]) / L; k = int(d.argmax())
        if d[k] > tol: keep.add(a + 1 + k); st += [(a, a + 1 + k), (a + 1 + k, b)]
    return p[sorted(keep)][:-1]
# ── 下面是给全部势力补的工具
rad = lambda a: a / 180 * pi
def L(p, w, r=None):
    """折线描边，圆头"""
    o = None
    for (x0, y0), (x1, y1) in zip(p, p[1:]):
        dx, dy = x1 - x0, y1 - y0; k = dx * dx + dy * dy + 1e-9; t = np.clip(((X - x0) * dx + (Y - y0) * dy) / k, 0, 1); d = np.hypot(X - x0 - dx * t, Y - y0 - dy * t) - w / 2; o = d if o is None else np.minimum(o, d)
    return o
def LV(p, w0, w1):
    """折线描边，从 w0 渐变到 w1"""
    n = len(p) - 1; return U(*[L([p[i], p[i + 1]], w0 + (w1 - w0) * (i + .5) / n) for i in range(n)])
def A(cx, cy, r, w, a0, a1):
    """圆弧，角度从正上方顺时针数，圆头"""
    a0, a1 = rad(a0), rad(a1); t = np.arctan2(X - cx, cy - Y); m = (a0 + a1) / 2; d = (t - m + pi) % TAU - pi; h = (a1 - a0) / 2; e = lambda a: np.hypot(X - cx - sin(a) * r, Y - cy + cos(a) * r)
    return np.where(abs(d) <= h, abs(np.hypot(X - cx, Y - cy) - r), np.minimum(e(a0), e(a1))) - w / 2
sym = lambda f: np.minimum(f, f[:, ::-1])
def st(cx, cy, R0, r0, n=4, a=0): return P([(cx + sin(a + i * pi / n) * (R0 if i % 2 == 0 else r0), cy - cos(a + i * pi / n) * (R0 if i % 2 == 0 else r0)) for i in range(2 * n)])
def T(p, x=0, y=0, a=0, k=1, fx=1): c, s = cos(rad(a)), sin(rad(a)); return [(x + (u * fx * c - v * s) * k, y + (u * fx * s + v * c) * k) for u, v in p]
def rough(f, k=.22):
    """手涂的边缘"""
    return f + k * (1.15 * np.sin(X * 1.7 + Y * .9 + 1) * np.sin(Y * 2.1 - X * .6) + .55 * np.sin(X * 3.4 - Y * 2.6) * np.sin(Y * 3.9 + X * 1.5 + 2))
def wave(y, a=.7, l=6, w=1.3, x0=1.5, x1=22.5, ph=0): n = 40; return L([(x0 + (x1 - x0) * i / n, y + a * sin((x0 + (x1 - x0) * i / n) / l * TAU + ph)) for i in range(n + 1)], w)
def leaf(x, y, l, w, a): return P(T(bez(f'M 0 0 C {-w} {-l * .3} {-w * .8} {-l * .75} 0 {-l} C {w * .8} {-l * .75} {w} {-l * .3} 0 0'), x, y, a))
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd'}
def digit(c, x, y, w, h, t):
    """有棱角的数字"""
    W, H = w / 2 - t / 2, h / 2 - t / 2; q = {'a': ((-W, -H), (W, -H)), 'b': ((W, -H), (W, 0)), 'c': ((W, 0), (W, H)), 'd': ((-W, H), (W, H)), 'e': ((-W, 0), (-W, H)), 'f': ((-W, -H), (-W, 0)), 'g': ((-W, 0), (W, 0))}
    if c == '1': return U(B(x + .1 * w, y, t, h), P([(x + .1 * w, y - h / 2), (x + .1 * w, y - h / 2 + t * 1.15), (x - w * .42, y - h / 2 + t * 1.9), (x - w * .42, y - h / 2 + t * .85)]))
    f = U(*[B(x + (a[0] + b[0]) / 2, y + (a[1] + b[1]) / 2, abs(a[0] - b[0]) + t, abs(a[1] - b[1]) + t) for a, b in (q[s] for s in SEG[c])])
    cut = [P([(x + s * w / 2, y + u * h / 2), (x + s * (w / 2 - t * .62), y + u * h / 2), (x + s * w / 2, y + u * (h / 2 - t * .62))]) for s, u, need in ((-1, -1, 'af'), (1, -1, 'ab'), (-1, 1, 'de'), (1, 1, 'cd')) if all(k in SEG[c] for k in need)]
    return S(f, *cut) if cut else f
def number(s, y=12, w=None, h=None, t=None):
    n = len(s); w, h, t = {1: (5.4, 8.6, 1.7), 2: (4.6, 7.8, 1.5), 3: (3.7, 6.7, 1.25)}[n] if w is None else (w, h, t); g = w + {1: 0, 2: 1.0, 3: .72}[n]; return U(*[digit(c, 12 + (i - (n - 1) / 2) * g, y, w, h, t) for i, c in enumerate(s)])
