#include "HRHUD.h"
#include "HRGameMode.h"
#include "HRSim.h"
#include "HRData.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/GameInstance.h"
#include "CanvasItem.h"
#include "Fonts/SlateFontInfo.h"
#include "Fonts/FontMeasure.h"
#include "Framework/Application/SlateApplication.h"
#include "Rendering/SlateRenderer.h"

namespace
{
	FString Fmt(double T) { if (T < 0) T = 0; const int32 Mi = (int32)(T / 60); const double S = T - Mi * 60; return FString::Printf(TEXT("%d:%05.2f"), Mi, S); }
	const TCHAR* Suffix(int32 P) { return P == 1 ? TEXT("st") : P == 2 ? TEXT("nd") : P == 3 ? TEXT("rd") : TEXT("th"); }
	const FLinearColor Gold(1.f, 0.78f, 0.2f), Pink(1.f, 0.42f, 0.66f), Dim(0.72f, 0.7f, 0.84f), Ink(0.06f, 0.04f, 0.12f);
	const FLinearColor PanelC(0.02f, 0.015f, 0.06f, 0.94f), PanelHi(0.07f, 0.05f, 0.16f, 0.97f);
	FLinearColor WithA(FLinearColor C, float A) { C.A = A; return C; }
	// The canvas output is gamma-encoded once more on the way to the screen, which lifts dark colours to pastel
	// (dark panels showed as lavender). Pre-linearising every UI colour gives the intended look.
	FLinearColor Fix(const FLinearColor& C) { return FLinearColor(FMath::Pow(FMath::Max(C.R, 0.f), 2.2f), FMath::Pow(FMath::Max(C.G, 0.f), 2.2f), FMath::Pow(FMath::Max(C.B, 0.f), 2.2f), C.A); }
	const TCHAR* LeadName(const FString& L)
	{
		if (L == TEXT("shaku")) return TEXT("shakuhachi flute"); if (L == TEXT("koto")) return TEXT("koto");
		if (L == TEXT("synthkoto")) return TEXT("electro koto"); if (L == TEXT("erhu")) return TEXT("erhu fiddle");
		if (L == TEXT("haegeum")) return TEXT("haegeum fiddle"); if (L == TEXT("piri")) return TEXT("piri reed");
		if (L == TEXT("gayageum")) return TEXT("gayageum zither"); if (L == TEXT("kulintang")) return TEXT("kulintang gongs");
		if (L == TEXT("gamelan")) return TEXT("gamelan"); if (L == TEXT("rondalla")) return TEXT("rondalla strings");
		if (L == TEXT("synth")) return TEXT("city synth"); return TEXT("taiko drums");
	}
}

// ---------------------------------------------------------------- drawing helpers
void AHRHUD::Panel(float X, float Y, float W_, float H_, const FLinearColor& C) { DrawRect(Fix(C), X, Y, W_, H_); }

void AHRHUD::Frame(float X, float Y, float W_, float H_, const FLinearColor& C, float T)
{
	const FLinearColor F = Fix(C);
	DrawRect(F, X, Y, W_, T); DrawRect(F, X, Y + H_ - T, W_, T); DrawRect(F, X, Y + T, T, H_ - 2 * T); DrawRect(F, X + W_ - T, Y + T, T, H_ - 2 * T);
}

void AHRHUD::Gradient(float X, float Y, float W_, float H_, const FLinearColor& Top, const FLinearColor& Bottom)
{
	const int32 N = 24; const float Hs = H_ / N;
	for (int32 i = 0; i < N; ++i) DrawRect(Fix(FMath::Lerp(Top, Bottom, (i + 0.5f) / N)), X, Y + i * Hs, W_, Hs + 1.f);
}

void AHRHUD::Bar(float X, float Y, float W_, float H_, float Frac, const FLinearColor& C)
{
	DrawRect(FLinearColor(1, 1, 1, 0.12f), X, Y, W_, H_);
	DrawRect(Fix(C), X, Y, W_ * FMath::Clamp(Frac, 0.f, 1.f), H_);
}

void AHRHUD::Txt(const FString& S, float X, float Y, const FLinearColor& C, float Px, EAlign Align, bool bBold)
{
	if (S.IsEmpty()) return;
	if (!FontObj) FontObj = LoadObject<UFont>(nullptr, TEXT("/Engine/EngineFonts/Roboto.Roboto"));
	const float Size = FMath::Max(6.f, Px * UI * 0.75f); // Slate sizes are points at 96 dpi
	if (FontObj)
	{
		FSlateFontInfo F(FontObj.Get(), Size, bBold ? FName(TEXT("Bold")) : FName(TEXT("Regular")));
		F.OutlineSettings.OutlineSize = FMath::Max(1, FMath::RoundToInt(Px * UI * 0.07f));
		F.OutlineSettings.OutlineColor = FLinearColor(0.f, 0.f, 0.02f, 0.9f * C.A);
		float DX = X;
		if (Align != Left) { const float Wd = TextW(S, Px, bBold); DX = Align == Center ? X - Wd * 0.5f : X - Wd; }
		FCanvasTextItem T(FVector2D(DX, Y), FText::FromString(S), F, Fix(C));
		Canvas->DrawItem(T);
		return;
	}
	FCanvasTextItem T(FVector2D(X, Y), FText::FromString(S), GEngine->GetLargeFont(), C); // fallback
	T.Scale = FVector2D(Px * UI / 30.f); T.bCentreX = Align == Center; T.EnableShadow(FLinearColor(0, 0, 0, 0.8f));
	Canvas->DrawItem(T);
}

