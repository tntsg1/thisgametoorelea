import test from 'node:test';
import assert from 'node:assert/strict';
import { JIN } from '../../src/vaults/jc/index.ts';
import { SITE } from '../../src/scenes/city/sites/qidian/plan.ts';
import { SITE as XUE } from '../../src/scenes/city/sites/xueshan/land.ts';
import { anchorAt, site } from '../../src/shared/geo.ts';
import { spot } from '../../src/atlas/places.ts';

test('锦川的五处地下开在自己的地方：别馆和教堂在松果木农庄，研究所和奇部落的巢在锦河市，祭坛在血山', () => {
  for (const s of JIN) { const p = anchorAt(s.anchor, 600) ?? spot(s.anchor, 600); assert.ok(p, s.id); const f = s.at?.key ? site(s.at.key) : p!.site, { lon } = f.toLL(s.at?.x ?? p!.x, s.at?.z ?? p!.z), farm = s.id === 'bieguan' || s.id === 'jiaotang', hill = s.id === 'xueshan'; assert.equal(s.at?.key ?? '', farm ? SITE : hill ? XUE : ''); assert.ok(Math.abs(lon - (farm ? 107.85 : hill ? 108 : 107.6)) < .02, `${s.id} ${lon}`); }
});
