import assert from 'node:assert/strict';
import test from 'node:test';
import { EMBLEM } from '../../src/shared/emblem.ts';
import { PARTS, type P3, type Pen } from '../../src/shared/parts.ts';
import { LOOK, MAT, SIGNAL, lin } from '../../src/shared/style.ts';
import meta from '../../data/meta.json' with { type: 'json' };

const lum = (h: string) => { const c = lin(h); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
test('每个构件坐标有效，面朝外，三角形数在预算内', () => {
  for (const [k, part] of Object.entries(PARTS)) {
    let n = 0, vol = 0; const ok = (...v: number[]) => assert.ok(v.every(Number.isFinite), k), face = (p: P3[]) => { p.forEach(q => ok(...q)); n += p.length - 2; for (let i = 1; i + 1 < p.length; i++) { const [a, b, c] = [p[0], p[i], p[i + 1]]; vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } };
    const pen: Pen = { skin: (_s, t) => { if (t) ok(...t); }, box: (x, y, z, w, h, d) => { ok(x, y, z, w, h, d); assert.ok(w > 0 && h > 0 && d > 0, k); n += 12; }, tube: (a, b, r, s = r, m = 8) => { ok(...a, ...b, r, s); n += m * 4; }, face };
    part.draw(pen); assert.ok(n > 10 && n < 6000, `${k} ${n}`); if (k !== 'holo' && k !== 'dish') assert.ok(vol > -1e-6, `${k} 有面朝内 ${vol}`);
  }
});
test('每个势力都有外观，徽记存在', () => { for (const f of Object.keys((meta as any).factions)) { assert.ok(LOOK[f], f); assert.ok(EMBLEM[LOOK[f].mark], f); assert.ok(MAT[LOOK[f].body] && SIGNAL[LOOK[f].light], f); } });
test('界面文字对比度达标', async () => { const { UI } = await import('../../src/shared/style.ts'); for (const c of [UI.text, UI.dim, UI.holo, UI.amber]) assert.ok(contrast(c, '#0b1a2a') >= 4.5, c); });
