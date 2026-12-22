import { KEPT } from './stored.js';

// The address of a file of the game: `path` from the root of the repository (assets/babbo.webp). Published, a file is kept by what is in it, beside the
// builds, so that who has it keeps it from a build to the next: stored.js says where. Here it is the file itself.
export const urlOf = (path) => new URL(KEPT[path] ? `../../../../m/${KEPT[path]}` : `../../${path}`, import.meta.url).href;
