Christ Fighter on the TV, with a pad, for a PC with [Batocera](https://batocera.org) 44 (x86_64).

1. Download `Christ-Fighter.squashfs`.
2. Put it in `roms/ports` of the Batocera share (`/userdata/roms/ports`).
3. In the menu: Game settings, Update game lists. The game is in Ports.

It shows the live page, <https://fight.diomaiale.com/>: it needs the internet, and there is nothing to update here when the game changes.
The WebKit inside is that of the day the file was built: it is built again at every [release](https://github.com/vjt/christ-fighter/releases/latest) of the game.
To leave, the usual exit hotkey. NO GRAZIE, on the notice that the game opens with, leaves too.

Inside: WebKitGTK and the libraries that Batocera lacks, from Debian 13, with their licences and versions in `licenses/`; the sources are those packages of Debian. The game runs as the user `batocera`, not as root. Made by [tools/batocera/](https://github.com/vjt/christ-fighter/tree/main/tools/batocera).
