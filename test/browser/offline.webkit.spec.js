import { test as plain, webkit } from '@playwright/test';
import { offlineTests } from './offline.shared.js';

// On the disk, as Safari keeps what it is given, and not in memory, as the other tests do: a cache in memory that nobody has open for a moment is opened again by WebKit without the files that were in it (it gives them new
// numbers and looks for them by the old ones). So between two pages the game was gone, in 5 of 40 on one machine, and each time with 15 seconds between them; on the disk never, in 69 contexts.
const test = plain.extend({
  context: async ({}, use, { project }) => {
    const { storageState, ...like } = project.use, context = await webkit.launchPersistentContext('', like); await use(context); await context.close(); // '': a folder that goes away with it. It is born with an empty page, which stays: with its last page it would end
  },
});
offlineTests('webkit', '/a/folder/', test);
