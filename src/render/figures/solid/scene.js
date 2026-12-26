import { EYE as HIGH } from '../../camera.js';
import { PALE } from '../../skin-cutout.js';
import { BACK } from '../../arenas/stage.js';
import { bonesOf } from '../../body.js';
import { CROSS } from '../../props.js';
import { rigOf } from '../../../data/rigs/index.js';
import { FATALITIES } from '../../../data/fatalities.js';
import { coneOf, readBalls } from './mesh.js';
import { createPuppet, FREE, guardOf, measurePuppet, nailsOf, TWIN } from './puppet.js';
import { createSprings, measureSprings } from './springs.js';
import { createThings, thingsOf } from './things.js';
import {
  cloneSkinned, Color, DirectionalLight, DoubleSide, GLTFLoader, Group, HemisphereLight, Mesh, NoToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial,
  SkinnedMesh, SpotLight, Vector3, WebGLRenderer,
} from '../../../vendor/three.js';

// The two who fight in 3D, on a transparent picture, lit by the lanterns. One unit is a metre, a hundred of the game; the
// two fight on the plane z = 0, and there the camera shows exactly what the game's flat view shows, so hands and feet are where the
// boxes of the game are.
const M = 100;          // units of the game in a metre
const ASTRIDE = 34;     // units each leg goes to its side, of who has a neck between them
const PAPER = 0.05;     // how deep who is pressed flat is, of himself
const FAR = 9, EYE = HIGH / M; // where the camera is: metres from the plane (at the full size; as they get smaller it goes away), and from the floor
const LAMP_Z = 1.1;     // the lantern hangs nearer to us than they are: 35 degrees or so from the side
const LANTERN = 0xd0b8aa, NIGHT = 0x9ba6c1;
// What lights the side that the lantern does not reach: the night from above, and from below the lantern again, sent back by the floor and the wood. Without the second one a shadow on skin is grey.
const SKY = 0.8, BOUNCE = 0.35;
const FILL = 3.88;      // how strong both are: with it Babbo, whose colours have no shade painted in them, is within 3 (Lab) of his painted one
const EDGE = 0.025;     // metres: how wide the edge of a shadow is, so that a beard on a chest does not look cut out with scissors
const MAP = 1024;       // the side of the picture of a shadow
// A lantern lights all round, and what is far from it is darker, but not by the square: the stage is 16 metres long and there are two at most. Both light everybody: there is no
// line in the middle where the light jumps from one to the other. The cone of the light is as open as it can be, and only says where its shadow is looked for: round the two, as
// close as they are.
const FLOOR = { normal: new Vector3(0, 1, 0), constant: 0 }; // all that Three.js reads of a Plane: what is under it is cut away (cast.js, `cut`)
const BURIES = new Set(FATALITIES.filter((row) => row.buries).map((row) => row.performer)); // whose finisher ends with the other one in the floor
const NEARER = 0.5; // who is in front has the nearer half of the depths for himself: nothing else is before him, and what of him is before the rest of him still is
const LAMPS = 2, GLOW = 7.5, OPEN = 1.55; // radians

// How far from the plane a point of the floor is that is seen at `y` metres on it.
const depth = (y) => FAR - FAR / (1 - y / EYE);

