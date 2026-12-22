import { STORED } from '../../../../data/stored.js';
import { babbo } from './babbo.js';
import { gesu } from './gesu.js';
import { bue } from './bue.js';
import { asinello } from './asinello.js';

// Who there is in 3D, by the name of the game. `urlOf`: where his model is. `modelOf`: whose a file is, by how its name begins; one that says nothing is Babbo's.
export const MODELS = { babbo, gesu, bue, asinello };
// Those whose file is in assets/models/. The others have their numbers here already, and are painted.
export const READY = ['babbo'];
export const urlOf = (id) => new URL(STORED[id] ? `../../../../../../../m/${STORED[id].at}` : `../../../../../assets/models/${MODELS[id].file}`, import.meta.url).href;
export const modelOf = (file) => Object.keys(MODELS).find((id) => file.split('/').at(-1).startsWith(id)) || 'babbo';