float AHRHUD::TextW(const FString& S, float Px, bool bBold)
{
	if (!FontObj) FontObj = LoadObject<UFont>(nullptr, TEXT("/Engine/EngineFonts/Roboto.Roboto"));
	if (FontObj && FSlateApplication::IsInitialized())
	{
		const FSlateFontInfo F(FontObj.Get(), FMath::Max(6.f, Px * UI * 0.75f), bBold ? FName(TEXT("Bold")) : FName(TEXT("Regular")));
		return (float)FSlateApplication::Get().GetRenderer()->GetFontMeasureService()->Measure(S, F).X;
	}
	return S.Len() * Px * UI * 0.55f;
}

float AHRHUD::TxtWrap(const FString& S, float X, float Y, float MaxW, const FLinearColor& C, float Px, bool bBold, int32 MaxLines)
{
	TArray<FString> Words; S.ParseIntoArray(Words, TEXT(" "));
	FString Line; int32 N = 0; const float LH = Px * 1.3f * UI;
	auto Flush = [&]() { if (!Line.IsEmpty() && N < MaxLines) { Txt(Line, X, Y + N * LH, C, Px, Left, bBold); ++N; } Line.Reset(); };
	for (const FString& Wd : Words)
	{
		const FString Try = Line.IsEmpty() ? Wd : Line + TEXT(" ") + Wd;
		if (!Line.IsEmpty() && TextW(Try, Px, bBold) > MaxW) { Flush(); Line = Wd; } else Line = Try;
	}
	Flush();
	return N * LH;
}

void AHRHUD::DrawHeader(const FString& Title, const FString& Sub)
{
	Gradient(0, 0, W, 120 * UI, FLinearColor(0.02f, 0.01f, 0.06f, 0.95f), FLinearColor(0.02f, 0.01f, 0.06f, 0.f));
	Panel(60 * UI, 34 * UI, 8 * UI, 56 * UI, Pink);
	Txt(Title, 84 * UI, 30 * UI, FLinearColor::White, 44.f);
	if (!Sub.IsEmpty()) Txt(Sub, 86 * UI, 80 * UI, Dim, 20.f, Left, false);
	Txt(TEXT("HOLLY WU"), W - 60 * UI, 32 * UI, Pink, 30.f, Right);
	Txt(TEXT("RACE GAME"), W - 60 * UI, 66 * UI, Gold, 20.f, Right);
}

void AHRHUD::DrawHints(const FString& Hints)
{
	Gradient(0, H - 90 * UI, W, 90 * UI, FLinearColor(0.02f, 0.01f, 0.06f, 0.f), FLinearColor(0.02f, 0.01f, 0.06f, 0.95f));
	Txt(Hints, W * 0.5f, H - 52 * UI, FLinearColor(0.9f, 0.88f, 1.f), 21.f, Center, false);
}

void AHRHUD::DrawList(const TArray<FString>& Items, const TArray<FString>& Subs, int32 Sel, float X, float Y, float Wd, float RowH)
{
	for (int32 i = 0; i < Items.Num(); ++i)
	{
		const float RY = Y + i * RowH; const bool bSel = i == Sel;
		if (bSel)
		{
			Gradient(X, RY, Wd, RowH - 10 * UI, Gold, FLinearColor(1.f, 0.6f, 0.25f));
			Panel(X - 10 * UI, RY, 6 * UI, RowH - 10 * UI, Pink);
		}
		else Panel(X, RY, Wd, RowH - 10 * UI, PanelC);
		const bool bSub = Subs.IsValidIndex(i) && !Subs[i].IsEmpty();
		Txt(Items[i], X + 26 * UI, RY + (bSub ? 10 : (RowH - 10) * 0.5f - 17) * UI, bSel ? Ink : FLinearColor::White, 32.f);
		if (bSub) Txt(Subs[i], X + 28 * UI, RY + 50 * UI, bSel ? FLinearColor(0.2f, 0.12f, 0.25f) : Dim, 19.f, Left, false);
	}
}

