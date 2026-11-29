#!/bin/sh
# Holly Wu Race Game - build the Unreal project and run every automated test on macOS (no GPU needed).
# Usage:  Tools/RunTests.command ["/Users/Shared/Epic Games/UE_5.8"]
UE="${1:-/Users/Shared/Epic Games/UE_5.8}"
HERE="$(cd "$(dirname "$0")" && pwd)"
PROJ="$HERE/../HollyRacer/HollyRacer.uproject"
OUT="$HERE/../TestResults"
"$UE/Engine/Build/BatchFiles/Mac/Build.sh" HollyRacerEditor Mac Development -Project="$PROJ" -WaitMutex || { echo "BUILD FAILED"; exit 1; }
"$UE/Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor" "$PROJ" -ExecCmds="Automation RunTests HollyRacer; Quit" -unattended -nullrhi -nosplash -nosound -log -ReportExportPath="$OUT"
echo "Results: $OUT/index.json"
