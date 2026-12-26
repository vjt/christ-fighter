// The finishers. `performer` / `victim`: a character id or '*' for anyone. `loserAction`: what becomes of
// the loser: `finished` is all of who stands where he is, and the scene of that finisher draws him. `buries`: he ends with a part of him under the floor.
export const FATALITIES = [
  { id: 'pacco_regalo', performer: 'babbo', victim: '*', input: 'taps', loserAction: 'finished' },
  { id: 'in_croce', performer: 'giuseppe', victim: 'gesu', input: 'taps', loserAction: 'crucified' },
  { id: 'ultima_cena', performer: 'gesu', victim: '*', input: 'taps', loserAction: 'finished' },
  { id: 'regola_arte', performer: 'giuseppe', victim: '*', input: 'taps', loserAction: 'finished' },
  { id: 'fuga_egitto', performer: 'asinello', victim: '*', input: 'taps', loserAction: 'finished' },
  { id: 'seminatore', performer: 'bue', victim: '*', input: 'taps', loserAction: 'finished', buries: true },
  { id: 'conversione', performer: 'madonna', victim: '*', input: 'taps', loserAction: 'finished' },
  { id: 'porta', performer: 'germano', victim: '*', input: 'taps', loserAction: 'finished' },
  { id: 'centrifuga', performer: 'mario', victim: '*', input: 'taps', loserAction: 'finished' },
  { id: 'costellazione', performer: 'margherita', victim: '*', input: 'taps', loserAction: 'finished' },
  { id: 'penitenza', performer: 'padrepio', victim: '*', input: 'taps', loserAction: 'finished' },
];
