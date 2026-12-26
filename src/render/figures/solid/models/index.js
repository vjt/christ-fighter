import { STORED } from '../../../../data/stored.js';
import { urlOf as at } from '../../../../data/url.js';
import { babbo } from './babbo.js';
import { gesu } from './gesu.js';
import { bue } from './bue.js';
import { asinello } from './asinello.js';
import { giuseppe } from './giuseppe.js';
import { madonna } from './madonna.js';
import { germano } from './germano.js';
import { mario } from './mario.js';
import { margherita } from './margherita.js';
import { padrepio } from './padrepio.js';

// Who there is in 3D, by the name of the game. `urlOf`: where his model is. `modelOf`: whose a file is, by how its name begins; one that says nothing is Babbo's.
export const MODELS = { babbo, gesu, bue, asinello, giuseppe, madonna, germano, mario, margherita, padrepio };
// Those the game shows in 3D: each who has a file in assets/models/, and nobody else (model.test.js). The others are painted.
export const READY = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna', 'germano', 'mario', 'margherita', 'padrepio'];
export const urlOf = (id) => new URL(STORED[id] ? `../../../../../../../m/${STORED[id].at}` : `../../../../../assets/models/${MODELS[id].file}`, import.meta.url).href;
export const whereOf = (id) => at(`assets/clothes/${id}.webp`); // where the parts of his clothes are (scene.js)
export const modelOf = (file) => Object.keys(MODELS).find((id) => file.split('/').at(-1).startsWith(id)) || 'babbo';
