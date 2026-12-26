# The model of Babbo in 3D: what the file must be, and the page that tries it

A test page with the two Babbos side by side, the drawn one and the one in 3D, the same commands for both, and a beard that moves. Beautiful and
realistic; the oldest phone that counts is five or six years old.

## The file

One binary glTF 2.0 (`.glb`), textures inside. `node tools/check-glb.mjs <file> [character]` says what is wrong with it: no
packages, only node. Without the character it goes by how the name of the file begins (`gesu-draft.glb` is Gesù's).

- Metres, y up, the feet on y = 0, **he faces +z**, chest to the camera. About 2.00 m from the soles to the top of the head
  without the hat, 2.14 m with it: that is how high the drawn one goes. The page goes by the height of the hips, so another unit of measure does no harm.
- Rest pose: arms straight, 45 degrees down from the shoulders, palms toward the body; legs straight, feet forward. The legs may be
  apart, up to 25 degrees: hips, knees and ankles are where the shape has them, the numbers below are those of the mannequin.
- One skinned mesh, or two; one material each. At most 20 thousand triangles in all. At most four weights a vertex (`JOINTS_0`,
  no `JOINTS_1`). Normals and tangents, or normals alone.
- Textures: base colour, normal, roughness (metal in the same picture), 1024 at most, WebP, JPEG or PNG. **No light in the base colour**:
  no lantern, no shadow; the page lights him. Colours taken from a painting have its shade in them, and the page would put him in the shade a second time: they are made lighter by one
  number, red, green and blue alike, until he is as light on the page as the painted one (Il Bue, L'Asinello and San Giuseppe 1.67). A point stops where its strongest channel is full, so that no hue moves.
- **The mask of the cloth**, for his other sets of clothes: in the **red** of the picture of the roughness (green roughness, blue metal, as glTF wants), 255 on the first part of his
  clothes, 0 where it is not, in between on the edges. So no `occlusionTexture`, and that picture is saved without loss (PNG, or lossless WebP); 512 is enough. The checker sees that the picture is there and
  how it is saved; what is in it is looked at on the page.
- The other parts of his clothes are in a picture of their own, `assets/clothes/<id>.webp`, which only who wears another set asks for: `tools/art/clothes.py <id>` makes it, by rules that are
  written there for each of them. The colours of each set are in `src/render/dyes.js`. The page dyes in the material (`skinOf` in `scene.js`): the colour of a part, as light or as dark as the cloth is in that
  point against `light` of his data (`models/<id>.js`), how light that part usually is, which the tool prints. Four sets cost one picture of 9 to 30 KB, and no other picture of him.
  That picture lies on the points of the model's own: a new file of the model wants a new one, or the colours are on the wrong pieces, and no unit test sees it. His faces in the menus are made again too (`tools/art/portraits.py`).
- Compression: `KHR_mesh_quantization` is fine. Draco, meshopt and KTX2 are not: each needs a decoder on the phone.
- No animations, no morph targets, no cameras, no lights.

### Bones

Names exactly so. `F` is **his right** side, the one near the camera when he faces right in the game; `B` his left. Where the
joints should be, for the proportions of the game (metres; his right is -x). If the body of the model wants other proportions,
the joints follow the body: the page puts hands and feet where the game says, with the lengths it finds.

| bone | parent | joint at |
|---|---|---|
| `hips` | none | 0, 1.00, 0 |
| `torso` | `hips` | 0, 1.00, 0 |
| `head` | `torso` | 0, 1.70, 0 (the base of the neck) |
| `head_top` | `head` | 0, 2.00, 0 (the top of the skull) |
| `armF_u`, `armB_u` | `torso` | ∓0.34, 1.615, 0 (the shoulder) |
| `armF_l`, `armB_l` | `armF_u`, `armB_u` | ∓0.55, 1.40, 0 (the elbow) |
| `handF`, `handB` | `armF_l`, `armB_l` | ∓0.79, 1.16, 0 (the middle of the fist) |
| `legF_u`, `legB_u` | `hips` | ∓0.20, 1.00, 0 (the hip) |
| `legF_l`, `legB_l` | `legF_u`, `legB_u` | ∓0.30, 0.50, 0 (the knee) |
| `footF`, `footB` | `legF_l`, `legB_l` | ∓0.37, 0.14, 0 (the ankle) |
| `toeF`, `toeB` | `footF`, `footB` | ∓0.37, 0, 0.17 (the ball of the foot, on the floor) |
| `belly` | `torso` | on the spine, at the height of the navel |
| `beard_1`, `_2`, `_3` | `head`, then a chain | from the chin down |
| `hat_1`, `_2`, `_3`, `pompom` | `head`, then a chain | from where the hat bends to the middle of the ball |
| `twistF_1`, `_2`, `twistB_1`, `_2` | `armF_u`, `armB_u`, each | at the shoulder, as the upper arm; all four or none |
| `swingF`, `swingB` | `torso` | at the shoulder, as the upper arm; both or none, and only with the twist bones |
| `hem_1` … `hem_8` | `hips`, each | around the belt, one every 45 degrees; the skirt of the coat hangs from them |

`head_top` only says where a bone ends. `toeF` and `toeB` should have the weights of what is in front of the ball: the page bends the boot there, so that the toes stay flat on the floor while
the heel is up; without weights the boot is stiff, and its tip goes a little into the floor. `handF` and `handB` may have the weights of the
fist, or none. `belly`, beard, hat and hem are moved by springs and not by the poses: for these the weights matter, because
a bone swings around its joint with the middle of what it carries.

**The shoulders.** For the elbow to fold where the pose has it, the page turns an upper arm round its own line, in some moves by more than half a turn. Cloth hides that; a bare
shoulder that takes all of it is wrung like a rag. The first twist bone goes
with the arm but takes none of that turn, the second takes half of it. The skin goes from the first to the second to
the arm itself from the shoulder down to the elbow, and what the trunk shares with the arm it shares with the first one.
How far an arm has turned is counted from the way it hangs, `HOME` in `puppet.js`. A model whose moves ask for another one has its own, `home` in its file.

A bare arm that goes up over the head swings by 150 degrees and more from how it hangs. Skin that is half of the trunk and half of the arm is then drawn in to the joint, and the shoulder
ends in a stump over a hole. `swingF` and `swingB` take half of the swing. Not all of the shared skin goes to them, or the shoulder swells: as much as keeps the volume it had with the arm down
(for L'Asinello 0.27 of what both could give).

### The others

Live 3D for every fighter. The file is the same for all: units, rest pose, limits and the bones of the trunk and of the limbs, as above.
What changes from one to another is what hangs, and that is data: a new `.glb` is a file in `assets/models/`, one in `src/render/figures/solid/models/`, its line in `index.js` there and its name in `READY`: until then he is painted.

`src/render/figures/solid/models/<id>.js` has all that is his own in the 3D, and `parts.js` there says what each field is: how far he is turned when he stands, how much his waist
turns, how he holds his arms, and his **chains**, one line each: bones, what they hang from, a spring for each bone, what they cannot go through. A chain may
be a ring (a skirt), and a ring may be cut: no cloth joins the two bones of a cut. A new ear or a veil is a line there and no code.

**A chain is whole or it is not there.** The checker takes the list from the same file: it refuses a model without one of his bones (a Babbo without a beard is an error) and one with a bone
that is not his. If a lock of hair comes out fused with the head, its bones go away from the model and its line from the list, together.

- **Trunk and limbs, always, with these names:** `hips`, `torso`, `head`, `head_top`, `arm`, `hand`, `leg`, `foot`, `toe`. The hips at 1.00 m, whoever he is: the page scales him by that, and
  the game says how tall he is (`stats.h`).
- **How long a limb must be**, measured on every pose of all six: at least 0.64 m from the shoulder to the middle of the fist, and the ankle must get 0.86 under the hips. Shorter,
  and a blow ends before its hitbox. The checker measures both, against the height of the hips.
- **An elbow, a knee, a wrist or an ankle is in the limb**: the checker looks from the joint whether there is skin all round. The elbows of the first Gesù were before the upper edge of his wide sleeves, outside of him: the
  whole sleeve swung round them, and the arm was a hose on a drum, without an elbow. A wide sleeve hangs from the arm, so the elbow is over its middle: his is where the arm is as long as that of the others of plain build.
- **Where the joints are** otherwise follows the body. For a man of plain build, in the proportions of the game: shoulder ∓0.24, 1.615; elbow ∓0.45, 1.40; fist ∓0.69, 1.16;
  hip ∓0.14, 1.00; knee ∓0.24, 0.51; ankle ∓0.31, 0.15; neck 1.70; top of the skull 2.00.
- **What hangs:** chains, `<what>_1`, `_2` ... from the root to the tip, each the child of the one before. More than one of a kind: `F` his right, `B` his left, `N` the nape, as in
  `hairF_1`. A bone carries only what must swing; what does not swing goes with `head`, `torso` or `hips`. `hem_1` is in front, `hem_2` to `hem_8` go round toward his left, one every 45 degrees.
- **Nothing that shows the state of the match is in the model:** halos, the glow of a power, the tools that come and go in a hand. The page draws them.

| | besides trunk and limbs | not there |
|---|---|---|
| **Gesù** | `hem_1` to `_10` from the rope belt, and `hemL_1` to `_10`, each from the end of its `hem` at the knee (the tunic, down to the ankles). They are not even: 15, 45, 75, 112.5, 157.5, 202.5, 247.5, 285, 315 and 345 degrees from the front toward his left. It is open in front, between `_10` and `_1`, and has a slit on each side, between `_3` and `_4` and between `_7` and `_8`; no cloth joins those. The joints lie on the inside of the cloth. `hairF_1` to `_3`, `hairB_1` to `_3` (the locks at the sides of the face), `hairN_1` to `_3` (the nape), from `head`; `mantle_1` to `_4` from `torso` (the free end of the cloak, behind his left shoulder); `sleeveF_1`, `sleeveB_1` from the forearms | `belly`, `beard`, `hat`, `pompom`: the beard goes with `head`; the halo is drawn. The mask of the cloth is on tunic and trousers, not on the mantle |
| **San Giuseppe** | `hem_1` to `_8` (the leather apron, longer in front), `beard_1`, `_2` | `belly`, `hat`; the tools in his hands |
| **Il Bue** | `belly`; `hem_1` to `_8` (the fur, in four panels of two bones each: front, left, back, right); `earF_1`, `earB_1`; the twist bones, because his shoulders are bare | `hat`, `beard`; horns, ring and the rope at his neck go with `head` or `torso`. The mask is on the whole hide: his double is grey |
| **L'Asinello** | `earF_1`, `_2`, `earB_1`, `_2`; `tail_1` to `_3` from `hips`; the twist bones and those of the swing, because his shoulders are bare | `belly`, `hat`, `beard`; the waistcoat is tight and has the weights of the skin under it, its armholes are cut where the arm begins to move that skin. The mask is on the whole hide: his double is white, and he is the golden ass. Muzzle, eyes, mane, tuft, hooves, waistcoat and trousers keep their colours. He stands on his hooves: `foot` is the ankle, `toe` the front of the hoof on the floor |
| **La Madonna** | no legs, feet or toes. `tail_1` to `tail_20`, each a child of the one before, `tail_1` of `hips` and at the same place; the others straight under it in the rest pose, 0.14 m apart ten times, then 0.126, 0.115, 0.105, 0.096, 0.088, 0.080, 0.071, 0.062, 0.054, and the tip 0.041 under the last joint (the hips stay at 1.00, so the tip is at -1.24): a joint every 0.6 of her width where she is thin, so that a coil asks the same turn of each. The belly looks to +z; the page lays the tail (`serpent.js`), and turns the bones near the floor toward their belly: it measures how far the skin reaches all round each. Its skin belongs to three bones in a row at most. The tail is 0.54 wide at the hips, 0.58 at 0.28 m from there, then 0.44, 0.31, 0.27, 0.21, 0.17, 0.13 and 0.07 every 0.28. `veil_1` to `_3` down her back, a chain from `torso`; the twist bones and those of the swing, because one skin goes from her sleeve over the joint into the bodice. `head` is turned 30 degrees in the rest pose: the mesh was made looking to her left, as she is painted | `belly`, `hem`; the halo is drawn. The mask is on the blue of the bodice and of the scales |
| **Germano** | `hem_1` to `_8` (the tails of the jacket, half way down the thigh): open in front, between `_8` and `_1`, with a slit behind, between `_4` and `_5`; no cloth joins those. `tie_1` to `_3` from `torso`: the tie is a mesh of its own, named `tie`, because a blow of his takes it off his neck | `belly`, `hat`, `beard`, the twist bones; the glasses go with `head`, the umbrella in his hand. The mask has three parts: the jacket, the trousers, the shirt with the tie on it |
| **Mario** | `belly`; `tie_1` to `_3` from `torso`. The clogs are a second mesh with a primitive for each foot, marked in its `extras`: `part`, `clogF` and `clogB`. He throws one, or strikes with it, and that foot is bare until it is back: so there is a whole foot under each. What he has in his hand is that part of the mesh. The twist bones and those of the swing: for the clog his near arm goes all the way round | `hat`, `beard`, any `hem`; the glasses go with `head`, the cardigan is tight and has the weights of the skin under it. The mask has three parts: the cardigan, the trousers, the shirt; the tie is marked over the trousers, because it is as dark as they are |
| **Margherita** | A thick bob to the jaw, one skin with the head: `hairF_1`, `_2`, `hairB_1`, `_2` at the sides of the face, `hairN_1`, `_2` at the nape, all from `head`, short and stiff. The twist bones and those of the swing: she throws over her shoulder. The jacket is closed and ends at the hips in a band, which has the weights of the trousers under it and goes with a thigh that is lifted | `hat`, `beard`, `belly`, any `hem`; her cat is painted, and not in the file. The mask has three parts: the jacket, the trousers, the shoes; the stars of one of her sets are marked on the jacket |
| **Padre Pio** | `beard_1`, `beard_2` from `head`, short and stiff. `hem_1` to `_10` from the rope belt and `hemL_1` to `_10`, each from the end of its `hem` at the knee (the habit, down to the ankles): open between `_1` and `_2`, under the two ends of the rope on his left, with a slit on each side, between `_3` and `_4` and between `_7` and `_8`. `cord_1` to `_3` from `hips`: the two ends of the rope, together. `sleeveF_1`, `sleeveB_1` from the forearms, the mouths of the sleeves. The twist bones and those of the swing | `belly`, `hat`, `hair`, `tie`; the hood lies on his back and is of the trunk alone. The mask has three parts: the habit, the rope with the collar of the shirt, the trousers with the half-gloves; the sandals stay as they are, and the patches are marked on the habit |

The skirt of a tunic and the coils of a tail bend a lot: rings of points close together there (0.03 m) and few on what never bends.

## In the game

For everybody, if both of who fight have a model that is ready (`READY`). `#figures=painted` is the game without any 3D. Who wants to be painted downloads nothing of it: `renderer.js` asks for `figures/solid.js` when a
match may be in 3D, and a test follows the imports.

- **Who draws the bodies** is one of two files with the same functions (`figures/cast.js` says which): `painted.js`, `solid.js`. What is to be seen of each fighter, a flash, a halo, a tool, a parcel, is decided
  in `cast.js`, once for both. A match is all in 3D or all painted, and stays as it began.
- **Three sheets:** the stage behind, the bodies, and in front of them projectiles, blood, bars and buttons.
- **What is not in the file** of the model is made in `solid/things.js`: the halo and the tools, that follow his bones. The parcel is painted.
- **On the cross** (`spread` in `puppet.js`) his hands go where his own arms are stretched to 97%, at the height of the beam, and the beam is as wide as that.
- **The models are waited for:** a screen with a bar before the match, and after a second a button to play it painted, which nobody presses without looking for it: it is not the way on. What comes while somebody fights is read after that match, not in it. No more than those on the stage are kept, 13 MB each on the graphics chip. After the first match the others are
  downloaded one at a time, while nobody fights. Published, a model is in `m/<hash of the file>/`, beside the builds, and `src/data/stored.js` says where: a new build does not make anybody download it again.
- **When there is no 3D:** without WebGL 2, or with a model that does not come, the match is painted and nobody waits. If the phone takes the graphics chip away (`app/context.js`) the game stands still, painted, because the sheet without its chip is white; after three seconds in sight it goes on so.
- **GRAFICA** in the pause and after a match, where there is WebGL 2: ALTA, LEGGERA (one pixel a point and flat shadows), DIPINTA (no 3D, from the next match on, and the button says so; the chip has its memory back). Who has asked his browser to
  save data starts from DIPINTA. After a match in 3D with less than 50 frames a second the result screen names the next one down. To make everybody start from DIPINTA: the last argument of `createOptions` in `main.js`.

## The page

`trial/index.html`, out of the game: nothing in `src` imports it, and only `tools/deploy.sh --trial` publishes it, at
`b/<build>/trial/`; it refuses while the page, or the game, asks for the mannequin or a draft (`babbo-draft.glb`: they stay in `trial/`).

- **One fight, drawn twice.** The simulation, the poses (`createMotion`, `bonesOf`) and the commands are those of the game. On the left the Babbo
  of today; on the right the model (`puppet.js`).
- **Nothing covers the two:** they stand between the ring of the thumb and the buttons, at full size; the numbers are one line above them.
- **From the flat poses to the model.** The game knows where hands, feet and joints are on the plane, and how far shoulders and
  hips are turned to the camera: that is an angle. Hands and feet of the model go where the game's are, with the lengths of the model; elbows and hands go
  round the trunk, as high as its own flesh goes and as wide as the mesh says, and round the beard, and the hands round the head too. An elbow goes round by degrees, by as much as it is
  in: from one tick to the next it goes at most 12 units farther than the drawing or his own hand do. So one that is deep in a belly gets out of it as far as that is worth the way, and
  not always all of it. An arm that points up would pass where the head is: it opens outward from the shoulder, from nothing when the hand is at the foot of the head to all of it when it is
  at the top, by as much as the skin of the head, its hair and the sleeve need to pass beside each other (`head.js` measures them on the mesh once for each model). On the screen the hand stays where
  the game has it. An arm that is stretched cannot open: there it goes through the edge of the head. Nor does a raised arm stand before the face: when the hand is up on the arm's own side of the head,
  or over the head, the elbow goes round to that side too, as far as the outline of the head asks. So the near arm goes up behind the ear. In a blow to the height of the head and in a block the arm
  is before the face, and that is right; `COVERS` in `model.test.js` says for whom, in which move, and how much of it. Who faces left is the same man turned round, not a mirror image.
- **The guard** (`guardOf` in `puppet.js`, `holds` in his data). These are Babbo's numbers. His shoulders are wider than those of the drawing: with the near fist where the game has it, across the chest, the arm is
  all stretched, flat before the face, and no elbow can hang. So standing, walking and crouched the arms are bent three quarters of what the game's are, from the shoulders he has, and
  the hands are 8 units lower: elbows down, face and beard in sight. Who blocks keeps his fists high. A blow takes the hands to where the game says in 3 ticks, less than the
  quickest start-up: the reach is the one of the game.
- **Gesù's guard is his own** (`WAYS` in `tools/art/poses.py`, painted and in 3D): Wing Chun, the far hand ahead at the height of the chin, the near one by its elbow, both elbows down. The poses of all put an elbow up behind the back
  in a jump, a kick or a blow in the air, with the hand hanging from it, and the forearm of the block straight up: on his wide sleeves that was the jib of a crane. Only the angles of his arms are his; trunk and legs are those of all.
- **Who is hit** holds his belly: the arms bent 0.6 of what the game's are. Where the game has the near hand, on the buckle, no arm of his gets but through the belly.
- **The waist** turns by 50 degrees at most (`waist`): the poses turn the shoulders of a cross by 112 over still hips, and the back was wrung like a rag. Past that the hips go with the
  shoulders, only as far as both feet still reach their place.
- **The feet** are turned by the sole, not by the bone. The boot is longer than the foot of the game: the floor pushes the ball up, then the toes. While the toes are up it
  pushes the heel, or whatever is lowest behind: the sole comes down until that is on the floor and not in it.
- **Springs** (`springs.js`): one step a tick, like the simulation. The legs push the hem of the coat, the belly holds the beard, the floor everything:
  what lies on it is the cloth and the fur, not the middle of the piece. The thigh pushes by its real surface (`surfaceOf` in `mesh.js`), asked straight under the cloth, beside the middle of the thigh too, and where a flap hangs from the belt
  slides out of a thigh that is raised to it: no turning frees a flap that hangs from inside. A flap hangs from the middle of its cloth. The skirt is a ring: when the hips turn round their axis all of it goes round.
  In the air a skirt, and what hangs over it, go up and down with him, for weight takes him and his clothes alike: they swing by his pose and by the way he goes. What pushes him up, his legs or the floor he falls on, does not push them: they go on as fast as they went. He flies as far as the game moves him, and as far as his pose takes his hips and the lowest of him the same way: thrown down he is a metre up when the game has him on the floor. Beard, hair and hat feel the whole flight.
  Over a cut nothing is handed on, but a thigh lifts what it is under on both sides of it, as far as the cut: the cloth there is a stiff piece of its flap. A thigh that is under the cloth of a flap stops it, when it swings, where that lies on it.
  What hangs over a skirt, as a cloak behind the back (`over` in `models/`), lies on that where the springs have left it in this tick: its cloth is kept out of the lines of the flaps and of the cloth from each to the next (`drape.js`). A flap stays on the side of a leg on which it hangs at rest: a leg that does not lift it pushes it out there, and
  stops it there when it swings. What the floor lifts is the half of a piece that is far from its joint, and what the next piece carries round the joint between them: near its own joint the cloth is where the body, or the piece
  before, has left it, and to lift that would take a turn of the whole piece. A skirt that goes on under the knee has a second ring, that hangs from the ends of the first and has the shins for its thighs; its
  cloth bends round the knee by degrees, and on the floor it lies in a heap. The floor holds what lies on it: that creeps, and does not swing like what hangs.
  A flap does not turn about its own length on the way. Its cloth stands as if it were a piece of what lifts it, the belt that leans and then the thigh, and from there it goes the shortest way; turned the shortest way from
  where it hung, it would stand on its edge in the thigh. How it stood a tick ago goes with it, and what that is off it loses with its own period. The floor takes hold of a flap where it is lowest, so it comes to lie flat. A
  flap that falls inward, when he lies or leans, falls only as far as it hangs lower than the trunk (`lowest` in `mesh.js`: the last skin that both thighs move), or where both thighs have gone away from it.
  What the trunk stops does not slide off to the side of it either. On a raised thigh the flaps lie side by side as at rest, each where the thigh is, however far each of them had fallen: so the front lies on the thighs of who lies on his back.
  Only a flap is lifted where it is lowest: a tail or a cloak does not keep how it stands, and would go round on the floor.
  **Not solved:** in the kicks some of the fur between two flaps still goes into the thigh.
  How long, how thick and how quick each piece is comes from the mesh: a short hem swings faster than a long one.
- **Light:** the lantern is where the finger leaves it, the same for both. In 3D it casts a shadow, also of him on himself: that is usually the dearest thing on a phone, so the button OMBRA takes it away. Then the shadow on the floor is the flat one of the game.
- **What is measured** (`meter.js`), over the last five seconds and for each way of showing: frames a second, the 95th slowest frame
  of a hundred, our own milliseconds, triangles, MB to download on each side. COPIA puts all of it in the clipboard, with the size of
  the screen and the memory (counted from the sizes, not measured). The first button shows both, only the drawing or only the model; the second one Babbo or two,
  the other played by the computer; the third the shadow, and the numbers with and without it are two rows.
- **The camera that moves away** (`src/render/camera.js`): with one kind of drawing and two Babbos, the stage is 1600 wide and the
  picture gets smaller as they part, down to 0.75. `#zoom=0.85` (0.6 to 1) chooses another size to compare; on a screen no wider than 16:9 it does not hold the two at
  the farthest, and there the camera goes as far as it must. Who asked the phone for less movement gets one size and only the pan. The camera of the model
  really goes back, it does not only shrink the picture: at the sides he is seen under the same angle as today. Side by side everything is as before.
- **The whole picture** (`#full`, or the second button once more after two): what a phone has to hold when the game is in 3D, on three sheets.
  Behind, the painted stable, 1600 wide, with a lantern in each of its two openings, and the stains on the floor; then the bodies, lit by
  both lanterns with a shadow from each; in front projectiles, sparks, blood, bars and buttons. The painted bodies know one lantern, the one
  nearer to the middle of the two. The drops of blood are longer the faster they go; `#blood=painted` has those of the game of today.
- The model is `assets/models/babbo.glb` (18,698 triangles, 1.21 MB). `#char=gesu` puts another character on both sides, `#model=<file>.glb` another file of `trial/` for him, `#two`, `#view=both|drawn|model`, `#full`, `#noshadow`. With commas between them.
- **When he stands or walks he is turned 27 degrees from the camera** (`shown` in `src/render/figures/solid/models/babbo.js`), where the pose says 37: more of the face and the belly is seen. Blows do not change: there the hands need all of the turn.

`trial/mannequin.glb` stands in for the model: made by `node tools/mannequin.mjs`, as many triangles and pictures as the real one may have, so that
the page weighs on a phone about as much. Three.js is `src/vendor/three.js`, version 0.187.0, only what `tools/vendor/three-entry.js` names: `tools/vendor/three.sh`
makes it again, in docker, byte for byte.
