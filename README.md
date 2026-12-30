# Sea Slime Van Dash

Two games for Phil ("Sea Slime"): a 3D browser game and an NES game.

**Play the 3D game:** https://code-monkey95.github.io/sea-slime-van-dash/

## 3D game (`3d/`)

Three.js, plain JavaScript, no build step.

**Play locally:** browsers block modules opened straight from disk, so run a tiny server in the `3d` folder:

    cd 3d
    python3 -m http.server 8000

then open http://localhost:8000 (works on Windows and Mac).

**Play online:** turn on GitHub Pages (Settings → Pages → Deploy from branch → `main` / root). The included workflow also publishes `3d/` to Pages on every push, so the link always has the latest version.

Everything is in `3d/game.js`:
- town layout and buildings: the `for (const [bx, bz] of blocks)` loop
- skate park: `SK` and `skateH()`
- mountain, slalom gates, rails: `snowH()`, `places.gates`, `places.rails`
- people and jobs: `npc(...)` calls and `MISSIONS`
- driving: `drive()`; on foot / blades / bike: `moveFoot()`; snowboard: `moveBoard()`
- Spain road trip: `startRoad()` / `roadUpdate()`
- music and sounds: `song()`, `jingle()`, `sfx()`

## NES game (`nes/`)

6502 assembly for ca65 (cc65). UxROM mapper, 128 KB.

Build:

    ca65 -g van.s -o van.o
    ld65 -C uxrom.cfg van.o -o SeaSlimeVanDash.nes

The `.py` files regenerate the graphics (`assets.py`, `road_assets.py`, `scenes.py`) and music (`music.py`). The generated files are already included, so you only need them if you change graphics or music.

`SeaSlimeVanDash.nes` is the latest built ROM: copy it to `roms/nes/` on the handheld's SD card.
