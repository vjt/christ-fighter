// What the drawing remembers from one frame to the next holds for one round. A new match or a new round puts
// everybody back in place at once: a cut, not a movement. Returns true on the first look after a cut.
export function createCut() {
  let match = null, round = 0;
  return (state) => {
    const cut = match !== state || round !== state.round;
    match = state; round = state.round;
    return cut;
  };
}
