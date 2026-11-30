#include "HRGameMode.h"
#include "HRKart.h"
#include "HRTrackActor.h"
#include "HRHUD.h"
#include "HRData.h"
#include "Engine/World.h"
#include "Engine/Engine.h"
#include "Engine/GameInstance.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/PlayerController.h"
#include "Misc/PackageName.h"
#include "Kismet/KismetSystemLibrary.h"
#include "GameFramework/GameUserSettings.h"

DEFINE_LOG_CATEGORY_STATIC(LogHRGame, Log, All);

AHRGameMode::AHRGameMode()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bTickEvenWhenPaused = true; // so the pause key still works
	DefaultPawnClass = nullptr;
	HUDClass = AHRHUD::StaticClass();
}

const FHRGameDataBundle* AHRGameMode::Data() const
{
	const UGameInstance* GI = GetGameInstance();
	const UHRGameData* D = GI ? GI->GetSubsystem<UHRGameData>() : nullptr;
	return D ? &D->Data() : nullptr;
}

void AHRGameMode::InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage)
{
	Super::InitGame(MapName, Options, ErrorMessage);
	if (UGameplayStatics::HasOption(Options, TEXT("Track"))) OptionTrack = UGameplayStatics::GetIntOption(Options, TEXT("Track"), 0);
	if (UGameplayStatics::HasOption(Options, TEXT("Autopilot"))) bAutopilot = true;
}

void AHRGameMode::BeginPlay()
{
	Super::BeginPlay();
#if !WITH_EDITOR
	// First launch of the packaged game: measure the PC once and pick matching quality settings so it runs smoothly
	if (UGameUserSettings* S = GEngine ? GEngine->GetGameUserSettings() : nullptr)
		if (S->GetLastCPUBenchmarkResult() < 0.f) { S->RunHardwareBenchmark(); S->ApplyHardwareBenchmarkResults(); }
#endif
	const UHRGameData* GD = GetGameInstance() ? GetGameInstance()->GetSubsystem<UHRGameData>() : nullptr;
	bInMenu = GD && !GD->bMenuDone && !bAutopilot && OptionTrack < 0;
	StartRace();
	MenuTrack = Track;
}

void AHRGameMode::StartRace()
{
	UHRGameData* GD = GetGameInstance() ? GetGameInstance()->GetSubsystem<UHRGameData>() : nullptr;
	if (!GD || GD->NumTracks() == 0) { UE_LOG(LogHRGame, Error, TEXT("No game data - is Content/Data/HollyRacer.json present?")); return; }

	// Which track? ?Track=N option > a placed AHRTrackActor > map name L_Track_NN > last selection
	Track = GD->SelectedTrack;
	AHRTrackActor* Placed = nullptr;
	for (TActorIterator<AHRTrackActor> It(GetWorld()); It; ++It) { Placed = *It; break; }
	const FString Map = UGameplayStatics::GetCurrentLevelName(this);
	int32 FromMap = -1; if (Map.StartsWith(TEXT("L_Track_"))) FromMap = FCString::Atoi(*Map.RightChop(8));
	if (OptionTrack >= 0) Track = OptionTrack; else if (Placed) Track = Placed->TrackIndex; else if (FromMap >= 0) Track = FromMap;
	Track = FMath::Clamp(Track, 0, GD->NumTracks() - 1);
	GD->SelectedTrack = Track;

	if (Placed && Placed->TrackIndex == Track) TrackActor = Placed;
	else
	{
		if (Placed) Placed->Destroy();
		AHRTrackActor* T = GetWorld()->SpawnActorDeferred<AHRTrackActor>(AHRTrackActor::StaticClass(), FTransform::Identity);
		T->TrackIndex = Track; T->FinishSpawning(FTransform::Identity);
		TrackActor = T;
	}

	FHRRaceSim::FConfig Cfg;
	Cfg.TrackIndex = Track; Cfg.PlayerRacer = GD->SelectedRacer; Cfg.PlayerKart = GD->SelectedKart;
	Cfg.EngineClass = GD->EngineClass; Cfg.Laps = GD->Laps; Cfg.bPlayerIsAI = bAutopilot; Cfg.Seed = 7 + Track;
	FString Err;
	if (!RaceSim.Init(GD->Data(), Cfg, Err)) { UE_LOG(LogHRGame, Error, TEXT("Race init failed: %s"), *Err); return; }

	for (AHRKart* K : KartActors) if (K) K->Destroy();
	KartActors.Reset();
	APlayerController* PC = GetWorld()->GetFirstPlayerController();
	for (const FHRKart& K : RaceSim.Karts)
	{
		AHRKart* A = GetWorld()->SpawnActor<AHRKart>(AHRKart::StaticClass(), FTransform::Identity);
		A->SetupLook(GD->Data().Racers[K.Racer], GD->Data().FindKart(K.KartId), RaceSim.TrackDef.Theme.bNight, K.bPlayer);
		A->SyncFromSim(K, 0.f, 0.f);
		KartActors.Add(A);
		if (K.bPlayer && PC) PC->Possess(A);
	}
	Msgs.Reset(); LapStart = 0; BestLapTime = 0; LastPlayerLap = 0;
	Say(FString::Printf(TEXT("%s"), *RaceSim.TrackDef.Name), FLinearColor(1.f, 0.82f, 0.25f));
	UE_LOG(LogHRGame, Log, TEXT("Race started: track %d %s, %d karts, %d laps"), Track, *RaceSim.TrackDef.Name, RaceSim.Karts.Num(), Cfg.Laps);
}

