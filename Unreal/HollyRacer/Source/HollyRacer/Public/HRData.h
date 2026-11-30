// Holly Wu Race Game - shared game data (tracks, racers, karts, items) loaded from Content/Data/HollyRacer.json.
// The JSON is generated from the browser version by Unreal/Tools/export_data.mjs, so both versions share layouts and stats.
#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "HRData.generated.h"

USTRUCT(BlueprintType)
struct FHRTrackTheme
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly) TArray<FLinearColor> Sky;        // zenith, horizon, sun-side (sRGB from data)
	UPROPERTY(BlueprintReadOnly) FLinearColor Fog = FLinearColor::Gray;
	UPROPERTY(BlueprintReadOnly) float FogDensity = 0.002f;       // per meter (browser units)
	UPROPERTY(BlueprintReadOnly) FLinearColor SunColor = FLinearColor::White;
	UPROPERTY(BlueprintReadOnly) float SunIntensity = 2.5f;
	UPROPERTY(BlueprintReadOnly) float SunElevation = 0.6f;       // radians
	UPROPERTY(BlueprintReadOnly) float SunAzimuth = 0.0f;         // radians
	UPROPERTY(BlueprintReadOnly) FString Ground;                  // grass, city, snow, sand, moss, stone, river
	UPROPERTY(BlueprintReadOnly) FLinearColor GroundColor = FLinearColor::Green;
	UPROPERTY(BlueprintReadOnly) FLinearColor Road = FLinearColor::Gray;
	UPROPERTY(BlueprintReadOnly) FLinearColor CurbA = FLinearColor::Red;
	UPROPERTY(BlueprintReadOnly) FLinearColor CurbB = FLinearColor::White;
	UPROPERTY(BlueprintReadOnly) FLinearColor Wall = FLinearColor::Gray;
	UPROPERTY(BlueprintReadOnly) FString WallType;
	UPROPERTY(BlueprintReadOnly) bool bNight = false;
	UPROPERTY(BlueprintReadOnly) bool bWet = false;
	UPROPERTY(BlueprintReadOnly) float Exposure = 1.f;
};

USTRUCT(BlueprintType)
struct FHRMusicDef
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly) FString Scale = TEXT("penta"); // yo, in, penta, minpenta, major, pelog
	UPROPERTY(BlueprintReadOnly) int32 Root = 50;                // MIDI note
	UPROPERTY(BlueprintReadOnly) int32 Bpm = 140;
	UPROPERTY(BlueprintReadOnly) FString Lead = TEXT("koto");   // shaku, koto, synthkoto, erhu, haegeum, piri, gayageum, kulintang, gamelan, rondalla, synth
	UPROPERTY(BlueprintReadOnly) int32 Seed = 1;
};

USTRUCT(BlueprintType)
struct FHRTrackDef
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly) FString Id;
	UPROPERTY(BlueprintReadOnly) int32 Cup = 0;
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) FString Sub;
	UPROPERTY(BlueprintReadOnly) float Width = 24.f;              // meters
	UPROPERTY(BlueprintReadOnly) float WallOffset = 11.f;         // meters beyond road edge
	UPROPERTY(BlueprintReadOnly) FHRTrackTheme Theme;
	UPROPERTY(BlueprintReadOnly) TArray<FString> Hazards;
	UPROPERTY(BlueprintReadOnly) FHRMusicDef Music;
	UPROPERTY(BlueprintReadOnly) TArray<FVector2D> Points;        // meters, Unreal X/Y, closed loop, ~2 m spacing
};

USTRUCT(BlueprintType)
struct FHRRacerDef
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly) FString Id;
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) FString Species;
	UPROPERTY(BlueprintReadOnly) FLinearColor Color = FLinearColor::Red;
	UPROPERTY(BlueprintReadOnly) FLinearColor Fur = FLinearColor::White;
	UPROPERTY(BlueprintReadOnly) FLinearColor Fur2 = FLinearColor::White;
	UPROPERTY(BlueprintReadOnly) FString Kart;
	UPROPERTY(BlueprintReadOnly) int32 Spd = 3;
	UPROPERTY(BlueprintReadOnly) int32 Acc = 3;
	UPROPERTY(BlueprintReadOnly) int32 Han = 3;
	UPROPERTY(BlueprintReadOnly) bool bHidden = false;
};

