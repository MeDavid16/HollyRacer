using UnrealBuildTool;

public class HollyRacerTarget : TargetRules
{
	public HollyRacerTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("HollyRacer");
	}
}
