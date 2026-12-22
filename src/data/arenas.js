// Where the fights are. A place is asked for when it is played and no sooner: its file is named here, its pictures are in assets/arenas/<id>/.
export const ARENAS = {
  stable: () => import('../render/arenas/stable.js'),
  workshop: () => import('../render/arenas/workshop.js'),
  grotto: () => import('../render/arenas/grotto.js'),
  pole: () => import('../render/arenas/pole.js'),
  golgotha: () => import('../render/arenas/golgotha.js'),
};
// Whose home each place is: one goes there to fight him.
export const HOME = { asinello: 'stable', bue: 'stable', babbo: 'pole', gesu: 'golgotha', giuseppe: 'workshop', madonna: 'grotto' };
