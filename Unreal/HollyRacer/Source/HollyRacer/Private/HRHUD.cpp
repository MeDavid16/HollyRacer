#include "HRHUD.h"
#include "HRGameMode.h"
#include "HRSim.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "CanvasItem.h"
#include "HRData.h"
#include "Engine/GameInstance.h"

namespace
{
	FString Fmt(double T) { if (T < 0) T = 0; const int32 Mi = (int32)(T / 60); const double S = T - Mi * 60; return FString::Printf(TEXT("%d:%05.2f"), Mi, S); }
	const TCHAR* Suffix(int32 P) { return P == 1 ? TEXT("st") : P == 2 ? TEXT("nd") : P == 3 ? TEXT("rd") : TEXT("th"); }
	const FLinearColor Gold(1.f, 0.82f, 0.25f), Pink(1.f, 0.48f, 0.69f), Dim(0.75f, 0.72f, 0.85f);
}

void AHRHUD::Panel(float X, float Y, float W, float H, const FLinearColor& C)
{
	DrawRect(C, X, Y, W, H); // standard HUD rectangle (translucent, honours alpha)
}

void AHRHUD::Text(const FString& S, float X, float Y, const FLinearColor& C, float Scale, bool bCenter, UFont* Font)
{
	if (!Font) Font = GEngine->GetLargeFont();
	FCanvasTextItem T(FVector2D(X, Y), FText::FromString(S), Font, C);
	T.Scale = FVector2D(Scale * UI);
	T.bCentreX = bCenter;
	T.EnableShadow(FLinearColor(0, 0, 0, 0.8f), FVector2D(2, 2));
	Canvas->DrawItem(T);
}

