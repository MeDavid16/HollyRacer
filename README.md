# HollyRacer — Holly Wu Race Game

A kart racing game made for Holly Wu: 25 tracks across five cups (Japan, Taiwan, Korea, Singapore, Philippines), 9 racers including a hidden one, 9 karts, 21 items, Grand Prix, Quick Race and Time Trial.

## Folders

| Folder | What it is | Status |
|---|---|---|
| `web/` | The browser version (three.js). This is the finished, playable game. | Complete, tested |
| `Unreal/` | The Unreal Engine 5.8 version | Started: race logic verified, rest written but not yet compiled. See `Unreal/README.md` |

## Play the browser version

The game is plain HTML/JS with no build step.

```
cd web
python3 -m http.server 8000
```

Then open http://localhost:8000 in Chrome, Edge or Safari.

To publish it as a website, turn on **GitHub Pages** in this repo (Settings → Pages → Deploy from branch → `main`, folder `/ (root)`). The game will then be at `https://medavid16.github.io/HollyRacer/web/`.

Controls: arrow keys or WASD to drive, Space or Shift to hop and drift, E, X, J, Ctrl or Enter to use an item, C to look behind, Esc or P to pause, M to mute. A gamepad and touch controls also work.

## Testing

See `web/tools/README.md` for the automated playtest scripts (full race simulations on every track, menu and UI checks, mobile and performance checks).

## Support

If you enjoy the game: https://paypal.me/medavid16
