# 把几张截图拼成一张：python tools/sheet.py 输出.jpg 列数 宽度 图1 图2 …
import sys
from PIL import Image
o, c, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); I = [Image.open(f).convert('RGB') for f in sys.argv[4:]]
h = [int(i.height * w / i.width) for i in I]; H = max(h); r = -(-len(I) // c); m = Image.new('RGB', (w * c, H * r))
for k, i in enumerate(I): m.paste(i.resize((w, h[k]), Image.LANCZOS), (k % c * w, k // c * H))
m.save(o, quality=90)
