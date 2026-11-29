# Holly Wu Race Game: Unreal Engine 5.8 version

This folder is the start of the Unreal version. The browser game in `../web` is the finished game and the reference for how everything should look, sound and play.

## What is here, and how far along it is

| Part | File(s) | Status |
|---|---|---|
| Game data: 25 tracks, 9 racers, 9 karts, 21 items, 5 cups | `HollyRacer/Content/Data/HollyRacer.json` (made by `Tools/export_data.mjs` from `web/tracks.js`) | Done. Same layouts as the browser game |
| Race simulation: kart physics, drifting and boost tiers, AI drivers with rubber-banding, laps and positions, item boxes, 11 items | `Source/HollyRacer/Public/HRSim.h`, `Private/HRSim.cpp` | Ported and **verified outside Unreal**: all 25 tracks finish (see "simcheck" below) |
| Track builder: road, curbs, walls, start line, ground, trees or city blocks, mountains, street lamps | `HRTrackActor.*` | Written, needs first compile |
| Lighting: Lumen GI and reflections, Virtual Shadow Maps, Sky Atmosphere, Volumetric Clouds, volumetric fog, MegaLights, per-track sun, fog and exposure | `HRTrackActor::BuildEnvironment`, `Config/DefaultEngine.ini` | Written, needs first compile |
| Karts and drivers, chase camera, keyboard and gamepad controls (Enhanced Input, created in code) | `HRKart.*` | Placeholder shapes, needs real art |
| Race flow, pause, restart, next track, console test commands | `HRGameMode.*` | Written, needs first compile |
| HUD: lap, time, best lap, position, item, standings with gaps, minimap, drift charge, countdown, results | `HRHUD.*` | Written, needs first compile |
| Automated tests (headless) | `Private/Tests/HRTests.cpp` | Written, needs first compile |
| One-click editor setup: material plus 25 maps | `Content/Python/hr_setup.py` | Written, needs a run |
| Music and sound, menus, character and kart models, 10 remaining items, hazards (trains, scooters and so on), fly-over banners, weather | (not started) | See the to-do list below |

Important: this code was written without access to Unreal Engine, so it has **not been compiled yet**. The first build will probably report a handful of small errors (for example an Unreal function renamed between versions). They are normally quick to fix. See step 3.

## 1. Install the tools (one time, about 1–2 hours of downloading)

