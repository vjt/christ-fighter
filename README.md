# Christ Fighter

[![Father Christmas and Jesus kick each other over an empty manger, with a sign on it: "torno subito"](share.jpg)](https://fight.diomaiale.com/)

**Play it: [fight.diomaiale.com](https://fight.diomaiale.com/)**

*Rissa nel presepe*: a browser fighting game set in the nativity scene, built to be played
on a phone held in landscape. Vanilla JS, Canvas 2D, a deterministic 60 Hz simulation.

```
node tools/serve.mjs 8137      # static server on http://127.0.0.1:8137/
node --test test/unit/         # unit tests
tools/test-browser.sh          # browser tests (Playwright, docker only)
```

The fighters in 3D, a trial: [docs/model.md](docs/model.md).

## License

Copyright (C) 2026 Marcello Barnaba

Christ Fighter is dual licensed:

- **GPL-3.0-or-later**, for everybody: see [LICENSE](LICENSE). If you distribute a changed version,
  you give its source under the same terms.
- **Other terms**, on request to the author.

Some files have a licence of their own, and it stays theirs:

| Files | Licence |
|---|---|
| `src/vendor/three.js` | MIT, [three.js authors](src/vendor/three.LICENSE) |

Up to and including commit `6b515ec` the game was released under the MIT licence, and those versions
keep it.