// ---------------------------------------------------------------- entry
void AHRHUD::DrawHUD()
{
	Super::DrawHUD();
	const AHRGameMode* GM = GetWorld() ? GetWorld()->GetAuthGameMode<AHRGameMode>() : nullptr;
	if (!GM || !Canvas) return;
	W = Canvas->ClipX; H = Canvas->ClipY; UI = H / 1080.f;
	const FHRRaceSim& Sim = GM->Sim(); const FHRGameDataBundle* D = GM->Data();
	const UHRGameData* G = GetGameInstance() ? GetGameInstance()->GetSubsystem<UHRGameData>() : nullptr;
	if (Sim.Karts.Num() == 0 || !D || !G) { Txt(TEXT("Loading Holly Wu Race Game..."), W * 0.5f, H * 0.5f, FLinearColor::White, 40.f, Center); return; }
	switch (GM->GetScreen())
	{
	case EHRScreen::Title: DrawTitle(GM); return;
	case EHRScreen::Main: DrawMain(GM, *G); return;
	case EHRScreen::Racer: DrawRacer(GM, *D, *G); return;
	case EHRScreen::Kart: DrawKart(GM, *D, *G); return;
	case EHRScreen::Cup: DrawCup(GM, *D); return;
	case EHRScreen::Track: DrawTrack(GM, *D, *G); return;
	case EHRScreen::Options:
		if (!GM->InMenu()) DrawRace(GM, *D);
		DrawOptions(GM, *G); return;
	case EHRScreen::Pause: DrawRace(GM, *D); DrawPause(GM, *D); return;
	case EHRScreen::Results: DrawRace(GM, *D); DrawResults(GM, *D, *G); return;
	case EHRScreen::CupResults: DrawCupResults(GM, *D, *G); return;
	default: DrawRace(GM, *D); return;
	}
}

// ---------------------------------------------------------------- race HUD
void AHRHUD::DrawRace(const AHRGameMode* GM, const FHRGameDataBundle& DD)
{
	const FHRRaceSim& Sim = GM->Sim(); const FHRGameDataBundle* D = &DD; const float Pad = 24 * UI;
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

}

// ---------------------------------------------------------------- menus
void AHRHUD::DrawTitle(const AHRGameMode* GM)
{
	const float T = GM->ScreenAge();
	Gradient(0, 0, W, H * 0.6f, FLinearColor(0.03f, 0.01f, 0.08f, 0.75f), FLinearColor(0.03f, 0.01f, 0.08f, 0.1f));
	Gradient(0, H * 0.6f, W, H * 0.4f, FLinearColor(0.03f, 0.01f, 0.08f, 0.1f), FLinearColor(0.03f, 0.01f, 0.08f, 0.85f));
	const float Rise = FMath::Clamp(T / 0.6f, 0.f, 1.f), Ease = 1.f - FMath::Square(1.f - Rise);
	const float TY = H * 0.16f + (1.f - Ease) * 60 * UI;
	Txt(TEXT("HOLLY WU"), W * 0.5f, TY, WithA(Pink, Ease), 170.f, Center);
	Txt(TEXT("RACE GAME"), W * 0.5f, TY + 200 * UI, WithA(Gold, Ease), 96.f, Center);
	Panel(W * 0.5f - 260 * UI * Ease, TY + 320 * UI, 520 * UI * Ease, 4 * UI, Pink);
	Txt(TEXT("25 tracks across Japan, Taiwan, Korea, Singapore and the Philippines"), W * 0.5f, TY + 344 * UI, WithA(FLinearColor::White, Ease), 26.f, Center, false);
	const float Pulse = 0.55f + 0.45f * FMath::Sin(T * 3.2f);
	if (T > 0.6f) Txt(TEXT("PRESS ENTER  OR  A  TO START"), W * 0.5f, H * 0.78f, WithA(FLinearColor::White, Pulse), 34.f, Center);
	Txt(TEXT("made with love for Holly  -  v1.1  -  enjoying it? paypal.me/medavid16"), W * 0.5f, H - 56 * UI, Dim, 18.f, Center, false);
}

void AHRHUD::DrawMain(const AHRGameMode* GM, const UHRGameData& G)
{
	Gradient(0, 0, W * 0.5f, H, FLinearColor(0.02f, 0.01f, 0.06f, 0.88f), FLinearColor(0.02f, 0.01f, 0.06f, 0.6f));
	DrawHeader(TEXT("MAIN MENU"), TEXT("Pick how you want to race"));
	const TArray<FString> Subs = { TEXT("5 races in a cup, points, a trophy at the end"), TEXT("Any track, any racer, your rules"),
		TEXT("Race the clock alone and beat your record"), TEXT("Volume, speed, laps, graphics, display"), TEXT("See you next time!") };
	DrawList(GM->ScreenItems(), Subs, GM->GetSel(), 90 * UI, 200 * UI, 640 * UI, 112 * UI);
	DrawHints(TEXT("Up / Down  choose      Enter or A  select      Esc or B  back"));
}

