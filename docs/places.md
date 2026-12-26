# The places: what the data of one are

A fight is in one place at a time. `src/render/arenas/stage.js` draws it from its data, `src/render/arenas/<id>.js`, and names none of
them. The stable is one of them: it is in the first page, with what draws it, because the title stands in it. The others come late,
each when a match is made there (`src/render/arenas/door.js`). A match is fought in the place that was chosen for it on the map, or
else at the home of who is fought (`src/render/late.js`: `placeOf`, `HOME`).

Coordinates are view units with y down. The picture is 960x540 of them at its full size, more at the sides or above and below.
`FAR` (396) is where the floor begins; the fighters stand at `STAGE.FLOOR_Y`, nearer to us. `BACK` is how much of the camera's way
that which stands at `FAR` goes.

## A place

| field | what it is |
| --- | --- |
| `id` | its name in `assets/arenas/` and in the data |
| `music` | its piece of `data/music.js`, which has the name of the place |
| `planes` | from the farthest to the nearest, each painted once and then moved by its distance |
| `lamps` | the two that light the bodies, at the wall |
| `lamp` | what they are |
| `back` | how much of the camera's way its wall goes, if that stands nearer than where the floor begins: the foot of the wall is then at `FLOOR_Y` less 140 of it, and the shadows of the bodies end there. Without it, `BACK` |
| `night` | the light that is everywhere, on the bodies: `sky` from above, and `bounce`, how much of the lamps the floor sends back |

## A plane

| field | what it is |
| --- | --- |
| `far` | how much of the camera's way it goes: 1 is as far as the sky, `BACK` (or the `back` of the place) is the wall, 0 is where they fight, less than 0 is nearer than they are; `null` is the floor, which lies from `BACK` to under our feet |
| `clear` | whether what is behind it is seen through it |
| `paint(g, b, rnd)` | paints it in view units: `b` is what of it must be there, `{ l, t, r, b }`, `rnd` its dice (`seed`); or |
| `picture` | a file of the place, `<picture>.webp`, which is at `box`. What is behind all goes from -92 to 1692 at `far` 0.85, in each place: the camera (`SKY` in `src/render/camera.js`) never shows more than that |
| `box` | `[l, t, r, b]`: no more than this of it exists; where a side is `null`, it goes as far as is seen |
| `parts` | `[[l, t, r, b], ...]`: where in it there is something: the rest is empty, and is neither kept nor drawn. Without it, all of it. No two of them touch: the edge of a part is not made of the same pixels as its middle, and where two met on a thing a line could show |
| `through` | `[from, to]`: it is seen through an opening of the wall, so no more of it is made than the camera can ever show there |
| `sealed` | and through nothing else, not a gap between two planks: then no more of it is drawn in a frame than the opening shows now |
| `sways` | `[much, slowly]`: its parts hang from its top edge in a light wind, and each leans to one side and to the other by so much of its height, one after the other. With less motion they hang straight. Such a plane has no `alive` |
| `swings` | `[x, much]`: it is a leaf that stands ajar, with its hinges at `x`. A blow that shakes the stage opens it and shuts it, as it swings the lamps that hang (`sway`): for each radian of theirs it is `much` of its width narrower or wider. So a place whose lamps stand has none |
| `moves(t, seen)` | it comes and goes, or stirs now and then: where it is at `t`. `null`: nowhere; the six numbers of a transform, in view units, from where it stands; `undefined`: there. After the six, of a plane with `poses`: which of them is shown, and how much of it, 0 to 1 (all, if it does not say). `seen` is what it can know of the fight: `x`, the middle between the two; `since`, how many ticks ago a blow shook the stage, and `at`, where. `t` counts the ticks of the match, but not those of a super or of a finisher: what has begun waits behind them, and nothing begins. With less motion it is always 0, and no blow is told. Such a plane is kept whole, so it has a `box` |
| `poses` | `[columns, rows]`: its picture is a sheet of them, all as large, one after the other from the top left, and `box` is where one of them is. For what lives and moves: an animal that walks. The whole sheet is kept, also what is empty in it: poses that are much higher than the others go into a sheet of their own |
| `front` | it is before the bodies, not behind them |
| `alive(ctx, t, glow, gust)` | what moves on it, drawn over it every frame, with it: a few calls. `glow` is the picture of the light of a lamp, for a small flame; `gust(x)`: how much of its strength a flame at x has now, 1 if no blow shook the stage |

