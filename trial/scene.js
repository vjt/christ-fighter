import { EYE as HIGH } from '../src/render/camera.js';
import { WALL } from '../src/render/stage.js';
import { createPuppet } from './puppet.js';
import { createSprings } from './springs.js';
import {
  cloneSkinned, Color, DirectionalLight, DoubleSide, GLTFLoader, HemisphereLight, Mesh, NoToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial,
  SpotLight, Vector3, WebGLRenderer,
} from './vendor/three.js';

// The side in 3D: two copies of the model on a transparent picture, lit by the lantern. One unit is a metre, a hundred of the game; the
// two fight on the plane z = 0, and there the camera shows exactly what the game's flat view shows, so hands and feet are where the
// boxes of the game are.
const M = 100;          // units of the game in a metre
const FAR = 9, EYE = HIGH / M; // where the camera is: metres from the plane (at the full size; as they get smaller it goes away), and from the floor
const LAMP_Z = 1.1;     // the lantern hangs nearer to us than they are: 35 degrees or so from the side
const LANTERN = 0xffaa50, NIGHT = 0x8fa6d8, EARTH = 0x3a2f28;
// A lantern lights all round, and what is far from it is darker, but not by the square: the stage is 16 metres long and there are two at most. Both light everybody: there is no
// line in the middle where the light jumps from one to the other. The cone of the light is as open as it can be, and only says where its shadow is looked for: round the two, as
// close as they are, 150 degrees at most.
const LAMPS = 2, GLOW = 7.5, OPEN = 1.55, SHADOW = 1.3, BODY = 1.2; // radians, and metres: how far a body goes from its middle

// How far from the plane a point of the floor is that is seen at `y` metres on it.
const depth = (y) => FAR - FAR / (1 - y / EYE);

// The cloth in his second colour (`skin.alt` in the painted game), for who fights his double. The mask is the red of the picture of the roughness, which nothing else reads:
// there he takes the colour `other`, as light or as dark as the cloth is in that point against its usual colour, `own`. Folds, wear and roughness stay.
function dyed(material, { own, other }) {
  const m = material.clone(), usual = new Color(own), dye = { value: new Color(other).multiplyScalar(1 / Math.max(usual.r, usual.g, usual.b)) };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dye = dye;
    shader.fragmentShader = `uniform vec3 dye;\n${shader.fragmentShader.replace('#include <roughnessmap_fragment>', `$&
      diffuseColor.rgb = mix(diffuseColor.rgb, dye * max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), texelRoughness.r);`)}`;
  };
  return m;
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

