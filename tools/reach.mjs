// 重写 src/scenes/city/reach.json（越界清单，见 src/scenes/city/reach.ts）。改过地点里的东西以后跑一次：node tools/reach.mjs。只重算几处：node tools/reach.mjs yjcoast,haiya2
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
mkdirSync('dist', { recursive: true });
await build({ stdin: { contents: `import { SITES } from './src/scenes/city/sites/index.ts'; import { town } from './src/scenes/city/town.ts'; import { measure } from './src/scenes/city/reach.ts'; import old from './src/scenes/city/reach.json';
  const only = process.argv[2]?.split(','), out = {}; for (const d of SITES) { if (only && !only.includes(d.id)) { if (old[d.id]) out[d.id] = old[d.id]; continue; } const q = {}; for (const p of town(d.id).s.places) { const r = measure(p); if (r.length) q[p.id] = r; p.free?.(); } if (Object.keys(q).length) out[d.id] = q; } export default out;`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', loader: { '.glsl': 'text' }, external: ['node:*'], outfile: 'dist/_reach.mjs', logLevel: 'error' });
const { default: out } = await import(new URL('../dist/_reach.mjs', import.meta.url)); rmSync('dist/_reach.mjs');
writeFileSync('src/scenes/city/reach.json', '{\n' + Object.entries(out).map(([s, q]) => `${JSON.stringify(s)}: {\n${Object.entries(q).map(([k, r]) => ` ${JSON.stringify(k)}: ${JSON.stringify(r)}`).join(',\n')}\n}`).join(',\n') + '\n}\n');
for (const [s, q] of Object.entries(out)) console.log(s, Object.entries(q).map(([k, r]) => `${k} ${r.reduce((n, [, a, b]) => n + b - a + 1, 0)}格`).join('，'));
