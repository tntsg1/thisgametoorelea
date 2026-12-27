"""在真实地球上做少量自然的改动，写回 assets/earth，并把河流沿真实谷底重新寻路写成 rivers.json。
用法：python world/edit.py height|color|rivers|borders  （height 先跑，borders 要在 rivers 之后，最后再跑一次 layout.py）
原则：要么让局部地面平缓下沉，海岸沿真实等高线后退；要么把真实海岸带连同港湾、岛屿、河口一起向海里推，海岸仍是真实形状。原始数据在 assets_src/earth_base。
"""
import sys, os, json, zlib, struct, heapq, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W_ = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(W_); BASE = os.path.join(ROOT, 'assets_src', 'earth_base'); OUT = os.path.join(ROOT, 'assets', 'earth')
def load(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; m = json.loads(b[8:8 + n]); u = np.frombuffer(zlib.decompress(b[8 + n:]), np.uint8); N = m['w'] * m['h']
    d = (u[:N].astype(np.uint16) | u[N:].astype(np.uint16) << 8).view(np.int16).reshape(m['h'], m['w']).astype(np.int32); d[:, 0] = np.cumsum(d[:, 0]); return np.cumsum(d, axis=1).astype(np.int16), m
def save(a, name, m):
    a = np.clip(np.rint(a), -32000, 32000).astype(np.int16); d = a.astype(np.int32); d[:, 1:] -= a[:, :-1].astype(np.int32); d[1:, 0] -= a[:-1, 0].astype(np.int32); u = (d & 0xffff).astype(np.uint16)
    body = zlib.compress(np.concatenate([(u & 255).astype(np.uint8).ravel(), (u >> 8).astype(np.uint8).ravel()]).tobytes(), 7); head = json.dumps({**{k: m[k] for k in ('lon0', 'lon1', 'lat0', 'lat1')}, 'w': a.shape[1], 'h': a.shape[0]}).encode()
    open(os.path.join(OUT, name), 'wb').write(struct.pack('<4sI', b'HGT1', len(head)) + head + body); print(name, a.shape, len(body) // 1024, 'KB', flush=True)
class Win:
    """经纬度窗口：k 为每度格数，行从北到南。"""
    def __init__(s, lon0, lon1, lat0, lat1, k): s.lon0, s.lon1, s.lat0, s.lat1, s.k = lon0, lon1, lat0, lat1, k; s.w, s.h = round((lon1 - lon0) * k), round((lat1 - lat0) * k)
    def of(s, m): r, c = round((m['lat1'] - s.lat1) * s.k), round((s.lon0 - m['lon0']) * s.k); return slice(r, r + s.h), slice(c, c + s.w)
    def px(s, p): return ((p[0] - s.lon0) * s.k, (s.lat1 - p[1]) * s.k)
    def zone(s, poly, feather): im = Image.new('L', (s.w, s.h)); ImageDraw.Draw(im).polygon([s.px(p) for p in poly], fill=255); return np.asarray(im.filter(ImageFilter.GaussianBlur(feather * s.k * .5)), np.float32) / 255
    def noise(s, seed, period, octs, gain=.55):
        r = np.random.default_rng(seed); out = np.zeros((s.h, s.w), np.float32); a = 1; t = 0
        for o in range(octs): p = period / 2 ** o; g = (r.random((int((s.lat1 - s.lat0) / p) + 4, int((s.lon1 - s.lon0) / p) + 4)) * 2 - 1).astype(np.float32); out += np.asarray(Image.fromarray(g).resize((s.w, s.h), Image.BICUBIC, box=(1, 1, 1 + (s.lon1 - s.lon0) / p, 1 + (s.lat1 - s.lat0) / p))) * a; t += a; a *= gain
        return out / t
    def dist(s, pts):
        """到折线的距离（度，按纬度校正）和沿线位置 0..1。"""
        yy, xx = np.mgrid[0:s.h, 0:s.w].astype(np.float32); c = math.cos(math.radians((s.lat0 + s.lat1) / 2)); lo = (s.lon0 + (xx + .5) / s.k) * c; la = s.lat1 - (yy + .5) / s.k; D = np.full((s.h, s.w), 1e9, np.float32); T = np.zeros_like(D); L = [math.hypot((b[0] - a[0]) * c, b[1] - a[1]) for a, b in zip(pts, pts[1:])]; tot = sum(L); acc = 0
        for (a, b), l in zip(zip(pts, pts[1:]), L):
            dx, dy = (b[0] - a[0]) * c, b[1] - a[1]; t = np.clip(((lo - a[0] * c) * dx + (la - a[1]) * dy) / max(l * l, 1e-12), 0, 1); d = np.hypot(lo - a[0] * c - t * dx, la - a[1] - t * dy); m = d < D; D[m] = d[m]; T[m] = (acc + t[m] * l) / tot; acc += l
        return D, T
def gblur(a, r):  # 浮点高斯模糊（三次盒式近似）
    n = max(1, int(r)); out = a.astype(np.float32)
    for _ in range(3):
        for ax in (0, 1): p = np.pad(out, [(n + 1, n) if i == ax else (0, 0) for i in (0, 1)], mode='edge').cumsum(axis=ax, dtype=np.float64); out = ((np.take(p, range(2 * n + 1, p.shape[ax]), ax) - np.take(p, range(0, p.shape[ax] - 2 * n - 1), ax)) / (2 * n + 1)).astype(np.float32)
    return out
def small(mask, limit):
    """面积小于 limit 格的连通块（四邻域，按行程合并）。"""
    par, size, prev, runs = [], [], [], []
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for y in range(mask.shape[0]):
        d = np.diff(np.concatenate([[0], mask[y].view(np.int8), [0]])); cur = []; j = 0
        for a, b in zip(np.where(d == 1)[0], np.where(d == -1)[0]):
            i = len(par); par.append(i); size.append(int(b - a)); cur.append((a, b, i)); runs.append((y, a, b, i))
            while j < len(prev) and prev[j][1] <= a: j += 1
            q = j
            while q < len(prev) and prev[q][0] < b:
                r, t = find(prev[q][2]), find(i)
                if r != t: par[t] = r; size[r] += size[t]
                q += 1
        prev = cur
    out = np.zeros_like(mask)
    for y, a, b, i in runs:
        if size[find(i)] < limit: out[y, a:b] = True
    return out
EAST = Win(109, 127, 18, 37, 60); RIFT = Win(108.6, 112.4, 35.6, 41, 60); GIB = Win(-10, -1, 32, 40, 15)
SX = [(20,.1),(22,.15),(24,.25),(25.5,.35),(27,.55),(28.5,1.05),(30,1.7),(31.8,1.7),(33,1.35),(34.6,.35),(35.4,0),(37,0)]; SY = [(20,-.5),(22,-.55),(23.5,-.38),(25,-.25),(27,-.2),(28.5,-.1),(30,0),(37,0)]
ZONE = [(119.2,35.6),(121.4,35.2),(125.2,33.6),(125.6,30.0),(123.8,27.4),(121.4,26.2),(119.9,25.0),(119.0,23.4),(117.8,21.6),(115.0,20.0),(111.6,20.4),(110.9,21.6),(113.0,23.4),(117.0,25.0),(119.0,27.4),(119.4,30.0),(118.8,33.0)]
def shift(w):
    """每个位置的取样偏移（度）和生效范围。"""
    la = w.lat1 - (np.arange(w.h, dtype=np.float32) + .5) / w.k; lo = w.lon0 + (np.arange(w.w, dtype=np.float32) + .5) / w.k; f = lambda t: gblur(np.repeat(np.interp(la, *zip(*t)).astype(np.float32)[:, None], 3, 1), .35 * w.k)[:, :1]
    e = np.clip((lo - 111.0) / 2.4, 0, 1); e = (e * e * (3 - 2 * e))[None]; g = np.clip((la - 23.6) / 1.5, 0, 1)[:, None]; e = e * (1 - g) + g; return f(SX) * e, f(SY) * e, w.zone(ZONE, .7)
def pick(a, w, sx, sy):  # 双线性取样 a(x - s)
    y, x = np.mgrid[0:w.h, 0:w.w].astype(np.float32); x = np.clip(x - sx * w.k, 0, w.w - 1.01); y = np.clip(y + sy * w.k, 0, w.h - 1.01); i, j = y.astype(np.int32), x.astype(np.int32); v, u = y - i, x - j
    if a.ndim == 3: u, v = u[..., None], v[..., None]
    return ((a[i, j] * (1 - u) + a[i, j + 1] * u) * (1 - v) + (a[i + 1, j] * (1 - u) + a[i + 1, j + 1] * u) * v).astype(np.float32)
def coast(h0, river):
    w = EAST; sx, sy, z = shift(w); lake = small(h0 <= 0, 4000); src = np.where(lake, 3, h0); c = pick(src, w, sx, sy); L0 = (h0 > 0) | lake; near = np.clip(gblur(L0.astype(np.float32), 5) * 2, 0, 1); near = near * near * (3 - 2 * near)
    on = (z > .5) & ~L0; land = on & (c > 0); out = h0.copy(); out[land] = (c * (1 - near) + np.minimum(c, 6 + c * .06) * near)[land]; sea = ~L0 & ~land; out[sea] = np.minimum(-1, (h0 * (1 - z) + np.minimum(c, -2) * z))[sea]
    a = [p for p in river if p[0] < 120.72]; b = [(x + 1.7, y) for x, y in river if x > 120.12]; ya, yb = a[-1][1], b[0][1]; j = [(120.72 + (b[0][0] - 120.72) * q, ya + (yb - ya) * q + .085 * math.sin(q * 9.4) * math.sin(q * 3.1416) ** .5) for q in np.linspace(.04, .96, 24)]; d, t = w.dist(a[-80:] + j + b[:70]); d2, _ = w.dist(a[-90:]); keep = (h0 <= 0) & ~lake & (d2 * 111 < 7) & on; out[keep] = np.minimum(h0[keep], -2); out[(d * 111 < 1.7) & (out > 0)] = -4; hole = small(out <= 0, 30) & ~lake & (z > .3); return np.where(hole, 2, out)
def rift(h0, line):
    """大裂谷：沿黄河晋陕峡谷的真实谷底加深，并把两侧原有沟壑一起切深。"""
    w = RIFT; d, t = w.dist(line); d = np.maximum(0, d * 111 + w.noise(21, .7, 4) * 5); f = np.clip(1 - d / 26, 0, 1); f = f * f * (3 - 2 * f); core = np.exp(-(d / 5.5) ** 2); e = np.clip(np.minimum(t, 1 - t) * 6, 0, 1); e = e * e * (3 - 2 * e); top = h0.copy()
    for ax in (0, 1):
        for s in (1, 2, 3): top = np.maximum(top, np.maximum(np.roll(top, s, ax), np.roll(top, -s, ax)))
    return np.maximum(h0 - (np.clip(gblur(top, 3) - h0, 0, 500) * 1.15 * f + 210 * core) * e, 90)
def path(H, w, pts, soft=22):
    """相邻控制点之间沿谷底寻路。"""
    out = []
    def snap(p):
        x, y = (int(v) for v in w.px(p)); s = 3; y0, x0 = max(0, y - s), max(0, x - s); c = H[y0:y + s + 1, x0:x + s + 1]; j = np.unravel_index(np.argmin(np.where(c > 0, c, 9e3)), c.shape); return y0 + j[0], x0 + j[1]
    P = [snap(p) for p in pts]
    for (ya, xa), (yb, xb) in zip(P, P[1:]):
        g = max(8, int(max(abs(ya - yb), abs(xa - xb)) * .28)); y0, y1, x0, x1 = max(0, min(ya, yb) - g), min(w.h, max(ya, yb) + g + 1), max(0, min(xa, xb) - g), min(w.w, max(xa, xb) + g + 1); h = H[y0:y1, x0:x1].astype(np.float32); lo = h.copy()
        for ax in (0, 1):
            for s in (1, 2, 3, 4): lo = np.minimum(lo, np.minimum(np.roll(lo, s, ax), np.roll(lo, -s, ax)))
        nz = Win(0, h.shape[1] / 60, 0, h.shape[0] / 60, 60).noise(int(ya * 7 + xa) % 9973, .55, 4, .7)[:h.shape[0], :h.shape[1]]; C = np.where((h <= 0) & (h > -40), .3, (1 + np.clip(h - lo, 0, 2000) / soft) * np.clip(1 + nz * 2.6, .25, 3)).tolist(); n, m = h.shape; best = [[1e18] * m for _ in range(n)]; frm = {}; s = (ya - y0, xa - x0); e = (yb - y0, xb - x0); best[s[0]][s[1]] = 0; q = [(0, s)]
        while q:
            c, (y, x) = heapq.heappop(q)
            if (y, x) == e: break
            if c > best[y][x]: continue
            for dy, dx, l in ((0,1,1),(1,0,1),(0,-1,1),(-1,0,1),(1,1,1.414),(1,-1,1.414),(-1,1,1.414),(-1,-1,1.414)):
                a, b = y + dy, x + dx
                if 0 <= a < n and 0 <= b < m:
                    v = c + l * C[a][b]
                    if v < best[a][b]: best[a][b] = v; frm[(a, b)] = (y, x); heapq.heappush(q, (v, (a, b)))
        r = [e]
        while r[-1] != s: r.append(frm[r[-1]])
        out += [(w.lon0 + (x + x0 + .5) / w.k, w.lat1 - (y + y0 + .5) / w.k) for y, x in r[::-1]][1 if out else 0:]
    a = np.array(out)
    for _ in range(2): b = a.copy(); b[1:-1] = (a[:-2] + 2 * a[1:-1] + a[2:]) / 4; a = b
    return [(round(float(x), 4), round(float(y), 4)) for x, y in a[::2]] + ([(round(float(a[-1][0]), 4), round(float(a[-1][1]), 4))] if len(a) % 2 == 0 else [])
def height():
    hi, mh = load(os.path.join(BASE, 'height_hi.bin')); hi = hi.astype(np.float32); s = EAST.of(mh); river = path(hi[s], EAST, [(112.6,30.7),(114.3,30.55),(116.1,29.8),(117.9,31.1),(118.8,32.1),(119.6,32.2),(120.6,31.95),(121.3,31.7),(121.9,31.4)]); hi[s] = coast(hi[s], river); s = RIFT.of(mh); line = path(hi[s], RIFT, [(111.35,39.9),(110.9,38.6),(110.45,37.2),(110.55,36.2)]); json.dump(line, open(os.path.join(W_, 'rift.json'), 'w')); hi[s] = rift(hi[s], line); hi = np.rint(hi); save(hi, 'height_hi.bin', mh)
    lo, ml = load(os.path.join(BASE, 'height_lo.bin')); lo = lo.astype(np.float32); b = hi.reshape(hi.shape[0] // 4, 4, hi.shape[1] // 4, 4); g = b.mean(axis=(1, 3)); l = (b > 0).mean(axis=(1, 3)) >= .5; r, c = round((90 - mh['lat1']) * 15), round((mh['lon0'] + 180) * 15); lo[r:r + g.shape[0], c:c + g.shape[1]] = np.where(l, np.maximum(g, 1), np.minimum(g, -1))
    s = GIB.of(ml); h0 = lo[s]; d, t = GIB.dist([(-7.4,35.95),(-5.6,35.95),(-3.9,36.0)]); km = d * 111; x = np.clip(1 - np.maximum(0, km - 24) / 62, 0, 1); x = x * x * (3 - 2 * x); lo[s] = h0 - x * (760 + 260 * GIB.noise(3, 1.2, 4)); lo[s] = np.where(np.abs(lo[s]) < 1, np.sign(lo[s] - .01), lo[s])
    save(lo, 'height_lo.bin', ml); m = lo[s] > 0; print('漩涡海西口宽度（公里）', {x: round(gap(m[:, int((x + 10) * 15)]) / 15 * 111) for x in (-6.2, -5.9, -5.6, -5.3, -5.0)})
    a, b = EAST.of(mh); m = hi[a, b] > 0
    for la in (33.5, 32.5, 31.2, 29.0): r = np.where(m[int((37 - la) * 60)])[0]; r = r[r < (124.9 - 109) * 60]; print('纬度', la, '东岸经度', round(109 + r.max() / 60, 2))
    for lo_ in (111.0, 112.3, 113.0, 115.0, 116.5): r = np.where(m[:, int((lo_ - 109) * 60)] )[0]; r = r[r < (37 - 20.3) * 60]; print('经度', lo_, '南岸纬度', round(37 - r.max() / 60, 2))
def gap(col):
    c = int((40 - 35.95) * 15); a = c; b = c
    while a > 0 and not col[a]: a -= 1
    while b < len(col) - 1 and not col[b]: b += 1
    return b - a - 1
def fill(img, ok):  # 金字塔补色：只用 ok 处的颜色向外推
    if min(ok.shape) < 3 or ok.all(): return img
    h, w = ok.shape; hh, ww = (h + 1) // 2, (w + 1) // 2; k = np.pad(ok.astype(np.float32), ((0, hh * 2 - h), (0, ww * 2 - w))); c = np.pad(img * ok[..., None], ((0, hh * 2 - h), (0, ww * 2 - w), (0, 0))); kk = k.reshape(hh, 2, ww, 2).sum(axis=(1, 3)); cc = c.reshape(hh, 2, ww, 2, 3).sum(axis=(1, 3)) / np.maximum(kk, 1e-6)[..., None]
    low = fill(cc, kk > 0); up = np.stack([np.asarray(Image.fromarray(low[..., i].astype(np.float32)).resize((ww * 2, hh * 2), Image.BILINEAR))[:h, :w] for i in range(3)], -1); return np.where(ok[..., None], img, up)
def recolor(im, m, h0, h1, w, shift_):
    """海面变化处补色：优先用同一偏移取来的真实颜色，其余由附近颜色外推。"""
    k = im.width / (m['lon1'] - m['lon0']); q = Win(w.lon0, w.lon1, w.lat0, w.lat1, k); q.w, q.h = int(q.w), int(q.h); x0, y0 = round((w.lon0 - m['lon0']) * k), round((m['lat1'] - w.lat1) * k); C = np.asarray(im.crop((x0, y0, x0 + q.w, y0 + q.h)), np.float32); R = lambda a: np.asarray(Image.fromarray(a.astype(np.uint8) * 255).resize((q.w, q.h), Image.BILINEAR), np.float32) / 255
    a, b = R(h0 > 0), R(h1 > 0); r = 2 if k > 40 else 1; ero = np.asarray(Image.fromarray(((a > .98) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(2 * r + 1))) > 0; sea = np.asarray(Image.fromarray(((a < .02) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(2 * r + 1))) > 0
    sx, sy, z = shift_(q) if shift_ else (0, 0, np.zeros((q.h, q.w), np.float32)); c2 = pick(C, q, sx, sy) if shift_ else C; a2 = pick(a, q, sx, sy) if shift_ else a
    chg = np.asarray(Image.fromarray(((np.abs(a - b) > .2) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * r + 1)).filter(ImageFilter.GaussianBlur(r * .6)), np.float32) / 255
    L = fill(C, ero); L = np.where(ero[..., None], C, np.stack([gblur(L[..., i], 3) for i in range(3)], -1)); u = np.clip((np.asarray(Image.fromarray((a2 * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6)), np.float32) / 255 - .5) * 2.4, 0, 1)[..., None]; L = L * (1 - u) + c2 * u
    S = np.where(sea[..., None], C, np.stack([gblur(fill(C, sea)[..., i], 2) for i in range(3)], -1)); N = S * (1 - b[..., None]) + L * b[..., None]; out = C * (1 - chg[..., None]) + N * chg[..., None]; im.paste(Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)), (x0, y0))
def color():
    h0, mh = load(os.path.join(BASE, 'height_hi.bin')); h1, _ = load(os.path.join(OUT, 'height_hi.bin')); g = dict(lon0=-180, lon1=180, lat0=-90, lat1=90); a = EAST.of(mh); e0, e1 = h0[a], h1[a]; del h0, h1
    im = Image.open(os.path.join(BASE, 'color_hi.webp')).convert('RGB'); recolor(im, mh, e0, e1, EAST, shift); im.save(os.path.join(OUT, 'color_hi.webp'), quality=90, method=4)
    im = Image.open(os.path.join(BASE, 'color_lo.webp')).convert('RGB'); recolor(im, g, e0, e1, EAST, shift); l0, ml = load(os.path.join(BASE, 'height_lo.bin')); l1, _ = load(os.path.join(OUT, 'height_lo.bin')); s = GIB.of(ml); recolor(im, g, l0[s], l1[s], GIB, None); im.save(os.path.join(OUT, 'color_lo.webp'), quality=88, method=4); print('颜色完成', [os.path.getsize(os.path.join(OUT, f)) // 1024 for f in ('color_hi.webp', 'color_lo.webp')], 'KB')
def rivers():
    sys.path.insert(0, W_); import layout as L
    hi, mh = load(os.path.join(OUT, 'height_hi.bin')); lo, ml = load(os.path.join(OUT, 'height_lo.bin')); wh, wl = Win(mh['lon0'], mh['lon1'], mh['lat0'], mh['lat1'], 60), Win(-180, 180, -90, 90, 15); out = []
    for n, (pts, width, sure) in L.RIVERS.items():
        ins = all(66.3 < x < 135.7 and -1.7 < y < 53.7 for x, y in pts); f = lambda q: path(hi if ins else lo, wh if ins else wl, q)
        if n == 'huanghe': i, j = pts.index((111.35, 39.9)), pts.index((110.55, 36.2)); p = f(pts[:i + 1]) + [tuple(q) for q in json.load(open(os.path.join(W_, 'rift.json')))] + f(pts[j:])  # 峡谷段直接用大裂谷的谷底线
        else: p = f(pts)
        out.append(dict(id=n, width=width, inBook=sure, pts=p)); print(n, len(p), end='; ')
    json.dump(out, open(os.path.join(W_, 'rivers.json'), 'w'), separators=(',', ':'))
def borders():
    """省界：相邻两省共用的每条边沿真实山脊或河道寻路，写成 borders.json，由 layout.py 展开成行省多边形。"""
    sys.path.insert(0, W_); import layout as L
    lo, _ = load(os.path.join(OUT, 'height_lo.bin')); k = 15; big = Win(-180, 180, -90, 90, k); riv = Image.new('L', (big.w, big.h)); g = ImageDraw.Draw(riv)
    for r in json.load(open(os.path.join(W_, 'rivers.json'))): g.line([big.px(p) for p in r['pts']], fill=255, width=2)
    riv = np.asarray(riv) > 0; done = {tuple(sorted((tuple(e[0]), tuple(e[-1])))): [tuple(p) for p in e] for e in json.load(open(os.path.join(W_, 'borders.json')))} if 'keep' in sys.argv else {}; use = {tuple(sorted((a, b))) for poly in [*L.PROVINCES.values(), *L.STATES.values()] for a, b in zip(poly, poly[1:] + poly[:1])}; done = {q: v for q, v in done.items() if q in use}  # borders keep：只重算改过端点的边
    for poly in [*L.PROVINCES.values(), *L.STATES.values()]:
        for a, b in zip(poly, poly[1:] + poly[:1]):
            key = tuple(sorted((a, b)))
            if key in done: continue
            (xa, ya), (xb, yb) = key; ln = math.hypot((xa - xb) * math.cos(math.radians((ya + yb) / 2)), ya - yb); pad = .7 + .2 * max(abs(xa - xb), abs(ya - yb)); w = Win(math.floor(min(xa, xb) - pad), math.ceil(max(xa, xb) + pad), max(-88, math.floor(min(ya, yb) - pad)), min(88, math.ceil(max(ya, yb) + pad)), k); h = lo[w.of(dict(lat1=90, lon0=-180))].astype(np.float32)
            if h.shape != (w.h, w.w) or (h > 0).mean() < .12: done[key] = [key[0], key[1]]; continue
            t = h - gblur(h, 7); s = np.sqrt(gblur(t * t, 9)); C = np.clip(np.exp(-t / (45 + .8 * s)), .22, 3.2) * np.clip(1 + w.noise(int(abs(xa * 31 + yb * 17)) % 997, 1.1, 3) * .9, .4, 2); C = np.where(riv[w.of(dict(lat1=90, lon0=-180))], .26, np.where(h > 0, C, .9)); C = (C * (1 + (w.dist([key[0], key[1]])[0] / (.4 + .13 * ln)) ** 2)).tolist()  # 离原定直线越远越贵，保住行省面积
            c0 = lambda p: (min(w.h - 1, max(0, int((w.lat1 - p[1]) * k))), min(w.w - 1, max(0, int((p[0] - w.lon0) * k)))); S, E = c0(key[0]), c0(key[1]); best = {S: 0}; frm = {}; q = [(0, S)]
            while q:
                c, u = heapq.heappop(q)
                if u == E: break
                if c > best[u]: continue
                for dy, dx, l in ((0,1,1),(1,0,1),(0,-1,1),(-1,0,1),(1,1,1.414),(1,-1,1.414),(-1,1,1.414),(-1,-1,1.414)):
                    v = (u[0] + dy, u[1] + dx)
                    if 0 <= v[0] < w.h and 0 <= v[1] < w.w:
                        n = c + l * C[v[0]][v[1]]
                        if n < best.get(v, 1e18): best[v] = n; frm[v] = u; heapq.heappush(q, (n, v))
            r = [E]
            while r[-1] != S: r.append(frm[r[-1]])
            p = np.array([key[0]] + [(w.lon0 + (x + .5) / k, w.lat1 - (y + .5) / k) for y, x in r[::-1][1:-1]] + [key[1]])
            for _ in range(3): o = p.copy(); o[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4; p = o
            done[key] = [key[0]] + [(round(float(x), 3), round(float(y), 3)) for x, y in p[2:-1:2]] + [key[1]]
    json.dump([v for v in done.values()], open(os.path.join(W_, 'borders.json'), 'w'), separators=(',', ':')); print('省界', len(done), '段', sum(len(v) for v in done.values()), '点')
if __name__ == '__main__': {'height': height, 'color': color, 'rivers': rivers, 'borders': borders}[sys.argv[1]]()