void AHRHUD::DrawRacer(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G)
{
	Gradient(0, 0, W * 0.56f, H, FLinearColor(0.02f, 0.01f, 0.06f, 0.9f), FLinearColor(0.02f, 0.01f, 0.06f, 0.55f));
	const TCHAR* Mode = G.Mode == UHRGameData::GrandPrix ? TEXT("Grand Prix") : G.Mode == UHRGameData::TimeTrial ? TEXT("Time Trial") : TEXT("Quick Race");
	DrawHeader(TEXT("CHOOSE YOUR RACER"), Mode);
	const TArray<int32> Rs = AHRGameMode::VisibleRacers(D);
	const float CW = 300 * UI, CH = 196 * UI, GX = 90 * UI, GY = 170 * UI;
	for (int32 i = 0; i < Rs.Num(); ++i)
	{
		const FHRRacerDef& R = D.Racers[Rs[i]]; const bool bSel = i == GM->GetSel();
		const float X = GX + (i % 3) * (CW + 18 * UI), Y = GY + (i / 3) * (CH + 18 * UI);
		Panel(X, Y, CW, CH, bSel ? PanelHi : PanelC);
		Gradient(X, Y, CW, 56 * UI, WithA(R.Color, 0.95f), WithA(R.Color * 0.55f, 0.95f));
		Txt(R.Name, X + 18 * UI, Y + 10 * UI, FLinearColor::White, 32.f);
		Txt(R.Species, X + 18 * UI, Y + 66 * UI, Dim, 19.f, Left, false);
		const TCHAR* L[3] = { TEXT("Speed"), TEXT("Accel"), TEXT("Handling") }; const int32 V[3] = { R.Spd, R.Acc, R.Han };
		for (int32 s = 0; s < 3; ++s)
		{
			Txt(L[s], X + 18 * UI, Y + (98 + s * 30) * UI, FLinearColor::White, 18.f, Left, false);
			Bar(X + 120 * UI, Y + (104 + s * 30) * UI, CW - 140 * UI, 12 * UI, V[s] / 5.f, bSel ? Gold : FLinearColor(0.45f, 0.75f, 1.f));
		}
		if (bSel) Frame(X - 4 * UI, Y - 4 * UI, CW + 8 * UI, CH + 8 * UI, Gold, 4 * UI);
	}
	DrawHints(TEXT("Arrows  choose      Enter or A  next      Esc or B  back"));
}

void AHRHUD::DrawKart(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G)
{
	Gradient(0, 0, W * 0.5f, H, FLinearColor(0.02f, 0.01f, 0.06f, 0.9f), FLinearColor(0.02f, 0.01f, 0.06f, 0.55f));
	const FHRRacerDef& R = D.Racers[FMath::Clamp(G.SelectedRacer, 0, D.Racers.Num() - 1)];
	DrawHeader(TEXT("CHOOSE YOUR KART"), FString::Printf(TEXT("%s the %s"), *R.Name, *R.Species));
	const TArray<FString> Ids = AHRGameMode::KartChoices(D, G.SelectedRacer);
	TArray<FString> Items, Subs;
	for (const FString& Id : Ids)
	{
		const FHRKartDef* K = D.FindKart(Id.IsEmpty() ? R.Kart : Id);
		Items.Add(Id.IsEmpty() ? FString::Printf(TEXT("%s  (own kart)"), K ? *K->Name : TEXT("Own kart")) : (K ? K->Name : Id));
		Subs.Add(K ? K->Desc : FString());
	}
	const int32 First = FMath::Clamp(GM->GetSel() - 3, 0, FMath::Max(0, Ids.Num() - 7));
	TArray<FString> VI, VS; for (int32 i = First; i < FMath::Min(Ids.Num(), First + 7); ++i) { VI.Add(Items[i]); VS.Add(Subs[i]); }
	DrawList(VI, VS, GM->GetSel() - First, 90 * UI, 160 * UI, 700 * UI, 106 * UI);
	// combined stats for racer + kart
	const FHRKartDef* K = D.FindKart(G.SelectedKart.IsEmpty() ? R.Kart : G.SelectedKart);
	const float SX = W - 520 * UI, SY = H - 300 * UI;
	Panel(SX, SY, 460 * UI, 190 * UI, PanelC);
	Txt(TEXT("STATS"), SX + 24 * UI, SY + 16 * UI, Gold, 24.f);
	const TCHAR* L[3] = { TEXT("Speed"), TEXT("Accel"), TEXT("Handling") };
	const int32 V[3] = { R.Spd + (K ? K->Spd : 0), R.Acc + (K ? K->Acc : 0), R.Han + (K ? K->Han : 0) };
	for (int32 s = 0; s < 3; ++s)
	{
		Txt(L[s], SX + 24 * UI, SY + (60 + s * 40) * UI, FLinearColor::White, 22.f, Left, false);
		Bar(SX + 160 * UI, SY + (68 + s * 40) * UI, 270 * UI, 14 * UI, FMath::Clamp(V[s], 1, 6) / 6.f, Gold);
	}
	DrawHints(TEXT("Up / Down  choose      Enter or A  next      Esc or B  back"));
}