bool AHRGameMode::IsPaused() const { return UGameplayStatics::IsGamePaused(this); }

void AHRGameMode::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	HandleKeys();
	if (IsPaused() || RaceSim.Karts.Num() == 0 || bInMenu) return;
	Clock += DeltaSeconds;
	FHRInput In;
	if (RaceSim.Karts.IsValidIndex(RaceSim.PlayerIndex()) && KartActors.IsValidIndex(RaceSim.PlayerIndex()))
		In = KartActors[RaceSim.PlayerIndex()]->ConsumeInput();
	RaceSim.Step(DeltaSeconds, In);
	HandleEvents();
	for (int32 i = 0; i < KartActors.Num(); ++i) KartActors[i]->SyncFromSim(RaceSim.Karts[i], DeltaSeconds, Clock);
	if (TrackActor) TrackActor->SyncItems(RaceSim, Clock);
	for (int32 i = Msgs.Num() - 1; i >= 0; --i) { Msgs[i].T -= DeltaSeconds; if (Msgs[i].T <= 0) Msgs.RemoveAt(i); }
}

void AHRGameMode::HandleEvents()
{
	const FHRGameDataBundle* D = Data(); const int32 P = RaceSim.PlayerIndex();
	auto Name = [&](int32 K) { return (D && RaceSim.Karts.IsValidIndex(K)) ? D->Racers[RaceSim.Karts[K].Racer].Name : FString(TEXT("?")); };
	for (const FHREvent& E : RaceSim.Events)
	{
		switch (E.Type)
		{
		case FHREvent::Lap:
			if (E.Kart == P)
			{
				const double LapT = RaceSim.Time - LapStart; LapStart = RaceSim.Time;
				if (E.Value > 1 && (BestLapTime <= 0 || LapT < BestLapTime)) { BestLapTime = LapT; Say(FString::Printf(TEXT("Best lap! %.2fs"), LapT), FLinearColor(0.4f, 1.f, 0.5f)); }
				Say(E.Value == RaceSim.Cfg.Laps ? FString(TEXT("FINAL LAP!")) : FString::Printf(TEXT("Lap %d"), E.Value), FLinearColor(1.f, 0.82f, 0.25f));
			}
			break;
		case FHREvent::Finish:
			if (E.Kart == P) Say(FString::Printf(TEXT("Finished %d%s! Go Holly!"), E.Value, E.Value == 1 ? TEXT("st") : E.Value == 2 ? TEXT("nd") : E.Value == 3 ? TEXT("rd") : TEXT("th")), FLinearColor(1.f, 0.5f, 0.7f));
			break;
		case FHREvent::Hit:
			if (E.Kart == P) Say(FString::Printf(TEXT("Hit by %s!"), HRItemName(E.Item)), FLinearColor(1.f, 0.35f, 0.3f));
			else if (E.Other == P) Say(FString::Printf(TEXT("You hit %s!"), *Name(E.Kart)), FLinearColor(0.5f, 0.9f, 1.f));
			break;
		case FHREvent::Pickup:
			if (E.Kart == P) Say(FString::Printf(TEXT("Got %s"), HRItemName(E.Item)));
			break;
		default: break;
		}
	}
}

