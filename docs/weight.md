# What the first page weighs: here, and published

`test/unit/weight.test.js` counts the files as they are in the repository. Its limit for the code (`code`, 465,000 bytes: `index.html`, the
style, and every module that `src/main.js` cannot start without) is a limit on those. What is published weighs more, because
`tools/deploy.sh` writes in three of those files, and the test does not see it.

Measured on b92d588, bytes before the server packs them:

| file | here | published | what the deploy does |
|---|---|---|---|
| `index.html` | 3,101 | 10,553 | names every module, so that the browser asks for them all at once |
| `src/data/stored.js` | 525 | 20,620 | says where each file of `assets/` is kept, one line a file |
| `css/style.css` | 16,371 | 16,413 | the addresses of the letters and of the poster |
| `src/data/film.js` | 277 | 87 | written anew, without its comments |
| all the first page | 462,263 | 489,662 | 27,399 more |

Packed by the server, the published page is 185,242 bytes in 108 files.

The difference is no fault. It grows with the number of modules in the first page and with the number of files in `assets/`, also with
those that the first page does not ask for: 271 of them are 20 kB of `stored.js`. Who adds many files looks at the published weight too.
