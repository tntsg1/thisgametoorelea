import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
Q = {}  # 编号 → (名称, 依据, 画法[, 小图画法])
def put(i, name, why, f, small=None): Q[i] = (name, why, f, small)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__)); MODS = [m for m in ('state', 'realm', 'firm', 'corps', 'clan', 'shelter') if os.path.exists(os.path.join(HERE, m + '.py'))]
def path(f, tol):
    kit.TOL = tol; q = trace(f() if callable(f) else f); return q, ''.join('M' + 'L'.join(f'{x:.2f} {y:.2f}'.replace('.00', '') for x, y in p) + 'Z' for p in q)
def draw(q, px, fg='#f2efe8', bg='#0e0f10'):
    k = 4 if px > 100 else 16; im = np.zeros((px * k, px * k), bool)
    for p in q: m = Image.new('1', (px * k, px * k)); ImageDraw.Draw(m).polygon([(x / 24 * px * k, y / 24 * px * k) for x, y in p], fill=1); im ^= np.array(m)
    a = Image.fromarray((im * 255).astype(np.uint8)).resize((px, px), Image.BOX); o = Image.new('RGB', (px, px), bg); o.paste(Image.new('RGB', (px, px), fg), (0, 0), a); return o
def one(m, want):
    """一类一个进程"""
    __import__(m).add(put); o = {}
    for i, (name, why, f, small) in Q.items():
        if want and i not in want: continue
        q, d = path(f, .013); o[i] = {'name': name, 'why': why, 'd': d}
        if small is not None: o[i]['s'] = path(small, .012)[1]
        if len(d) > 9000: print('偏大', i, len(d))
    return list(Q), o
def back(d): return [[tuple(map(float, v.split())) for v in p.rstrip('Z').split('L')] for p in d.split('M')[1:]]
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    a = sys.argv[1:]; sheet = a.pop(a.index('--sheet') + 1) if '--sheet' in a else None; mods = a.pop(a.index('--mod') + 1).split(',') if '--mod' in a else MODS; want = [v for v in a if not v.startswith('--')]; out = os.path.join(ROOT, 'data', 'emblems.json'); J = json.load(open(out, encoding='utf8')) if os.path.exists(out) else {}; new = {}
    with ProcessPoolExecutor(min(4, len(mods))) as ex:
        for ids, o in ex.map(one, mods, [want] * len(mods)): new.update(o)
    J.update(new); open(out, 'w', encoding='utf8', newline='\n').write(json.dumps(J, ensure_ascii=False, indent=0) + '\n'); print(len(new), '个新画，共', len(J), '个，文件', os.path.getsize(out) // 1024, 'KB')
    if sheet:
        n = 7; W, H = 270, 290; im = Image.new('RGB', (n * W, -(-len(new) // n) * H), '#0e0f10'); dr = ImageDraw.Draw(im); ft = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 17)
        for k, (i, e) in enumerate(new.items()): x, y = k % n * W, k // n * H; q = back(e['d']); z = back(e.get('s', e['d'])); im.paste(draw(q, 200), (x + 12, y + 14)); im.paste(draw(z, 32), (x + 222, y + 90)); im.paste(draw(z, 20), (x + 228, y + 140)); dr.text((x + 12, y + 228), e['name'], font=ft, fill='#98958d')
        im.save(sheet)