void AHRGameMode::HandleKeys()
{
	APlayerController* PC = GetWorld()->GetFirstPlayerController(); if (!PC) return;
	if (bInMenu) { HandleMenuKeys(PC); return; }
	if (IsPaused() && PC->WasInputKeyJustPressed(EKeys::Q)) { QuitGame(); return; }
	if ((IsPaused() || RaceSim.IsFinished()) && (PC->WasInputKeyJustPressed(EKeys::T) || PC->WasInputKeyJustPressed(EKeys::Gamepad_Special_Left))) { EnterMenu(); return; }
	if (PC->WasInputKeyJustPressed(EKeys::Escape) || PC->WasInputKeyJustPressed(EKeys::P) || PC->WasInputKeyJustPressed(EKeys::Gamepad_Special_Right))
		UGameplayStatics::SetGamePaused(this, !IsPaused());
	if (PC->WasInputKeyJustPressed(EKeys::BackSpace) || PC->WasInputKeyJustPressed(EKeys::F5)) RestartRace();
	if (PC->WasInputKeyJustPressed(EKeys::N) && (RaceSim.IsFinished() || IsPaused())) OpenTrack((Track + 1) % FMath::Max(1, Data() ? Data()->Tracks.Num() : 1));
	if (PC->WasInputKeyJustPressed(EKeys::M) && IsPaused()) OpenTrack((Track + Data()->Tracks.Num() - 1) % Data()->Tracks.Num());
}

void AHRGameMode::EnterMenu()
{
	if (UHRGameData* GD = GetGameInstance()->GetSubsystem<UHRGameData>()) GD->bMenuDone = false;
	UGameplayStatics::SetGamePaused(this, false);
	bInMenu = true; MenuRow = 0; MenuTrack = Track;
	StartRace();
}

void AHRGameMode::QuitGame()
{
	UKismetSystemLibrary::QuitGame(this, GetWorld()->GetFirstPlayerController(), EQuitPreference::Quit, false);
}

void AHRGameMode::HandleMenuKeys(APlayerController* PC)
{
	UHRGameData* GD = GetGameInstance()->GetSubsystem<UHRGameData>(); const FHRGameDataBundle* D = Data();
	if (!GD || !D) return;
	auto Any = [PC](std::initializer_list<FKey> Keys) { for (const FKey& K : Keys) if (PC->WasInputKeyJustPressed(K)) return true; return false; };
	if (Any({ EKeys::Escape })) { QuitGame(); return; }
	if (Any({ EKeys::Up, EKeys::W, EKeys::Gamepad_DPad_Up })) MenuRow = (MenuRow + MenuRows - 1) % MenuRows;
	if (Any({ EKeys::Down, EKeys::S, EKeys::Gamepad_DPad_Down })) MenuRow = (MenuRow + 1) % MenuRows;
	const int32 Dir = Any({ EKeys::Right, EKeys::D, EKeys::Gamepad_DPad_Right, EKeys::Gamepad_RightShoulder }) ? 1 : Any({ EKeys::Left, EKeys::A, EKeys::Gamepad_DPad_Left, EKeys::Gamepad_LeftShoulder }) ? -1 : 0;
	bool bRespawn = false;
	if (Dir != 0)
	{
		switch (MenuRow)
		{
		case 0: MenuTrack = (MenuTrack + Dir + D->Tracks.Num()) % D->Tracks.Num(); break;
		case 1:
		{
			// step to the next unlocked racer and use that racer's own kart
			int32 R = GD->SelectedRacer;
			for (int32 n = 0; n < D->Racers.Num(); ++n) { R = (R + Dir + D->Racers.Num()) % D->Racers.Num(); if (!D->Racers[R].bHidden) break; }
			GD->SelectedRacer = R; GD->SelectedKart.Reset(); bRespawn = true; break;
		}
		case 2:
		{
			TArray<FString> Ids; Ids.Add(FString());
			for (const FHRKartDef& K : D->Karts) if (!K.bHidden) Ids.Add(K.Id);
			const int32 Cur = FMath::Max(0, Ids.IndexOfByKey(GD->SelectedKart));
			GD->SelectedKart = Ids[(Cur + Dir + Ids.Num()) % Ids.Num()]; bRespawn = true; break;
		}
		case 3: GD->EngineClass = FMath::Clamp(GD->EngineClass + Dir * 50, 50, 150); bRespawn = true; break;
		case 4: GD->Laps = FMath::Clamp(GD->Laps + Dir, 1, 5); bRespawn = true; break;
		default: break;
		}
	}
	if (bRespawn) StartRace();
	const bool bStart = Any({ EKeys::Enter, EKeys::SpaceBar, EKeys::Gamepad_FaceButton_Bottom, EKeys::Gamepad_Special_Right });
	if (bStart)
	{
		GD->bMenuDone = true; bInMenu = false;
		if (MenuTrack != Track) OpenTrack(MenuTrack);
		else StartRace();
	}
}

