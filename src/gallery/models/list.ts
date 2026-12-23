// 图鉴 id → 模型说明。主线程和 Worker 都从这里取。
import { armor } from './armor.ts';
import { armor2 } from './armor2.ts';
import { armor3 } from './armor3.ts';
import { armor4 } from './armor4.ts';
import { armor5 } from './armor5.ts';
import { armor6 } from './armor6.ts';
import { regalia } from './regalia.ts';
import { biosuit } from './nightmare.ts';
import { aircraft } from './aircraft.ts';
import { drakes } from './drakes.ts';
import { packs } from './packs.ts';
import { gemini } from './gemini.ts';
import { herd } from './herd.ts';
import { lizards } from './lizards.ts';
import { worms } from './worms.ts';
import { stitched } from './stitched.ts';
import { plague } from './plague.ts';
import { plague2 } from './plague2.ts';
import { fliers } from './fliers.ts';
import { deep } from './deep.ts';
import { bugs } from './bugs.ts';
import { shells } from './shells.ts';
import { orcs } from './greens.ts';
import { birds } from './birds.ts';
import { sewer } from './sewer.ts';
import { mortar } from './mortar.ts';
import { rifles } from './rifles.ts';
import { arms } from './arms.ts';
import { rays } from './rays.ts';
import { ships } from './ships.ts';
import { beasts } from './beasts.ts';
import { money } from './money.ts';
import { mutants } from './mutants.ts';
import { orion } from './orion.ts';
import { tianting } from './tianting.ts';
import { pioneer } from './pioneer.ts';
import { fauna } from './fauna.ts';
import type { Model } from './skin.ts';
import { tanks } from './tanks.ts';
import { trains } from './train.ts';
import { weapons } from './weapons.ts';
export const MODELS: Record<string, Model> = {
  ...weapons,
  ...tanks,
  ...aircraft,
  ...trains,
  ...ships,
  pioneer,
  orion,
  ...beasts,
  ...mutants,
  ...fauna,
  ...money,
  ...armor,
  ...armor2,
  ...armor3,
  ...armor4,
  ...armor5,
  ...armor6,
  ...regalia,
  ...biosuit,
  ...drakes,
  ...packs,
  ...herd,
  ...lizards,
  ...worms,
  ...stitched,
  ...plague,
  ...plague2,
  ...fliers,
  ...deep,
  ...bugs,
  ...shells,
};
export const MODELS: Record<string, Model> = { ...weapons, ...tanks, ...aircraft, ...trains, ...ships, pioneer, orion, tianting, gemini, ...beasts, ...mutants, ...fauna, ...money, ...armor, ...armor2, ...armor3, ...armor4, ...armor5, ...armor6, ...regalia, ...biosuit, ...drakes, ...packs, ...herd, ...lizards, ...worms, ...stitched, ...plague, ...plague2 };
export const MODELS: Record<string, Model> = { ...weapons, ...tanks, ...aircraft, ...trains, ...ships, pioneer, ...beasts, ...mutants, ...fauna, ...money, ...armor, ...armor2, ...armor3, ...armor4, ...armor5, ...armor6, ...regalia, ...biosuit, ...drakes, ...packs, ...herd, ...lizards, ...worms, ...stitched, ...plague, ...plague2, ...fliers, ...deep, ...bugs, ...shells, ...orcs, ...birds, ...sewer, ...mortar, ...rifles, ...arms, ...rays };
