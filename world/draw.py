"""画平面草图：python world/draw.py <输出目录>。经 run_limited.py 启动。"""
import sys, os, math, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import layout as L
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
S = int(sys.argv[2]) if len(sys.argv) > 2 else 20  # 每度像素；调试时可用 10
W, H = 360 * S, 180 * S
rng = np.random.default_rng(1074)
X = lambda lon: (lon + 180) * S
Y = lambda lat: (90 - lat) * S
def smooth(pts, n=10, closed=False):
    P = np.array(pts, float); N = len(P); out = []
    for i in range(N if closed else N - 1):
        g = lambda k: P[(i + k) % N] if closed else P[min(max(i + k, 0), N - 1)]
        a, b, c, d = g(-1), g(0), g(1), g(2)
        for t in np.linspace(0, 1, n, endpoint=False): out.append(b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))))
    if not closed: out.append(P[-1])
    return [(X(x), Y(y)) for x, y in out]
def fbm(first, octs, gain=.5, ridged=False):
    out = np.zeros((H, W), np.float32); amp = 1; tot = 0
    for o in range(octs):
        nx = int(first * 2 ** o); ny = nx // 2 + 1; g = rng.random((ny, nx), np.float32) * 2 - 1; g = np.concatenate([g, g[:, :4]], 1)
        im = Image.fromarray(g).resize((int(W * (nx + 4) / nx), H), Image.BICUBIC).crop((0, 0, W, H)); a = np.asarray(im)
        out += (1 - np.abs(a) * 2 if ridged else a) * amp; tot += amp; amp *= gain
    return out / tot
def blur(im, r): return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
def mask(polys, closed=True):
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for p in polys: d.polygon(smooth(p, 8, True) if closed else [(X(a), Y(b)) for a, b in p], fill=255)
    return im
