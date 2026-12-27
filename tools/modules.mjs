// The modules a page asks for before it runs, found as the browser finds them: by what each one imports, from the first. What is asked for later, by import(), is not here.
//   node tools/modules.mjs <entry> [root]   prints them, one a line (deploy.sh); `root`: the folder they are in, this one if not given
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function modulesOf(root, entry) {
  const list = [entry];
  for (const file of list) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const m of text.matchAll(/^[ \t]*(?:import|export)\s[^'"]*?\sfrom\s*['"]([^'"]+)['"]|^[ \t]*import\s*['"]([^'"]+)['"]/gm)) {
      const to = path.posix.join(path.posix.dirname(file), m[1] || m[2]);
      if (!list.includes(to)) list.push(to);
    }
  }
  return list;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(modulesOf(process.argv[3] ?? '.', process.argv[2]).join('\n'));
