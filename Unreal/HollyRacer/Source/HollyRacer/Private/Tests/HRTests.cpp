// Holly Wu Race Game - automation tests. They need no GPU and no maps, so any AI agent or CI machine can run them:
//   UnrealEditor-Cmd.exe <path>\HollyRacer.uproject -ExecCmds="Automation RunTests HollyRacer; Quit" -unattended -nullrhi -nosplash -log -ReportExportPath=<dir>
// or in the editor: Tools > Session Frontend > Automation, filter "HollyRacer".
#include "Misc/AutomationTest.h"
#include "HRData.h"
#include "HRSim.h"
#include "HRAudio.h"

#if WITH_DEV_AUTOMATION_TESTS

// works with both the 5.4 namespace-enum and the 5.5 enum-class versions of EAutomationTestFlags
#define HRFlags (EAutomationTestFlags::EditorContext | EAutomationTestFlags::ClientContext | EAutomationTestFlags::ServerContext | EAutomationTestFlags::CommandletContext | EAutomationTestFlags::ProductFilter)

namespace
{
	bool LoadData(FAutomationTestBase& Test, FHRGameDataBundle& Out)
	{
		FString Err;
		const bool bOk = Out.LoadFromFile(FHRGameDataBundle::DefaultPath(), Err);
		Test.TestTrue(FString::Printf(TEXT("Game data loads (%s)"), *Err), bOk);
		return bOk;
	}

	bool Finite(const FVector2D& V) { return FMath::IsFinite(V.X) && FMath::IsFinite(V.Y); }
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHRDataTest, "HollyRacer.Data.AllContentPresent", HRFlags)
bool FHRDataTest::RunTest(const FString& Parameters)
{
	FHRGameDataBundle D; if (!LoadData(*this, D)) return false;
	TestEqual(TEXT("25 tracks"), D.Tracks.Num(), 25);
	TestEqual(TEXT("5 cups"), D.Cups.Num(), 5);
	for (const FHRCupDef& C : D.Cups) TestEqual(*FString::Printf(TEXT("%s has 5 tracks"), *C.Name), C.Tracks.Num(), 5);
	TestEqual(TEXT("9 racers"), D.Racers.Num(), 9);
	TestTrue(TEXT("Holly is a hidden racer"), D.Racers.ContainsByPredicate([](const FHRRacerDef& R) { return R.Name == TEXT("Holly") && R.bHidden; }));
	TestTrue(TEXT("at least 21 items"), D.Items.Num() >= 21);
	for (const FHRRacerDef& R : D.Racers) TestNotNull(*FString::Printf(TEXT("kart '%s' for %s exists"), *R.Kart, *R.Name), D.FindKart(R.Kart));
	TSet<FString> Ids;
	for (const FHRTrackDef& T : D.Tracks)
	{
		TestFalse(*FString::Printf(TEXT("track id %s unique"), *T.Id), Ids.Contains(T.Id)); Ids.Add(T.Id);
		TestTrue(*FString::Printf(TEXT("%s has enough centerline samples"), *T.Id), T.Points.Num() >= 300);
		float MaxSeg = 0; for (int32 i = 0; i < T.Points.Num(); ++i) MaxSeg = FMath::Max(MaxSeg, (float)FVector2D::Distance(T.Points[i], T.Points[(i + 1) % T.Points.Num()]));
		TestTrue(*FString::Printf(TEXT("%s samples evenly spaced (max gap %.2f m)"), *T.Id, MaxSeg), MaxSeg < 4.f);
		TestTrue(*FString::Printf(TEXT("%s road width sane"), *T.Id), T.Width >= 14.f && T.Width <= 40.f);
		TestTrue(*FString::Printf(TEXT("%s has theme colours"), *T.Id), T.Theme.Sky.Num() >= 2);
	}
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHRTrackGeometryTest, "HollyRacer.Track.GeometryIsDrivable", HRFlags)
bool FHRTrackGeometryTest::RunTest(const FString& Parameters)
{
	FHRGameDataBundle D; if (!LoadData(*this, D)) return false;
	for (const FHRTrackDef& Def : D.Tracks)
	{
		FHRTrackPath P; P.Build(Def);
		float MaxCurv = 0; bool bFinite = true;
		for (int32 i = 0; i < P.Num(); ++i) { MaxCurv = FMath::Max(MaxCurv, FMath::Abs(P.Curv[i])); bFinite &= Finite(P.Tan[i]) && FMath::IsFinite(P.Curv[i]); }
		TestTrue(*FString::Printf(TEXT("%s tangents finite"), *Def.Id), bFinite);
		TestTrue(*FString::Printf(TEXT("%s no hairpin sharper than the sim handles (%.2f rad / 16 m)"), *Def.Id, MaxCurv), MaxCurv < 2.2f);
		TestTrue(*FString::Printf(TEXT("%s lap length 600 m - 4 km (%.0f m)"), *Def.Id, P.Total), P.Total > 600.f && P.Total < 4000.f);
		// nearest-sample lookup must be stable along the whole loop
		int32 Bad = 0; for (int32 i = 0; i < P.Num(); i += 7) if (P.NearestGlobal(P.P[i]) != i) ++Bad;
		TestTrue(*FString::Printf(TEXT("%s nearest lookup consistent (%d mismatches)"), *Def.Id, Bad), Bad <= 2);
	}
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHRPhysicsTest, "HollyRacer.Physics.AccelerationAndTopSpeed", HRFlags)
bool FHRPhysicsTest::RunTest(const FString& Parameters)
{
	FHRGameDataBundle D; if (!LoadData(*this, D)) return false;
	FHRRaceSim Sim; FHRRaceSim::FConfig C; C.TrackIndex = 2; C.NumKarts = 1; C.bItems = false; C.bPlayerIsAI = true; FString Err;
	TestTrue(TEXT("sim init"), Sim.Init(D, C, Err));
	TestEqual(TEXT("single kart"), Sim.Karts.Num(), 1);
	const FHRInput None;
	for (int32 i = 0; i < 75; ++i) Sim.Step(1.f / 30.f, None); // 2.5 s into the 3 s countdown
	TestTrue(TEXT("karts wait during countdown"), Sim.IsCountdown() && FMath::Abs(Sim.Karts[0].Speed) < 0.01f);
	for (int32 i = 0; i < 15; ++i) Sim.Step(1.f / 30.f, None); // finish the countdown
	float MaxSpeed = 0;
	for (int32 i = 0; i < 30 * 12; ++i) { Sim.Step(1.f / 30.f, None); MaxSpeed = FMath::Max(MaxSpeed, Sim.Karts[0].Speed); }
	TestTrue(FString::Printf(TEXT("reaches racing speed (%.1f m/s, base %.1f)"), MaxSpeed, Sim.BaseSpeed), MaxSpeed > Sim.BaseSpeed * 0.8f && MaxSpeed < Sim.BaseSpeed * 1.6f);
	TestTrue(TEXT("still on track"), FMath::Abs(Sim.Karts[0].Lat) <= Sim.Track.WallDist);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHRItemsTest, "HollyRacer.Items.EveryItemWorks", HRFlags)
