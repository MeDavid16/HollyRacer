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
#include "HRAudio.h"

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

UHRGameData* AHRGameMode::GD() const { return GetGameInstance() ? GetGameInstance()->GetSubsystem<UHRGameData>() : nullptr; }

void AHRGameMode::BeginPlay()
{
	Super::BeginPlay();
#if !WITH_EDITOR
	// First launch of the packaged game: measure the PC once and pick matching quality settings so it runs smoothly
	if (UGameUserSettings* S = GEngine ? GEngine->GetGameUserSettings() : nullptr)
		if (S->GetLastCPUBenchmarkResult() < 0.f) { S->RunHardwareBenchmark(); S->ApplyHardwareBenchmarkResults(); }
#endif
	// music + sound effects (synthesised live, see HRAudio.h)
	Synth = NewObject<UHRSynth>(this, TEXT("HRSynth"));
	if (!GetRootComponent()) SetRootComponent(Synth);
	Synth->RegisterComponent();
	Synth->Start();
	UHRGameData* G = GD();
	if (G) Synth->SetVolumes(G->MusicVolume, G->SfxVolume);

	bInMenu = G && !G->bMenuDone && !bAutopilot && OptionTrack < 0;
	StartRace();
	MenuTrack = Track;
	if (bInMenu)
	{
		const FHRGameDataBundle* D = Data();
		if (D) for (int32 c = 0; c < D->Cups.Num(); ++c) if (D->Cups[c].Tracks.Contains(Track)) MenuCup = c;
		SetScreen(G->bTitleShown ? EHRScreen::Main : EHRScreen::Title);
		G->bTitleShown = true;
		PlayMusic(Track, true);
	}
}

void AHRGameMode::Sfx(EHRSfx S, float Vol) { if (Synth) Synth->PlaySfx(S, Vol); }

void AHRGameMode::PlayMusic(int32 TrackIdx, bool bMenu)
{
	const FHRGameDataBundle* D = Data();
	if (!Synth || !D || !D->Tracks.IsValidIndex(TrackIdx)) return;
	if (MusicTrack == TrackIdx && bMusicMenu == bMenu) return;
	MusicTrack = TrackIdx; bMusicMenu = bMenu;
	Synth->SetIntensity(1.f);
	Synth->PlaySong(D->Tracks[TrackIdx].Music, bMenu);
}

void AHRGameMode::SetScreen(EHRScreen S, int32 InSel)
{
	Screen = S; Sel = InSel; ScreenTime = 0;
	bInMenu = S == EHRScreen::Title || S == EHRScreen::Main || S == EHRScreen::Racer || S == EHRScreen::Kart || S == EHRScreen::Cup || S == EHRScreen::Track
		|| (S == EHRScreen::Options && OptionsReturn != EHRScreen::Pause);
	if (Synth) Synth->SetDuck(S == EHRScreen::Pause || (S == EHRScreen::Options && OptionsReturn == EHRScreen::Pause) ? 0.4f : 1.f);
}

TArray<int32> AHRGameMode::VisibleRacers(const FHRGameDataBundle& D)
{
	TArray<int32> Out; for (int32 i = 0; i < D.Racers.Num(); ++i) if (!D.Racers[i].bHidden) Out.Add(i); return Out;
}

TArray<FString> AHRGameMode::KartChoices(const FHRGameDataBundle& D, int32 Racer)
{
	const FString Own = D.Racers.IsValidIndex(Racer) ? D.Racers[Racer].Kart : FString();
	TArray<FString> Out; Out.Add(FString()); for (const FHRKartDef& K : D.Karts) if (!K.bHidden && K.Id != Own) Out.Add(K.Id); return Out;
}

TArray<int32> AHRGameMode::GPOrder() const
{
	TArray<int32> R; const UHRGameData* G = GD(); const FHRGameDataBundle* D = Data(); if (!G || !D) return R;
	for (const FHRKart& K : RaceSim.Karts) R.Add(K.Racer);
	R.Sort([G](int32 A, int32 B) { return G->GPPoints.IsValidIndex(A) && G->GPPoints.IsValidIndex(B) ? G->GPPoints[A] > G->GPPoints[B] : A < B; });
	return R;
}

int32 AHRGameMode::GraphicsLevel() const
{
	const UGameUserSettings* S = GEngine ? GEngine->GetGameUserSettings() : nullptr;
	const int32 L = S ? S->GetOverallScalabilityLevel() : -1;
	return L < 0 ? 0 : FMath::Clamp(L + 1, 1, 4);
}

