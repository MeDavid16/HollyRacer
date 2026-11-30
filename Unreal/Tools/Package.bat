@echo off
rem Holly Wu Race Game - builds the Windows game (Shipping) and makes ONE installer file:
rem   Unreal\Package\HollyWuRaceGame-Setup.exe   (double-click to install, adds shortcuts + uninstaller)
rem   Unreal\Package\HollyWuRaceGame-Windows.zip  (same game as a plain zip, optional)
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
echo Start the game with the "Holly Wu Race Game" shortcut on your Desktop or Start menu,
echo or double-click HollyRacer.exe in this folder.
echo    If Windows asks for the "Microsoft Visual C++ / DirectX" setup, say Yes - it only happens once.
echo.
echo Menus: arrow keys or gamepad, Enter or A to select, Esc or B to go back.
echo Modes: Grand Prix ^(5-race cups with points and a trophy^), Quick Race, Time Trial.
echo Drive: W/A/S/D or arrows ^(or a gamepad^). Drift: Space or Shift. Item: E, X or Enter. Look back: C.
echo Pause: Esc, P or the gamepad Start button.
echo To uninstall: Windows Settings ^> Apps ^> Holly Wu Race Game ^> Uninstall.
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

rem single-file installer = small setup program + the zip appended to it
set SETUP=%OUT%\HollyWuRaceGame-Setup.exe
if exist "%SETUP%" del "%SETUP%"
copy /b "%~dp0installer\setup-stub.exe" + "%OUT%\HollyWuRaceGame-Windows.zip" "%SETUP%" > nul
if errorlevel 1 ( echo SETUPFAILED > "%OUT%\status.txt" & goto :eof )

rem self-test: silent install into a temp folder, check the game exe arrived, then clean up
set TEST=%OUT%\_installtest
if exist "%TEST%" rmdir /s /q "%TEST%"
start "" /wait "%SETUP%" /S /NOSHORTCUTS "/D=%TEST%"
if not exist "%TEST%\HollyRacer.exe" ( echo INSTALLTESTFAILED > "%OUT%\status.txt" & echo Installer self-test failed & goto :eof )
if not exist "%TEST%\Uninstall.exe" ( echo INSTALLTESTFAILED > "%OUT%\status.txt" & echo Installer self-test failed & goto :eof )
rmdir /s /q "%TEST%"

for %%A in ("%SETUP%") do echo DONE %%~zA > "%OUT%\status.txt"
echo Done: %SETUP%
