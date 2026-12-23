# 把固定不变的材质贴图预先压缩成显卡格式，写进 assets/bake/（不进仓库，缺少时页面自动改用未压缩的读取方式）。
#   python tools/bake.py            只处理有改动的
#   python tools/bake.py --force    全部重做
# 颜色和高度用 BC7（模式 6），法线、遮蔽、粗糙度用 BC5：两个通道互不相关，合在一起用 BC7 误差会大三倍。
# 每个文件依次存放各级缩小图，没有文件头。
import hashlib, json, math, os, re, sys
from multiprocessing.pool import ThreadPool  # 用线程不用进程：有些 numpy 版本一载入就预留 2 GB，多开几个进程会撑满内存
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = os.path.join(ROOT, 'assets', 'tex'); OUT = os.path.join(ROOT, 'assets', 'bake')
names = lambda f, k: re.findall(r"'([a-z_]+)'", re.search(k + r"\s*=\s*\[(.*?)\]", open(os.path.join(ROOT, f), encoding='utf8').read(), re.S).group(1))
GROUND = names('src/engine/ground.glsl.ts', 'export const MATS'); CITY = names('src/scenes/city/styles.ts', 'export const LAYERS'); CUT = ('leaf_a', 'leaf_b', 'foliage')
W4 = np.array([0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64], np.float32) / 64