bool AHRGameMode::IsWindowed() const
{
	const UGameUserSettings* S = GEngine ? GEngine->GetGameUserSettings() : nullptr;
	return S && S->GetFullscreenMode() == EWindowMode::Windowed;
}

TArray<FString> AHRGameMode::ScreenItems() const
{
	const UHRGameData* G = GD();
	switch (Screen)
	{
	case EHRScreen::Main: return { TEXT("Grand Prix"), TEXT("Quick Race"), TEXT("Time Trial"), TEXT("Options"), TEXT("Quit") };
	case EHRScreen::Options: return { TEXT("Speed"), TEXT("Laps"), TEXT("Music"), TEXT("Sound effects"), TEXT("Graphics"), TEXT("Display"), TEXT("Back") };
	case EHRScreen::Pause: return { TEXT("Resume"), TEXT("Restart race"), TEXT("Options"), TEXT("Main menu"), TEXT("Quit game") };
	case EHRScreen::Results:
		if (G && G->Mode == UHRGameData::GrandPrix)
		{
			const FHRGameDataBundle* D = Data(); const bool bLast = D && D->Cups.IsValidIndex(G->Cup) && G->CupRace >= D->Cups[G->Cup].Tracks.Num() - 1;
			return { bLast ? TEXT("See cup results") : TEXT("Next race"), TEXT("Main menu") };
		}
		return { G && G->Mode == UHRGameData::TimeTrial ? TEXT("Try again") : TEXT("Race again"), TEXT("Next track"), TEXT("Main menu") };
	case EHRScreen::CupResults: return { TEXT("Main menu") };
	default: return {};
	}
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
	if (GD->Mode == UHRGameData::TimeTrial && !bInMenu) { Cfg.NumKarts = 1; Cfg.bItems = false; }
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
	PrevSimTime = RaceSim.Time; PrevRoulette = 0; bFinishMusic = false;
	if (!bInMenu)
	{
		if (Screen != EHRScreen::None) SetScreen(EHRScreen::None);
		MusicTrack = -2; PlayMusic(Track, false);
		Sfx(EHRSfx::Beep);
	}
	Say(FString::Printf(TEXT("%s"), *RaceSim.TrackDef.Name), FLinearColor(1.f, 0.82f, 0.25f));
	UE_LOG(LogHRGame, Log, TEXT("Race started: track %d %s, %d karts, %d laps"), Track, *RaceSim.TrackDef.Name, RaceSim.Karts.Num(), Cfg.Laps);
}

bool AHRGameMode::IsPaused() const { return UGameplayStatics::IsGamePaused(this); }

