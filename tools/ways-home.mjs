// Which way home (HOME in src/render/figures/solid/puppet.js) keeps the skin of all the upper arms that have twist bones under 120 degrees? For when test/unit/twist.test.js says that ours does not, for a new body or a new move. Two minutes for three bodies.
//   node tools/ways-home.mjs [file.glb ...]     without files: all in assets/models but those that have a `home` of their own
// Ways all round, 3 degrees apart, each on every move of every body, cut in every twelfth tick. For each good way, two numbers for each body: how far its skin is wrung, and how far the bone at the shoulder leaps, more than the arm, in one tick. That one turns
// over when an arm comes near the way opposite: so the ways straight down wring least and leap most. First the way with the smallest leap. The test, which cuts in every tick, has the last word; it does not ask for the leap.
import fs from 'node:fs';
import { HOME, twister } from '../src/render/figures/solid/puppet.js';
import { modelOf, MODELS } from '../src/render/figures/solid/models/index.js';
import '../src/render/own/index.js';
import { Quaternion, Vector3 } from '../src/vendor/three.js';
import { inEveryMove } from '../test/helpers/cuts.js';
import { loadBare } from '../test/helpers/model.js';

const deg = 180 / Math.PI, MOST = 120, ROUND = Math.cos(6 / deg), WAYS = 4000, files = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync('assets/models').map((f) => `assets/models/${f}`), arms = [];
for (const file of files) {
  const model = await loadBare(file), who = modelOf(file); model.updateMatrixWorld(true); if (!model.getObjectByName('twistF_1') || (process.argv.length < 3 && MODELS[who].home)) continue;
  const trunk = model.getObjectByName('torso').getWorldQuaternion(new Quaternion()).invert(), { puppet: { bones }, play } = inEveryMove(who, model, 12);
  const his = [...'FB'].map((s) => ({ who, s, arm: bones[`arm${s}_u`].quaternion, rest: bones[`arm${s}_u`].quaternion.clone(), line: bones[`arm${s}_l`].position.clone().normalize(), trunk, ticks: [] }));
  play((where) => { for (const { arm, ticks } of his) ticks.push([arm.clone(), !!where]); }); arms.push(...his); console.log(`${who}: ${his[0].ticks.length} ticks`);
}
// How far each is wrung and leaps, or nothing as soon as one is over.
function tried(way, all = false) {
  const by = {}, first = new Quaternion(), was = new Quaternion();
  for (const his of arms) {
    const { who, s, line, rest, trunk, ticks } = his, part = twister(s, line, rest, trunk, way), most = (by[who] ??= { wrung: 0, leap: 0 });
    for (const [i, [arm, seen]] of ticks.entries()) {
      const { first: now, turn } = part(arm), wrung = (Math.abs(turn) / 2) * deg, leap = i ? (now.angleTo(first) - arm.angleTo(was)) * deg : 0; first.copy(now); was.copy(arm); if (!seen) continue;
      if (wrung >= MOST && !all) { arms.splice(arms.indexOf(his), 1); arms.unshift(his); return null; } // who stops one way is asked first about the next
      most.wrung = Math.max(most.wrung, wrung); most.leap = Math.max(most.leap, leap);
    }
  }
  return by;
}
const say = (way, by) => `(${way.toArray().map((x) => x.toFixed(2)).join(', ')})  ${Object.entries(by).sort().map(([who, { wrung, leap }]) => `${who} ${wrung.toFixed(0)}, ${leap.toFixed(0)}`).join('; ')}`;
console.log(`HOME ${say(HOME, tried(HOME, true))}`);
const good = [];
for (let i = 0; i < WAYS; i++) { const y = 1 - (2 * i + 1) / WAYS, r = Math.sqrt(1 - y * y), t = i * 2.399963, way = new Vector3(r * Math.cos(t), y, r * Math.sin(t)), by = tried(way); if (by) good.push({ way, by, leap: Math.max(...Object.values(by).map((x) => x.leap)) }); }
for (const g of good) g.round = good.filter(({ way }) => way.dot(g.way) > ROUND).length - 1;
console.log(`${good.length} of ${WAYS} are good`); for (const { way, by, round } of good.sort((a, b) => a.leap - b.leap).slice(0, 12)) console.log(`${say(way, by)}; good ones round it ${round}`);