void AHRHUD::DrawCup(const AHRGameMode* GM, const FHRGameDataBundle& D)
{
	Gradient(0, 0, W, H, FLinearColor(0.02f, 0.01f, 0.06f, 0.85f), FLinearColor(0.02f, 0.01f, 0.06f, 0.6f));
	DrawHeader(TEXT("CHOOSE A CUP"), TEXT("5 races  -  15, 12, 10, 8, 6, 4, 2, 1 points"));
	const int32 N = D.Cups.Num(); const float Gap = 20 * UI;
	const float CW = FMath::Min(300 * UI, (W - 120 * UI - (N - 1) * Gap) / FMath::Max(1, N)), CH = 210 * UI;
	const float X0 = (W - (N * CW + (N - 1) * Gap)) * 0.5f, Y0 = 170 * UI;
	for (int32 c = 0; c < N; ++c)
	{
		const FHRCupDef& C = D.Cups[c]; const bool bSel = c == GM->GetMenuCup(); const float X = X0 + c * (CW + Gap), Y = Y0 - (bSel ? 12 * UI : 0);
		Panel(X, Y, CW, CH, bSel ? PanelHi : PanelC);
		Gradient(X, Y, CW, 76 * UI, WithA(C.Color, 0.95f), WithA(C.Color * 0.5f, 0.95f));
		Txt(C.Name, X + CW * 0.5f, Y + 18 * UI, FLinearColor::White, 32.f, Center);
		FString Sub = C.Sub; Sub.RemoveFromStart(TEXT("Presented by Holly Wu")); Sub.TrimStartInline(); Sub.RemoveFromStart(TEXT("\u00b7")); Sub.RemoveFromStart(TEXT("-")); Sub.TrimStartInline();
		if (Sub.Len() && !FChar::IsAlnum(Sub[0])) Sub.RightChopInline(1);
		Sub.TrimStartInline(); if (Sub.Len()) Sub[0] = FChar::ToUpper(Sub[0]);
		TxtWrap(Sub, X + 18 * UI, Y + 92 * UI, CW - 36 * UI, Dim, 19.f, false, 4);
		if (bSel) Frame(X - 4 * UI, Y - 4 * UI, CW + 8 * UI, CH + 8 * UI, Gold, 4 * UI);
	}
	if (D.Cups.IsValidIndex(GM->GetMenuCup()))
	{
		const FHRCupDef& C = D.Cups[GM->GetMenuCup()]; const float PW = 900 * UI, PX = W * 0.5f - PW * 0.5f, PY = 420 * UI, RowH = 70 * UI;
		Panel(PX, PY, PW, 70 * UI + RowH * C.Tracks.Num(), PanelC); Panel(PX, PY, 6 * UI, 70 * UI + RowH * C.Tracks.Num(), Pink);
		Txt(FString::Printf(TEXT("%s  -  the five races"), *C.Name), PX + 30 * UI, PY + 18 * UI, Gold, 26.f);
		for (int32 i = 0; i < C.Tracks.Num(); ++i)
			if (D.Tracks.IsValidIndex(C.Tracks[i]))
			{
				const FHRTrackDef& T = D.Tracks[C.Tracks[i]]; const float RY = PY + 64 * UI + i * RowH;
				Txt(FString::Printf(TEXT("%d.  %s"), i + 1, *T.Name), PX + 30 * UI, RY, FLinearColor::White, 27.f);
				TxtWrap(T.Sub, PX + 66 * UI, RY + 34 * UI, PW - 100 * UI, Dim, 18.f, false, 1);
			}
	}
	DrawHints(TEXT("Left / Right  choose cup      Enter or A  start the Grand Prix      Esc or B  back"));
}

