import { held, TOOLS } from '../../src/render/props.js';
import '../../src/render/tools.js';

// The point of the tool in the hand that is furthest forward, in the units of the bones.
export function tipOfTool(segs, { prop, pose }, scale) {
  const { arm, a } = held(segs, pose), { box: [x, y, w, h] } = TOOLS[prop], cos = Math.cos(a), sin = Math.sin(a);
  const corners = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]; // y down, as it is painted
  return corners.map(([u, v]) => ({ x: arm.x2 + scale * (u * cos + v * sin), y: arm.y2 + scale * (u * sin - v * cos) })).sort((p, q) => q.x - p.x)[0];
}
