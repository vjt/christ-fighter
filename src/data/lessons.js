// CATECHISMO: every word of the lessons (Italian). The priest who announces the fights says them, and nobody reads them aloud yet. To change a line only this file is touched.
// A lesson: `name`; `how`: what to do, with the commands in braces; `says`: when it begins; `good`: at each time that it is done, one after the other, and round again;
// `bad`: at what is done in its place. The order here is that of the lessons, and what each of them is, by its `id`, is in src/app/course.js.
// In braces: {walk} {up} {down} {back} {punch} {kick} {throw} {special} {super} {hit} {pause}: how that is done with what the player has in his hands. {name}: the move that is asked for;
// {did}: the one that he did in its place. Each stands on one line of the smallest phone, which is about 50 letters: test/browser/lessons.shared.js measures them all.
export const LESSONS = [
  {
    id: 'walk', name: 'ALZATI E CAMMINA', how: 'Avanti e indietro: {walk}',
    says: 'Lazzaro era morto, e ci ha messo meno di te.',
    good: ['Un passo. Suonate le campane.', 'Cammina, porco dio. È un miracolo.', 'Basta così, non è mica Santiago.'],
  },
  {
    id: 'jump', name: 'ASCENDI', how: 'Salta: {up}',
    says: 'Gesù ci ha messo quaranta giorni. Tu sbrigati.',
    good: ['Lassù hai visto qualcuno? Appunto.', 'Ogni volta che salti, un angelo bestemmia.', 'Scendi, che il paradiso è al completo.'],
  },
  {
    id: 'crouch', name: 'IN GINOCCHIO', how: 'Abbassati, poi tirati su: {down}',
    says: 'Duemila anni in ginocchio per niente. Oggi serve.',
    good: ['Giù. Qui sopra passano le mazzate.', 'E intanto prega, tanto non costa niente.', 'In piedi. La schiena è tua, mica di Dio.'],
  },
  {
    id: 'guard', name: 'NON PORGERE L’ALTRA GUANCIA', how: 'Quando mena, para: {back}',
    says: 'L’altra guancia la porge chi risorge. Tu no.',
    good: ['Parato. Tutto merito tuo, Dio guardava altrove.', 'Così. Quello di legno è lui, non tu.', 'Tre parate. Santo Stefano ne avesse fatta una.'],
    bad: ['Quella era la faccia, dio cane.', 'Offrilo pure al Signore, ma para.', 'Indietro! Il Calvario è dall’altra parte.'],
  },
  {
    id: 'punch', name: 'SCAGLIA LA PRIMA PIETRA', how: 'Tira un pugno: {punch}',
    says: 'Chi è senza peccato cominci. Chi ne ha, pure.',
    good: ['Questo è per il prossimo tuo.', 'E questo come te stesso.', 'Nel nome del Padre, del Figlio e del gancio destro.'],
    bad: ['Ho detto pugno. Con le mani, coi piedi per terra.'],
  },
  {
    id: 'kick', name: 'NON CALCIARE INVANO', how: 'Tira un calcio: {kick}',
    says: 'Il somaro ci riesce, e non è nemmeno cresimato.',
    good: ['Negli stinchi, dove la fede non arriva.', 'Giuseppe l’ha fatto in noce. Auguri.', 'Basta, che poi me lo mette in conto.'],
    bad: ['Un calcio, porca madonna. Uno, da terra.'],
  },
  {
    id: 'throw', name: 'AMA IL PROSSIMO TUO', how: 'Da vicino, abbraccialo: {throw}',
    says: 'È chiuso in parata: i pugni non passano. L’amore sì.',
    good: ['Scambiatevi un segno di pace.', 'Che bell’abbraccio. Gli è partita la schiena.', 'Amen. Ora lavati le mani, come Pilato.'],
    bad: ['Quello lo para. Stringilo, non picchiarlo.'],
  },
  {
    id: 'special', name: 'FAI UN MIRACOLO', how: '{name}: {special}',
    says: 'Acqua in vino la fanno tutti. Qui si mena.',
    good: ['Miracolo. Chiamate il Vaticano.', 'Rifallo, che San Tommaso non ci crede.', 'Ci crede pure lui. Avanti.', 'Questo finisce sul santino.', 'A Lourdes fanno la fila per molto meno.', 'Canonizzato. Avanti.'],
    bad: ['Ho detto {name}, non {did}.'],
  },
  {
    id: 'super', name: 'ABBI FEDE', how: '{name}, a barra piena: {super}',
    says: 'La FEDE la riempio io. Goditela: fuori non dura.',
    good: ['Ecco a cosa serve la fede, porco dio.', 'E pensa che c’è chi ci accende i ceri.', 'Tre su tre. Manco il Papa.'],
  },
  {
    id: 'fatality', name: 'ESTREMA UNZIONE', how: 'Stendilo, poi tre volte ad anello giallo: {hit}',
    says: 'Un colpo e va giù. Il resto è liturgia.',
    good: ['Riposi in pace. In pezzi, ma in pace.', 'L’anima a Dio, il legno alla stufa.', 'Requiem, porco dio. Sei cresimato.'],
    bad: ['Fuori tempo, come il coro della parrocchia.'],
  },
];

export const WORDS = {
  who: 'CHI VIENE A CATECHISMO?',
  begin: 'COMINCIA', again: 'DA CAPO', skip: 'SALTA',
  dummy: 'Manichino', // over the bar of who is hit
  stick: { pad: 'la levetta', touch: 'il dito nel cerchio' }, // where one moves; the keys have their names
  right: 'a destra, veloce o forte', // on the glass, where the punches and the kicks have their names on them
  finger: 'un dito', // on the ring of a finisher
  bars: 'le barre in alto', // those of the pause
  // After the last lesson, until he leaves.
  free: { name: 'PRATICA LIBERA', how: 'La messa è finita, andate in pace: {pause}', says: 'Vita e FEDE tornano da sole. Solo qui, si capisce.' },
};