bool FHRItemsTest::RunTest(const FString& Parameters)
{
	FHRGameDataBundle D; if (!LoadData(*this, D)) return false;
	for (int32 It = 1; It < (int32)EHRItem::Count; ++It)
	{
		FHRRaceSim Sim; FHRRaceSim::FConfig C; C.TrackIndex = It % 25; C.Seed = 99 + It; FString Err;
		Sim.Init(D, C, Err);
		const FHRInput None; for (int32 i = 0; i < 30 * 8; ++i) Sim.Step(1.f / 30.f, None); // countdown + 5 s of racing
		FHRKart& P = Sim.Karts[Sim.PlayerIndex()];
		P.Item = (EHRItem)It; P.ItemCount = 1; P.RouletteT = 0;
		FHRInput Use; Use.Throttle = 1; Use.bItem = true;
		Sim.Step(1.f / 30.f, Use);
		TestEqual(*FString::Printf(TEXT("%s is consumed on use"), HRItemName((EHRItem)It)), (int32)Sim.Karts[Sim.PlayerIndex()].Item, (int32)EHRItem::None);
		for (int32 i = 0; i < 30 * 6; ++i) Sim.Step(1.f / 30.f, None);
		bool bOk = true; for (const FHRKart& K : Sim.Karts) bOk &= Finite(K.Pos) && FMath::IsFinite(K.Speed);
		TestTrue(*FString::Printf(TEXT("%s leaves the race in a valid state"), HRItemName((EHRItem)It)), bOk);
	}
	return true;
}