## The lamps

One that stands is in the picture of its plane, and is in `lamps` only for its light: `x`, `y`.

One that hangs: `hook` `[x, y]` and `cord`, how far under the hook its light is. It swings, so it is in no plane: it is drawn every
frame, and turned round its hook while it swings.

`late`: how many ticks its flame is behind the other's.

`lamp`, for all of them:

| field | what it is |
| --- | --- |
| `color` | on the bodies in 3D: the flame, three quarters of the way to the grey that is as bright (linear, by luminance). Under the flame itself they are all orange, and the painted ones are not. It says the colour and not how strong the light is: it is as bright as that of the stable, and so is `night.sky`. How strong they are is in `figures/solid/scene.js`, once for all places |
| `glow` | on the picture, from the middle out |
| `reach` | how many units wide that is |
| `steady`, `waves` | how strong it is, and the waves `[how much, how slowly]` added to it; together never more than 1 |
| `paint(g)` or `picture`, `box` | of those that hang, the picture, both in units from the hook |
| `sway` | what a blow that shakes the stage does to those that hang (`src/render/lights.js`): `[radians it goes out to at the hardest blow, ticks of one swing, ticks until it hangs still]`. One swing takes as long as the root of the cord says: 64 ticks on 162 units |
| `gutter` | and to the flame of each: `[how much of its strength the hardest blow takes, ticks until it burns as before, how wide the flame is in units]`. The third is for the shade that lies on the flame while it is low |

Without `sway` and `gutter` a blow does nothing to them. With less motion no light answers a blow.

## One more place

Its data in `src/render/arenas/<id>.js`, its pictures in `assets/arenas/<id>/`, one line in each of `LATE`, `HOME` and `PICTURES`
(`src/render/late.js`), its name (`T.places`, `src/data/strings.js`), and its spot on the map. `test/unit/arenas.test.js` says what every place must be, and holds `HOME` and `PICTURES` to the files and the folders;
`test/unit/late.test.js` does that for `LATE`.

## On the map

The map is made by `src/app/map.js` of the parchment (`assets/map/sheet.webp`) and of one drawing for each place; nothing in it is drawn for a number of places. A place comes on it so:

1. A drawing of it: a picture in ink on white paper, in the hand of the others, about 27 wide to 18 high. `tools/art/map.py <picture> <id>` makes the two files of `assets/map/` and prints a line. The small one is
   there with the first page of the map, the large one is asked for when it is shown.
2. That line goes into `WORLD.ink` (`src/app/roads.js`): how far the drawing goes, for the roads. `test/browser/map.phone.spec.js` holds it to the picture.
3. Its spot, the middle of the drawing, goes into `WORLD.places`, in units: the drawing takes 27 by 18, and one sees about 114 by 64 from near. Those that are there stay where they are, so nobody sees them move: if there is no
   room, the parchment is made wider or higher (`WORLD.size`; the picture is stretched).

The order in `WORLD.places` is that of the row where a duel's place is chosen. The roads find their way by themselves, for every ladder. What they need is room, and `test/unit/roads.test.js` says where there is none: a place is 1.6
times as large when it is the next one, with its name under it, and then lies on nobody; no road crosses another or is seen in pieces; and a road needs three dashes that one sees at both its ends. So two places that a ladder joins
stand 52 units apart side by side, or 38 one over the other: that suits any two of the drawings of today (measured on 27 December 2026 with all their pairs, each way). Nearer than that some do and some do not, and the test says which.
