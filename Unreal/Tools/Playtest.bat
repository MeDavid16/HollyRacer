@echo off
REM Holly Wu Race Game - launch one track in a window with the player kart on autopilot (watch it; for a screenshot press ` and type HighResShot 2).
REM Usage:  Tools\Playtest.bat <track 0-24> ["C:\Program Files\Epic Games\UE_5.8"]
setlocal
set "T=%~1"
if "%T%"=="" set "T=0"
set "UE=%~2"
if "%UE%"=="" set "UE=C:\Program Files\Epic Games\UE_5.8"
set "PROJ=%~dp0..\HollyRacer\HollyRacer.uproject"
"%UE%\Engine\Binaries\Win64\UnrealEditor.exe" "%PROJ%" "/Game/Maps/L_Track_00?Track=%T%?Autopilot" -game -windowed -ResX=1600 -ResY=900 -log
