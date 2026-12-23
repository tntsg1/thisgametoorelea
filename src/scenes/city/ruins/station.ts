// 三号生态园车站（293、297）。站口、风亭由 north/eco.ts 画；这里只补站名、公交站台和一段塌进站厅的路面，让人认得出是哪一站。
// 原文写到的：东区的地铁站，抄近路要穿过废弃剧院（297）；站里有地下通道连到巨蛋的地下一层（293）。站牌和站前的样子是推测。
import { rng } from '../../../shared/noise.ts';
import { sign } from '../home/jushi_kit.ts';
import { jig, lampPost, sandbags, Site, T, type Pen } from '../north/kit.ts';
import { C as MC, mx } from '../pal.ts';
import { CON, old, wrecks } from './bits.ts';

const BLUE = mx(MC.vaultBlue, MC.graphite, .15, .95), E90 = Math.PI / 2;
export function station(S: Site, held: boolean) {
  // 站名：正对街的一块长牌，架在两根柱子上；旁边立着高的地铁标志柱
  S.put(-104, .6, 0, 14, 0, p => { const m = p.f(); m.mat('metal', 'rust', T.steel, old(1)); for (const s of [-8.6, 8.6]) m.box(s, -.4, 0, .22, 4.9, .22); sign(p, '三号生态园车站', { y: 4.4, t: 0, h: 1.7, c: BLUE, ink: T.white, step: 2.3, pad: .8 }); }); S.put(-88, 6, .15, 5, 0, (p: Pen) => { const m = p.f(); m.mat('plain', 'concrete_worn', CON, old(2)); m.box(0, -.4, 0, 1.1, .5, .8); m.mat('metal', 'concrete', BLUE, old(3)); m.box(0, .5, 0, .8, 7.4, .3); m.mat('plain', 'plaster', T.white, old(4)); for (const f of [-1, 1]) { const t = f * .34; m.bar([-.5, 5.4, t], [-.5, 6.7, t], .16, .05); m.bar([-.5, 6.7, t], [0, 5.9, t], .16, .05); m.bar([0, 5.9, t], [.5, 6.7, t], .16, .05); m.bar([.5, 6.7, t], [.5, 5.4, t], .16, .05); } if (p.lod > 0) sign(p, '地铁', { y: 1, t: .3, h: 3.4 / 2, c: BLUE, ink: T.white, board: false, down: true }); });
  // 公交站台和自行车棚的骨架
  S.put(-108, 11, 0, 7, 1, p => { const m = p.f(), r = rng(3); m.mat('metal', 'rust', T.steel, old(5)); for (let i = 0; i < 4; i++) { m.bar([-5 + i * 3.3, -.3, 0], [-5 + i * 3.3, 2.7, 0], .1); m.bar([-5 + i * 3.3, 2.7, -.2], [-5 + i * 3.3, 2.9, 1.7], .08); } m.mat('plain', 'corrugated', mx(T.tin, BLUE, .4), old(6)); m.box(-1.7, 2.75, .7, 3.6, 2.82, 1.1, { bottom: true }); m.mat('plain', 'bark', T.old, old(7)); m.box(0, .42, .3, 4.6, .5, .24, { bottom: true }); m.mat('plain', 'plaster', jig(T.white, .8 + r() * .1), old(8)); m.box(4.6, .7, .1, 1.1, 2.4, .06, { bottom: true }); }); wrecks(S, [[-92, -18, .2], [-86, 3, 1.4], [-119, 9, .1]], 293, .9); S.put(-122, -14, E90, 3, 1, p => lampPost(p, 7, false)); if (held) S.put(-92, -7, -E90, 4, 1, p => sandbags(p, [[-3, 0], [0, 1.1], [3, 0]], 4, 6)); }