void AHRHUD::DrawHUD()
{
	Super::DrawHUD();
	const AHRGameMode* GM = GetWorld() ? GetWorld()->GetAuthGameMode<AHRGameMode>() : nullptr;
	if (!GM || !Canvas) return;
	const FHRRaceSim& Sim = GM->Sim(); const FHRGameDataBundle* D = GM->Data();
	if (Sim.Karts.Num() == 0 || !D) { Text(TEXT("Loading Holly Wu Race Game..."), Canvas->ClipX * 0.5f, Canvas->ClipY * 0.5f, FLinearColor::White, 1.5f, true); return; }
	UI = Canvas->ClipY / 1080.f;
	const float W = Canvas->ClipX, H = Canvas->ClipY, Pad = 24 * UI;
	if (GM->InMenu()) { DrawMenu(GM, *D); return; }
	const FHRKart& P = Sim.Karts[Sim.PlayerIndex()];

	// lap + time
	Panel(Pad, Pad, 300 * UI, 130 * UI);
	Text(FString::Printf(TEXT("LAP %d/%d"), FMath::Clamp(P.Lap, 1, Sim.Cfg.Laps), Sim.Cfg.Laps), Pad + 16 * UI, Pad + 8 * UI, Gold, 1.4f);
	Text(Fmt(P.bFinished ? P.FinishTime : Sim.Time), Pad + 16 * UI, Pad + 52 * UI, FLinearColor::White, 1.2f);
	Text(FString::Printf(TEXT("Lap %s   Best %s"), *Fmt(GM->CurrentLapTime()), GM->BestLap() > 0 ? *Fmt(GM->BestLap()) : TEXT("--")), Pad + 16 * UI, Pad + 92 * UI, Dim, 0.7f);

	// standings with gaps
	const TArray<int32> R = Sim.Ranking(); float Y = Pad + 145 * UI;
	for (int32 i = 0; i < R.Num(); ++i)
	{
		const FHRKart& K = Sim.Karts[R[i]]; const FHRRacerDef& Rc = D->Racers[K.Racer];
		Panel(Pad, Y, 240 * UI, 30 * UI, K.bPlayer ? FLinearColor(1.f, 0.82f, 0.25f, 0.9f) : FLinearColor(0.015f, 0.01f, 0.04f, 0.95f));
		Panel(Pad + 30 * UI, Y + 9 * UI, 12 * UI, 12 * UI, Rc.Color);
		const FLinearColor TC = K.bPlayer ? FLinearColor(0.08f, 0.05f, 0.15f) : FLinearColor::White;
		Text(FString::Printf(TEXT("%d"), i + 1), Pad + 8 * UI, Y + 3 * UI, TC, 0.7f);
		Text(Rc.Name, Pad + 50 * UI, Y + 3 * UI, TC, 0.7f);
		if (!K.bPlayer && !K.bFinished)
		{
			const double Gap = (K.Prog - P.Prog) * Sim.Track.Step / FMath::Max(10.f, Sim.BaseSpeed);
			Text(FString::Printf(TEXT("%s%.1fs"), Gap > 0 ? TEXT("+") : TEXT("-"), FMath::Abs(Gap)), Pad + 165 * UI, Y + 3 * UI, TC, 0.6f);
		}
		Y += 34 * UI;
	}

	// position
	Text(FString::Printf(TEXT("%d%s"), P.Place, Suffix(P.Place)), W - 150 * UI, H - 300 * UI, FLinearColor::White, 4.f, true);

	// item slot
	const float IX = W - 200 * UI;
	Panel(IX, Pad, 176 * UI, 120 * UI, FLinearColor(0.04f, 0.02f, 0.1f, 0.97f));
	if (P.Item != EHRItem::None)
	{
		const FString Name = P.RouletteT > 0 ? FString(TEXT("? ? ?")) : FString(HRItemName(P.Item));
		Text(Name, IX + 88 * UI, Pad + 40 * UI, P.RouletteT > 0 ? Dim : Gold, 0.75f, true);
		if (P.ItemCount > 1) Text(FString::Printf(TEXT("x%d"), P.ItemCount), IX + 150 * UI, Pad + 84 * UI, FLinearColor::White, 0.7f, true);
	}
	else Text(TEXT("no item"), IX + 88 * UI, Pad + 44 * UI, Dim, 0.6f, true);

	// speed + drift charge
	Panel(W - 300 * UI, H - 130 * UI, 276 * UI, 106 * UI);
	Text(FString::Printf(TEXT("%d km/h"), FMath::RoundToInt(FMath::Abs(P.Speed) * 3.6f)), W - 160 * UI, H - 122 * UI, P.IsBoosting() ? Gold : FLinearColor::White, 1.2f, true);
	const float Charge = P.bDrifting ? FMath::Clamp(P.DriftT / 2.7f, 0.f, 1.f) : 0.f;
	Panel(W - 280 * UI, H - 60 * UI, 236 * UI, 14 * UI, FLinearColor(1, 1, 1, 0.15f));
	const FLinearColor TierC = P.DriftTier >= 3 ? FLinearColor(1.f, 0.3f, 1.f) : P.DriftTier == 2 ? FLinearColor(1.f, 0.6f, 0.15f) : FLinearColor(0.3f, 0.72f, 1.f);
	Panel(W - 280 * UI, H - 60 * UI, 236 * UI * Charge, 14 * UI, TierC);

	// minimap
	{
		const FBox2D B = Sim.Track.Bounds; const float Size = 230 * UI; const float Sc = Size / FMath::Max(B.GetSize().X, B.GetSize().Y);
		const FVector2D O(Pad + 10 * UI, H - Pad - Size - 10 * UI);
		// rotate so +X (forward) points up on screen
		auto Map = [&](const FVector2D& Q) { const FVector2D L = (Q - B.Min) * Sc; return FVector2D(O.X + L.Y, O.Y + Size - L.X); };
		Panel(O.X - 10 * UI, O.Y - 10 * UI, Size + 20 * UI, Size + 20 * UI, FLinearColor(0.015f, 0.01f, 0.04f, 0.92f));
		const int32 N = Sim.Track.Num();
		for (int32 i = 0; i < N; i += 4) { const FVector2D A = Map(Sim.Track.P[i]), C = Map(Sim.Track.P[(i + 4) % N]); DrawLine(A.X, A.Y, C.X, C.Y, FLinearColor::White, 4.f * UI); }
		for (int32 i = 0; i < Sim.Karts.Num(); ++i) { const FVector2D Q = Map(Sim.Karts[i].Pos); const float S = (Sim.Karts[i].bPlayer ? 14 : 9) * UI; Panel(Q.X - S / 2, Q.Y - S / 2, S, S, D->Racers[Sim.Karts[i].Racer].Color); }
	}

	// countdown
	if (Sim.Time < 0.8)
	{
		const FString C = Sim.Time < -2 ? TEXT("3") : Sim.Time < -1 ? TEXT("2") : Sim.Time < 0 ? TEXT("1") : TEXT("GO!");
		Text(C, W * 0.5f, H * 0.3f, Sim.Time < 0 ? FLinearColor::White : FLinearColor(0.4f, 1.f, 0.5f), 6.f, true);
	}
	if (P.WrongT > 1.f) Text(TEXT("WRONG WAY"), W * 0.5f, H * 0.22f, FLinearColor(1.f, 0.3f, 0.25f), 2.5f, true);

	// messages
	float MY = H * 0.68f;
	for (const FHRMessage& M : GM->Messages()) { Text(M.Text, W * 0.5f, MY, M.Color, 1.1f, true); MY += 48 * UI; }

	// pause
	if (GM->IsPaused())
	{
		Panel(0, 0, W, H, FLinearColor(0, 0, 0, 0.72f));
		Text(TEXT("PAUSED"), W * 0.5f, H * 0.3f, Gold, 3.f, true);
		Text(FString::Printf(TEXT("%s  -  Lap %d/%d  -  %d%s"), *Sim.TrackDef.Name, FMath::Max(1, P.Lap), Sim.Cfg.Laps, P.Place, Suffix(P.Place)), W * 0.5f, H * 0.3f + 120 * UI, FLinearColor::White, 1.f, true);
		Text(TEXT("Esc/P resume   Backspace restart   N/M next/previous track   T menu   Q quit"), W * 0.5f, H * 0.3f + 180 * UI, Dim, 0.8f, true);
		Text(TEXT("Drive W/A/S/D or arrows   Drift Space/Shift   Item E/X/Enter   Look back C"), W * 0.5f, H * 0.3f + 220 * UI, Dim, 0.8f, true);
	}

	// results
	if (Sim.IsFinished() || P.bFinished)
	{
		const float PW = 620 * UI, PX = (W - PW) * 0.5f, PY = H * 0.16f;
		Panel(PX, PY, PW, (110 + 40 * R.Num()) * UI, FLinearColor(0.015f, 0.01f, 0.04f, 0.97f));
		Text(TEXT("RESULTS"), W * 0.5f, PY + 14 * UI, Gold, 1.6f, true);
		float RY = PY + 80 * UI;
		for (int32 i = 0; i < R.Num(); ++i)
		{
			const FHRKart& K = Sim.Karts[R[i]];
			const FLinearColor C = K.bPlayer ? Gold : FLinearColor::White;
			Text(FString::Printf(TEXT("%d. %s"), i + 1, *D->Racers[K.Racer].Name), PX + 40 * UI, RY, C, 0.9f);
			Text(K.bFinished ? Fmt(K.FinishTime) : FString(TEXT("--")), PX + PW - 160 * UI, RY, C, 0.9f);
			RY += 40 * UI;
		}
		if (Sim.IsFinished()) Text(TEXT("N  next track      Backspace  race again      T  menu"), W * 0.5f, RY + 10 * UI, Pink, 0.8f, true);
	}
}

