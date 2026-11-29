# Notes for AI agents working on HollyRacer

Holly Wu Race Game: a kart racer made for the owner's daughter, Holly. Keep everything family-friendly.

## Layout
- `web/`: finished browser game (three.js r128, no build step). It is the reference for gameplay, look and feel.
- `Unreal/HollyRacer/`: Unreal Engine 5.8 C++ project (in progress). Read `Unreal/README.md` first.

## Browser version: how to test
```
cd web && npm install && pip install playwright && playwright install chromium
python3 -m http.server 8765 &          # tests expect this port
python3 tools/err.py 20000             # boot, prints page errors
python3 tools/race.py 0,5,10,15,20     # full AI races; every kart must finish
python3 tools/qa.py && python3 tools/ui.py && python3 tools/mobile.py && python3 tools/perf.py
```

## Unreal version: how to test
- Without Unreal (any OS with g++/clang and node): `sh Unreal/Tools/simcheck/run.sh`. It must print `all tracks OK`.
- With Unreal 5.8 on Windows: `Unreal\Tools\RunTests.bat`. It builds HollyRacerEditor, then runs automation tests `HollyRacer.*` headless. Results go to `Unreal/TestResults/index.json`.
- In game, console commands are `HRTrack N`, `HRAutopilot 1`, `HRSimulate 200`, `HRReport` (the latter logs `HRReport ...` lines).

## Rules
- Gameplay logic belongs in `HRSim.cpp` (pure, deterministic, no UObjects) so it stays testable headless. Actors only mirror sim state.
- Units: sim uses meters; actors use centimeters (×100). Unreal axes: X forward, Y right; sim heading 0 = +X, positive = turn right.
- Track data comes only from `web/tracks.js` via `Unreal/Tools/export_data.mjs`. Never hand-edit `HollyRacer.json`.
- After any gameplay change, run simcheck plus the Unreal tests. Add a test for new items or hazards.
- Don't commit `Binaries/`, `Intermediate/`, `Saved/`, `DerivedDataCache/` or `node_modules/`.
