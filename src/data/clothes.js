// What each of them can wear: four sets, the first as he came. It is for who draws, and nothing else: the simulation does not know of it, and whatever he wears he is the same fighter.
//   color    what is his without being him: the plate of his name, what he throws, the band of his super. White letters are read on it, but on the first
//   parts    the colour of each part of his clothes, as light or as dark as the cloth is in that point; null: as it came. The first is where the red of the picture of the roughness of his
//            model is; of assets/clothes/<id>.webp (tools/art/clothes.py) the red is the second, the green the third, and the blue the last two: what of it is on the first part, and off it
// Their names are in strings.js, in the same order.
export const CLOTHES = {
  babbo: [ // cloth, fur, leather
    { color: '#c0392b' },
    { color: '#2a7a38', parts: ['#1f6b2c', '#8a5f3c', '#5b3a20'] },
    { color: '#d8588f', parts: ['#ea7fa8', '#fbd3e0', '#8c5a6c'] },
    { color: '#4a4d58', parts: ['#2c2d34', '#8f8f94', '#1b1b1f'] },
  ],
  gesu: [ // tunic and trousers, mantle, rope; the trousers alone
    { color: '#e8e0d0' },
    { color: '#57506b', parts: ['#26242b', '#57506b', '#a8a29a'] },
    { color: '#8f1f43', parts: ['#7d1738', '#e6dcc4', '#d9b65a', '#d8cfba'] },
    { color: '#c8590f', parts: ['#dc6416', '#8d9096', '#55585e'] },
  ],
  giuseppe: [ // shirt, trousers, apron; bands on the first and on the second
    { color: '#8a5a2b' },
    { color: '#3566b0', parts: ['#3566b0', '#3566b0', '#7d8088'] },
    { color: '#d9601a', parts: ['#d6e21a', '#f0701a', '#3a3d44', '#dfe6ea', '#dfe6ea'] },
    { color: '#8c1f2c', parts: ['#efeae0', '#2a2a30', '#8c1f2c'] },
  ],
  madonna: [ // bodice and scales, the scales alone, veil; and the scales of the belly
    { color: '#3d5fa8' },
    { color: '#57526a', parts: ['#25232a', '#4a4656', '#2b2830', null, '#8d8893'] },
    { color: '#2f8a34', parts: ['#a81f28', '#3f9a3c', null, null, '#e6d98a'] },
    { color: '#c9609a', parts: ['#e98fb6', '#e6bfe0', '#fbe6ee', null, '#fff3e6'] },
  ],
  bue: [ // hide, belt and collar, skirt; patches
    { color: '#6b4a3a' },
    { color: '#45424c', parts: ['#ece8e0', null, null, '#26242a'] },
    { color: '#d0478c', parts: [null, '#c02a78', '#f59ac4'] },
    { color: '#b3242a', parts: ['#2b2a30', '#b3242a', '#ece6d8'] },
  ],
  asinello: [ // hide, shorts, waistcoat and belt; stripes on the hide, and on the clothes
    { color: '#8c8c94' },
    { color: '#555b68', parts: ['#e6e2da', '#e2e4e6', '#e2e4e6', null, '#33363d'] },
    { color: '#47803a', parts: ['#ebe8e0', '#5a8a3c', '#5a8a3c', '#232226'] },
    { color: '#a37800', parts: [null, '#2b2b30', '#f2bd16'] },
  ],
};
export const SETS = 4;

// The set of each of the two, by who they are and what they chose. Two of the same in the same set would be one: the second wears the next one, never the first of all, and always the same, so that
// a match seen again is the same.
export function dressed([a, b], picked = []) {
  const [one, two] = [0, 1].map((i) => (picked[i] in CLOTHES.babbo ? Number(picked[i]) : 0));
  return [one, a === b && one === two ? (one % (SETS - 1)) + 1 : two];
}
