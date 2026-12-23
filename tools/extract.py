"""Extract the original records without running JavaScript or copying the book."""
import base64, gzip, hashlib, json, re, sys
from pathlib import Path
src = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(src).hexdigest() != '734a081ea073e527a7d893a23556653805c52e16f00a39c2c7f826b5f51095e8':
    raise SystemExit("Expected the verified v12 HTML")
data = json.loads(gzip.decompress(base64.b64decode(re.search(rb'<script id="db"[^>]*>(.*?)</script>', src, re.S)[1])))
ids = {p['id'] for p in data['places']}
if len(ids) != 465 or len(data['relations']) != 372:
    raise SystemExit("Unexpected v12 data")
out = Path(__file__).resolve().parents[1] / 'private'
out.mkdir(exist_ok=True)
with (out / 'data.json').open('x', encoding='utf8') as f:
    json.dump(data, f, ensure_ascii=False)
print({k:len(v) for k,v in data.items()})
