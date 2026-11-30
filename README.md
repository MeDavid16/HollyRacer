# HollyRacer — Holly Wu Race Game

A kart racing game made for Holly Wu: 25 tracks across five cups (Japan, Taiwan, Korea, Singapore, Philippines), 9 racers including a hidden one, 9 karts, 21 items, Grand Prix, Quick Race and Time Trial.

## Download and play (Windows)

1. Download **HollyWuRaceGame-Setup.exe** from **[Releases](https://github.com/MeDavid16/HollyRacer/releases/latest)**. It's one file, so you can also pass it on by USB stick or a file-sharing link.
2. Double-click it and choose **Yes**. It installs in about a minute, with no administrator rights needed, and adds **Holly Wu Race Game** shortcuts to the Desktop and Start menu.
3. Play! The first launch checks your PC and picks matching graphics settings.

Windows may say "Windows protected your PC" because the installer isn't code-signed: click **More info > Run anyway**.
To remove the game: **Settings > Apps > Holly Wu Race Game > Uninstall**. Your best times and options are kept.
Needs Windows 10/11 64-bit and a DirectX 12 graphics card (GTX 1060 / RX 580 or newer).

**In the game:** Grand Prix (5-race cups with points and a trophy), Quick Race, or Time Trial (beat your record). Pick from 9 animal racers and 9 food karts.
Menus work with arrow keys or a gamepad: Enter/A selects, Esc/B goes back.
Drive with W/A/S/D or the arrows (or a gamepad). Drift with Space/Shift, use items with E/X/Enter, look back with C, and pause with P or Start.
Every stage has its own music, played live in the style of its country: shakuhachi and koto in Japan, erhu in Taiwan, haegeum and piri in Korea, city synths in Singapore, and kulintang gongs and rondalla strings in the Philippines.

No Windows PC? The browser version below runs on any computer, phone or tablet.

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

**25 distinct stages.** Each track has its own road paint, curbs, walls, sky, time of day, roadside props, a comedy set-piece and extra obstacles (see `web/stages.js`). Examples: a Hachikō-style dog still waiting beside a vending-machine tower in Shibuya, bowing deer in Kyoto, a stinky-tofu cloud in Shilin, a "ppalli ppalli" sign in Seoul, a giant fines board in Chinatown, a hall of tissue-packet "choped" seats, and a videoke stage in Manila.

**Replay features.**
- **Trophies:** gold, silver and bronze for each cup and cc class, shown on the cup screen.
- **Mirror mode:** unlocked by winning any gold cup.
- **Time Trial ghost:** a see-through replay of your best run on each track.
- **Daily Challenge:** the same track, racer and goal for everyone that day, with a streak counter.
- **Sticker book:** 20 silly achievements, for example "Looked Both Ways (Eventually)" and "Kiasu Champion".

## Testing

See `web/tools/README.md` for the automated playtest scripts (full race simulations on every track, menu and UI checks, mobile and performance checks).

## Support

If you enjoy the game: https://paypal.me/medavid16
