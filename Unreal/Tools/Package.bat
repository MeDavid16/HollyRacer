@echo off
rem Holly Wu Race Game - builds the Windows game (Shipping) and zips it into ONE file:
rem   Unreal\Package\HollyWuRaceGame-Windows.zip
rem Close the Unreal Editor first. First run takes a while (shaders are compiled once).
setlocal
set UE=C:\Program Files\Epic Games\UE_5.8
set ROOT=%~dp0..
set PROJ=%ROOT%\HollyRacer\HollyRacer.uproject
set OUT=%ROOT%\Package
set LOG=%OUT%\package_log.txt
if not exist "%OUT%" mkdir "%OUT%"
echo RUNNING > "%OUT%\status.txt"
if exist "%OUT%\Windows" rmdir /s /q "%OUT%\Windows"

call "%UE%\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun -project="%PROJ%" -noP4 -platform=Win64 -clientconfig=Shipping -build -cook -stage -pak -iostore -compressed -prereqs -archive -archivedirectory="%OUT%" -nodebuginfo -utf8output -unattended > "%LOG%" 2>&1
if errorlevel 1 (
  echo FAILED > "%OUT%\status.txt"
  echo Build failed - see %LOG%
  goto :eof
)

rem a short read-me inside the zip
(
echo Holly Wu Race Game
echo ==================
echo 1. Unzip this folder anywhere ^(for example your Desktop^).
echo 2. Double-click HollyRacer.exe
echo    If Windows asks for the "Microsoft Visual C++ / DirectX" setup, say Yes - it only happens once.
echo.
echo Menu: Up/Down choose, Left/Right change, Enter or gamepad A to race.
echo Drive: W/A/S/D or arrows ^(or a gamepad^). Drift: Space or Shift. Item: E, X or Enter. Look back: C.
echo Pause: Esc or P. In the pause screen: Backspace restart, N/M next/previous track, T menu, Q quit.
echo.
echo Needs Windows 10/11 64-bit and a DirectX 12 graphics card ^(GTX 1060 / RX 580 or newer^).
echo Made with love for Holly.
) > "%OUT%\Windows\READ ME.txt"

if exist "%OUT%\HollyWuRaceGame-Windows.zip" del "%OUT%\HollyWuRaceGame-Windows.zip"
rem rename the folder so the unzipped folder has a friendly name
if exist "%OUT%\Holly Wu Race Game" rmdir /s /q "%OUT%\Holly Wu Race Game"
move "%OUT%\Windows" "%OUT%\Holly Wu Race Game" > nul
tar.exe -a -c -f "%OUT%\HollyWuRaceGame-Windows.zip" -C "%OUT%" "Holly Wu Race Game" >> "%LOG%" 2>&1
if errorlevel 1 ( echo ZIPFAILED > "%OUT%\status.txt" & goto :eof )
for %%A in ("%OUT%\HollyWuRaceGame-Windows.zip") do echo DONE %%~zA > "%OUT%\status.txt"
echo Done: %OUT%\HollyWuRaceGame-Windows.zip
