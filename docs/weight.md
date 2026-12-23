# What the first page weighs: here, and published

`test/unit/weight.test.js` counts the files as they are in the repository. Its limit for the code (`code`, 465,000 bytes: `index.html`, the
style, and every module that `src/main.js` cannot start without) is a limit on those. What is published weighs more, because
`tools/deploy.sh` writes in three of those files, and the test does not see it.

Measured on 23 December 2026, once what only a place, a fighter or a fight needs had left the first page; bytes before the server packs them:

| file | here | published | what the deploy does |
|---|---|---|---|
| `index.html` | 3,101 | 10,022 | names every module, so that the browser asks for them all at once |
| `src/data/stored.js` | 525 | 20,634 | says where each file of `assets/` is kept, one line a file |
| `css/style.css` | 16,371 | 16,413 | the addresses of the letters and of the poster |
| `src/data/film.js` | 277 | 87 | written anew, without its comments |
| all the first page | 406,578 | 433,460 | 26,882 more |

Packed (`gzip -6`), the published page is about 164 kB in 100 files. Before, on b92d588, it was 462,263 bytes here, 489,662 published, and
185 kB packed in 108 files.

The difference is no fault. It grows with the number of modules in the first page and with the number of files in `assets/`, also with
those that the first page does not ask for: 271 of them are 20 kB of `stored.js`. Who adds many files looks at the published weight too.
