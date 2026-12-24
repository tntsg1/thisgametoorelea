// 找重合闪烁的面和悬空的东西，不开浏览器。
//   node tools/zfight.mjs [场地…] [--site=lixiang] [--ch=630] [--lod=3] [--eps=.012] [--area=.05] [--gap=1] [--top=14]
// 重合：两层朝同一边、颜色或样式不同的面，相距不到 eps 米，叠在一起的面积超过 area 平方米。悬空：和别的部件隔着 gap 米以上、又不着地的一组部件（飞机、全息屏本来就该悬着，自己看）。坐标是城市坐标，高度从地面算。
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'zf-')), out = join(dir, 'z.mjs'); try { await build({ entryPoints: ['tools/zfight.ts'], outfile: out, bundle: true, format: 'esm', platform: 'node', loader: { '.glsl': 'text' }, logLevel: 'error' }); process.exitCode = spawnSync(process.execPath, ['--max-old-space-size=6000', out, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1; } finally { rmSync(dir, { recursive: true, force: true }); }
