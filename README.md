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

What the game keeps: how many matches are played, not who plays them (`src/app/count.js`); on the board of
the scores, the name that a player writes for it, his points, with whom he made them, and what tells his
matches from others if they are sent again (`server/scores.mjs`). What he plays without a network waits in his
own browser until the board has it, beside the board as he saw it last (`src/app/board.js`). Who presses SENZA
RETE keeps all of the game in his own browser (`src/app/offline.js`), until he throws it away there. The web
server has a log of its own, as that of any site, with the addresses of who opens the page.

## Local two-player mode

Connect both gamepads to the device running the browser. Select **2 GIOCATORI**
on the title screen. Press the bottom face button or Start on P1's pad, then on P2's.
Each player can now choose independently. Press left or right to change fighter,
up or down to change outfit. Press Start to confirm both choices. Select **BOTTE!**.
Either pad can pause or resume with Start. The player who paused controls the menu.
If a pad disconnects, press the bottom face button or Start on its replacement.
During a match, on the guide or on the result screen, press Start on the
remaining pad to leave instead. A rematch keeps both assignments.
Use **SFIDA** to play against the CPU.

Run the two-pad checks with
`node --test test/unit/local-versus.test.js test/unit/versus-picker.test.js`.

## On Batocera

For a PC with [Batocera](https://batocera.org) 44 (x86_64): download `Christ-Fighter.squashfs` from
[its release](https://github.com/vjt/christ-fighter/releases/tag/batocera), put it in the `roms/ports`
directory of the share, and update the game lists. The game is in Ports, for pad and TV. It is the
page above, so it needs the internet and is always the latest one. What is in the file:
[tools/batocera/](tools/batocera/build.sh).

## On your own server

`christ-fighter-web.zip`, in [the latest release](https://github.com/vjt/christ-fighter/releases/latest), is the game as
files that any web server can give out, with no build. How: [tools/release/INSTALL.md](tools/release/INSTALL.md), which is in it too.

## More

The fighters in 3D, a trial: [docs/model.md](docs/model.md).

## License

[GPL-3.0-or-later](LICENSE), or other terms on request to the author.
Not ours: `src/vendor/three.js` is [MIT](src/vendor/three.LICENSE).
The file for Batocera has [WebKitGTK](https://webkitgtk.org) and its libraries from Debian, with their licences in `licenses/`.
The letters, `assets/fonts/`, are [Barlow Condensed](https://github.com/jpt/barlow), cut to what the game writes ([SIL OFL 1.1](assets/fonts/OFL.txt)).
`assets/poster.webp`, what a phone held upright shows, is ours, painted with [Z-Image](https://github.com/Tongyi-MAI/Z-Image) (Apache 2.0).
`assets/voices/` are ours: voices of nobody, invented with [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) (Apache 2.0).
The pieces in `assets/music/`, those of the game and the bonus tracks of its radio, are not GPL: made with the model YuE2, non-commercial use only ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)).
