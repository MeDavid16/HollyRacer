// Holly Wu Race Game - on-screen HUD drawn with the Canvas (no widget assets needed).
// Lap/time, position, item slot, standings with gaps, minimap, countdown, messages, results, controls.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "HRHUD.generated.h"

UCLASS()
class HOLLYRACER_API AHRHUD : public AHUD
{
	GENERATED_BODY()
public:
	virtual void DrawHUD() override;

private:
	void Panel(float X, float Y, float W, float H, const FLinearColor& C = FLinearColor(0.015f, 0.01f, 0.04f, 0.97f));
	void Text(const FString& S, float X, float Y, const FLinearColor& C, float Scale = 1.f, bool bCenter = false, UFont* Font = nullptr);
	void DrawMenu(const class AHRGameMode* GM, const struct FHRGameDataBundle& D);
	float UI = 1.f; // scale relative to 1080p
};
