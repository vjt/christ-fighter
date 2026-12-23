// What each of them can wear (data/clothes.js). Asked for by who wears one of the other sets, or chooses it (late.js).
export const NAMES = {
  babbo: ['CON LO SPONSOR', 'PRIMA DELLO SPONSOR', 'LAVATO A NOVANTA', 'SOLO CARBONE'], gesu: ['BUONO DELLA DOMENICA', 'VENERDÌ SANTO', 'NOZZE DI CANA', 'IN ATTESA DI GIUDIZIO'],
  giuseppe: ['DA BOTTEGA', 'IN CASSA INTEGRAZIONE', 'A NORMA DI LEGGE', 'CAMERIERE ALL’ULTIMA CENA'], madonna: ['DELLA PARROCCHIA', 'LUTTO STRETTO', 'FRUTTO PROIBITO', 'BOMBONIERA'],
  bue: ['DA TIRO', 'PARZIALMENTE SCREMATO', 'SAGGIO DI DANZA', 'SCAPPATO DA PAMPLONA'], asinello: ['DA SOMA', 'EVASO DALL’ASINARA', 'ZEBRA, LO GIURO', 'TAXI PER L’EGITTO'],
};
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
};
