// Holly Wu Race Game - runs a race: owns the simulation, spawns the track and karts, feeds input, handles restart/next track.
// Console commands (press ` in game) for testing: HRTrack 5, HRAutopilot 1, HRSimulate 30, HRLaps 1, HRReport
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "HRSim.h"
#include "HRGameMode.generated.h"

class AHRKart;
class AHRTrackActor;
class UHRSynth;
enum class EHRSfx : uint8;

/** Which full-screen menu (or overlay) is showing. None = racing. */
enum class EHRScreen : uint8 { None, Title, Main, Racer, Kart, Cup, Track, Options, Pause, Results, CupResults };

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
	EHRScreen GetScreen() const { return Screen; }
	int32 GetSel() const { return Sel; }
	int32 GetMenuTrack() const { return MenuTrack; }
	int32 GetMenuCup() const { return MenuCup; }
	float ScreenAge() const { return ScreenTime; }
	int32 GraphicsLevel() const;           // 0 auto, 1 low .. 4 epic
	bool IsWindowed() const;
	TArray<FString> ScreenItems() const;   // labels of the list on the current screen
	TArray<int32> GPOrder() const;         // racer indices sorted by cup points
	static TArray<int32> VisibleRacers(const FHRGameDataBundle& D);
	static TArray<FString> KartChoices(const FHRGameDataBundle& D, int32 Racer); // "" = the racer's own kart (not listed twice)
	static constexpr int32 Points[8] = { 15, 12, 10, 8, 6, 4, 2, 1 };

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
	void SetScreen(EHRScreen S, int32 InSel = 0);
	void BeginRace(int32 TrackIdx);
	void ShowResults();
	void ChangeOption(int32 Row, int32 Dir);
	void Sfx(EHRSfx S, float Vol = 1.f);
	void PlayMusic(int32 TrackIdx, bool bMenu);
	class UHRGameData* GD() const;
	void Say(const FString& Text, const FLinearColor& Color = FLinearColor::White);

	FHRRaceSim RaceSim;
	UPROPERTY(Transient) TArray<TObjectPtr<AHRKart>> KartActors;
	UPROPERTY(Transient) TObjectPtr<AHRTrackActor> TrackActor;
	TArray<FHRMessage> Msgs;
	int32 Track = -1;
	int32 OptionTrack = -1;
	bool bAutopilot = false;
	bool bInMenu = false;
	EHRScreen Screen = EHRScreen::None, OptionsReturn = EHRScreen::Main;
	int32 Sel = 0, MenuTrack = 0, MenuCup = 0;
	float ScreenTime = 0;
	UPROPERTY(Transient) TObjectPtr<UHRSynth> Synth;
	int32 MusicTrack = -2; bool bMusicMenu = false; float MusicDelay = -1; int32 PendingMusic = -1;
	double PrevSimTime = -3; float PrevRoulette = 0, RouletteTick = 0; bool bFinishMusic = false;
	double LapStart = 0, BestLapTime = 0;
	int32 LastPlayerLap = 0;
	float Clock = 0;
};
