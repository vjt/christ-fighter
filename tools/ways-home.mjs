// Which way home (HOME in src/render/figures/solid/puppet.js) keeps the skin of all the upper arms that have twist bones under 120 degrees? For when test/unit/twist.test.js says that ours does not, for a new body or a new move. Some minutes.
//   node tools/ways-home.mjs [file.glb ...]     without files: all in assets/models
// Ways all round, 3 degrees apart, each on every move of every body, cut in every twelfth tick. First the good one with the most good ones round it; the test, which cuts in every tick, has the last word.
import fs from 'node:fs';
import { HOME, twister } from '../src/render/figures/solid/puppet.js';
import { modelOf } from '../src/render/figures/solid/models/index.js';
import { Quaternion, Vector3 } from '../src/vendor/three.js';
import { inEveryMove } from '../test/helpers/cuts.js';
import { loadBare } from '../test/helpers/model.js';

const deg = 180 / Math.PI, MOST = 120, ROUND = Math.cos(6 / deg), WAYS = 4000, files = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync('assets/models').map((f) => `assets/models/${f}`), arms = [];
for (const file of files) {
  const model = await loadBare(file), who = modelOf(file); model.updateMatrixWorld(true); if (!model.getObjectByName('twistF_1')) continue;
  const trunk = model.getObjectByName('torso').getWorldQuaternion(new Quaternion()).invert(), { puppet: { bones }, play } = inEveryMove(who, model, 12);
  const his = [...'FB'].map((s) => ({ who, s, arm: bones[`arm${s}_u`].quaternion, rest: bones[`arm${s}_u`].quaternion.clone(), line: bones[`arm${s}_l`].position.clone().normalize(), trunk, ticks: [] }));
  play((where) => { for (const { arm, ticks } of his) ticks.push([arm.clone(), !!where]); }); arms.push(...his); console.log(`${who}: ${his[0].ticks.length} ticks`);
}
// The most it is wrung, by who, or nothing as soon as one is over.
function wrung(way, all = false) {
  const most = {};
  for (const { who, s, line, rest, trunk, ticks } of arms) { const part = twister(s, line, rest, trunk, way); for (const [arm, seen] of ticks) { const by = (Math.abs(part(arm).turn) / 2) * deg; if (!seen) continue; if (by >= MOST && !all) return null; most[who] = Math.max(most[who] ?? 0, by); } }
  return most;
}
const say = (way, most) => `(${way.toArray().map((x) => x.toFixed(2)).join(', ')})  ${Object.entries(most).map(([who, by]) => `${who} ${by.toFixed(0)}`).join(', ')}`;
console.log(`HOME ${say(HOME, wrung(HOME, true))}`);
const good = [];
for (let i = 0; i < WAYS; i++) { const y = 1 - (2 * i + 1) / WAYS, r = Math.sqrt(1 - y * y), t = i * 2.399963, way = new Vector3(r * Math.cos(t), y, r * Math.sin(t)), most = wrung(way); if (most) good.push({ way, most }); }
for (const g of good) g.round = good.filter(({ way }) => way.dot(g.way) > ROUND).length - 1;
for (const { way, most, round } of good.sort((a, b) => b.round - a.round).slice(0, 12)) console.log(`${say(way, most)}, good ones round it ${round}`);