// The material of one of them: his own, and two things that the file does not know.
// `clothes`: what he wears (render/dyes.js). Each part of his clothes takes its colour, as light or as dark as the cloth is in that point against what it usually is, `light` (models/): folds,
// wear and roughness stay. Where a part is: the first in the red of the picture of the roughness, which nothing else reads, the others in a picture of their own, which only who has chosen a set
// has. In the same way he is of gold after a Trasfigurazione, where the first part is.
// `flash`: the colour of a fresh hit over all of him, and how much of it there is, in the colours of the screen, as on the painted ones.
const FLASH = 0.4, GILT = 0xffc53a, PALED = 0.26, BEHIND = -0.3; // the doubles: how much of their colour, and metres behind the plane
// For skinOf: `wear(gold)` changes it. `colours`: of the parts, none for who is dressed as he came; `where`: that picture of his.
function clothesOf({ light }, colours = null, where = null) {
  const gold = new Color(GILT).multiplyScalar(1 / light[0]), golden = { value: 0 }, wear = (on) => { golden.value = on ? 1 : 0; };
  const dyes = PARTS.map((k) => (colours?.[k] ? [...new Color(colours[k]), stretchOf(light[k], colours[k])] : [0, 0, 0, 0]));
  return { worn: !!colours, wear, uniforms: { gold: { value: gold }, golden, ...(colours && { dyes: { value: dyes.flat() }, light: { value: light }, where: { value: where } }) } };
}
// Where a cloth gets much lighter than it was, its light and dark come nearer to each other, or its folds would be black; where it gets darker they go farther, or there would be none. The last
// two parts lie over the others and have their folds.
const PARTS = [0, 1, 2, 3, 4], stretchOf = (light, to) => (light ? Math.min(1.5, Math.max(0.5, (light / Math.max(...new Color(to))) ** 0.25)) : 1);
// `wood`: he is carved. The light and the dark of his own colours stay, and the folds; the rings of the trunk go through all of him, as he stood when he was made. Another shader, which no other body has.
const GRAIN = { vertex: 'varying vec3 grain;\nvoid main() {\n  grain = position;', fragment: `
      float own = sqrt(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), ring = fract(length(grain.xz * vec2(0.6, 1.0) + vec2(0.05 * sin(grain.y * 2.3), 0.4 + 0.03 * sin(grain.y * 5.0 + grain.x * 3.0))) * 34.0);
      diffuseColor.rgb = mix(vec3(0.09, 0.035, 0.012), vec3(0.62, 0.33, 0.13), clamp(0.3 + own, 0.0, 1.0)) * mix(0.6, 1.0, smoothstep(0.0, 0.3, ring) * smoothstep(1.0, 0.85, ring)); roughnessFactor = 0.6;` };
