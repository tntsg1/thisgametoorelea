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
import { hunch } from './hunch.ts';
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
import { pioneer } from './pioneer.ts';
import { fauna } from './fauna.ts';
import { gemini } from './gemini.ts';
import { orca } from './orca.ts';
import { rayplane } from './rayplane.ts';
import { legionair } from './legionair.ts';
import { goblinair } from './goblinair.ts';
import { rivalair } from './rivalair.ts';
import { yunting } from './yunting.ts';
import { northfleet } from './northfleet.ts';
import { southships } from './southships.ts';
import { attacksub } from './attacksub.ts';
import { airfleet } from './airships.ts';
import { rescue } from './rescue.ts';
import { hammer } from './hammer.ts';
import { tianting } from './tianting.ts';
import { kv1 } from './kv1.ts';
import { police } from './police.ts';
import { orders } from './order.ts';
import { trucks } from './trucks.ts';
import { scouts } from './scouts.ts';
import { armored } from './armored.ts';
import { bikes } from './bikes.ts';
import { heavies } from './heavies.ts';
import { slimes } from './slimetank.ts';
import { walkers } from './bison.ts';
import { guns as biggun } from './biggun.ts';
import { tyrants } from './tyrant.ts';
import { vm } from './vm.ts';
import type { Model } from './skin.ts';
import { packhunt } from './packhunt.ts';
import { rooms } from './rooms.ts';
import { works } from './works.ts';
import { academy } from './academy.ts';
import { limbs } from './limbs.ts';
import { limbs2 } from './limbs2.ts';
import { corpkit } from './corpkit.ts';
import { shield } from './shield.ts';
import { rifles2 } from './rifles2.ts';
import { truth } from './truth.ts';
import { lagrange } from './lagrange.ts';
import { heavylift } from './heavylift.ts';
import { crabs } from './crabtank.ts';
import { conchs } from './conch.ts';
import { cash } from './cash.ts';
import { relics } from './relics.ts';
import { minds } from './minds.ts';
import { robots } from './robots.ts';
import { swarm } from './swarm.ts';
import { crates } from './crates.ts';
import { crawlers } from './crawlers.ts';
import { seagulls } from './seagull.ts';
import { quadrotors } from './quads.ts';
import { pods } from './pods.ts';
import { clones } from './clones.ts';
import { androids } from './kangmao.ts';
import { colony } from './zhiyuan.ts';
import { dolphins } from './dolphin.ts';
import { skypalace } from './tiangong.ts';
import { rampart } from './rampart.ts';
import { dread } from './dread.ts';
import { tokamaks } from './pangu.ts';
import { works2 } from './works2.ts';
import { workshop } from './workshop.ts';
import { diggers } from './digger.ts';
import { academy2 } from './academy2.ts';
import { tanks } from './tanks.ts';
import { trains } from './train.ts';
import { weapons } from './weapons.ts';
// 图鉴 id → 模型说明。主线程和 Worker 都从这里取。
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
  ...hunch,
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
  tianting,
  gemini,
  ...orcs,
  ...birds,
  ...sewer,
  ...mortar,
  ...rifles,
  ...arms,
  ...rays,
  ...hammer,
  ...vm,
  ...kv1,
  ...police,
  ...orders,
  ...tyrants,
  ...trucks,
  ...scouts,
  ...armored,
  ...bikes,
  ...heavies,
  ...slimes,
  ...walkers,
  ...biggun,
  ...orca,
  ...rayplane,
  ...legionair,
  ...goblinair,
  ...rivalair,
  ...yunting,
  ...northfleet,
  ...southships,
  ...attacksub,
  ...airfleet,
  ...rescue,
  ...packhunt,
  ...rooms,
  ...works,
  ...academy,
  ...limbs,
  ...academy2,
  ...works2, ...workshop, ...diggers,
  ...limbs2,
  ...corpkit, ...shield,
  ...rifles2,
  ...truth, ...lagrange,
  ...heavylift,
  ...crabs,
  ...conchs,
  ...cash,
  ...relics,
  ...minds,
  ...robots,
  ...swarm,
  ...crates,
  ...crawlers,
  ...seagulls,
  ...quadrotors,
  ...pods,
  ...clones,
  ...androids,
  ...colony,
  ...dolphins,
  ...skypalace,
  ...rampart,
  ...dread,
  ...tokamaks,
};