# ── 真实高程和影像，原样取用，不拉伸
import json, zlib, struct
A = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'earth')
def hgt1(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; m = json.loads(b[8:8 + n]); u = np.frombuffer(zlib.decompress(b[8 + n:]), np.uint8); N = m['w'] * m['h']; d = (u[:N].astype(np.uint16) | u[N:].astype(np.uint16) << 8).view(np.int16).reshape(m['h'], m['w']).astype(np.int32)
    d[:, 0] = np.cumsum(d[:, 0]); return np.cumsum(d, axis=1).astype(np.int16), (m['lon0'], m['lon1'], m['lat0'], m['lat1'])
def bil(a, box, lo, la, wrap):
    h, w = a.shape[:2]; fx = (lo - box[0]) / (box[1] - box[0]) * w - .5; fy = (box[3] - la) / (box[3] - box[2]) * h - .5; x = np.floor(fx).astype(np.int32); y = np.clip(np.floor(fy).astype(np.int32), 0, h - 2); u = (fx - x).astype(np.float32); v = np.clip(fy - y, 0, 1).astype(np.float32); x1 = x + 1
    if wrap: x %= w; x1 %= w
    else: x = np.clip(x, 0, w - 1); x1 = np.clip(x1, 0, w - 1)
    if a.ndim == 3: u = u[..., None]; v = v[..., None]
    return (a[y, x] * (1 - u) + a[y, x1] * u) * (1 - v) + (a[y + 1, x] * (1 - u) + a[y + 1, x1] * u) * v
Hlo, Blo = hgt1(os.path.join(A, 'height_lo.bin')); Hhi, Bhi = hgt1(os.path.join(A, 'height_hi.bin')); Clo = np.asarray(Image.open(os.path.join(A, 'color_lo.webp')).convert('RGB')); Chi = np.asarray(Image.open(os.path.join(A, 'color_hi.webp')).convert('RGB'))
n1 = fbm(48, 7, .56); lat = (90 - (np.arange(H, dtype=np.float32) + .5) / S)[:, None]; lon = ((np.arange(W, dtype=np.float32) + .5) / S - 180)[None]
hgt = np.zeros((H, W), np.float32); img = np.zeros((H, W, 3), np.uint8)
def poly(pts, v=255, n=8): im = Image.new('L', (W, H)); ImageDraw.Draw(im).polygon(smooth(pts, n, True), fill=v); return im
dry = np.asarray(poly([(-15,14),(-14,26),(-6,28),(10,30),(28,30),(38,33),(54,34),(64,30),(58,22),(54,15),(47,6),(42,-3),(37,-17),(29,-29),(20,-33),(14,-24),(13,-14),(14,-6),(11,4),(-4,8)]).filter(ImageFilter.GaussianBlur(2.5 * S)))
C = lambda *c: np.array(c, np.float32); mixc = lambda a, b, t: a * (1 - t) + b * t; V = lambda v: v[..., None]; real = []
LOW = [(87,92,41.6,43.8,-999), (25.5,30,28,30.8,-999), (35.2,35.9,30.4,33.4,-390), (40,40.8,13.3,14.7,-999), (136,140,-32,-26.5,-999), (4,8,32.8,35,-999), (45,56,36,50,-28), (-117.4,-115,32.4,36.8,-999)]  # 吐鲁番、盖塔拉、死海、阿法尔、艾尔湖、杰里德、里海沿岸、死亡谷
def sample(rx, ry):
    h = bil(Hlo, Blo, rx, ry, True).astype(np.float32); c = bil(Clo, Blo, rx, ry, True).astype(np.float32); m = (rx > Bhi[0] + .2) & (rx < Bhi[1] - .2) & (ry > Bhi[2] + .2) & (ry < Bhi[3] - .2)
    if m.any(): h[m] = bil(Hhi, Bhi, rx[m], ry[m], False); c[m] = bil(Chi, Bhi, rx[m], ry[m], False)
    return h, c
for r0 in range(0, H, 200):
    q = slice(r0, min(H, r0 + 200)); la = np.repeat(lat[q], W, 1); lo = np.repeat(lon, la.shape[0], 0); rx, ry = lo, la
    h, c = sample(rx, ry)
    g = c.mean(-1, keepdims=True)
    for x0, x1, y0, y1, z in LOW: h[(lo > x0) & (lo < x1) & (la > y0) & (la < y1) & (h > z) & (h <= 0)] = 1  # 低于海平面的内陆仍是陆地
    hgt[q] = h
    c = c * 1.55 + 6; c = np.where(c > 165, 165 + (c - 165) * .42, c); k = V(dry[q] / 255.) * (1 - .25 * V(np.clip(n1[q] + .3, 0, 1))); green = V(np.clip((c[..., 1] - c[..., 0]) / 30 + .5, 0, 1)); c = mixc(c, C(196, 164, 118) * (.72 + g / 260), k * (.35 + .6 * green)); img[q] = np.clip(c, 0, 255)
isl = 0
yy = np.arange(H, dtype=np.float32); xx = np.arange(W, dtype=np.float32)
for name, lo_, la_, r in L.ISLES:
    rp = max(r / 111.2 * S, 1.8); x0, y0 = int(X(lo_)), int(Y(la_)); sl = (slice(y0 - 40, y0 + 41), slice(x0 - 40, x0 + 41)); dd = np.hypot((xx[sl[1]][None] - X(lo_)) * math.cos(math.radians(la_)), yy[sl[0]][:, None] - Y(la_)) / rp; on = 1 - dd + n1[sl] * (.7 if r > 10 else .1) > 0; hgt[sl] = np.where(on, 60, np.minimum(hgt[sl], np.where(dd < 2.2, -30, hgt[sl]))); img[sl][on] = (58, 86, 44)
land = hgt > 0
COAST = {'lixiangcheng', 'xifan', 'jinjialun', 'mengma_city', 'kaixuan', 'yongye', 'yawente', 'mantou', 'ding1', 'ding10', 'binghaicheng', 'shutiao', 'youtiao', 'xifan_new', 'yinyue_city', 'luotuo', 'lawenka'}; SEA = {'shanhu', 'xin_dianti', 'deathcoast'}
for p in L.P:
    x0, y0 = int(X(p[2])), int(Y(p[3])); v = land[y0, x0]
    if (p[0] in SEA) and p[0] != 'deathcoast' and v: print('应在海里', p[1])
    if p[0] not in SEA and not v: print('掉进海里', p[1], p[2], p[3])
    if p[0] in COAST or p[0] == 'deathcoast':
        for g in range(1, 90):
            w = land[max(0, y0 - g):y0 + g + 1, x0 - g:x0 + g + 1]
            if w.any() and not w.all(): break
        print('海港' if v else '海中', p[1], '到岸线约', round(g / S * 111), '公里')
for r0 in range(0, H, 240):
    q = slice(r0, min(H, r0 + 240)); e = slice(max(0, r0 - 1), min(H, r0 + 241)); h = hgt[q]; gx = np.gradient(h, axis=1) / np.maximum(.25, np.cos(np.radians(lat[q]))); gy = np.gradient(hgt[e], axis=0)[r0 - e.start:][:h.shape[0]]; c = img[q] * V(np.clip(1 + (gx + gy) / 620, .4, 1.7))
    d = np.clip(-h / 4500, 0, 1) ** .45; sea = mixc(C(62, 128, 140), C(13, 36, 62), V(d)); img[q] = np.clip(np.where(V(h > 0), c, sea), 0, 255)
wx, wy = fbm(26, 9, .60), fbm(26, 9, .60); AMP = 7.0 * S
def warp_(a, amp, out):
    for r0 in range(0, H, 300):
        s = slice(r0, min(H, r0 + 300)); u = np.clip(xx[None] + wx[s] * amp, 0, W - 1).astype(np.int32); v = np.clip(yy[s][:, None] + wy[s] * amp, 0, H - 1).astype(np.int32); out[s] = a[v, u]
    return out
# ── 面积核对
del hgt, n1, dry, Hlo, Hhi, Clo, Chi
cosw = np.cos(np.radians(lat[:, 0])) * (111.195 / S) ** 2 / 1e4; prov = {}
lab = Image.new('L', (W, H)); ld = ImageDraw.Draw(lab); names = list(L.PROVINCES); poly = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'layout.json'), encoding='utf8'))['provinces']
for i, n in enumerate(names): ld.polygon([(X(a), Y(b)) for a, b in poly[n]], fill=i + 1)
lab = warp_(np.asarray(lab), AMP * .26, np.zeros((H, W), np.uint8)) * land
for i, n in enumerate(names): print(n, round(float(((lab == i + 1).sum(axis=1) * cosw).sum())), '万平方公里')
base_im = Image.fromarray(img)
F = lambda s, b=False: ImageFont.truetype('C:/Windows/Fonts/' + ('msyhbd.ttc' if b else 'msyh.ttc'), s)
def sheet(name, box, width, scale, ranks, title, big=1.0):
    x0, x1, y1, y0 = box; crop = base_im.crop((int(X(x0)), int(Y(y1)), int(X(x1)), int(Y(y0)))); asp = 1 / math.cos(math.radians((y0 + y1) / 2)) if (y1 - y0) < 60 else 1.12
    height = int(width * (y1 - y0) / (x1 - x0) * asp); im = crop.resize((width, height), Image.LANCZOS); d = ImageDraw.Draw(im, 'RGBA'); px = lambda lo, la: ((lo - x0) / (x1 - x0) * width, (y1 - la) / (y1 - y0) * height); k = width / (x1 - x0)
    fx = lambda p: ((p[0] / S - 180 - x0) * k, (y1 - 90 + p[1] / S) / (y1 - y0) * height)
    # 行省边界
    e = np.asarray(Image.fromarray(lab).crop((int(X(x0)), int(Y(y1)), int(X(x1)), int(Y(y0)))).resize((width, height), Image.NEAREST)); a = np.zeros(e.shape, bool); a[:, 1:] |= (e[:, 1:] != e[:, :-1]) & (e[:, 1:] > 0) & (e[:, :-1] > 0); a[1:] |= (e[1:] != e[:-1]) & (e[1:] > 0) & (e[:-1] > 0)
    im.paste(Image.new('RGB', im.size, (255, 236, 190)), (0, 0), Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1)).point(lambda v: int(v * .75)))
    d = ImageDraw.Draw(im, 'RGBA')
    for pts, w in RIV: d.line([fx((X(a), Y(b))) for a, b in pts], fill=(88, 160, 196, 235), width=max(1, int(w * scale)), joint='curve')
    used = []
    def text(x, y, s, f, fill, anchor='mm', force=False):
        b = d.textbbox((x, y), s, font=f, anchor=anchor); b = (b[0] - 3, b[1] - 1, b[2] + 3, b[3] + 1)
        if not force and (any(b[0] < u[2] and b[2] > u[0] and b[1] < u[3] and b[3] > u[1] for u in used) or b[0] < 0 or b[2] > width or b[3] > height or b[1] < 0): return False
        used.append(b); d.text((x, y), s, font=f, fill=fill, anchor=anchor, stroke_width=3, stroke_fill=(10, 16, 20, 200)); return True
    pts = [p for p in L.P if p[4] in ranks and x0 < p[2] < x1 and y0 < p[3] < y1]
    for p in pts: a, b = px(p[2], p[3]); used.append((a - 5, b - 5, a + 5, b + 5))
    for p in sorted(pts, key=lambda p: p[4]):
        a, b = px(p[2], p[3]); r = {1: 6, 2: 4.5, 3: 3.5}[p[4]]; d.ellipse((a - r, b - r, a + r, b + r), fill=(255, 255, 255, 255) if p[4] == 1 else (255, 214, 130, 255), outline=(20, 20, 20, 255), width=2); f = F(int({1: 25, 2: 20, 3: 17}[p[4]] * big), p[4] == 1); g = r + 6
        for dx, dy, an in ((g, 0, 'lm'), (-g, 0, 'rm'), (0, -g, 'mb'), (0, g, 'mt'), (g, -g - 4, 'lb'), (g, g + 4, 'lt'), (-g, -g - 4, 'rb'), (-g, g + 4, 'rt')):
            if text(a + dx, b + dy, p[1], f, (255, 255, 255, 255) if p[4] < 3 else (232, 226, 208, 255), an): break
        else: print(name, '放不下', p[1])
    for n, lo, la, sz, c in LABELS:
        if x0 < lo < x1 and y0 < la < y1:
            a, b = px(lo, la)
            for oy in (0, 26, -26, 52, -52):
                if text(a, b + oy, n, F(int(sz * big), True), c): break
            else: print(name, '放不下', n)
    d.rectangle((0, height - 44, width, height), fill=(8, 14, 18, 190)); d.text((18, height - 22), title, font=F(21), fill=(230, 236, 232, 255), anchor='lm'); im.save(os.path.join(OUT, name), quality=90); print(name, im.size)