function skinOf(material, { worn, uniforms }, flash, wood = false) {
  const m = material.clone(); if (worn) m.defines = { ...m.defines, WORN: '' };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { flash: { value: flash.color }, flashes: flash.on });
    shader.fragmentShader = `uniform vec3 gold, flash;\nuniform float golden, flashes;\n#ifdef WORN\n  uniform vec4 dyes[5]; uniform vec3 light; uniform sampler2D where;\n#endif\n${shader.fragmentShader.replace('#include <roughnessmap_fragment>', `$&
      #ifdef USE_ROUGHNESSMAP
        float bright = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
        #ifdef WORN
          vec3 more = texture2D(where, vMapUv).rgb, shade = max(bright, 0.001) / light; float first = texelRoughness.r, over = mix(mix(shade.x, shade.y, more.r), shade.z, more.g);
          #define DYE(i, how, much) diffuseColor.rgb = mix(diffuseColor.rgb, dyes[i].rgb * pow(how, dyes[i].a), (much) * sign(dyes[i].a));
          DYE(0, shade.x, first) DYE(1, shade.y, more.r) DYE(2, shade.z, more.g) DYE(3, over, more.b * first) DYE(4, over, more.b * (1.0 - first))
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, gold * bright, texelRoughness.r * golden);
      #endif${wood ? GRAIN.fragment : ''}`).replace('#include <colorspace_fragment>', '$&\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, flash, flashes);')}`;
    if (wood) { shader.vertexShader = shader.vertexShader.replace('void main() {', GRAIN.vertex); shader.fragmentShader = `varying vec3 grain;\n${shader.fragmentShader}`; }
  };
  if (wood) m.customProgramCacheKey = () => 'wood';
  return m;
}
// That picture, from its file, read as his other ones are. (The file that Three.js is in here has no Texture of its own to give: this one is the same as his colours.)
export async function whereIn(file, model) {
  let own = null; model.traverse((o) => { own ??= o.material?.map; });
  const t = new own.constructor(await createImageBitmap(new Blob([file], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  Object.assign(t, { flipY: false, wrapS: own.wrapS, wrapT: own.wrapT, anisotropy: 4, needsUpdate: true }); return t;
}

// The floor, which only shows the shadows. A shadow takes away the light of one lantern and no more: it is as dark as that lantern's part of the light that
// comes to that point, so the long one of a lantern far away is faint and is lost under the next lantern. (The material of Three.js makes every shadow as dark
// as the only one.) `lamps`: where the lanterns are, in metres.
function floor(lamps) {
  const m = new ShadowMaterial({ opacity: 0.5 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = { value: lamps };
    shader.vertexShader = shader.vertexShader.replace('void main() {', `varying vec3 onFloor;\n$&\n  onFloor = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace('getShadowMask()', '(1.0 - shade())').replace('void main() {', `uniform vec3 lamps[${LAMPS}];
varying vec3 onFloor;
float shade() {
  float dark = 0.0, all = 0.0, light; vec3 way; SpotLightShadow s;
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++) {
    way = lamps[ i ] - onFloor; light = way.y / dot(way, way); s = spotLightShadows[ i ]; // by the distance, and by how flat it falls on the floor
    all += light; dark += light * (1.0 - getShadow(spotShadowMap[ i ], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, vSpotLightCoord[ i ]));
  }
  #pragma unroll_loop_end
  return dark / all;
}
$&`);
  };
  return m;
}

// What the puppet and the springs read from the mesh of a model, and the lanterns (mesh.js, readBalls): once for each model, however many fight with it. Asked when
// the model has come, it is not read in the first frame of a fight. They read a copy that stands as a fighter does: the model is left as it came. The
// points of the mesh are let go, what was read from them is kept. `look`: what is his own (models/).
const read = new WeakMap();
export function readModel(model, look) {
  if (!read.has(model)) {
    readBalls(model); const copy = cloneSkinned(model), body = measurePuppet(copy, look);
    read.set(model, { body, springs: measureSprings(createPuppet(copy, look, undefined, body).root, look) });
  }
  return read.get(model);
}
// The file of a model. `got(bytes, all)`: how much of it is here; `all` is 0 if the server does not say, or has packed it: then it says how large the packed file is. `how`: what fetch() is told.
export async function loadFile(url, got = () => {}, how = {}) {
  const answer = await fetch(url, how); if (!answer.ok) throw new Error(`${answer.status} for ${url}`);
  const all = answer.headers.get('content-encoding') ? 0 : Number(answer.headers.get('content-length')) || 0, parts = [], reader = answer.body.getReader(); let bytes = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got(bytes += value.length, all); }
  return new Blob(parts).arrayBuffer();
}
export const modelIn = async (file) => (await new GLTFLoader().parseAsync(file, '')).scene;
export const loadModel = async (url, got) => modelIn(await loadFile(url, got));
// A model that nobody is made of any more: what it takes on the graphics chip and in memory.
export function dropModel(model, where = null) {
  if (where) { where.dispose(); where.image.close?.(); }
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose(); for (const t of Object.values(o.material)) if (t?.isTexture) { t.dispose(); t.image?.close?.(); }
    o.material.dispose();
  });
}

// A puppet and what hangs from it, as `one` of the cast stands, `ticks` after the last time.
function stands({ puppet, springs }, one, ticks) {
  const { f, char, pose, size, wins, spins, beside = 0 } = one, segs = bonesOf(char, pose, 1, Math.max(0, f.y - (f.on ?? 0)) / size), way = pose.flip ? -f.facing : f.facing, over = -(f.turn ?? 0) * f.facing, { pressed } = f, half = ((100 * size) / M) * (pressed?.[1] ?? 1), { scale } = puppet.root;
  puppet.root.position.set(f.x / M + half * Math.sin(over), f.y / M + half * (1 - Math.cos(over)), beside / M); puppet.root.rotation.z = over; scale.setScalar(size / M / puppet.size);
  puppet.pose(segs, pose, way, { cut: !FREE.has(f.action), spins, held: wins ? null : guardOf(f.action), nailed: nailsOf(f.action), apart: f.astride ? ASTRIDE : 0, ticks });
  for (let n = 0; n < ticks; n++) springs.tick((f.on ?? 0) / M);
  if (pressed) { scale.set(scale.x * pressed[0], scale.y * pressed[1], scale.z * PAPER); puppet.root.updateMatrixWorld(true); } // after the springs, which hang from him as he is
  return { segs, way };
}

export function createScene(canvas) {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.info.autoReset = false; gl.localClippingEnabled = true;
  const scene = new Scene(), camera = new PerspectiveCamera(), spots = Array.from({ length: LAMPS }, () => new SpotLight(LANTERN, GLOW, 0, OPEN, 0.1, 1)), rim = new DirectionalLight(NIGHT, 0.9);
  rim.position.set(0.6, 0.9, -1);
  for (const { shadow } of spots) { shadow.mapSize.set(MAP, MAP); shadow.camera.near = 0.3; shadow.camera.far = 14; shadow.bias = -0.0006; shadow.normalBias = 0.02; }
  let shades = true, lit = 1; // whether there are shadows, and how many lanterns
  const wallAt = (far) => depth((HIGH * far) / M), front = depth(-1), hang = spots.map(() => new Vector3()), usual = wallAt(BACK), ground = new Mesh(new PlaneGeometry(22, front - usual), floor(hang)); // from the wall to us
  ground.rotation.x = -Math.PI / 2; ground.position.z = (front + usual) / 2; ground.receiveShadow = true; let back = usual; // where the wall of this place stands
  scene.add(new HemisphereLight(new Color(NIGHT).multiplyScalar(SKY), new Color(LANTERN).multiplyScalar(BOUNCE), FILL), rim, ...spots.flatMap((s) => [s, s.target]), ground);
  let cast = [], triangles = 0, bytes = 0, fresh = false; // `fresh`: the chip has not been given all that those on the stage may show (rehearse)
  canvas.addEventListener('webglcontextrestored', () => { fresh = true; });
  // One of them, made of his model, which is left as it was. `look`: what is his own (models/). `colours`, `where`: see clothesOf. `wood`: carved. `buried`: he may end in the floor.
  function actor({ model, look, char, colours, where, wood }, buried) {
    const m = cloneSkinned(model), own = [], flash = { color: new Color(), on: { value: 0 } }, clothes = clothesOf(look, colours, where), skins = [], parts = new Map(); // `own`: what goes away with him; mesh and pictures are of the model. `parts`: his meshes by their names in the file
    m.traverse((o) => {
      if (!o.isMesh) return;
      parts.set(o.geometry.userData.part ?? o.name, o); skins.push(o.material = skinOf(o.material, clothes, flash, wood)); own.push(o.material);
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; // its limits are those of the rest pose
      o.material.shadowSide = DoubleSide; // a coat is open under him: with one side only, light goes in from the top and out from there
      for (const t of Object.values(o.material)) if (t?.isTexture) t.anisotropy = 4;
      if (o.skeleton) own.push(o.skeleton);
    });
    const { idle, onCross } = rigOf(char).poses, { body, springs: measured } = readModel(model, look), puppet = createPuppet(m, look, idle.turn.arms, body), springs = createSprings(puppet, measured);
    const tall = char.stats.h / 200, { near, far } = onCross ? puppet.spread(bonesOf(char, onCross, 1), onCross, CROSS.beam / tall) : { near: 0, far: 0 }; // who has no such pose is never put on the cross
    const range = (to) => { if (me.front) gl.getContext().depthRange(0, to); }, layered = (o) => o.traverse((x) => { if (x.isMesh) { x.onBeforeRender = () => range(NEARER); x.onAfterRender = () => range(1); } });
    layered(m); scene.add(puppet.root); const things = createThings(scene, puppet, (thing) => { layered(thing); readBalls(thing); }), copies = []; things.make(thingsOf(char));
    // One more of him, `x` metres from him: the same mesh on the same bones, without shadows, and never in gold. They are all made of the same thing, `paled`.
    const plain = clothesOf(look, colours, where), pale = { color: new Color(PALE).convertLinearToSRGB(), on: { value: PALED } }, paled = new Map(); // by mesh of his
    const paler = (o) => { if (!paled.has(o)) { paled.set(o, skinOf(o.material, plain, pale)); own.push(paled.get(o)); } return paled.get(o); };
    const copy = () => {
      const all = new Group(); all.visible = false;
      m.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const c = new SkinnedMesh(o.geometry, paler(o)); c.bindMode = 'detached'; c.bind(o.skeleton, o.bindMatrix); // the bones say where it is on the stage, and from there its own place moves it
        c.matrixAutoUpdate = false; c.matrix.copy(o.bindMatrix); c.frustumCulled = false; all.add(c);
      });
      scene.add(all); return all;
    };
    if (Object.values(char.moves).some((move) => move.doubles)) copies.push(copy()); // he can call them: the first is made with him, the others when they are first needed
    // Him again, in the middle of something else (`other` of castDoubles): bones of its own, made with him if a move of his calls it.
    const another = () => {
      const body2 = cloneSkinned(model), all = createPuppet(body2, look, idle.turn.arms, body), hangs = createSprings(all, measured); all.root.visible = false;
      const his = []; m.traverse((o) => { if (o.isMesh) his.push(o); }); let i = 0;
      body2.traverse((o) => { if (!o.isMesh) return; o.material = paler(his[i++]); o.frustumCulled = false; if (o.skeleton) own.push(o.skeleton); });
      scene.add(all.root); return { puppet: all, springs: hangs };
    };
    const other = Object.values(char.moves).some((move) => move.helper?.pose) ? another() : null;
    const me = {
      puppet, springs, things, copies, other, buried, away: false, cut: false, front: false,
      clip(on) { for (const s of skins) s.clippingPlanes = on ? [FLOOR] : null; }, // another shader of his: rehearse() has the chip make it
      double(those, ticks) {
        const again = those.find((d) => d.other), all = those.filter((d) => !d.other), x = puppet.root.position.x;
        if (other) { const { root } = other.puppet; if (again && !root.visible) other.springs.reset(); root.visible = !!again; if (again && ticks > 0) { stands(other, again, ticks); root.position.z = -BEHIND; } } // he strikes: he is nearer to us
        while (copies.length < all.length) copies.push(copy());
        copies.forEach((c, i) => { c.visible = i < all.length; if (c.visible) c.position.set(all[i].f.x / M - x, 0, BEHIND); });
      },
      reach: { near: near * tall, far: far * tall },
      // What goes with the pose: the colour of a hit, and what he holds or has over his head. Who is gone has none of it, and is not there.
      dress(one, segs, way) {
        if (one.cut !== this.cut) { this.cut = one.cut; this.clip(one.cut); }
        this.front = !!one.f.front; this.away = one.gone; if (this.away) { things.hide(); return; }
        const bare = one.bare && way < 0 ? TWIN(one.bare) : one.bare; for (const [name, mesh] of parts) mesh.visible = name !== bare; clothes.wear(one.gold); flash.on.value = one.flash ? FLASH : 0; if (one.flash) flash.color.set(one.flash).convertLinearToSRGB(); // the numbers of the screen, as they are
        things.put(one, segs, way, one.size / M);
      },
      leave() { scene.remove(puppet.root, ...copies, ...(other ? [other.puppet.root] : [])); things.leave(); for (const x of own) x.dispose(); },
    };
    return me;
  }
  // What is on the stage: all the triangles, and what the models take, mesh and pictures, once each.
  function weigh(who) {
    const models = who.map((x) => x.model), pictures = new Set(who.map((x) => x.where).filter(Boolean)); triangles = bytes = 0;
    for (const model of new Set(models)) {
      model.traverse((o) => {
        if (!o.isMesh) return;
        triangles += (models.filter((x) => x === model).length * o.geometry.index.count) / 3; for (const a of [o.geometry.index, ...Object.values(o.geometry.attributes)]) bytes += (a.isInterleavedBufferAttribute ? a.data : a).array.byteLength;
        for (const t of Object.values(o.material)) if (t?.isTexture) pictures.add(t);
      });
    }
    for (const { image } of pictures) bytes += (image.width * image.height * 4 * 4) / 3;
  }

  const { near, far } = Object.assign(camera, { near: 1, far: 30 });
  let wide = 0, high = 0;
  // A picture that nobody sees, with all that a match may show of those on the stage beside their bodies as they stand: a tool, a halo, a double, and the body
  // cut at the floor of who may be buried. The chip is given their shaders and their mesh here, when they come on the stage behind a page, and not in the tick
  // that first needs one. Then the picture that is seen is made over it.
  // Before it, a picture of the lights alone. Three.js names a shader of the shadows by the lights of the picture before the one it is made in, and looks at
  // that name again when a thing follows a body in the shadows: one made here by other lights would be made once more at the first blow with a tool.
  // The shader for the shadow of what has no bones is of Three.js too, and it stays when they go. The floor gives a shadow here so that it is made with the first
  // two, whatever they hold: later matches add nothing to the chip.
  function rehearse() {
    const those = scene.children.filter((o) => !o.isLight), was = those.map((o) => o.visible), under = cast.filter((a) => a.buried);
    const all = [...(shades ? [ground] : []), ...cast.flatMap(({ things, copies, other }) => [...Object.values(things.made), ...copies, ...(other ? [other.puppet.root] : [])]), ...under.map((a) => a.puppet.root)];
    const anywhere = (on) => { for (const o of all) o.traverse((x) => { if (x.isMesh && !x.isSkinnedMesh) x.frustumCulled = !on; }); }; // also where the camera does not look
    for (const o of those) o.visible = false; gl.render(scene, camera);
    for (const o of all) o.visible = true; for (const a of under) a.clip(true); ground.castShadow = true;
    anywhere(true); gl.render(scene, camera); anywhere(false); ground.castShadow = false;
    those.forEach((o, i) => { o.visible = was[i]; }); for (const a of under) a.clip(a.cut);
  }
  // A lantern looks where they are, and its shadow takes in all of them, and what they hold (mesh.js).
  function aim(spot, lamp, shown) {
    spot.position.set(lamp.x / M, lamp.y / M, LAMP_Z);
    const here = cast.slice(0, shown), bodies = here.map(({ puppet }) => puppet.root), held = here.flatMap(({ things: { made } }) => Object.values(made)).filter((t) => t.visible);
    for (const t of held) t.updateMatrixWorld();
    const axis = spot.target.position, open = Math.min(OPEN, coneOf(spot.position, [...bodies, ...held], axis));
    const nearer = Math.min(...bodies.map((b) => new Vector3(0, 1, 0).applyQuaternion(b.quaternion).add(b.position).distanceTo(spot.position)));
    spot.shadow.focus = open / OPEN;
    spot.shadow.radius = EDGE / 2 / ((2 * Math.tan(open) * nearer) / MAP); // in points of that picture, at the nearer of the two
    axis.add(spot.position);
  }
  return {
    get cast() { return cast; },
    get triangles() { return triangles; },
    // Who is on the stage: for each { model, look, char, colours, where, wood }, see actor().
    stand(who) { for (const a of cast) a.leave(); cast = who.map((one, i) => actor(one, who.some(({ char }, j) => j !== i && BURIES.has(char.id)))); weigh(who); fresh = true; },
    // Number `i` in the pose of the cast (cast.js), `ticks` after the last one.
    act(i, one, ticks = 1) {
      if (ticks < 1) return;
      const { segs, way } = stands(cast[i], one, ticks); cast[i].dress(one, segs, way);
    },
    // The doubles of those on the stage (castDoubles), after they have taken their poses.
    double(all, ticks = 1) { cast.forEach((a, i) => a.double(all.filter(({ of }) => of === i), ticks)); },
    // the pictures, the mesh, the shadow and the surface it draws on, four samples a pixel: counted, not measured
    get memory() { return bytes + (shades ? lit * MAP * MAP * 4 : 0) + wide * high * (4 + 4 * 8); },
    // Off: the light goes through him, his own shadow is neither made nor read; the page puts the flat one of the game under him.
    set shadow(on) { shades = ground.visible = on; fresh = true; if (!on) for (const { shadow } of spots) { shadow.map?.dispose(); shadow.map = null; } }, // other shaders, for all
    get calls() { return gl.info.render.calls; },
    // The light of a place (render/arenas/): the colour of its lamps and of its night, and how much of the lamps its floor sends back. Of none: the stable's.
    light({ lamp, night, back: wall = BACK } = { lamp: { color: LANTERN }, night: { sky: NIGHT, bounce: BOUNCE } }) {
      for (const s of spots) s.color.set(lamp.color);
      rim.color.set(night.sky); back = wallAt(wall); // the ground that takes the shadows ends there
      for (const sky of scene.children) if (sky.isHemisphereLight) { sky.color.set(night.sky).multiplyScalar(SKY); sky.groundColor.set(lamp.color).multiplyScalar(night.bounce); }
    },
    resize(w, h, dpr) { gl.setPixelRatio(dpr); gl.setSize(w, h, false); wide = w * dpr; high = h * dpr; },
    // `view`: the flat view of this part of the screen, `w` x `h` its size, `lamps`: the lanterns, `middle`: what it looks at, in units of the game;
    // `shown`: how many of the two
    draw({ view, w, h, lamps, middle, shown }) {
      const l = -view.offX / view.scale / M, r = l + w / view.scale / M, top = (view.floor + view.offY / view.scale) / M, bottom = top - h / view.scale / M;
      const away = 1 / (view.zoom ?? 1), distance = FAR * away, x = (l + r) / 2, k = near / distance;
      camera.position.set(x, EYE, distance); camera.projectionMatrix.makePerspective((l - x) * k, (r - x) * k, (top - EYE) * k, (bottom - EYE) * k, near, far);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      if (lamps.length !== lit) { lit = lamps.length; fresh = true; } // other shaders, for all
      spots.forEach((s, i) => { s.visible = i < lit; s.castShadow = s.visible && shades; if (s.visible) { aim(s, lamps[i], shown); hang[i].copy(s.position); } });
      ground.position.x = middle / M;
      ground.scale.y = away * ((front - back) / (front - usual)); ground.position.z = ((front + back) / 2) * away; // seen from farther, the same strip of the screen is deeper
      cast.forEach(({ puppet, things, away }, i) => { puppet.root.visible = i < shown && !away; if (i >= shown) things.hide(); });
      if (fresh) { fresh = false; rehearse(); }
      gl.info.reset(); gl.render(scene, camera);
    },
    M,
  };
}