void AHRGameMode::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	ScreenTime += DeltaSeconds;
	HandleKeys();
	if (RaceSim.Karts.Num() == 0) return;
	const int32 P = RaceSim.PlayerIndex();
	// debounced menu music: browsing tracks changes the music to that stage's theme
	if (PendingMusic >= 0) { MusicDelay -= DeltaSeconds; if (MusicDelay <= 0) { PlayMusic(PendingMusic, true); PendingMusic = -1; } }
	if (bInMenu)
	{
		// slow showcase orbit around the player's kart and driver
		Clock += DeltaSeconds;
		if (KartActors.IsValidIndex(P) && KartActors[P])
		{
			KartActors[P]->ShowcaseYaw = 180.f + 55.f * FMath::Sin(Clock * 0.25f);
			KartActors[P]->SyncFromSim(RaceSim.Karts[P], DeltaSeconds, Clock);
		}
		if (Synth) Synth->SetEngine(false, 0, false, false);
		return;
	}
	if (IsPaused()) { if (Synth) Synth->SetEngine(false, 0, false, false); return; }
	Clock += DeltaSeconds;
	FHRInput In;
	if (RaceSim.Karts.IsValidIndex(P) && KartActors.IsValidIndex(P))
	{
		KartActors[P]->ShowcaseYaw = -1.f;
		In = KartActors[P]->ConsumeInput();
	}
	RaceSim.Step(DeltaSeconds, In);
	HandleEvents();
	for (int32 i = 0; i < KartActors.Num(); ++i) KartActors[i]->SyncFromSim(RaceSim.Karts[i], DeltaSeconds, Clock);
	if (TrackActor) TrackActor->SyncItems(RaceSim, Clock);
	for (int32 i = Msgs.Num() - 1; i >= 0; --i) { Msgs[i].T -= DeltaSeconds; if (Msgs[i].T <= 0) Msgs.RemoveAt(i); }

	// countdown beeps, engine, item roulette
	const double T = RaceSim.Time;
	if (PrevSimTime < -2.0 && T >= -2.0) Sfx(EHRSfx::Beep);
	if (PrevSimTime < -1.0 && T >= -1.0) Sfx(EHRSfx::Beep);
	if (PrevSimTime < 0.0 && T >= 0.0) Sfx(EHRSfx::Go);
	PrevSimTime = T;
	if (RaceSim.Karts.IsValidIndex(P))
	{
		const FHRKart& K = RaceSim.Karts[P];
		if (Synth) Synth->SetEngine(!K.bFinished, FMath::Abs(K.Speed), K.IsBoosting(), K.bDrifting);
		if (K.RouletteT > 0) { RouletteTick -= DeltaSeconds; if (RouletteTick <= 0) { Sfx(EHRSfx::Roulette); RouletteTick = 0.08f; } }
		else if (PrevRoulette > 0 && K.Item != EHRItem::None) Sfx(EHRSfx::Item);
		PrevRoulette = K.RouletteT;
	}
	if (RaceSim.IsFinished() && Screen == EHRScreen::None) ShowResults();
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
				if (E.Value == RaceSim.Cfg.Laps && E.Value > 1) { Sfx(EHRSfx::Final); if (Synth) Synth->SetIntensity(1.15f); }
				else if (E.Value > 1) Sfx(EHRSfx::Lap);
			}
			break;
		case FHREvent::Finish:
			if (E.Kart == P) { Sfx(EHRSfx::Finish); if (E.Value <= 3) Sfx(EHRSfx::Cheer, 0.8f); }
			if (E.Kart == P) Say(FString::Printf(TEXT("Finished %d%s! Go Holly!"), E.Value, E.Value == 1 ? TEXT("st") : E.Value == 2 ? TEXT("nd") : E.Value == 3 ? TEXT("rd") : TEXT("th")), FLinearColor(1.f, 0.5f, 0.7f));
			break;
		case FHREvent::Hit:
			if (E.Kart == P) { Sfx(E.Item == EHRItem::Firework || E.Item == EHRItem::Dragon ? EHRSfx::Boom : EHRSfx::Hit); Say(FString::Printf(TEXT("Hit by %s!"), HRItemName(E.Item)), FLinearColor(1.f, 0.35f, 0.3f)); }
			else if (E.Other == P) Sfx(EHRSfx::Hit, 0.5f);
			if (E.Kart != P && E.Other == P) Say(FString::Printf(TEXT("You hit %s!"), *Name(E.Kart)), FLinearColor(0.5f, 0.9f, 1.f));
			break;
		case FHREvent::Pickup:
			if (E.Kart == P) Sfx(EHRSfx::Box);
			break;
		case FHREvent::UseItem: if (E.Kart == P) Sfx(EHRSfx::Throw); break;
		case FHREvent::Boost: if (E.Kart == P) Sfx(EHRSfx::Boost); break;
		case FHREvent::DriftTier: if (E.Kart == P) Sfx(E.Value >= 3 ? EHRSfx::Spark3 : E.Value == 2 ? EHRSfx::Spark2 : EHRSfx::Spark1); break;
		case FHREvent::WallBump: if (E.Kart == P) Sfx(EHRSfx::Bump, 0.7f); break;
		default: break;
		}
	}
}

void AHRGameMode::HandleKeys()
{
	APlayerController* PC = GetWorld()->GetFirstPlayerController(); if (!PC) return;
	if (Screen != EHRScreen::None) { HandleMenuKeys(PC); return; }
	auto Any = [PC](std::initializer_list<FKey> Keys) { for (const FKey& K : Keys) if (PC->WasInputKeyJustPressed(K)) return true; return false; };
	if (Any({ EKeys::Escape, EKeys::P, EKeys::Gamepad_Special_Right }))
	{
		UGameplayStatics::SetGamePaused(this, true); Sfx(EHRSfx::Click); SetScreen(EHRScreen::Pause);
	}
	if (Any({ EKeys::F5 })) RestartRace();
}