void AHRHUD::DrawMenu(const AHRGameMode* GM, const FHRGameDataBundle& D)
{
	const UHRGameData* GD = GetGameInstance() ? GetGameInstance()->GetSubsystem<UHRGameData>() : nullptr;
	if (!GD) return;
	const float W = Canvas->ClipX, H = Canvas->ClipY;
	const int32 TI = FMath::Clamp(GM->GetMenuTrack(), 0, D.Tracks.Num() - 1);
	const FHRTrackDef& T = D.Tracks[TI];
	const FHRRacerDef& Rc = D.Racers[FMath::Clamp(GD->SelectedRacer, 0, D.Racers.Num() - 1)];
	const FString KartId = GD->SelectedKart.IsEmpty() ? Rc.Kart : GD->SelectedKart;
	const FHRKartDef* K = D.FindKart(KartId);
	const FString Cup = D.Cups.IsValidIndex(T.Cup) ? D.Cups[T.Cup].Name : FString();

	// title
	Panel(0, 0, W, 190 * UI, FLinearColor(0.02f, 0.01f, 0.06f, 0.94f));
	Text(TEXT("HOLLY WU RACE GAME"), W * 0.5f, 34 * UI, Pink, 3.2f, true);
	Text(TEXT("25 tracks  -  Japan, Taiwan, Korea, Singapore and the Philippines"), W * 0.5f, 132 * UI, Dim, 0.85f, true);

	// selection panel (left) - the kart and driver are shown live on the grid behind it
	const float PX = 60 * UI, PY = 240 * UI, PW = 760 * UI, RowH = 92 * UI;
	Panel(PX, PY, PW, RowH * AHRGameMode::MenuRows + 40 * UI, FLinearColor(0.015f, 0.01f, 0.04f, 0.96f));
	struct FRow { FString Label, Value, Sub; };
	const TCHAR* Speed = GD->EngineClass <= 50 ? TEXT("50cc  -  relaxed") : GD->EngineClass >= 150 ? TEXT("150cc  -  fast") : TEXT("100cc  -  normal");
	const FRow Rows[AHRGameMode::MenuRows] = {
		{ TEXT("TRACK"), FString::Printf(TEXT("%d. %s"), TI + 1, *T.Name), FString::Printf(TEXT("%s  %s"), *Cup, *T.Sub) },
		{ TEXT("RACER"), Rc.Name, FString::Printf(TEXT("%s   speed %d  accel %d  handling %d"), *Rc.Species, Rc.Spd, Rc.Acc, Rc.Han) },
		{ TEXT("KART"), K ? K->Name : KartId, K ? FString::Printf(TEXT("%s%s"), GD->SelectedKart.IsEmpty() ? TEXT("(own kart)  ") : TEXT(""), *K->Desc) : FString() },
		{ TEXT("SPEED"), Speed, FString() },
		{ TEXT("LAPS"), FString::Printf(TEXT("%d"), GD->Laps), FString() },
		{ TEXT(""), TEXT("START RACE!"), FString() } };
	for (int32 i = 0; i < AHRGameMode::MenuRows; ++i)
	{
		const float Y = PY + 20 * UI + i * RowH; const bool bSel = i == GM->GetMenuRow();
		if (bSel) Panel(PX + 12 * UI, Y, PW - 24 * UI, RowH - 8 * UI, i == AHRGameMode::MenuRows - 1 ? FLinearColor(1.f, 0.48f, 0.69f, 0.9f) : FLinearColor(1.f, 0.82f, 0.25f, 0.9f));
		const FLinearColor C = bSel ? FLinearColor(0.08f, 0.05f, 0.15f) : FLinearColor::White;
		if (i == AHRGameMode::MenuRows - 1) { Text(Rows[i].Value, PX + PW * 0.5f, Y + 18 * UI, C, 1.3f, true); continue; }
		Text(Rows[i].Label, PX + 32 * UI, Y + 14 * UI, bSel ? C : Gold, 0.8f);
		Text(bSel ? FString::Printf(TEXT("<  %s  >"), *Rows[i].Value) : Rows[i].Value, PX + 190 * UI, Y + 8 * UI, C, 1.05f);
		if (!Rows[i].Sub.IsEmpty()) Text(Rows[i].Sub, PX + 190 * UI, Y + 52 * UI, bSel ? C : Dim, 0.6f);
	}
	Text(TEXT("Up/Down choose    Left/Right change    Enter or A to race    Esc quit"), W * 0.5f, H - 70 * UI, FLinearColor::White, 0.8f, true);
}
