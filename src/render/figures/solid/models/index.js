import { babbo } from './babbo.js';
import { gesu } from './gesu.js';

// Who there is in 3D, by the name of the game. `urlOf`: where his model is. `modelOf`: whose a file is, by how its name begins; one that says nothing is Babbo's.
export const MODELS = { babbo, gesu };
export const urlOf = (id) => new URL(`../../../../../assets/models/${MODELS[id].file}`, import.meta.url).href;
export const modelOf = (file) => Object.keys(MODELS).find((id) => file.split('/').at(-1).startsWith(id)) || 'babbo';
