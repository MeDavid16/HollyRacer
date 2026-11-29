@echo off
REM Holly Wu Race Game - build the Unreal project and run every automated test (no GPU needed).
REM Usage:  Tools\RunTests.bat ["C:\Program Files\Epic Games\UE_5.8"]
setlocal
set "UE=%~1"
if "%UE%"=="" set "UE=C:\Program Files\Epic Games\UE_5.8"
set "PROJ=%~dp0..\HollyRacer\HollyRacer.uproject"
set "OUT=%~dp0..\TestResults"
echo Building HollyRacerEditor...
call "%UE%\Engine\Build\BatchFiles\Build.bat" HollyRacerEditor Win64 Development -Project="%PROJ%" -WaitMutex || (echo BUILD FAILED & exit /b 1)
echo Running automation tests HollyRacer.* ...
"%UE%\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "%PROJ%" -ExecCmds="Automation RunTests HollyRacer; Quit" -unattended -nullrhi -nosplash -nosound -NoP4 -log -ReportExportPath="%OUT%"
set ERR=%ERRORLEVEL%
echo Results: %OUT%\index.json   (exit code %ERR%)
exit /b %ERR%