void AHRGameMode::ShowResults()
{
	UHRGameData* G = GD(); const FHRGameDataBundle* D = Data(); if (!G || !D) return;
	if (G->Mode == UHRGameData::GrandPrix && !G->bGPScored)
	{
		G->GPPrevPoints = G->GPPoints;
		const TArray<int32> Rank = RaceSim.Ranking();
		for (int32 i = 0; i < Rank.Num() && i < 8; ++i) { const int32 R = RaceSim.Karts[Rank[i]].Racer; if (G->GPPoints.IsValidIndex(R)) G->GPPoints[R] += Points[i]; }
		G->bGPScored = true;
	}
	if (G->Mode == UHRGameData::TimeTrial && RaceSim.Karts.IsValidIndex(RaceSim.PlayerIndex()))
	{
		const FHRKart& K = RaceSim.Karts[RaceSim.PlayerIndex()];
		const double* Old = G->BestTimes.Find(RaceSim.TrackDef.Id);
		if (K.bFinished && (!Old || K.FinishTime < *Old)) { G->BestTimes.Add(RaceSim.TrackDef.Id, K.FinishTime); G->SaveSettings(); Say(TEXT("New record!"), FLinearColor(0.4f, 1.f, 0.5f)); }
	}
	SetScreen(EHRScreen::Results);
	PlayMusic(Track, true);
}

void AHRGameMode::EnterMenu()
{
	if (UHRGameData* G = GD()) { G->bMenuDone = false; G->Mode = UHRGameData::QuickRace; G->bGPScored = false; }
	UGameplayStatics::SetGamePaused(this, false);
	MenuTrack = Track; OptionsReturn = EHRScreen::Main;
	SetScreen(EHRScreen::Main);
	StartRace();
	PlayMusic(Track, true);
}

void AHRGameMode::QuitGame()
{
	if (UHRGameData* G = GD()) G->SaveSettings();
	UKismetSystemLibrary::QuitGame(this, GetWorld()->GetFirstPlayerController(), EQuitPreference::Quit, false);
}

void AHRGameMode::BeginRace(int32 TrackIdx)
{
	UHRGameData* G = GD(); if (!G) return;
	G->bMenuDone = true; G->bGPScored = false; G->SaveSettings();
	UGameplayStatics::SetGamePaused(this, false);
	Screen = EHRScreen::None; bInMenu = false; Sfx(EHRSfx::Go);
	if (TrackIdx != Track) OpenTrack(TrackIdx);
	else StartRace();
}

void AHRGameMode::ChangeOption(int32 Row, int32 Dir)
{
	UHRGameData* G = GD(); if (!G || Dir == 0) return;
	UGameUserSettings* S = GEngine ? GEngine->GetGameUserSettings() : nullptr;
	switch (Row)
	{
	case 0: G->EngineClass = FMath::Clamp(G->EngineClass + Dir * 50, 50, 150); break;
	case 1: G->Laps = FMath::Clamp(G->Laps + Dir, 1, 5); break;
	case 2: G->MusicVolume = FMath::Clamp(FMath::RoundToFloat((G->MusicVolume + Dir * 0.1f) * 10.f) / 10.f, 0.f, 1.f); break;
	case 3: G->SfxVolume = FMath::Clamp(FMath::RoundToFloat((G->SfxVolume + Dir * 0.1f) * 10.f) / 10.f, 0.f, 1.f); break;
	case 4:
		if (S)
		{
			const int32 L = FMath::Clamp(GraphicsLevel() + Dir, 0, 4);
			if (L == 0) { S->RunHardwareBenchmark(); S->ApplyHardwareBenchmarkResults(); S->SetOverallScalabilityLevel(-1); }
			else { S->SetOverallScalabilityLevel(L - 1); S->ApplySettings(false); }
			S->SaveSettings();
		}
		break;
	case 5:
#if !WITH_EDITOR
		if (S)
		{
			const bool bWin = !IsWindowed();
			S->SetFullscreenMode(bWin ? EWindowMode::Windowed : EWindowMode::WindowedFullscreen);
			if (bWin) S->SetScreenResolution(FIntPoint(1600, 900)); else S->SetScreenResolution(S->GetDesktopResolution());
			S->ApplySettings(false); S->SaveSettings();
		}
#endif
		break;
	default: break;
	}
	if (Synth) Synth->SetVolumes(G->MusicVolume, G->SfxVolume);
	Sfx(EHRSfx::Click);
}