void AHRHUD::DrawTrack(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G)
{
	Gradient(0, 0, W * 0.55f, H, FLinearColor(0.02f, 0.01f, 0.06f, 0.9f), FLinearColor(0.02f, 0.01f, 0.06f, 0.6f));
	DrawHeader(TEXT("CHOOSE A TRACK"), G.Mode == UHRGameData::TimeTrial ? TEXT("Time Trial  -  just you and the clock") : TEXT("Quick Race"));
	if (!D.Cups.IsValidIndex(GM->GetMenuCup())) return;
	const FHRCupDef& C = D.Cups[GM->GetMenuCup()];
	const float X = 90 * UI, Y = 160 * UI, Wd = 760 * UI;
	Gradient(X, Y, Wd, 70 * UI, WithA(C.Color, 0.95f), WithA(C.Color * 0.5f, 0.95f));
	Txt(TEXT("<"), X + 24 * UI, Y + 14 * UI, FLinearColor::White, 36.f);
	Txt(TEXT(">"), X + Wd - 24 * UI, Y + 14 * UI, FLinearColor::White, 36.f, Right);
	Txt(C.Name, X + Wd * 0.5f, Y + 14 * UI, FLinearColor::White, 36.f, Center);
	TArray<FString> Items, Subs;
	for (int32 Ti : C.Tracks) if (D.Tracks.IsValidIndex(Ti)) { Items.Add(D.Tracks[Ti].Name); Subs.Add(D.Tracks[Ti].Sub); }
	DrawList(Items, Subs, GM->GetSel(), X, Y + 96 * UI, Wd, 104 * UI);
	if (D.Tracks.IsValidIndex(GM->GetMenuTrack()))
	{
		const FHRTrackDef& T = D.Tracks[GM->GetMenuTrack()]; const float PW = 640 * UI, PX = W - PW - 60 * UI, PY = H - 430 * UI;
		Panel(PX, PY, PW, 320 * UI, PanelC); Panel(PX, PY, 6 * UI, 320 * UI, Pink);
		Txt(T.Name, PX + 28 * UI, PY + 18 * UI, Gold, 34.f);
		float LY = PY + 66 * UI;
		LY += TxtWrap(T.Sub, PX + 28 * UI, LY, PW - 56 * UI, Dim, 21.f, false, 2) + 10 * UI;
		Txt(FString::Printf(TEXT("Music:  %s,  %d bpm"), LeadName(T.Music.Lead), T.Music.Bpm), PX + 28 * UI, LY, FLinearColor::White, 22.f, Left, false); LY += 34 * UI;
		Txt(FString::Printf(TEXT("%d laps  -  %dcc"), G.Laps, G.EngineClass), PX + 28 * UI, LY, FLinearColor::White, 22.f, Left, false); LY += 42 * UI;
		if (G.Mode == UHRGameData::TimeTrial)
		{
			const double* B = G.BestTimes.Find(T.Id);
			Txt(B ? FString::Printf(TEXT("Your record:  %s"), *Fmt(*B)) : FString(TEXT("No record yet - set one!")), PX + 28 * UI, LY, FLinearColor(0.45f, 1.f, 0.55f), 24.f);
		}
		else
		{
			TArray<FString> Hz; for (const FString& Hh : T.Hazards) Hz.AddUnique(Hh);
			TxtWrap(Hz.Num() ? FString::Printf(TEXT("Watch out for: %s"), *FString::Join(Hz, TEXT(", "))) : FString(TEXT("No hazards - just race!")), PX + 28 * UI, LY, PW - 56 * UI, Pink, 21.f, false, 2);
		}
	}
	DrawHints(TEXT("Left / Right  cup      Up / Down  track      Enter or A  race!      Esc or B  back"));
}

void AHRHUD::DrawOptions(const AHRGameMode* GM, const UHRGameData& G)
{
	Gradient(0, 0, W, H, FLinearColor(0.02f, 0.01f, 0.06f, 0.9f), FLinearColor(0.02f, 0.01f, 0.06f, 0.75f));
	DrawHeader(TEXT("OPTIONS"), TEXT("Saved automatically"));
	const TArray<FString> Items = GM->ScreenItems();
	const TCHAR* Gfx[5] = { TEXT("Auto (fits your PC)"), TEXT("Low"), TEXT("Medium"), TEXT("High"), TEXT("Epic") };
	const FString Vals[7] = {
		G.EngineClass <= 50 ? TEXT("50cc  -  relaxed") : G.EngineClass >= 150 ? TEXT("150cc  -  fast") : TEXT("100cc  -  normal"),
		FString::Printf(TEXT("%d"), G.Laps), FString(), FString(), Gfx[FMath::Clamp(GM->GraphicsLevel(), 0, 4)],
#if WITH_EDITOR
		TEXT("(set in the packaged game)"),
#else
		GM->IsWindowed() ? TEXT("Window") : TEXT("Full screen"),
#endif
		FString() };
	const float X = W * 0.5f - 480 * UI, Y = 170 * UI, Wd = 960 * UI, RowH = 92 * UI;
	for (int32 i = 0; i < Items.Num(); ++i)
	{
		const bool bSel = i == GM->GetSel(); const float RY = Y + i * RowH;
		if (bSel) Gradient(X, RY, Wd, RowH - 10 * UI, Gold, FLinearColor(1.f, 0.6f, 0.25f)); else Panel(X, RY, Wd, RowH - 10 * UI, PanelC);
		const FLinearColor TC = bSel ? Ink : FLinearColor::White;
		Txt(Items[i], X + 30 * UI, RY + 22 * UI, TC, 32.f);
		if (i == 2 || i == 3)
		{
			const float V = i == 2 ? G.MusicVolume : G.SfxVolume;
			Bar(X + 420 * UI, RY + 32 * UI, 400 * UI, 18 * UI, V, bSel ? Ink : Gold);
			Txt(FString::Printf(TEXT("%d%%"), FMath::RoundToInt(V * 100)), X + Wd - 30 * UI, RY + 22 * UI, TC, 28.f, Right);
		}
		else if (i < 6) Txt(bSel ? FString::Printf(TEXT("<   %s   >"), *Vals[i]) : Vals[i], X + Wd - 30 * UI, RY + 24 * UI, TC, 28.f, Right, !bSel ? false : true);
	}
	DrawHints(TEXT("Up / Down  choose      Left / Right  change      Esc or B  back"));
}

