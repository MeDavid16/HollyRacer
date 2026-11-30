// Holly Wu Race Game - runs a race: owns the simulation, spawns the track and karts, feeds input, handles restart/next track.
// Console commands (press ` in game) for testing: HRTrack 5, HRAutopilot 1, HRSimulate 30, HRLaps 1, HRReport
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "HRSim.h"
#include "HRGameMode.generated.h"

class AHRKart;
class AHRTrackActor;

USTRUCT()
struct FHRMessage { GENERATED_BODY() FString Text; float T = 0; FLinearColor Color = FLinearColor::White; };

UCLASS()
class HOLLYRACER_API AHRGameMode : public AGameModeBase
{
	GENERATED_BODY()
public:
	AHRGameMode();
	virtual void InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage) override;
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void RestartPlayer(AController* NewPlayer) override {} // karts are spawned by StartRace

	const FHRRaceSim& Sim() const { return RaceSim; }
	const FHRGameDataBundle* Data() const;
	const TArray<FHRMessage>& Messages() const { return Msgs; }
	double BestLap() const { return BestLapTime; }
	double CurrentLapTime() const { return RaceSim.Time - LapStart; }
	bool IsPaused() const;
	int32 TrackIndex() const { return Track; }
	bool InMenu() const { return bInMenu; }
	int32 GetMenuRow() const { return MenuRow; }
	int32 GetMenuTrack() const { return MenuTrack; }
	static constexpr int32 MenuRows = 6; // track, racer, kart, speed, laps, start

	UFUNCTION(Exec) void HRTrack(int32 Index);
	UFUNCTION(Exec) void HRAutopilot(bool bOn);
	UFUNCTION(Exec) void HRSimulate(float Seconds);
	UFUNCTION(Exec) void HRLaps(int32 InLaps);
	UFUNCTION(Exec) void HRReport();
	UFUNCTION(BlueprintCallable, Category = "HollyRacer") void RestartRace();
	UFUNCTION(BlueprintCallable, Category = "HollyRacer") void OpenTrack(int32 Index);

private:
	void StartRace();
	void HandleEvents();
	void HandleKeys();
	void HandleMenuKeys(class APlayerController* PC);
	void EnterMenu();
	void QuitGame();
	void Say(const FString& Text, const FLinearColor& Color = FLinearColor::White);

	FHRRaceSim RaceSim;
	UPROPERTY(Transient) TArray<TObjectPtr<AHRKart>> KartActors;
	UPROPERTY(Transient) TObjectPtr<AHRTrackActor> TrackActor;
	TArray<FHRMessage> Msgs;
	int32 Track = -1;
	int32 OptionTrack = -1;
	bool bAutopilot = false;
	bool bInMenu = false;
	int32 MenuRow = 0;
	int32 MenuTrack = 0;
	double LapStart = 0, BestLapTime = 0;
	int32 LastPlayerLap = 0;
	float Clock = 0;
};