PC, SC, MC = (255, 232, 176, 255), (150, 206, 226, 255), (232, 220, 200, 255)
RIV = [(q_['pts'], q_['width']) for q_ in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rivers.json')))]
LABELS = [('河谷行省', 108.4, 36.6, 30, PC), ('落霞行省', 88, 37.6, 34, PC), ('云间行省', 119.6, 29.0, 26, PC), ('跃马行省', 115.2, 34.2, 24, PC), ('锦川行省', 109.4, 28.6, 24, PC), ('海涯行省', 111.2, 23.7, 22, PC), ('百越行省', 101.6, 17.6, 28, PC), ('婆罗行省', 78, 23.4, 32, PC), ('大荒漠', 12, 22, 40, PC), ('巴托亚行省', 0, 32.6, 22, PC), ('威兰特行省', 1.4, 45.6, 26, PC), ('东帝国', 42, 54.6, 36, PC), ('北帝国', 38, 66, 26, PC), ('彷徨沼泽', 84, 56.6, 32, PC),
 ('卓巴尔山脉', 86.6, 28.4, 22, MC), ('西部工业区遗址', -3, 14, 20, MC), ('北部工业区遗址', 26, 15.4, 20, MC), ('东部工业区遗址', 41.6, 11.6, 20, MC), ('南部工业区遗址', 24, -14, 20, MC), ('天水', 115.9, 30.7, 20, SC), ('永流河', 78.0, 18.3, 18, SC),
 ('西海', -21, 30, 28, SC), ('漩涡海', 18, 35.2, 24, SC), ('西婆罗海', 63, 15, 26, SC), ('婆罗海', 88, 11, 26, SC), ('南部海域', 112.6, 12.8, 26, SC), ('百越海峡', 100.2, 4.0, 18, SC), ('银月湾', 90.4, 20.6, 16, SC), ('新大陆', -98, 42, 34, PC)]
SHEETS = [('draft_world.jpg', (-170, 178, 80, -60), 2600, 1, (1,), '全图：以真实地球为底，少数海岸按小说略作改动。', .82), ('draft_zhongzhou.jpg', (-20, 145, 77, -38), 2600, 1.2, (1, 2), '中洲大陆：以真实地球为底；白点为主要城市，黄点为城镇，细线为行省边界。', .9),
 ('draft_east.jpg', (82, 126, 45, 19), 2600, 2.0, (1, 2, 3), '东部细图：天水走丹江、汉江、长江的真实河道；大裂谷在黄河晋陕峡谷。', 1.0), ('draft_south.jpg', (64, 120, 30, -7), 2600, 2.0, (1, 2, 3), '南部细图：永流河走哥达瓦里河的真实河道；百越海峡是真实的马六甲海峡。', 1.0)]
for a in SHEETS: sheet(*a)