USTRUCT(BlueprintType)
struct FHRKartDef
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly) FString Id;
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) float Size = 1.f;
	UPROPERTY(BlueprintReadOnly) int32 Spd = 0;
	UPROPERTY(BlueprintReadOnly) int32 Acc = 0;
	UPROPERTY(BlueprintReadOnly) int32 Han = 0;
	UPROPERTY(BlueprintReadOnly) FString Desc;
	UPROPERTY(BlueprintReadOnly) bool bHidden = false;
};

USTRUCT(BlueprintType)
struct FHRItemDef
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly) FString Id;
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) FString Kind;
	UPROPERTY(BlueprintReadOnly) FString Desc;
};

USTRUCT(BlueprintType)
struct FHRCupDef
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly) FString Name;
	UPROPERTY(BlueprintReadOnly) FString Sub;
	UPROPERTY(BlueprintReadOnly) FLinearColor Color = FLinearColor::Red;
	UPROPERTY(BlueprintReadOnly) TArray<int32> Tracks;
};

/** Plain data bundle; can be loaded without a running game (used by automation tests). */
struct HOLLYRACER_API FHRGameDataBundle
{
	TArray<FHRTrackDef> Tracks;
	TArray<FHRRacerDef> Racers;
	TArray<FHRKartDef> Karts;
	TArray<FHRItemDef> Items;
	TArray<FHRCupDef> Cups;

	bool LoadFromFile(const FString& Path, FString& OutError);
	bool LoadFromString(const FString& Json, FString& OutError);
	static FString DefaultPath();
	const FHRKartDef* FindKart(const FString& Id) const;
};

/** Game-instance subsystem that loads the data once and remembers the player's choices between maps. */
UCLASS()
class HOLLYRACER_API UHRGameData : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	const FHRGameDataBundle& Data() const { return Bundle; }

	UFUNCTION(BlueprintPure, Category = "HollyRacer") int32 NumTracks() const { return Bundle.Tracks.Num(); }
	UFUNCTION(BlueprintPure, Category = "HollyRacer") FHRTrackDef GetTrack(int32 Index) const;

	// Selections that carry over when the next track map loads
	UPROPERTY(BlueprintReadWrite, Category = "HollyRacer") int32 SelectedTrack = 0;
	UPROPERTY(BlueprintReadWrite, Category = "HollyRacer") int32 SelectedRacer = 0;
	UPROPERTY(BlueprintReadWrite, Category = "HollyRacer") FString SelectedKart;
	UPROPERTY(BlueprintReadWrite, Category = "HollyRacer") int32 EngineClass = 100; // 50 / 100 / 150 cc
	UPROPERTY(BlueprintReadWrite, Category = "HollyRacer") int32 Laps = 3;
	bool bMenuDone = false;  // player has left the menus and is racing
	bool bTitleShown = false; // title screen shown once per session

	// Game mode and Grand Prix progress (kept between track maps)
	enum EMode : uint8 { GrandPrix, QuickRace, TimeTrial };
	EMode Mode = QuickRace;
	int32 Cup = 0, CupRace = 0;
	TArray<int32> GPPoints;          // per racer index
	TArray<int32> GPPrevPoints;      // before the current race (restart keeps the standings fair)
	bool bGPScored = false;          // points for the current race already added

	// Options (saved to GameUserSettings.ini)
	float MusicVolume = 0.7f, SfxVolume = 0.8f;
	TMap<FString, double> BestTimes; // time trial best per track id
	void LoadSettings();
	void SaveSettings() const;

private:
	FHRGameDataBundle Bundle;
};
