import { PLATES } from './palette.js';

// What each of them can wear: four sets, the first as he came. Of the drawing alone: the simulation does not know of it, and he is the same fighter. Who wears one of the other three asks for this (late.js); the
// names are in app/wardrobe.js.
// The colour of what is his without being him: the plate of his name, what he throws, the band of his super. White is read on all of them.
Object.assign(PLATES, {
  babbo: ['#2a7a38', '#d8588f', '#4a4d58'], gesu: ['#57506b', '#8f1f43', '#c8590f'], giuseppe: ['#3566b0', '#d9601a', '#8c1f2c'],
  asinello: ['#555b68', '#47803a', '#a37800'], bue: ['#45424c', '#d0478c', '#b3242a'], madonna: ['#57526a', '#2f8a34', '#c9609a'],
  germano: ['#3f74ad', '#8a6a1c', '#a81c2c'], mario: ['#4a72b0', '#a8232c', '#2f6462'], margherita: ['#17785a', '#34449a', '#7a3fa8'], padrepio: ['#6a3fb0', '#6b6a63', '#2f7d4f'],
});
// The colours of the cloth of each set, one for each part of his clothes: as light or as dark as the cloth is in that point; null: as it came. The first set is none, he is as he came.
// The first part is where the red of the picture of the roughness of his model is. Of assets/clothes/<id>.webp (tools/art/clothes.py) the red is the second, the green the third, and the blue
// the last two: what of it is on the first part, and off it.
export const DYES = {
  babbo: [null, // cloth, fur, leather
    ['#1f6b2c', '#8a5f3c', '#5b3a20'], ['#ea7fa8', '#fbd3e0', '#8c5a6c'], ['#2c2d34', '#8f8f94', '#1b1b1f']],
  gesu: [null, // tunic and trousers, mantle, rope
    ['#26242b', '#57506b', '#a8a29a'], ['#7d1738', '#e6dcc4', '#d9b65a'], ['#dc6416', '#8d9096', '#55585e']],
  giuseppe: [null, // shirt, trousers, apron; bands on the first and on the second
    ['#3566b0', '#3566b0', '#7d8088'], ['#d6e21a', '#f0701a', '#3a3d44', '#dfe6ea', '#dfe6ea'], ['#efeae0', '#2a2a30', '#8c1f2c']],
  madonna: [null, // bodice and scales, the scales alone, veil; and the scales of the belly
    ['#25232a', '#4a4656', '#2b2830', null, '#8d8893'], ['#a81f28', '#3f9a3c', '#b4cc86', null, '#e6d98a'], ['#e98fb6', '#e6bfe0', '#fbe6ee', null, '#fff3e6']],
  bue: [null, // hide, belt and collar, skirt; patches
    ['#ece8e0', null, null, '#26242a'], [null, '#c02a78', '#f59ac4'], ['#2b2a30', '#b3242a', '#ece6d8']],
  asinello: [null, // hide, shorts, waistcoat and belt; stripes on the hide, and on the clothes
    ['#e6e2da', '#e2e4e6', '#e2e4e6', null, '#33363d'], ['#ebe8e0', '#5a8a3c', '#5a8a3c', '#232226'], [null, '#e2a90c', '#f2bd16']],
  germano: [null, // jacket, trousers, shirt; the lapels of the jacket, and the tie
    ['#8db4de', '#8db4de', '#f2ebdc', '#26345c', '#dc4a86'], ['#3f6b4c', '#b59a68', '#eadcb6', null, '#eaaa24'], ['#22222a', '#22222a', '#ececec', '#0e0e12', '#cc2230']],
  mario: [null, // cardigan, trousers, shirt; and the tie
    ['#9db8dc', '#9db8dc', '#f2ead6', null, '#c0485a'], ['#b3242a', '#b3242a', '#f0efe8', null, '#f0efe8'], ['#3f6b6b', '#7a6248', '#eadcb6', null, '#7a1f2b']],
  margherita: [null, // jacket, trousers, shoes; the stars on the jacket
    ['#1f8f6a', '#b9b2cc', null], ['#2b3a86', '#a9b2ca', null, '#ffe9a0'], ['#7440a4', '#c3bccb', null]],
  padrepio: [null, // habit, rope and collar, trousers and half-gloves; the patches. The grey one is not the second: against himself he would look like the pale other one of him
    ['#5f3f94', '#e6d6ee', '#33224f'], ['#8a877c', '#b59a68', '#4a3a2c', '#6b4a30'], ['#bfe8a4', '#eaffd6', '#8fcf84']],
};
// Painted, the lamp shines straight on the leg that is nearer, and a pale cloth is white there: what takes the place of a colour of DYES on the flat figure alone. Here her trousers, less than half as light.
export const FLAT = { margherita: [null, { 1: '#817c8e' }, { 1: '#757c8d' }, { 1: '#88838e' }] };
