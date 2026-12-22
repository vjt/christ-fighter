// Where the models are kept when the game is published: { id: { at: '<hash of the file>/<id>.glb', bytes } }, under m/, beside the builds, so that who has one keeps it from a build to the next.
// tools/deploy.sh writes this file anew in what it publishes. Here it is empty: the models are those of assets/models/.
export const STORED = {};
// And every other file of assets/, the same way: { 'assets/babbo.webp': '<hash of the file>/babbo.webp' }. Here empty too: data/url.js gives the file itself.
export const KEPT = {};
