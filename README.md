# Christ Fighter

[![Father Christmas and Jesus kick each other over an empty manger, with a sign on it: "torno subito"](share.jpg)](https://fight.diomaiale.com/)

**Play it: [fight.diomaiale.com](https://fight.diomaiale.com/)**

*Rissa nel presepe*: a browser fighting game set in the nativity scene, built to be played
on a phone held in landscape. Vanilla JS, Canvas 2D, a deterministic 60 Hz simulation.

```
node tools/serve.mjs 8137      # static server on http://127.0.0.1:8137/
node --test "test/unit/*.test.js"   # unit tests, Node 24
tools/test-browser.sh          # browser tests (Playwright, docker only)
```

The fighters in 3D, a trial: [docs/model.md](docs/model.md).

## License

[GPL-3.0-or-later](LICENSE), or other terms on request to the author.
Not ours: `src/vendor/three.js` is [MIT](src/vendor/three.LICENSE).
The letters, `assets/fonts/`, are [Barlow Condensed](https://github.com/jpt/barlow), cut to what the game writes ([SIL OFL 1.1](assets/fonts/OFL.txt)).
`assets/poster.webp`, what a phone held upright shows, is ours, painted with [Z-Image](https://github.com/Tongyi-MAI/Z-Image) (Apache 2.0).
`assets/voices/` are ours: voices of nobody, invented with [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) (Apache 2.0).
The pieces in `assets/music/`, those of the game and the bonus tracks of its radio, are not GPL: made with the model YuE2, non-commercial use only ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)).