void AHRHUD::DrawPause(const AHRGameMode* GM, const FHRGameDataBundle& D)
{
	Panel(0, 0, W, H, FLinearColor(0.01f, 0.f, 0.03f, 0.62f));
	const FHRRaceSim& Sim = GM->Sim(); const FHRKart& P = Sim.Karts[Sim.PlayerIndex()];
	const float PW = 640 * UI, PX = (W - PW) * 0.5f, PY = H * 0.18f;
	Panel(PX, PY, PW, 640 * UI, PanelC);
	Panel(PX, PY, PW, 8 * UI, Pink);
	Txt(TEXT("PAUSED"), W * 0.5f, PY + 30 * UI, Gold, 64.f, Center);
	Txt(FString::Printf(TEXT("%s  -  Lap %d/%d  -  %d%s"), *Sim.TrackDef.Name, FMath::Clamp(P.Lap, 1, Sim.Cfg.Laps), Sim.Cfg.Laps, P.Place, Suffix(P.Place)), W * 0.5f, PY + 112 * UI, Dim, 22.f, Center, false);
	DrawList(GM->ScreenItems(), {}, GM->GetSel(), PX + 50 * UI, PY + 170 * UI, PW - 100 * UI, 88 * UI);
	DrawHints(TEXT("Drive W/A/S/D or arrows    Drift Space/Shift    Item E/X/Enter    Look back C    Esc resume"));
}

void AHRHUD::DrawResults(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G)
{
	const FHRRaceSim& Sim = GM->Sim(); const TArray<int32> R = Sim.Ranking(); const bool bGP = G.Mode == UHRGameData::GrandPrix;
	Panel(0, 0, W, H, FLinearColor(0.01f, 0.f, 0.03f, 0.45f));
	const float PW = (bGP ? 900 : 760) * UI, PX = (W - PW) * 0.5f, PY = 110 * UI, RowH = 50 * UI;
	Panel(PX, PY, PW, (150 + R.Num() * 50) * UI, PanelC); Panel(PX, PY, PW, 8 * UI, Pink);
	FString Title = TEXT("RESULTS");
	if (bGP && D.Cups.IsValidIndex(G.Cup)) Title = FString::Printf(TEXT("%s  -  RACE %d OF %d"), *D.Cups[G.Cup].Name, G.CupRace + 1, D.Cups[G.Cup].Tracks.Num());
	Txt(Title, W * 0.5f, PY + 24 * UI, Gold, 40.f, Center);
	if (bGP) { Txt(TEXT("POINTS"), PX + PW - 230 * UI, PY + 84 * UI, Dim, 18.f); Txt(TEXT("TOTAL"), PX + PW - 110 * UI, PY + 84 * UI, Dim, 18.f); }
	for (int32 i = 0; i < R.Num(); ++i)
	{
		const FHRKart& K = Sim.Karts[R[i]]; const float Y = PY + 116 * UI + i * RowH;
		if (K.bPlayer) Gradient(PX + 20 * UI, Y - 4 * UI, PW - 40 * UI, RowH - 4 * UI, WithA(Gold, 0.9f), WithA(FLinearColor(1.f, 0.6f, 0.25f), 0.9f));
		const FLinearColor C = K.bPlayer ? Ink : FLinearColor::White;
		Txt(FString::Printf(TEXT("%d"), i + 1), PX + 46 * UI, Y + 4 * UI, C, 28.f);
		Panel(PX + 92 * UI, Y + 12 * UI, 14 * UI, 14 * UI, D.Racers[K.Racer].Color);
		Txt(D.Racers[K.Racer].Name, PX + 120 * UI, Y + 4 * UI, C, 28.f);
		Txt(K.bFinished ? Fmt(K.FinishTime) : FString(TEXT("racing...")), PX + (bGP ? 430 : PW / UI - 220) * UI, Y + 6 * UI, C, 24.f, Left, false);
		if (bGP && G.GPPoints.IsValidIndex(K.Racer))
		{
			Txt(FString::Printf(TEXT("+%d"), i < 8 ? AHRGameMode::Points[i] : 0), PX + PW - 230 * UI, Y + 4 * UI, C, 26.f);
			Txt(FString::Printf(TEXT("%d"), G.GPPoints[K.Racer]), PX + PW - 110 * UI, Y + 4 * UI, C, 26.f);
		}
	}
	if (G.Mode == UHRGameData::TimeTrial)
	{
		const double* B = G.BestTimes.Find(Sim.TrackDef.Id);
		if (B) Txt(FString::Printf(TEXT("Record:  %s"), *Fmt(*B)), W * 0.5f, PY + (126 + R.Num() * 50) * UI, FLinearColor(0.45f, 1.f, 0.55f), 28.f, Center);
	}
	const TArray<FString> Items = GM->ScreenItems(); const float BY = PY + (190 + R.Num() * 50) * UI, BW = 300 * UI, Gap = 20 * UI;
	const float BX0 = W * 0.5f - (Items.Num() * BW + (Items.Num() - 1) * Gap) * 0.5f;
	for (int32 i = 0; i < Items.Num(); ++i)
	{
		const bool bSel = i == GM->GetSel(); const float X = BX0 + i * (BW + Gap);
		if (bSel) Gradient(X, BY, BW, 70 * UI, Gold, FLinearColor(1.f, 0.6f, 0.25f)); else Panel(X, BY, BW, 70 * UI, PanelC);
		Txt(Items[i], X + BW * 0.5f, BY + 18 * UI, bSel ? Ink : FLinearColor::White, 28.f, Center);
	}
	DrawHints(TEXT("Left / Right  choose      Enter or A  select"));
}

