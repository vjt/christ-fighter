// A rule of the simulation is tried on numbers of its own, not on those of a fighter: they change when he is balanced. What is lent here is put in the files of the fighters before the roster
// reads them, and freezes them; so a test that borrows imports the roster, and all that does, from here only. Each file of tests is a process of its own.
//   const { newFight, getChar } = await lend({ babbo: { moves: { regalo: { kind: 'special', … } }, stats: { w: 80 } } });
export async function lend(what) {
  for (const [id, parts] of Object.entries(what)) {
    const c = (await import(`../../src/data/characters/${id}.js`)).default;
    for (const [part, own] of Object.entries(parts)) c[part] = Array.isArray(own) || typeof own !== 'object' ? own : { ...c[part], ...own };
  }
  return { ...await import('../../src/data/roster.js'), ...await import('../../src/sim/step.js'), ...await import('../../src/ai/cpu.js'), ...await import('./sim.js') };
}
