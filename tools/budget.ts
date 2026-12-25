// 一处场地每一级区块有多少三角形、生成要多久：
//   npx esbuild tools/budget.ts --bundle --platform=node --format=esm --loader:.glsl=text --outfile=assets_src/budget.mjs && node assets_src/budget.mjs --site=xiongshi --at=-500,-1500 [--ch=630]
import { SIZE, chunk } from '../src/scenes/city/chunk.ts';
const arg = (n: string) => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3), ch = +(arg('ch') ?? 630), [X, Z] = (arg('at') ?? '0,0').split(',').map(Number), site = arg('site') ?? 'qingquan';
for (let lv = 1; lv < 8; lv++) { const s = SIZE[lv], t0 = performance.now(), r = chunk({ site, lv, i: Math.floor(X / s), j: Math.floor(Z / s), ch }), k = (n?: number) => ((n ?? 0) / 3000).toFixed(1) + ' 千'; console.log(`第 ${lv} 级（${s} 米）：主 ${k(r.geo?.idx.length)}，叶 ${k(r.leaf?.idx.length)}，方块 ${r.cutBox?.reduce((a, b) => a + b[1], 0) ?? 0}，每平方公里 ${(((r.geo?.idx.length ?? 0) + (r.leaf?.idx.length ?? 0)) / 3e6 / (s / 1000) ** 2).toFixed(2)} 百万，${(performance.now() - t0).toFixed(0)} 毫秒`); }