// `look`: what is his own (models/). `stands`: the turn of his pose when he stands (rig.poses.idle.turn).
export async function createScene(canvas, file, { look, stands }) {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.info.autoReset = false;
  const { scene: model } = await new GLTFLoader().loadAsync(file);
  const scene = new Scene(), camera = new PerspectiveCamera(), spots = Array.from({ length: LAMPS }, () => new SpotLight(LANTERN, GLOW, 0, OPEN, 0.1, 1)), rim = new DirectionalLight(NIGHT, 0.9);
  rim.position.set(0.6, 0.9, -1);
  for (const { shadow } of spots) { shadow.mapSize.set(1024, 1024); shadow.camera.near = 0.3; shadow.camera.far = 14; shadow.bias = -0.0006; shadow.normalBias = 0.02; }
  let shades = true, lit = 1; // whether there are shadows, and how many lanterns
  const back = depth(WALL / M), front = depth(-1), hang = spots.map(() => new Vector3()), ground = new Mesh(new PlaneGeometry(22, front - back), floor(hang)); // from the wall to us
  ground.rotation.x = -Math.PI / 2; ground.position.z = (front + back) / 2; ground.receiveShadow = true;
  scene.add(new HemisphereLight(NIGHT, EARTH, 2), rim, ...spots.flatMap((s) => [s, s.target]), ground);
  const pictures = new Set();
  const cast = [model, cloneSkinned(model)].map((m, second) => {
    m.traverse((o) => {
      if (!o.isMesh) return;
      if (second) o.material = dyed(o.material, look.dye);
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; // its limits are those of the rest pose
      o.material.shadowSide = DoubleSide; // a coat is open under him: with one side only, light goes in from the top and out from there
      for (const t of Object.values(o.material)) if (t?.isTexture) { t.anisotropy = 4; pictures.add(t); }
    });
    const puppet = createPuppet(m, look, stands), springs = createSprings(puppet);
    scene.add(puppet.root); return { puppet, springs };
  });
  let triangles = 0, bytes = 0;
  model.traverse((o) => { if (o.isMesh) { triangles += o.geometry.index.count / 3; for (const a of [o.geometry.index, ...Object.values(o.geometry.attributes)]) bytes += (a.isInterleavedBufferAttribute ? a.data : a).array.byteLength; } });
  for (const { image } of pictures) bytes += (image.width * image.height * 4 * 4) / 3;

  const { near, far } = Object.assign(camera, { near: 1, far: 30 });
  let wide = 0, high = 0;
  // A lantern looks between the two, and its shadow takes in both.
  function aim(spot, lamp, shown) {
    spot.position.set(lamp.x / M, lamp.y / M, LAMP_Z);
    const ways = cast.slice(0, shown).map(({ puppet }) => puppet.root.position.clone().setY(puppet.root.position.y + 1).sub(spot.position)), axis = spot.target.position.set(0, 0, 0);
    for (const w of ways) axis.addScaledVector(w, 1 / w.length());
    spot.shadow.focus = Math.min(SHADOW, Math.max(...ways.map((w) => w.angleTo(axis) + Math.asin(Math.min(1, BODY / w.length()))))) / OPEN;
    axis.normalize().add(spot.position);
  }
  return {
    cast, triangles,
    // the pictures, the mesh, the shadow and the surface it draws on, four samples a pixel: counted, not measured
    get memory() { return bytes + (shades ? lit * 1024 * 1024 * 4 : 0) + wide * high * (4 + 4 * 8); },
    // Off: the light goes through him, his own shadow is neither made nor read; the page puts the flat one of the game under him.
    set shadow(on) { shades = ground.visible = on; if (!on) for (const { shadow } of spots) { shadow.map?.dispose(); shadow.map = null; } },
    get calls() { return gl.info.render.calls; },
    resize(w, h, dpr) { gl.setPixelRatio(dpr); gl.setSize(w, h, false); wide = w * dpr; high = h * dpr; },
    // `view`: the flat view of this part of the screen, `w` x `h` its size, `lamps`: the lanterns, `middle`: what it looks at, in units of the game;
    // `shown`: how many of the two
    draw({ view, w, h, lamps, middle, shown }) {
      const l = -view.offX / view.scale / M, r = l + w / view.scale / M, top = (view.floor + view.offY / view.scale) / M, bottom = top - h / view.scale / M;
      const away = 1 / (view.zoom ?? 1), distance = FAR * away, x = (l + r) / 2, k = near / distance;
      camera.position.set(x, EYE, distance); camera.projectionMatrix.makePerspective((l - x) * k, (r - x) * k, (top - EYE) * k, (bottom - EYE) * k, near, far);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      lit = lamps.length;
      spots.forEach((s, i) => { s.visible = i < lit; s.castShadow = s.visible && shades; if (s.visible) { aim(s, lamps[i], shown); hang[i].copy(s.position); } });
      ground.position.x = middle / M;
      ground.scale.y = away; ground.position.z = ((front + back) / 2) * away; // seen from farther, the same strip of the screen is deeper
      cast.forEach(({ puppet }, i) => { puppet.root.visible = i < shown; });
      gl.info.reset(); gl.render(scene, camera);
    },
    M,
  };
}
