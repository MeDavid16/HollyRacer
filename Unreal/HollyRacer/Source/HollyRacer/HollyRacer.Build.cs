using UnrealBuildTool;

public class HollyRacer : ModuleRules
{
	public HollyRacer(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicDependencyModuleNames.AddRange(new string[] {
			"Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput",
			"ProceduralMeshComponent", "Json", "JsonUtilities",
			"AudioMixer", "SignalProcessing", "Slate", "SlateCore"
		});
	}
}
