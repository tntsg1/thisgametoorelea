import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
test('行内注释没有吞掉同一行后面的代码', () => {
  const bad: string[] = [];
  for (const d of ['src/atlas', 'src/ui', 'src/vaults', 'src/gallery', 'src/space']) for (const f of readdirSync(d)) if (f.endsWith('.ts')) readFileSync(`${d}/${f}`, 'utf8').split('\n').forEach((l, i) => { const m = / \/\/ (.*)$/.exec(l); if (m && l.trim().indexOf('//') > 0 && /[;{}]\s*\S|\w\(.*\);/.test(m[1])) bad.push(`${f}:${i + 1}`); });
  assert.deepEqual(bad, []);
});