void AHRGameMode::HandleMenuKeys(APlayerController* PC)
{
	UHRGameData* G = GD(); const FHRGameDataBundle* D = Data();
	if (!G || !D) return;
	auto Any = [PC](std::initializer_list<FKey> Keys) { for (const FKey& K : Keys) if (PC->WasInputKeyJustPressed(K)) return true; return false; };
	const bool bUp = Any({ EKeys::Up, EKeys::W, EKeys::Gamepad_DPad_Up, EKeys::Gamepad_LeftStick_Up });
	const bool bDown = Any({ EKeys::Down, EKeys::S, EKeys::Gamepad_DPad_Down, EKeys::Gamepad_LeftStick_Down });
	const bool bLeft = Any({ EKeys::Left, EKeys::A, EKeys::Gamepad_DPad_Left, EKeys::Gamepad_LeftStick_Left, EKeys::Gamepad_LeftShoulder });
	const bool bRight = Any({ EKeys::Right, EKeys::D, EKeys::Gamepad_DPad_Right, EKeys::Gamepad_LeftStick_Right, EKeys::Gamepad_RightShoulder });
	const bool bOk = Any({ EKeys::Enter, EKeys::SpaceBar, EKeys::Gamepad_FaceButton_Bottom });
	const bool bBack = Any({ EKeys::Escape, EKeys::BackSpace, EKeys::Gamepad_FaceButton_Right });
	const bool bStart = Any({ EKeys::Gamepad_Special_Right, EKeys::P });
	const int32 NItems = ScreenItems().Num();
	auto Move = [&](int32 N) { if (N <= 0) return; if (bUp) { Sel = (Sel + N - 1) % N; Sfx(EHRSfx::Click); } if (bDown) { Sel = (Sel + 1) % N; Sfx(EHRSfx::Click); } };
	auto Back = [&](EHRScreen To, int32 ToSel) { Sfx(EHRSfx::Back); SetScreen(To, ToSel); };
	const TArray<int32> Racers = VisibleRacers(*D); const TArray<FString> Karts = KartChoices(*D, G->SelectedRacer);
	auto CupTracks = [D](int32 C) { return D->Cups.IsValidIndex(C) ? D->Cups[C].Tracks : TArray<int32>(); };
	auto Preview = [&](int32 T) { MenuTrack = T; PendingMusic = T; MusicDelay = 0.35f; };

	switch (Screen)
	{
	case EHRScreen::Title:
		if (bOk || bStart) { Sfx(EHRSfx::Select); SetScreen(EHRScreen::Main); }
		else if (bBack) QuitGame();
		break;
	case EHRScreen::Main:
		Move(NItems);
		if (bBack) Back(EHRScreen::Title, 0);
		else if (bOk)
		{
			Sfx(EHRSfx::Select);
			if (Sel <= 2)
			{
				G->Mode = Sel == 0 ? UHRGameData::GrandPrix : Sel == 1 ? UHRGameData::QuickRace : UHRGameData::TimeTrial;
				SetScreen(EHRScreen::Racer, FMath::Max(0, Racers.IndexOfByKey(G->SelectedRacer)));
			}
			else if (Sel == 3) { OptionsReturn = EHRScreen::Main; SetScreen(EHRScreen::Options); }
			else QuitGame();
		}
		break;
	case EHRScreen::Racer:
	{
		const int32 N = Racers.Num(), Old = Sel;
		if (bLeft) Sel = (Sel + N - 1) % N; if (bRight) Sel = (Sel + 1) % N;
		if (bUp) Sel = Sel - 3 >= 0 ? Sel - 3 : Sel; if (bDown) Sel = Sel + 3 < N ? Sel + 3 : Sel;
		if (Sel != Old) { Sfx(EHRSfx::Click); G->SelectedRacer = Racers[Sel]; G->SelectedKart.Reset(); StartRace(); }
		if (bBack) Back(EHRScreen::Main, (int32)G->Mode);
		else if (bOk) { Sfx(EHRSfx::Select); SetScreen(EHRScreen::Kart, FMath::Max(0, Karts.IndexOfByKey(G->SelectedKart))); }
		break;
	}
	case EHRScreen::Kart:
	{
		const int32 Old = Sel; Move(Karts.Num());
		if (bLeft || bRight) { Sel = (Sel + (bRight ? 1 : Karts.Num() - 1)) % Karts.Num(); Sfx(EHRSfx::Click); }
		if (Sel != Old) { G->SelectedKart = Karts[Sel]; StartRace(); }
		if (bBack) Back(EHRScreen::Racer, FMath::Max(0, Racers.IndexOfByKey(G->SelectedRacer)));
		else if (bOk)
		{
			Sfx(EHRSfx::Select);
			if (G->Mode == UHRGameData::GrandPrix) { SetScreen(EHRScreen::Cup); Preview(CupTracks(MenuCup).Num() ? CupTracks(MenuCup)[0] : 0); }
			else { const TArray<int32> Ts = CupTracks(MenuCup); SetScreen(EHRScreen::Track, FMath::Max(0, Ts.IndexOfByKey(MenuTrack))); }
		}
		break;
	}
	case EHRScreen::Cup:
		if (bLeft || bRight || bUp || bDown)
		{
			const int32 Dir = (bRight || bDown) ? 1 : -1; MenuCup = (MenuCup + Dir + D->Cups.Num()) % D->Cups.Num(); Sfx(EHRSfx::Click);
			if (CupTracks(MenuCup).Num()) Preview(CupTracks(MenuCup)[0]);
		}
		if (bBack) Back(EHRScreen::Kart, FMath::Max(0, Karts.IndexOfByKey(G->SelectedKart)));
		else if (bOk && CupTracks(MenuCup).Num())
		{
			G->Cup = MenuCup; G->CupRace = 0; G->GPPoints.Init(0, D->Racers.Num()); G->GPPrevPoints = G->GPPoints;
			BeginRace(CupTracks(MenuCup)[0]);
		}
		break;
	case EHRScreen::Track:
	{
		TArray<int32> Ts = CupTracks(MenuCup);
		if (bLeft || bRight)
		{
			MenuCup = (MenuCup + (bRight ? 1 : -1) + D->Cups.Num()) % D->Cups.Num(); Ts = CupTracks(MenuCup);
			Sel = FMath::Clamp(Sel, 0, FMath::Max(0, Ts.Num() - 1)); Sfx(EHRSfx::Click);
		}
		const int32 Old = Sel; Move(Ts.Num());
		if (Ts.IsValidIndex(Sel) && (Sel != Old || bLeft || bRight)) Preview(Ts[Sel]);
		if (bBack) Back(EHRScreen::Kart, FMath::Max(0, Karts.IndexOfByKey(G->SelectedKart)));
		else if (bOk && Ts.IsValidIndex(Sel)) BeginRace(Ts[Sel]);
		break;
	}
	case EHRScreen::Options:
		Move(NItems);
		if (bLeft) ChangeOption(Sel, -1); if (bRight) ChangeOption(Sel, 1);
		if (bOk && Sel < NItems - 1) ChangeOption(Sel, 1);
		if (bBack || (bOk && Sel == NItems - 1)) { G->SaveSettings(); Back(OptionsReturn, OptionsReturn == EHRScreen::Pause ? 2 : 3); }
		break;
	case EHRScreen::Pause:
		Move(NItems);
		if (bBack || bStart) { Sfx(EHRSfx::Click); UGameplayStatics::SetGamePaused(this, false); SetScreen(EHRScreen::None); }
		else if (bOk)
		{
			Sfx(EHRSfx::Select);
			switch (Sel)
			{
			case 0: UGameplayStatics::SetGamePaused(this, false); SetScreen(EHRScreen::None); break;
			case 1: RestartRace(); break;
			case 2: OptionsReturn = EHRScreen::Pause; SetScreen(EHRScreen::Options); break;
			case 3: EnterMenu(); break;
			default: QuitGame(); break;
			}
		}
		break;
	case EHRScreen::Results:
		Move(NItems);
		if (bLeft && NItems) { Sel = (Sel + NItems - 1) % NItems; Sfx(EHRSfx::Click); }
		if (bRight && NItems) { Sel = (Sel + 1) % NItems; Sfx(EHRSfx::Click); }
		if (bOk)
		{
			Sfx(EHRSfx::Select);
			if (G->Mode == UHRGameData::GrandPrix)
			{
				const TArray<int32> Ts = CupTracks(G->Cup);
				if (Sel == 1) EnterMenu();
				else if (G->CupRace + 1 < Ts.Num()) { G->CupRace++; BeginRace(Ts[G->CupRace]); }
				else { SetScreen(EHRScreen::CupResults); Sfx(EHRSfx::Cheer); }
			}
			else if (Sel == 0) BeginRace(Track);
			else if (Sel == 1) { const int32 Next = (Track + 1) % D->Tracks.Num(); BeginRace(Next); }
			else EnterMenu();
		}
		break;
	case EHRScreen::CupResults:
		if (bOk || bBack) { Sfx(EHRSfx::Select); EnterMenu(); }
		break;
	default: break;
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
	if (UHRGameData* G = GD()) if (G->bGPScored) { G->GPPoints = G->GPPrevPoints; G->bGPScored = false; }
	Screen = EHRScreen::None; bInMenu = false;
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