void AHRHUD::DrawCupResults(const AHRGameMode* GM, const FHRGameDataBundle& D, const UHRGameData& G)
{
	Gradient(0, 0, W, H, FLinearColor(0.02f, 0.01f, 0.06f, 0.75f), FLinearColor(0.02f, 0.01f, 0.06f, 0.92f));
	const TArray<int32> Order = GM->GPOrder();
	const int32 Me = Order.IndexOfByKey(G.SelectedRacer);
	const FString Cup = D.Cups.IsValidIndex(G.Cup) ? D.Cups[G.Cup].Name : FString(TEXT("Cup"));
	Txt(Cup, W * 0.5f, 70 * UI, FLinearColor::White, 44.f, Center);
	const TCHAR* Trophy = Me == 0 ? TEXT("GOLD TROPHY!") : Me == 1 ? TEXT("SILVER TROPHY!") : Me == 2 ? TEXT("BRONZE TROPHY!") : TEXT("GREAT RACING!");
	const FLinearColor TC = Me == 0 ? Gold : Me == 1 ? FLinearColor(0.85f, 0.88f, 0.95f) : Me == 2 ? FLinearColor(0.85f, 0.55f, 0.3f) : Pink;
	const float Pop = 1.f + 0.06f * FMath::Sin(GM->ScreenAge() * 4.f);
	Txt(Trophy, W * 0.5f, 140 * UI, TC, 96.f * Pop, Center);
	// podium
	const int32 Pos[3] = { 1, 0, 2 }; const float PH[3] = { 170.f, 230.f, 130.f };
	for (int32 k = 0; k < 3 && k < Order.Num(); ++k)
	{
		const int32 Rank = Pos[k]; if (!Order.IsValidIndex(Rank)) continue;
		const FHRRacerDef& R = D.Racers[Order[Rank]]; const float X = W * 0.5f + (k - 1) * 300 * UI - 130 * UI, Hh = PH[k] * UI, Y = 600 * UI - Hh;
		Gradient(X, Y, 260 * UI, Hh, WithA(R.Color, 0.95f), WithA(R.Color * 0.4f, 0.95f));
		Txt(FString::Printf(TEXT("%d"), Rank + 1), X + 130 * UI, Y + 14 * UI, FLinearColor::White, 56.f, Center);
		Txt(R.Name, X + 130 * UI, Y - 46 * UI, FLinearColor::White, 32.f, Center);
		Txt(FString::Printf(TEXT("%d pts"), G.GPPoints.IsValidIndex(Order[Rank]) ? G.GPPoints[Order[Rank]] : 0), X + 130 * UI, Y + Hh - 40 * UI, FLinearColor::White, 22.f, Center, false);
	}
	float Y = 640 * UI;
	for (int32 i = 3; i < Order.Num(); ++i)
	{
		Txt(FString::Printf(TEXT("%d.  %s   %d pts"), i + 1, *D.Racers[Order[i]].Name, G.GPPoints.IsValidIndex(Order[i]) ? G.GPPoints[Order[i]] : 0), W * 0.5f, Y, Order[i] == G.SelectedRacer ? Gold : Dim, 24.f, Center, false);
		Y += 36 * UI;
	}
	DrawHints(TEXT("Enter or A  back to the main menu"));
}
