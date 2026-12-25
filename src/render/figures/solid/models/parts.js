// What the files of models/ are made of. One file for each character: what is his own in the 3D, and nothing else (docs/model.md).
//   file      the model
//   light     how light each part of his clothes is as he came, the first three (render/dyes.js): what its colour is made lighter or darker by. tools/art/clothes.py says it
//   shown     degrees he is turned from the camera when he stands
//   waist     degrees his back turns on the hips; past that the hips go with it
//   holds     how the arms are held when no blow says where the hands go: `bent` times what the game bends them, the hands `lower` by so many units
//   home      from the trunk, where his left arm hangs when its turn is counted; no line: HOME in puppet.js
//   chains    what hangs, one line each, in the order in which it is moved:
//     bones   from the root to the tip; in a `ring` they hang one beside the other, and the cloth goes from each to the next but where `cuts` says
//     from    the bone it hangs from;  end  a bone at the tip that only carries something
//     rods    a spring for each bone (the last one goes for the rest of them): see springs.js
//     clear   what it cannot go through: round bars from one joint to another, or a ball where there is no second one. In a `ring` the thighs that lift it, and nothing else (skirt.js)
//     over    the skirt it hangs over, as a cloak: it lies on that one, and does not go through it (drape.js)
//     body    it is part of the trunk, and the arms go round it;  arms  the arms go round it wherever the springs left it
export const row = (name, n) => Array.from({ length: n }, (_, i) => `${name}_${i + 1}`);
export const THIGHS = [['legF_u', 'legF_l'], ['legB_u', 'legB_l']], LEGS = [...THIGHS, ['legF_l', 'footF'], ['legB_l', 'footB']], SKULL = ['head', 'head_top'], TRUNK = ['torso', 'head'], ARMS = [['armF_u', 'armF_l'], ['armB_u', 'armB_l']];