def blocks(a):
    h, w, c = a.shape
    if h < 4 or w < 4: a = np.pad(a, ((0, max(0, 4 - h)), (0, max(0, 4 - w)), (0, 0)), 'edge'); h, w = a.shape[:2]
    return a.reshape(h // 4, 4, w // 4, 4, c).swapaxes(1, 2).reshape(-1, 16, c)

def bc7(a):
    out = []; B = blocks(a)
    for s in range(0, len(B), 8192): out.append(bc7_part(B[s:s + 8192].astype(np.float32)))
    return b''.join(out)
def bc7_part(x):
    n = len(x); I = np.arange(n); mu = x.mean(1); d = x - mu[:, None]; C = np.einsum('bij,bik->bjk', d, d); v = C[I, np.argmax(np.einsum('bii->bi', C), 1)] + 1e-3
    for _ in range(8): v = np.einsum('bij,bj->bi', C, v); v /= np.abs(v).max(1, keepdims=True) + 1e-9
    v /= np.linalg.norm(v, axis=1, keepdims=True) + 1e-9; t = np.einsum('bij,bj->bi', d, v); e0 = mu + v * t.min(1)[:, None]; e1 = mu + v * t.max(1)[:, None]
    best = np.full(n, 1e18, np.float32); Q = np.zeros((n, 2, 4), np.int64); P = np.zeros((n, 2), np.int64); IX = np.zeros((n, 16), np.int64)
    # 端点取整与索引分配交替做，再用最小二乘修正端点，保留误差最小的一次
    for it in range(4):
        fit = None; fe = np.full(n, 1e18, np.float32)
        for p0 in (0, 1):
            for p1 in (0, 1):
                a0 = np.clip(np.round((e0 - p0) / 2), 0, 127); a1 = np.clip(np.round((e1 - p1) / 2), 0, 127); q0 = a0 * 2 + p0; D = a1 * 2 + p1 - q0
                k = np.einsum('bij,bj->bi', x - q0[:, None], D) / np.maximum((D * D).sum(1), 1e-6)[:, None]; ix = np.clip(np.searchsorted((W4[1:] + W4[:-1]) / 2, k), 0, 15); e = ((q0[:, None] + D[:, None] * W4[ix][:, :, None] - x) ** 2).sum((1, 2))
                m = e < best; best[m] = e[m]; Q[m, 0] = a0[m]; Q[m, 1] = a1[m]; P[m] = (p0, p1); IX[m] = ix[m]; f = e < fe; fe[f] = e[f]; fit = ix if fit is None else np.where(f[:, None], ix, fit)
        w = W4[fit]; a = ((1 - w) ** 2).sum(1); b = (w * (1 - w)).sum(1); c = (w * w).sum(1); det = a * c - b * b; ok = (det > 1e-4)[:, None]; z = np.maximum(det, 1e-6)[:, None]; X0 = np.einsum('bi,bij->bj', 1 - w, x); X1 = np.einsum('bi,bij->bj', w, x)
        e0 = np.where(ok, (c[:, None] * X0 - b[:, None] * X1) / z, e0); e1 = np.where(ok, (a[:, None] * X1 - b[:, None] * X0) / z, e1)
    # 第一个像素的索引最高位规定为 0，否则交换两端
    s = IX[:, 0] > 7; Q[s] = Q[s][:, ::-1]; P[s] = P[s][:, ::-1]; IX[s] = 15 - IX[s]
    U = np.uint64; q = Q.astype(U); lo = np.full(n, 64, U)
    for c in range(4): lo |= q[:, 0, c] << U(7 + 14 * c) | q[:, 1, c] << U(14 + 14 * c)
    lo |= P[:, 0].astype(U) << U(63); hi = P[:, 1].astype(U) | IX[:, 0].astype(U) << U(1)
    for i in range(1, 16): hi |= IX[:, i].astype(U) << U(4 * i)
    return np.stack([lo, hi], 1).astype('<u8').tobytes()
def bc4(x):
    x = x.astype(np.float32); lo = x.min(1); hi = x.max(1); k = np.round((x - lo[:, None]) / np.maximum(hi - lo, 1e-6)[:, None] * 7).astype(np.int64); i = np.where(k == 7, 0, np.where(k == 0, 1, 8 - k)); i[hi == lo] = 0
    U = np.uint64; o = hi.astype(U) | lo.astype(U) << U(8)
    for j in range(16): o |= i[:, j].astype(U) << U(16 + 3 * j)
    return o
def bc5(a): B = blocks(a); return np.stack([bc4(B[:, :, 0]), bc4(B[:, :, 1])], 1).astype('<u8').tobytes()

lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def pyramid(a, color):
    """逐级缩小一半。颜色在线性光下平均，其余通道直接平均。"""
    f = a.astype(np.float32) / 255
    if color: f[:, :, :3] = lin(f[:, :, :3])
    while True:
        o = f.copy()
        if color: o[:, :, :3] = enc(o[:, :, :3])
        yield np.clip(np.round(o * 255), 0, 255).astype(np.uint8)
        if f.shape[0] == 1: return
        f = (f[::2, ::2] + f[1::2, ::2] + f[::2, 1::2] + f[1::2, 1::2]) / 4

def load(n, s, size, mode='RGB'):
    im = Image.open(os.path.join(SRC, f'{n}_{s}.webp')).convert(mode); return np.asarray(im if im.size == (size, size) else im.resize((size, size), Image.LANCZOS))
def sprite(n, size=512, ss=4):
    """枝叶贴片：把单片叶子按固定随机数散布成一簇。与 chunk.ts 的 scenes:tex 同一套随机数，换用哪种读取方式画面都一致。"""
    im = Image.open(os.path.join(SRC, f'{n}_c.webp')).convert('RGBA'); a = np.asarray(im).astype(np.float32) / 255; a = np.dstack([a[:, :, :3] * a[:, :, 3:], a[:, :, 3]]); S = size * ss; out = np.zeros((S, S, 4), np.float32); st = [7 if n == 'foliage' else 11]
    def r(): st[0] = st[0] * 16807 % 2147483647; return st[0] / 2147483647
    def draw(tx, ty, rot, sx, sy, sw, sh, dx, dy, dw, dh, br=1.):
        # 目标像素反推到原图；先把原图缩到相近尺寸，避免缩小时出现锯齿
        x0, y0 = int(sx), int(sy); cut = a[y0:max(y0 + 1, int(round(sy + sh))), x0:max(x0 + 1, int(round(sx + sw)))]; tw, th = max(2, round(dw * ss)), max(2, round(dh * ss)); q = np.dstack([np.asarray(Image.fromarray(cut[:, :, c]).resize((tw, th), Image.LANCZOS)) for c in range(4)]).clip(0, 1)
        co, si = math.cos(rot), math.sin(rot); ox, oy = tx * ss, ty * ss; M = (co, si, -(co * ox + si * oy) - dx * ss, -si, co, si * ox - co * oy - dy * ss)
        g = np.dstack([np.asarray(Image.fromarray(q[:, :, c]).transform((S, S), Image.AFFINE, M, Image.BILINEAR)) for c in range(4)]); g[:, :, :3] = np.minimum(g[:, :, :3] * br, g[:, :, 3:]); out[:] = g + out * (1 - g[:, :, 3:])
    W, H = im.size
    if n == 'foliage':
        w = W / 9.6
        for _ in range(46): c = math.floor(r() * 9); tx = size * (.5 + (r() - .5) * .55); rot = (r() - .5) * .95; h = size * (.5 + r() * .5); draw(tx, size, rot, W * .025 + c * w * 1.03, 0, w, H * .92, -size * .035, -h, size * .07, h)
    else:
        cols, rows = 3, 3 if n == 'leaf_a' else 2; cw, ch = W / cols, H / rows
        tw = []
        for _ in range(15): b = r() * 6.283; q = math.sqrt(r()) * size * .33; tw.append((math.cos(b) * q, math.sin(b) * q))
        for k in range(270): t = tw[k % 15]; g0 = r() * 6.283; e = math.sqrt(r()) * size * .125; X = t[0] + math.cos(g0) * e; Y = t[1] + math.sin(g0) * e; b = math.atan2(Y, X); q = math.hypot(X, Y); w = size * (.082 + r() * .042); rot = b + 1.57 + (r() - .5) * 1.6; cx = math.floor(r() * cols) * cw; cy = math.floor(r() * rows) * ch; draw(size / 2 + math.cos(b) * q, size / 2 + math.sin(b) * q, rot, cx, cy, cw, ch, -w / 2, -w / 2, w, w * ch / cw, .62 + .5 * k / 270)
    p = out.reshape(size, ss, size, ss, 4).mean((1, 3)); al = p[:, :, 3:]; rgb = p[:, :, :3] / np.maximum(al, 1e-4); solid = al[:, :, 0] > .5; avg = rgb[solid].mean(0); rgb[al[:, :, 0] < 40 / 255] = avg
    return np.clip(np.round(np.dstack([rgb, al]) * 255), 0, 255).astype(np.uint8), [round(float(v) ** 2.2, 4) for v in avg]

def job(q):
    kind, n = q; res = {}; put = lambda f, a, color: open(os.path.join(OUT, f), 'wb').write(b''.join((bc7 if color else bc5)(m) for m in pyramid(a, color)))
    if kind == 'ground':
        put(f'g_{n}_c.bin', np.dstack([load(n, 'c', 1024), load(n, 'h', 1024)[:, :, :1]]), True); put(f'g_{n}_n.bin', load(n, 'n', 1024)[:, :, :2], False); put(f'g_{n}_o.bin', load(n, 'o', 1024)[:, :, :2], False)
    elif n in CUT: a, res['avg'] = sprite(n); put(f'c_{n}_c.bin', a, True)
    else: c = load(n, 'c', 512); put(f'c_{n}_c.bin', np.dstack([c, np.full(c.shape[:2], 255, np.uint8)]), True); put(f'c_{n}_n.bin', load(n, 'n', 512)[:, :, :2], False); put(f'c_{n}_o.bin', load(n, 'o', 512)[:, :, :2], False)
    return kind, n, res

def stamp(kind, n):
    h = hashlib.sha1(open(os.path.abspath(__file__), 'rb').read())
    for s in 'cnoh':
        f = os.path.join(SRC, f'{n}_{s}.webp')
        if os.path.exists(f): h.update(open(f, 'rb').read())
    return h.hexdigest()[:12]
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); I = os.path.join(OUT, 'index.json'); old = json.load(open(I, encoding='utf8')) if os.path.exists(I) and '--force' not in sys.argv else {}; idx = {'stamp': {}, 'avg': old.get('avg', {})}; todo = []
    for q in [('ground', n) for n in GROUND] + [('city', n) for n in CITY]:
        k = q[0] + '/' + q[1]; s = stamp(*q); idx['stamp'][k] = s
        if old.get('stamp', {}).get(k) != s: todo.append(q)
    with ThreadPool(6) as p:
        for kind, n, r in p.imap_unordered(job, todo):
            if 'avg' in r: idx['avg'][n] = r['avg']
            print(kind, n, flush=True)
    json.dump(idx, open(I, 'w', encoding='utf8')); print('共', len(todo), '项，', round(sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1e6, 1), 'MB')
