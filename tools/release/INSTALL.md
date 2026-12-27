# Christ Fighter on your own server

`web/` is the whole game. There is nothing to build and nothing to configure: give that directory to any web server,
at the root of a site or in a folder of one.

To try it here:

    cd web && python3 -m http.server 8000      # then open http://localhost:8000/

## What the server must do

- Give `.js` files the type `text/javascript`. Browsers refuse the game otherwise. nginx, Apache, Caddy and the server
  of Python 3 do it by themselves.
- Give `index.html` for the address of the directory, and keep the `/` at the end of that address.
- Tell browsers not to keep `index.html` (`Cache-Control: no-cache`), so that they see a new version. What is in `b/`
  can be kept for as long as you like: every version has a directory of its own there. `sw.js` is as `index.html`.

With nginx, in a folder of a site:

    location /christ-fighter/ {
      alias /srv/christ-fighter/web/;
      add_header Cache-Control no-cache;
      location /christ-fighter/b/ { alias /srv/christ-fighter/web/b/; add_header Cache-Control "public, max-age=31536000, immutable"; }
    }

Over `https` (or on `localhost`) the title has a button more, SENZA RETE: who presses it takes all of the game with him, about
35 MB, and plays without a network too. Browsers do not allow that without `https`, and then the button is not there. His game
is asked for again at each visit, and what is new comes by itself; so `sw.js` must stay where it is. To take that way of playing
back from everybody, write `false` in the place of `true` in its line `const ON = true;`, and take the line with `sb-offline` out
of `index.html`: who has it loses it at his next visit, and plays as before.

To update, unpack the new version over the old one. Old directories in `web/b/` can go after a day or so, when nobody
has an old page open any more.

## The board of the scores, if you want one

Without it the game works, and the page of the board says that the board does not come. It is one file for Node 24,
without packages. It plays every match again before it believes its points, by the rules in `web/b/`: scores of a
version whose directory is gone are refused.

    SCORES_FILE=/var/lib/christ-fighter/scores.json SCORES_BUILDS=/srv/christ-fighter/web/b node server/scores.mjs

It listens on `127.0.0.1:8097`. The game asks for `/scores` at the root of the host, also when it is in a folder. With nginx:

    location = /scores { proxy_pass http://127.0.0.1:8097; }

Anybody can send scores, so put a limit on how many (`limit_req`). The first lines of `server/scores.mjs` say how to
take a name off the board.

## What is not here

The film before the game and those at the top of the Scala Santa: the game goes on without them.

## Licence

GPL-3.0-or-later, see `LICENSE`; the source is <https://github.com/vjt/christ-fighter>. Not ours: three.js (MIT) and the letters,
Barlow Condensed (SIL OFL 1.1). **The music, `assets/music/`, is for non-commercial use only**
([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)).
