// What each of them can wear: four sets, the first as he came. Of the drawing alone: the simulation does not know of it, and he is the same fighter.
// Here is the colour of what is his without being him: the plate of his name, what he throws, the band of his super. White is read on all but the first. That of the cloth and the names
// are in render/dyes.js, which comes late.
export const CLOTHES = {
  babbo: ['#c0392b', '#2a7a38', '#d8588f', '#4a4d58'], gesu: ['#e8e0d0', '#57506b', '#8f1f43', '#c8590f'], giuseppe: ['#8a5a2b', '#3566b0', '#d9601a', '#8c1f2c'],
  asinello: ['#8c8c94', '#555b68', '#47803a', '#a37800'], bue: ['#6b4a3a', '#45424c', '#d0478c', '#b3242a'], madonna: ['#3d5fa8', '#57526a', '#2f8a34', '#c9609a'],
};
export const SETS = 4;

// The set of each of the two, by who they are and what they `picked`. Two of the same in the same set would be one: the second wears the next one, never the first of all, and always the same,
// so that a match seen again is the same.
export function dressed([a, b], picked = []) {
  const [one, two] = [0, 1].map((i) => (picked[i] > 0 && picked[i] < SETS ? Number(picked[i]) : 0));
  return [one, a === b && one === two ? (one % (SETS - 1)) + 1 : two];
}
