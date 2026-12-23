import { patches as city } from '../../../src/scenes/city/terrain.ts?real';
import { patches as mine } from '../../../src/scenes/city/sites/xizhou/terrain.ts';
import { overlays as ov } from '../../../src/scenes/city/overlay.ts';
import { now } from './now.ts';
export const patches = [...city, ...mine], overlays = ov.map(o => ({ ...o, id: 'xizhou:city', draw: ((g, v) => { now.ch = v.chapter; o.draw(g, v); }) as typeof o.draw }));