void AHRGameMode::Say(const FString& Text, const FLinearColor& Color)
{
	FHRMessage M; M.Text = Text; M.T = 2.6f; M.Color = Color; Msgs.Add(M);
	if (Msgs.Num() > 4) Msgs.RemoveAt(0);
}

void AHRGameMode::RestartRace()
{
	UGameplayStatics::SetGamePaused(this, false);
	StartRace();
}

void AHRGameMode::OpenTrack(int32 Index)
{
	if (UHRGameData* GD = GetGameInstance()->GetSubsystem<UHRGameData>()) GD->SelectedTrack = Index;
	UGameplayStatics::SetGamePaused(this, false);
	const FString Map = FString::Printf(TEXT("/Game/Maps/L_Track_%02d"), Index);
	if (FPackageName::DoesPackageExist(Map)) UGameplayStatics::OpenLevel(this, FName(*Map));
	else { OptionTrack = Index; StartRace(); } // no saved map yet: rebuild in place
}

void AHRGameMode::HRTrack(int32 Index) { OpenTrack(Index); }
void AHRGameMode::HRAutopilot(bool bOn) { bAutopilot = bOn; RaceSim.bPlayerAutopilot = bOn; Say(bOn ? TEXT("Autopilot ON") : TEXT("Autopilot OFF")); }
void AHRGameMode::HRLaps(int32 InLaps) { if (UHRGameData* GD = GetGameInstance()->GetSubsystem<UHRGameData>()) GD->Laps = FMath::Clamp(InLaps, 1, 9); RestartRace(); }

void AHRGameMode::HRSimulate(float Seconds)
{
	// fast-forward the race (no rendering in between) - handy for automated playtests
	const FHRInput None;
	for (float t = 0; t < Seconds && !RaceSim.IsFinished(); t += 1.f / 30.f) RaceSim.Step(1.f / 30.f, None);
	HRReport();
}

void AHRGameMode::HRReport()
{
	const FHRGameDataBundle* D = Data(); if (!D) return;
	FString S = FString::Printf(TEXT("HRReport track=%d '%s' time=%.1f finished=%d/%d |"), Track, *RaceSim.TrackDef.Name, RaceSim.Time, RaceSim.FinishOrder.Num(), RaceSim.Karts.Num());
	for (int32 i : RaceSim.Ranking()) { const FHRKart& K = RaceSim.Karts[i]; S += FString::Printf(TEXT(" %s%s lap%d %s;"), *D->Racers[K.Racer].Name, K.bPlayer ? TEXT("*") : TEXT(""), K.Lap, K.bFinished ? *FString::Printf(TEXT("%.1fs"), K.FinishTime) : TEXT("-")); }
	UE_LOG(LogHRGame, Display, TEXT("%s"), *S);
}
