# Installer

`setup-stub.exe` is a ~200 KB Windows program (source: `setup.c`, zip reading by [miniz](https://github.com/richgel999/miniz), MIT licence in `miniz-LICENSE.txt`).
`Tools/Package.bat` appends the game zip to it to make **HollyWuRaceGame-Setup.exe**, then runs a silent test install.

What the installer does: asks once, unpacks to `%LOCALAPPDATA%\Programs\Holly Wu Race Game` (no admin rights),
adds Desktop and Start menu shortcuts, registers in **Settings > Apps** with an uninstaller, then offers to start the game.

Rebuild the stub after editing `setup.c` (works on Linux, macOS or Windows with [zig](https://ziglang.org), e.g. `pip install ziglang`):

```
python -m ziglang cc -target x86_64-windows-gnu -O2 -municode -Wl,--subsystem,windows setup.c miniz.c setup.rc ^
  -lole32 -luuid -lshell32 -lcomctl32 -ladvapi32 -luser32 -lgdi32 -o setup-stub.exe
```

The installer isn't code-signed, so Windows SmartScreen may say "Windows protected your PC" the first time:
click **More info > Run anyway**.