1. **Epic Games Launcher** (https://store.epicgames.com/download). Sign in, then go to **Unreal Engine → Library → +** and install **5.8**. Under Options, also tick **"Editor symbols for debugging"**.
2. **A C++ compiler.**
   - **Windows:** Visual Studio 2022 Community (free). In the installer, tick **"Game development with C++"**. In Individual components, add **".NET Framework 4.8 SDK"** and the newest **Windows 11 SDK**.
   - **Mac:** Xcode from the App Store. Open it once to accept the license.
3. **Git** and **Node.js 20+**. These are only needed to re-export data or run simcheck.

## 2. Open the project

1. Clone the repository: `git clone https://github.com/MeDavid16/HollyRacer`
2. Right-click `Unreal/HollyRacer/HollyRacer.uproject` and choose **Generate Visual Studio project files** (Mac: **Generate Xcode project**).
3. Double-click `HollyRacer.uproject`. When it asks to rebuild the missing `HollyRacer` module, click **Yes**. The first build takes a few minutes.

## 3. If the build fails

Open `HollyRacer.sln` in Visual Studio and build the **Development Editor / Win64** configuration. Look at the first error in the **Output** window, not the Error List.

Common fixes:
- *"no member named X"*: the function was renamed in 5.8. Search Unreal's source (or ask an AI, see below) for the new name.
- *"cannot open include file"*: add the missing module to `PublicDependencyModuleNames` in `Source/HollyRacer/HollyRacer.Build.cs`.

The game logic (`HRSim.cpp`) is the part least likely to break, because it only uses basic Unreal types and already compiles and runs outside Unreal.

## 4. Build the 25 maps

In the editor: **Tools → Execute Python Script…** and choose `Content/Python/hr_setup.py`.

It creates the material `M_HR_Surface` and maps `L_Track_00` to `L_Track_24`, each with its track and sky already in place. Then press **Play**.

Controls:
- Drive with W/A/S/D or the arrow keys.
- Drift with Space or Shift: hold it while turning, then release for a boost.
- Use an item with E, X or Enter. Look back with C.
- Pause with Esc. Restart with Backspace. N goes to the next track.
- A gamepad works too.

## 5. Test it (you, or an AI)

### a) Automated tests: no graphics card needed

```
Tools\RunTests.bat                 (Windows)
Tools/RunTests.command             (Mac)
```

This builds the project, then runs every `HollyRacer.*` test:
- **Data.AllContentPresent:** 25 tracks, 5 cups, 9 racers, every kart exists, track samples are evenly spaced.
- **Track.GeometryIsDrivable:** no impossible hairpins, sane lap lengths, track position lookups are stable.
- **Physics.AccelerationAndTopSpeed:** karts wait during the countdown and reach racing speed without leaving the road.
- **Items.EveryItemWorks:** each item can be used and leaves the race in a valid state.
- **Race.AllTracksFinish:** a full 3-lap, 8-kart race on every track, where every kart must finish in a plausible time.

Results are written to `Unreal/TestResults/index.json`, and the exit code is non-zero on failure.

### b) Simulation check without Unreal (Linux, Mac or Windows with g++/clang and Node)

```
sh Tools/simcheck/run.sh
```

This compiles the real `HRSim.cpp` against tiny stand-ins for Unreal's basic types and races all 25 tracks. Run it after any gameplay change.

Current output: all 25 tracks OK. Winning times are 105–150 s, every kart finishes, and AI karts have zero wall hits.

### c) Watch a race

`Tools\Playtest.bat 7` opens track 7 with your kart on autopilot.

You can also type these into the in-game console (the ` key):
- `HRTrack 12` jumps to a track.
- `HRAutopilot 1` puts your kart on autopilot.
- `HRLaps 1` sets the number of laps.
- `HRSimulate 200` fast-forwards the race.
- `HRReport` prints the standings to the log.

### d) Let an AI do the testing and finishing

Any coding AI that can run commands on your computer can work on this project (for example Claude Code, https://claude.com/claude-code). The repository's `AGENTS.md` and `CLAUDE.md` tell it what to run.

1. Install Claude Code on the PC that has Unreal, open a terminal in the repository folder, and run `claude`.
2. Ask, for example: *"Build the Unreal project with Tools\RunTests.bat, fix any compile errors, and make all HollyRacer tests pass."*
3. To let the AI **see and drive the editor** (place art, check how a track looks, take screenshots), enable Unreal 5.8's official **MCP plugin**: Edit → Plugins, search "MCP". Then connect your AI tool to it as its instructions describe. With that connection the AI can open maps, run Play-In-Editor, take screenshots and adjust lighting itself.

## Free Fab assets used (not stored in Git)

Large and licensed per user, so add them once from the editor: **Window → Fab**, search the name, choose High quality and click **Add to Project**. The code picks them up automatically; without them it falls back to the tinted placeholder surfaces.

| Asset (all free, Quixel Megascans) | Used for |
|---|---|
| Asphalt Road | every road surface |
| Grass | ground on green tracks (grass, moss, river themes) |
| Megaplants: Black Alder | default trees beside green tracks (needs the Procedural Vegetation Editor plugin and Nanite Foliage, both already enabled) |
| Megaplants: Yoshino Cherry | cherry blossoms (Sakura, Kyoto, Gyeongbok, Seoul, Jinhae-style tracks) |
| Megaplants: Giant Bamboo | bamboo groves (Sun Moon Lake, Banaue, Jiufen and similar) |
| Alexandra Palm | palms on tropical tracks (Singapore, Manila, Jeju, Busan, Sentosa) |
| Sharp Cliff | mountain ring behind every track, plus rock outcrops on Taroko, Seorak, Fuji, Mayon, Jiufen, Banaue |

Which tree set each track uses is in `TreesFor()` in `HRTrackActor.cpp`. Realistic Asian buildings are only available as paid packs on Fab, so the buildings are still procedural.

After adding assets, run `Content/Python/hr_setup.py` again to rebuild the maps.

## 6. To-do list to reach the browser game's level

In a sensible order:

1. **Compile, run the tests, build the maps** (steps 2–5).
2. **Real art.** Free, high-quality assets are on **Fab** (fab.com, built into the editor: Window → Fab). Quixel Megascans asphalt, grass, rocks, trees and Japanese/Korean buildings are free for Unreal use.
   - Assign a road material on each map's **HRTrackActor**: Details → Road Material / Ground Material. A material with a `Color` parameter is tinted per track.
   - For trees and buildings, replace the placeholder instances in `HRTrackActor::BuildScenery` with your meshes. The **Procedural Vegetation Editor** in 5.8 can also grow forests around the track.
3. **Karts and characters.** Done procedurally in C++: `HRKartArt.cpp` builds the 9 food karts (sushi, taiyaki, ramen, watermelon, dumpling, boba, mochi, takoyaki, Holly) and the 9 animal drivers with vertex-coloured meshes, real wheels that spin and steer, and a head that turns into corners. To go further, sculpted/rigged models can replace them later.
4. **Sound and music.** The browser version composes its music live (`web/audio.js`: per-track scale, tempo and lead instrument). Recreate it with **MetaSounds**, or record the browser music and import it as audio files. Hook sounds to the sim events in `AHRGameMode::HandleEvents` (Hit, Boost, Lap, Pickup and so on).
5. **Effects.** Niagara systems for drift sparks (blue/orange/purple by tier), boost flames, small tyre smoke, rain and snow, and petals. Spawn them from `AHRKart::SyncFromSim`. Skid marks can be decals.
6. **Remaining items and hazards.** Shuriken, Taiko, Bao Bomb, Koi, Wreath, Typhoon, Bamboo, Umbrella, Omamori and Ninja, plus trains, scooters, deer, geysers and the other track hazards. Port them from `web/game.js` (`useItem`, `defend`, `updateHazards`) into `HRSim.cpp`, then add a check to `Items.EveryItemWorks`.
7. **Menus.** Title screen (with the PayPal donate button), cup, character and kart select, and settings, built in UMG. Store choices in `UHRGameData` (SelectedRacer, SelectedKart, EngineClass, Laps) before opening a track map.
8. **Holly touches.** Fly-over cheer banners per track, hidden Holly berries, and the Holly unlock code. All are in the browser version for reference.
9. **Package.** Platforms → Windows → Package Project. The JSON data is staged automatically (`DefaultGame.ini`).

## Keeping both versions in sync

Track layouts, stats and names live in `web/tracks.js`. After changing them, run:

```
cd web && npm install && cd ..
node Unreal/Tools/export_data.mjs
```

This rewrites `HollyRacer.json`. Then rerun simcheck and the tests.
