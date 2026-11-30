# Test scripts (Playwright + headless Chromium)

Setup, from the `web/` folder:

```
npm install                      # local copy of three.js r128 used by the tests
pip install playwright && playwright install chromium
python3 -m http.server 8765      # leave running in another terminal
```

| Script | What it checks |
|---|---|
| `err.py 20000` | Boots the game and prints any page errors |
| `race.py 0,1,2` | Simulates full 8-kart races on the given track indexes (0–24) |
| `qa.py` | Menus, pause, restart, Grand Prix results, Time Trial |
| `ui.py` | Clicks through every menu and screenshot to /tmp/u_*.png |
| `mobile.py` | Phone-sized viewport, touch controls |
| `perf.py` | Draw calls, triangles, simulation cost per track |
| `fly.py`, `view.py`, `title.py` | Screenshots (fly-over banners, sea/night views, title screen) |
| `replay.py` | Daily Challenge, Time Trial ghost save and playback, Mirror race, a full GP for a trophy, sticker unlocks and menu screenshots |
| `shots.py prefix 0,1,2` | Two in-race screenshots per track to `/tmp/prefix_<n>a/b.png` |
