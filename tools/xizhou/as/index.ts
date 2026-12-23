import type { WorldModule } from '../../../contracts/world.ts';
import { CityStream } from '../../../src/scenes/city/stream.ts';
let city: CityStream | undefined;
const mod: WorldModule = { id: 'scenes', init(w) { city = new CityStream(w); }, update(_w, dt) { city?.update(dt); }, setChapter(ch) { city?.setChapter(ch); }, stats: () => city?.stats() ?? {}, dispose() { city?.dispose(); } };
export default mod;