// Mirrors web/tools/race.py: every track, 8 AI karts (player on autopilot), 3 laps, everyone must finish.
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHRFullRaceTest, "HollyRacer.Race.AllTracksFinish", HRFlags)
bool FHRFullRaceTest::RunTest(const FString& Parameters)
{
	FHRGameDataBundle D; if (!LoadData(*this, D)) return false;
	for (int32 T = 0; T < D.Tracks.Num(); ++T)
	{
		FHRRaceSim Sim; FHRRaceSim::FConfig C; C.TrackIndex = T; C.bPlayerIsAI = true; C.Seed = 1 + T; FString Err;
		if (!TestTrue(TEXT("sim init"), Sim.Init(D, C, Err))) continue;
		const FHRInput None; int32 Steps = 0;
		while (Sim.FinishOrder.Num() < Sim.Karts.Num() && Sim.Time < 420.0 && Steps++ < 30 * 450) Sim.Step(1.f / 30.f, None);
		bool bFinite = true; for (const FHRKart& K : Sim.Karts) bFinite &= Finite(K.Pos);
		TestTrue(*FString::Printf(TEXT("%s: no NaN positions"), *D.Tracks[T].Id), bFinite);
		TestEqual(*FString::Printf(TEXT("%s: all karts finish (time %.0f s)"), *D.Tracks[T].Id, Sim.Time), Sim.FinishOrder.Num(), Sim.Karts.Num());
		if (Sim.FinishOrder.Num() > 0)
		{
			const double Win = Sim.Karts[Sim.FinishOrder[0]].FinishTime;
			TestTrue(*FString::Printf(TEXT("%s: winning time plausible (%.1f s)"), *D.Tracks[T].Id, Win), Win > 45.0 && Win < 300.0);
		}
		AddInfo(FString::Printf(TEXT("%s finished %d/%d in %.1f s"), *D.Tracks[T].Id, Sim.FinishOrder.Num(), Sim.Karts.Num(), Sim.Time));
	}
	return true;
}

// Every track's music renders clean audio (not silent, no NaN, no clipping), and every sound effect plays.
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FHRAudioTest, "HollyRacer.Audio.MusicAndEffects", HRFlags)
bool FHRAudioTest::RunTest(const FString&)
{
	FHRGameDataBundle D; FString Err;
	if (!D.LoadFromFile(FHRGameDataBundle::DefaultPath(), Err)) { AddError(Err); return false; }
	TArray<float> Buf; Buf.SetNumZeroed(48000 * 2 * 4); // 4 s stereo
	for (int32 i = 0; i < D.Tracks.Num(); ++i)
	{
		FHRSynthEngine E; E.SetSampleRate(48000.f);
		E.PlaySong(D.Tracks[i].Music, false);
		E.Render(Buf.GetData(), 48000 * 4);
		double Sum = 0; float Peak = 0; bool bBad = false;
		for (float S : Buf) { if (!FMath::IsFinite(S)) bBad = true; Sum += S * S; Peak = FMath::Max(Peak, FMath::Abs(S)); }
		const double Rms = FMath::Sqrt(Sum / Buf.Num());
		TestFalse(FString::Printf(TEXT("%s music has NaN"), *D.Tracks[i].Id), bBad);
		TestTrue(FString::Printf(TEXT("%s music audible (rms %.4f)"), *D.Tracks[i].Id, Rms), Rms > 0.005);
		TestTrue(FString::Printf(TEXT("%s music within range (peak %.3f)"), *D.Tracks[i].Id, Peak), Peak <= 1.0f);
		AddInfo(FString::Printf(TEXT("%s lead=%s rms=%.3f peak=%.3f voices=%d"), *D.Tracks[i].Id, *D.Tracks[i].Music.Lead, Rms, Peak, E.ActiveVoices()));
	}
	for (int32 s = 0; s < (int32)EHRSfx::Count; ++s)
	{
		FHRSynthEngine E; E.SetSampleRate(48000.f);
		E.Sfx((EHRSfx)s, 1.f);
		TArray<float> B; B.SetNumZeroed(48000 * 2);
		E.Render(B.GetData(), 48000);
		float Peak = 0; for (float S : B) Peak = FMath::Max(Peak, FMath::Abs(S));
		TestTrue(FString::Printf(TEXT("sound effect %d plays (peak %.3f)"), s, Peak), Peak > 0.005f && Peak <= 1.f);
	}
	return true;
}

#endif

