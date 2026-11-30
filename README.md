# HollyRacer — Holly Wu Race Game

A kart racing game made for Holly Wu: 25 tracks across five cups (Japan, Taiwan, Korea, Singapore, Philippines), 9 racers including a hidden one, 9 karts, 21 items, Grand Prix, Quick Race and Time Trial.

## Download and play (Windows)

1. Go to **[Releases](https://github.com/MeDavid16/HollyRacer/releases/latest)** and download **HollyWuRaceGame-Windows.zip** (one file).
2. Right-click it → **Extract All…**
3. Open the **Holly Wu Race Game** folder and double-click **HollyRacer.exe**.

The first launch measures your PC once and picks matching graphics settings. If Windows asks to install the Microsoft Visual C++ / DirectX runtime, say Yes (one time only).
Needs Windows 10/11 64-bit and a DirectX 12 graphics card (GTX 1060 / RX 580 or newer).

In the game: **Up/Down** choose, **Left/Right** change track, racer, kart, speed and laps, **Enter** (or gamepad A) to race.
Drive with W/A/S/D or the arrows (or a gamepad), Space/Shift to drift, E/X/Enter for items, C to look back.
Esc/P pauses; from the pause screen: Backspace restart, N/M next/previous track, T menu, Q quit.

No install? The browser version below runs on any computer, phone or tablet.

## Folders

| Folder | What it is | Status |
|---|---|---|
| `web/` | The browser version (three.js). This is the finished, playable game. | Complete, tested |
| `Unreal/` | The Unreal Engine 5.8 version (photo-real tracks, 3D karts and drivers) | Complete, packaged for Windows. Build notes in `Unreal/README.md` |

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
