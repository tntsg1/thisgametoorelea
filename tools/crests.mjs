// 势力徽章：把画好的 SVG 收进 data/crests.json。换图时改 SVG，再跑一遍：node tools/crests.mjs <放 SVG 的文件夹>
// 每个 SVG 是 24×24 画布、一条 path、evenodd、currentColor。文件名对应的势力编号写在下面；“_小”是小图，给 32 像素以下用。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const ID = { 联盟: 'union', '404号避难所': 'v404', 风暴兵团: 'l_storm', 燃烧兵团: 'l_burn', 骷髅兵团: 'l_skull', 死亡兵团: 'l_death', 近卫兵团: 'l_guard', 第一兵团: 'l_first', 白熊骑士团: 'l_bear' }, dir = process.argv[2]; if (!dir) throw Error('用法：node tools/crests.mjs <放 SVG 的文件夹>');
const read = f => { const s = readFileSync(`${dir}/${f}.svg`, 'utf8'), d = [...s.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)]; if (d.length !== 1 || !/viewBox="0 0 24 24"/.test(s) || !/fill-rule="evenodd"/.test(s)) throw Error(`${f}.svg 要是 24×24 画布、一条 path、evenodd`); if (!/^[MLHVCSQTAZmlhvcsqtaz\d\s.,-]+$/.test(d[0][1])) throw Error(`${f}.svg 路径里有别的字符`); return d[0][1].trim(); };
const out = Object.fromEntries(Object.entries(ID).map(([f, id]) => [id, [read(f), ...(existsSync(`${dir}/${f}_小.svg`) ? [read(f + '_小')] : [])]]));
writeFileSync('data/crests.json', '{\n' + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n'); console.log(Object.entries(out).map(([k, v]) => `${k} ${v.map(x => x.length).join('+')}`).join('，'));
