using UnrealBuildTool;

public class HollyRacerEditorTarget : TargetRules
{
	public HollyRacerEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("HollyRacer");
	}
}
