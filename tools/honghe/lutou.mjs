// 重写 sites/honghe/lutoudem.ts：鹿头山五处场地的真实高程。node tools/honghe/lutou.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const BOX = { front: [1000, -19000, 5600, -14800, 50], guns: [4120, -15310, 4840, -14590, 40], depot: [3730, -13320, 4570, -12480, 40], foe: [4590, -19510, 5310, -18790, 40], rear: [3350, -21460, 4050, -20760, 50] };
const dir = mkdtempSync(join(tmpdir(), 'lutou-')); let o = '';
for (const [id, [x0, z0, x1, z1, step]] of Object.entries(BOX)) { const f = join(dir, id + '.ts'), r = spawnSync(process.execPath, ['tools/dem.mjs', '--site=ll:110.2427,32.6682', `--box=${x0},${z0},${x1},${z1}`, '--step=' + step, '--out=' + f], { stdio: ['ignore', 'ignore', 'inherit'] }); if (r.status) process.exit(1); o += `  ${id}: relief(${readFileSync(f, 'utf8').match(/relief\((\{.*\})\)/s)[1]}),\n`; }
rmSync(dir, { recursive: true, force: true });
writeFileSync('src/scenes/city/sites/honghe/lutoudem.ts', `// 鹿头山几处场地的真实高程，由 node tools/honghe/lutou.mjs 生成\nimport { relief } from '../../site.ts';\nexport const HILL: Record<string, (x: number, z: number) => number> = {\n${o}};\n`);
