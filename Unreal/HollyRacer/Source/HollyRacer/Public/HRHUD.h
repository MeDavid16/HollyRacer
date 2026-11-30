// Holly Wu Race Game - everything on screen, drawn with the Canvas (no widget assets needed):
// race HUD (lap/time, position, item, standings, minimap, drift charge, countdown, messages) and all menus
// (title, main, racer, kart, cup, track, options, pause, results, cup results). Text uses the runtime Roboto
// font at exact pixel sizes with an outline, so it stays sharp and readable at any resolution.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "HRHUD.generated.h"

class AHRGameMode;
struct FHRGameDataBundle;
class UHRGameData;

UCLASS()
class HOLLYRACER_API AHRHUD : public AHUD
{
	GENERATED_BODY()
public:
	virtual void DrawHUD() override;

private:
	enum EAlign : uint8 { Left, Center, Right };
	void Panel(float X, float Y, float W, float H, const FLinearColor& C = FLinearColor(0.02f, 0.015f, 0.06f, 0.97f));
	void Frame(float X, float Y, float W, float H, const FLinearColor& C, float T);
	void Gradient(float X, float Y, float W, float H, const FLinearColor& Top, const FLinearColor& Bottom);
	/** Px = text height in pixels at 1080p (scaled with the screen). */
	void Txt(const FString& S, float X, float Y, const FLinearColor& C, float Px, EAlign Align = Left, bool bBold = true);
	float TextW(const FString& S, float Px, bool bBold = true);
	/** Draws S word-wrapped to MaxW; returns the height used. */
	float TxtWrap(const FString& S, float X, float Y, float MaxW, const FLinearColor& C, float Px, bool bBold = false, int32 MaxLines = 3);
	void Bar(float X, float Y, float W, float H, float Frac, const FLinearColor& C);
	// kept for the race HUD: Scale 1 = 30 px
	void Text(const FString& S, float X, float Y, const FLinearColor& C, float Scale = 1.f, bool bCenter = false) { Txt(S, X, Y, C, 30.f * Scale, bCenter ? Center : Left); }

	void DrawRace(const AHRGameMode* GM, const FHRGameDataBundle& D);
	void DrawHeader(const FString& Title, const FString& Sub);
	void DrawHints(const FString& Hints);
	void DrawList(const TArray<FString>& Items, const TArray<FString>& Subs, int32 Sel, float X, float Y, float W, float RowH);
	void DrawTitle(const AHRGameMode* GM);
	void DrawMain(const AHRGameMode* GM, const UHRGameData& G);
	void DrawRacer(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G);
	void DrawKart(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G);
	void DrawCup(const AHRGameMode* GM, const FHRGameDataBundle& D);
	void DrawTrack(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G);
	void DrawOptions(const AHRGameMode* GM, const UHRGameData& G);
	void DrawPause(const AHRGameMode* GM, const FHRGameDataBundle& D);
	void DrawResults(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G);
	void DrawCupResults(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G);

	UPROPERTY(Transient) TObjectPtr<UObject> FontObj;
	float UI = 1.f; // scale relative to 1080p
	float W = 1920.f, H = 1080.f;
};
