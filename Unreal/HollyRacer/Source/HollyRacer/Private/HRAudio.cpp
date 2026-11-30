#include "HRAudio.h"

namespace
{
	constexpr int32 Block = 32;           // control-rate block (envelopes, pitch, filter coefficients)
	constexpr int32 MaxVoices = 160;
	constexpr float Tiny = 0.0001f;

	// Park-Miller style LCG identical to web/audio.js rngf(), so songs match the browser version note for note
	struct FJsRng { uint32 S; explicit FJsRng(uint32 Seed) : S(Seed ? Seed : 1) {} double operator()() { S = S * 1664525u + 1013904223u; return S / 4294967296.0; } };

	float PolyBlep(double t, double dt)
	{
		if (t < dt) { t /= dt; return (float)(t + t - t * t - 1.0); }
		if (t > 1.0 - dt) { t = (t - 1.0) / dt; return (float)(t * t + t + t + 1.0); }
		return 0.f;
	}
	float SoftClip(float x) { x = FMath::Clamp(x, -3.f, 3.f); return x * (27.f + x * x) / (27.f + 9.f * x * x); }
	int32 ScaleNote(const TArray<int32>& Sc, int32 Root, int32 Deg)
	{
		const int32 N = Sc.Num(); const int32 O = (int32)FMath::FloorToInt((float)Deg / N);
		return Root + O * 12 + Sc[((Deg % N) + N) % N];
	}
}

FHRSynthEngine::FHRSynthEngine() { Voices.SetNum(MaxVoices); SetSampleRate(48000.f); }

void FHRSynthEngine::SetSampleRate(float InRate)
{
	Rate = FMath::Max(8000.f, InRate);
	const float K = Rate / 44100.f;
	const int32 CombLen[4] = { 1116, 1188, 1277, 1356 }, ApLen[2] = { 556, 441 };
	for (int32 i = 0; i < 4; ++i)
	{
		CombL[i].Buf.Init(0.f, FMath::Max(8, (int32)(CombLen[i] * K))); CombL[i].I = 0;
		CombR[i].Buf.Init(0.f, FMath::Max(8, (int32)((CombLen[i] + 23) * K))); CombR[i].I = 0;
	}
	for (int32 i = 0; i < 2; ++i)
	{
		ApL[i].Buf.Init(0.f, FMath::Max(8, (int32)(ApLen[i] * K))); ApL[i].I = 0;
		ApR[i].Buf.Init(0.f, FMath::Max(8, (int32)((ApLen[i] + 23) * K))); ApR[i].I = 0;
	}
	for (TArray<float>* A : { &ScratchML, &ScratchMR, &ScratchRev, &ScratchSL, &ScratchSR }) A->SetNumZeroed(Block);
}

int32 FHRSynthEngine::ActiveVoices() const { int32 N = 0; for (const FVoice& V : Voices) N += V.bOn ? 1 : 0; return N; }

FHRSynthEngine::FVoice& FHRSynthEngine::NewVoice(bool bMusic)
{
	FVoice* Pick = nullptr; float Oldest = -1.f;
	for (FVoice& V : Voices) { if (!V.bOn) { Pick = &V; break; } if (V.bMusic && V.Delay <= 0 && V.T > Oldest) { Oldest = V.T; Pick = &V; } }
	if (!Pick) Pick = &Voices[0];
	const uint32 Seed = Pick->Rng * 1103515245u + 12345u;
	*Pick = FVoice(); Pick->bOn = true; Pick->bMusic = bMusic; Pick->Rng = Seed | 1u;
	return *Pick;
}

float FHRSynthEngine::EnvAt(const FVoice& V, float t) const
{
	auto Phase = [&V](float x)
	{
		if (x < V.A) return V.A > 0 ? x / V.A : 1.f;
		const float S = FMath::Max(V.S, Tiny);
		if (V.D > 0 && x < V.A + V.D) return FMath::Pow(S, (x - V.A) / V.D);
		return S;
	};
	if (t < V.Dur) return Phase(t);
	const float L = Phase(V.Dur);
	if (L <= Tiny || V.R <= 0) return 0.f;
	const float x = (t - V.Dur) / V.R;
	return x >= 1.f ? 0.f : L * FMath::Pow(Tiny / L, x);
}

// ---------------------------------------------------------------- instruments (ports of web/audio.js)
void FHRSynthEngine::Taiko(float t, float v, bool bBig)
{
	FVoice& O = NewVoice(true); O.Delay = t; O.Wave = EWave::Sine; O.F0 = bBig ? 120.f : 160.f; O.F1 = bBig ? 42.f : 70.f; O.Glide = 0.25f;
	O.Amp = v * (bBig ? 1.f : 0.6f); O.A = 0.005f; O.Dur = bBig ? 0.9f : 0.4f; O.D = O.Dur - O.A; O.S = Tiny; O.R = 0.01f; O.Rev = 1.f;
	FVoice& N = NewVoice(true); N.Delay = t; N.Wave = EWave::Noise; N.Filt = EFilt::LP; N.C0 = N.C1 = N.C2 = bBig ? 700.f : 1400.f;
	N.Amp = v * 0.5f; N.A = 0.001f; N.Dur = 0.1f; N.D = 0.099f; N.S = Tiny; N.R = 0.01f;
}
void FHRSynthEngine::Rim(float t, float v)
{
	FVoice& N = NewVoice(true); N.Delay = t; N.Wave = EWave::Noise; N.Filt = EFilt::BP; N.C0 = N.C1 = N.C2 = 3200.f; N.Q = 2.f;
	N.Amp = v * 0.35f; N.A = 0.001f; N.Dur = 0.05f; N.D = 0.049f; N.S = Tiny; N.R = 0.01f; N.Pan = 0.25f;
}
void FHRSynthEngine::Strings(float t, const TArray<int32>& Notes, float Dur, float v)
{
	int32 i = 0;
	for (int32 M : Notes) for (float Det : { -9.f, 8.f })
	{
		FVoice& O = NewVoice(true); O.Delay = t; O.Wave = EWave::Saw; O.F0 = O.F1 = MidiHz(M); O.Cents = Det;
		O.Filt = EFilt::LP; O.C0 = O.C1 = O.C2 = 2200.f; O.Q = 0.6f;
		O.Amp = v * 1.2f; O.A = 0.35f; O.D = 0.4f; O.S = 0.8f; O.Dur = Dur; O.R = 0.6f; O.Rev = 1.f; O.Pan = (i++ % 2) ? 0.35f : -0.35f;
	}
}
void FHRSynthEngine::Brass(float t, const TArray<int32>& Notes, float Dur, float v)
{
	for (int32 M : Notes) for (float Det : { -5.f, 5.f })
	{
		FVoice& O = NewVoice(true); O.Delay = t; O.Wave = EWave::Saw; O.F0 = O.F1 = MidiHz(M); O.Cents = Det;
		O.Filt = EFilt::LP; O.Q = 1.f; O.C0 = 400.f; O.C1 = 2600.f; O.CA = 0.08f; O.C2 = 900.f; O.CT = FMath::Max(0.05f, Dur - 0.08f);
		O.Amp = v; O.A = 0.03f; O.D = 0.2f; O.S = 0.6f; O.Dur = Dur; O.R = 0.25f; O.Rev = 1.f; O.Pan = Det * 0.04f;
	}
}
void FHRSynthEngine::Bass(float t, int32 M, float Dur, float v)
{
	FVoice& O = NewVoice(true); O.Delay = t; O.Wave = EWave::Tri; O.F0 = O.F1 = MidiHz(M);
	O.Amp = v; O.A = 0.01f; O.D = 0.15f; O.S = 0.7f; O.Dur = Dur; O.R = 0.1f;
	FVoice& S = NewVoice(true); S = O; S.Wave = EWave::Saw; S.Amp = v * 0.25f; S.Filt = EFilt::LP; S.C0 = S.C1 = S.C2 = 500.f;
}
void FHRSynthEngine::Pluck(float t, float M, float v, bool bMusic)
{
	const float F = MidiHz(M), Pan = FMath::Clamp((M - 66.f) / 30.f, -0.5f, 0.5f);
	FVoice& O = NewVoice(bMusic); O.Delay = t; O.Wave = EWave::Tri; O.F0 = F * 1.01f; O.F1 = F; O.Glide = 0.05f;
	O.Filt = EFilt::LP; O.C0 = O.C1 = 5000.f; O.C2 = 700.f; O.CT = 0.6f;
	O.Amp = v; O.A = 0.004f; O.Dur = 1.1f; O.D = 1.096f; O.S = Tiny; O.R = 0.01f; O.Rev = bMusic ? 1.f : 0.f; O.Pan = Pan;
	FVoice& Q = NewVoice(bMusic); Q = O; Q.Wave = EWave::Square; Q.F0 = Q.F1 = F; Q.Glide = 0; Q.Amp = v * 0.18f;
}
void FHRSynthEngine::Lead(float t, int32 M, float Dur, float v, bool bErhu, int32 Prev)
{
	FVoice& O = NewVoice(true); O.Delay = t; O.F1 = MidiHz(M);
	O.VibRate = bErhu ? 6.2f : 5.f; O.VibDepth = bErhu ? 14.f : 8.f; O.VibRamp = FMath::Min(0.35f, Dur * 0.6f);
	if (bErhu) { O.Wave = EWave::Saw; O.Filt = EFilt::BP; O.C0 = O.C1 = O.C2 = O.F1 * 2.2f; O.Q = 1.1f; O.Amp = v * 1.6f; }
	else { O.Wave = EWave::Sine; O.Filt = EFilt::LP; O.C0 = O.C1 = O.C2 = 3000.f; O.Amp = v; }
	O.F0 = (bErhu && Prev > 0) ? MidiHz(Prev) : O.F1; O.Glide = (bErhu && Prev > 0) ? 0.07f : 0.f;
	O.A = bErhu ? 0.06f : 0.08f; O.D = 0.2f; O.S = 0.75f; O.Dur = Dur; O.R = 0.25f; O.Rev = 1.f; O.Pan = 0.1f;
	if (!bErhu)
	{
		FVoice& B = NewVoice(true); B.Delay = t; B.Wave = EWave::Noise; B.Filt = EFilt::BP; B.C0 = B.C1 = B.C2 = O.F1 * 2.f; B.Q = 3.f;
		B.Amp = v * 0.35f; B.A = 0.05f; B.D = 0.15f; B.S = 0.3f; B.Dur = Dur; B.R = 0.2f; B.Pan = 0.1f;
	}
}
void FHRSynthEngine::GongChime(float t, float M, float v)
{
	const float P[3][3] = { { 1.f, 1.2f, 1.f }, { 2.76f, 0.5f, 0.35f }, { 5.4f, 0.25f, 0.15f } };
	for (const auto& X : P)
	{
		FVoice& O = NewVoice(true); O.Delay = t; O.Wave = EWave::Sine; O.F0 = O.F1 = MidiHz(M) * X[0];
		O.Amp = v * X[2]; O.A = 0.004f; O.Dur = X[1]; O.D = X[1] - 0.004f; O.S = Tiny; O.R = 0.02f; O.Rev = 1.f; O.Pan = -0.2f;
	}
}
void FHRSynthEngine::Tremolo(float t, int32 M, float Dur, float v)
{
	const int32 N = FMath::Max(2, (int32)(Dur / 0.055f));
	for (int32 i = 0; i < N; ++i) Pluck(t + i * 0.055f, (float)M, v * (i == 0 ? 1.f : 0.55f));
}
void FHRSynthEngine::SynthLead(float t, int32 M, float Dur, float v, int32 Prev)
{
	for (float Det : { -7.f, 7.f })
	{
		FVoice& O = NewVoice(true); O.Delay = t; O.Wave = EWave::Saw; O.F1 = MidiHz(M); O.F0 = Prev > 0 ? MidiHz(Prev) : O.F1; O.Glide = Prev > 0 ? 0.05f : 0.f; O.Cents = Det;
		O.Filt = EFilt::LP; O.Q = 2.5f; O.C0 = 800.f; O.C1 = 4200.f; O.CA = 0.06f; O.C2 = 1400.f; O.CT = FMath::Max(0.05f, Dur - 0.06f);
		O.Amp = v; O.A = 0.01f; O.D = 0.15f; O.S = 0.6f; O.Dur = Dur; O.R = 0.15f; O.Rev = 1.f; O.Pan = Det * 0.03f;
	}
}
void FHRSynthEngine::Piri(float t, int32 M, float Dur, float v)
{
	FVoice& O = NewVoice(true); O.Delay = t; O.Wave = EWave::Square; O.F1 = MidiHz(M); O.F0 = O.F1 * 0.97f; O.Glide = 0.12f;
	O.Filt = EFilt::BP; O.C0 = O.C1 = O.C2 = O.F1 * 3.f; O.Q = 2.2f; O.VibRate = 4.5f; O.VibDepth = 22.f;
	O.Amp = v * 1.3f; O.A = 0.05f; O.D = 0.2f; O.S = 0.7f; O.Dur = Dur; O.R = 0.2f; O.Rev = 1.f;
}
void FHRSynthEngine::Gong(float t, float v)
{
	const float P[4][2] = { { 110.f, 3.f }, { 167.f, 2.5f }, { 233.f, 2.f }, { 311.f, 1.6f } };
	for (const auto& X : P)
	{
		FVoice& O = NewVoice(true); O.Delay = t; O.Wave = EWave::Sine; O.F0 = O.F1 = X[0];
		O.Amp = v * 0.25f; O.A = 0.02f; O.Dur = X[1]; O.D = X[1] - 0.02f; O.S = Tiny; O.R = 0.02f; O.Rev = 1.f;
	}
}
void FHRSynthEngine::Tone(EWave W, float F0, float F1, float Dur, float v, float Delay)
{
	FVoice& O = NewVoice(false); O.Delay = Delay; O.Wave = W; O.F0 = F0; O.F1 = F1; O.Glide = F0 != F1 ? Dur : 0.f;
	O.Amp = v; O.A = 0.01f; O.Dur = Dur; O.D = FMath::Max(0.001f, Dur - 0.01f); O.S = Tiny; O.R = 0.02f;
}
void FHRSynthEngine::Noise(float Dur, float C0, float C1, float v, EFilt F, float Delay, float Q)
{
	FVoice& O = NewVoice(false); O.Delay = Delay; O.Wave = EWave::Noise; O.Filt = F; O.Q = Q;
	O.C0 = O.C1 = C0; O.C2 = C1; O.CT = Dur;
	O.Amp = v; O.A = 0.002f; O.Dur = Dur; O.D = Dur; O.S = Tiny; O.R = 0.02f;
}

// ---------------------------------------------------------------- song
void FHRSynthEngine::PlaySong(const FHRMusicDef& M, bool bMenu)
{
	static const TMap<FString, TArray<int32>> Scales = {
		{ TEXT("yo"), { 0, 2, 5, 7, 9 } }, { TEXT("in"), { 0, 1, 5, 7, 8 } }, { TEXT("penta"), { 0, 2, 4, 7, 9 } },
		{ TEXT("minpenta"), { 0, 3, 5, 7, 10 } }, { TEXT("major"), { 0, 2, 4, 5, 7, 9, 11 } }, { TEXT("pelog"), { 0, 1, 3, 7, 8 } } };
	FJsRng R((uint32)M.Seed);
	FSong S; S.Cfg = M;
	const TArray<int32>* Sc = Scales.Find(M.Scale); S.Scale = Sc ? *Sc : TArray<int32>{ 0, 2, 4, 7, 9 };
	S.bMinor = M.Scale == TEXT("in") || M.Scale == TEXT("minpenta") || M.Scale == TEXT("pelog");
	const TArray<TArray<int32>> Minor = { { 0, 8, 10, 0 }, { 0, 5, 8, 10 }, { 0, 10, 8, 7 } };
	const TArray<TArray<int32>> Major = { { 0, 7, 9, 5 }, { 0, 5, 7, 0 }, { 9, 5, 0, 7 } };
	const TArray<TArray<int32>>& Progs = S.bMinor ? Minor : Major;
	S.ProgA = Progs[(int32)(R() * Progs.Num())]; S.ProgB = Progs[(int32)(R() * Progs.Num())];
	auto Motif = [&R](int32 Len)
	{
		struct FM { int32 Deg, Dur; bool bRest; }; TArray<FM> Out;
		int32 d = 5 + (int32)(R() * 3); const int32 Durs[6] = { 2, 2, 4, 1, 3, 2 };
		for (int32 i = 0; i < Len; ++i)
		{
			const bool bRest = R() < 0.18; d += (int32)FMath::FloorToInt((float)(R() * 5)) - 2; d = FMath::Clamp(d, 3, 11);
			Out.Add({ d, Durs[(int32)(R() * 6)], bRest });
		}
		return Out;
	};
	auto Flatten = [](const auto& Mot)
	{
		TArray<FNote> Out; int32 s = 0, i = 0;
		while (s < 32) { const auto& N = Mot[i % Mot.Num()]; const int32 d = FMath::Min(N.Dur * 2, 32 - s); Out.Add({ s, d, N.Deg, N.bRest }); s += d; ++i; }
		return Out;
	};
	const auto MA = Motif(10); const auto MB = Motif(10);
	S.PhA = Flatten(MA); S.PhB = Flatten(MB);
	const TCHAR* Patts[3] = { TEXT("X..x..X.x.X.x..x"), TEXT("X...x.X.X..xX.x."), TEXT("X..X..x.X.xx..X.") };
	S.Drum = Patts[(int32)(R() * 3)];
	S.Bpm = M.Bpm > 0 ? (float)M.Bpm : 140.f;
	if (bMenu) S.Bpm = FMath::RoundToFloat(S.Bpm * 0.72f);
	// let the old song ring out, start the new one a moment later
	for (FVoice& V : Voices) if (V.bOn && V.bMusic && V.Delay > 0) V.bOn = false;
	Song = MoveTemp(S); bSong = true; bMenuMode = bMenu; Step = 0; PrevNote = -1; NextStepAt = Clock + 0.1;
}

void FHRSynthEngine::StopSong()
{
	bSong = false;
	for (FVoice& V : Voices) if (V.bOn && V.bMusic && V.Delay > 0) V.bOn = false;
}

void FHRSynthEngine::ScheduleStep(int32 St)
{
	const FSong& S = Song; const float t = (float)(NextStepAt - Clock);
	const int32 Bar = St / 16, Sib = St % 16, Sec = (Bar / 8) % 2;
	const int32 Root = S.Cfg.Root; const TArray<int32>& Prog = Sec ? S.ProgB : S.ProgA; const int32 CR = Root + Prog[Bar % 4];
	const int32 Third = S.bMinor ? 3 : 4; const float Spb = 60.f / S.Bpm / 4.f; const float I = Intensity;
	const FString& L = S.Cfg.Lead;
	const TCHAR Ch = S.Drum.IsValidIndex(Sib) ? S.Drum[Sib] : TEXT('.');
	if (!bMenuMode || Bar % 2 == 0)
	{
		if (Ch == TEXT('X')) Taiko(t, 0.9f * I, true); else if (Ch == TEXT('x')) Taiko(t, 0.5f * I, false);
		if (I > 1.05f && Sib % 2 == 1) Rim(t, 0.6f);
		if (Sib % 4 == 2) Rim(t, 0.35f);
	}
	if (Bar % 16 == 0 && Sib == 0) Gong(t, 0.8f);
	if (Sib % 4 == 0) Bass(t, CR - 12, Spb * 3.5f, 0.32f);
	if (Sib == 0) Strings(t, { CR, CR + 7, CR + 12, CR + 12 + Third }, Spb * 16, 0.06f);
	if (!bMenuMode && (Sib == 0 || Sib == 6 || Sib == 12) && Bar % 2 == 1) Brass(t, { CR + 12, CR + 19, CR + 24 }, Spb * 2, 0.07f * I);
	const bool bGongLead = L == TEXT("kulintang") || L == TEXT("gamelan");
	if (Sib % 2 == 0)
	{
		const int32 Degs[8] = { 0, 2, 4, 2, 5, 4, 2, 1 }; const int32 Nm = ScaleNote(S.Scale, CR + 12, Degs[(Sib / 2) % 8]);
		if (bGongLead) GongChime(t, (float)(Nm + 12), 0.07f);
		else if (L == TEXT("synth")) { if (Sib % 4 == 2) Rim(t, 0.5f); Pluck(t, (float)Nm, 0.08f); }
		else Pluck(t, (float)Nm, 0.12f);
	}
	if ((L == TEXT("haegeum") || L == TEXT("piri") || L == TEXT("gayageum")) && (Sib == 6 || Sib == 10)) Taiko(t, 0.35f * I, false);
	const TArray<FNote>& Ph = Sec ? S.PhB : S.PhA; const int32 Local = (Bar % 2) * 16 + Sib;
	const FNote* N = Ph.FindByPredicate([Local](const FNote& X) { return X.S == Local; });
	if (N && !N->bRest && Bar % 8 < 7)
	{
		const int32 M = ScaleNote(S.Scale, Root + 12, N->Deg + (Bar % 4 >= 2 ? 1 : 0)); const float Dur = Spb * N->D * 0.95f;
		if (L == TEXT("koto") || L == TEXT("synthkoto") || L == TEXT("gayageum"))
		{
			Pluck(t, (float)(M + 12), 0.2f); Pluck(t + Spb * 0.5f, (float)M, 0.12f);
			if (L == TEXT("gayageum")) Pluck(t + Spb * 0.25f, (float)(M + 7), 0.08f);
		}
		else if (bGongLead) { GongChime(t, (float)(M + 12), 0.16f); if (N->D > 2) GongChime(t + Spb, (float)(M + (L == TEXT("gamelan") ? 19 : 12)), 0.08f); }
		else if (L == TEXT("rondalla")) Tremolo(t, M + 12, Dur, 0.14f);
		else if (L == TEXT("synth")) SynthLead(t, M + 12, Dur, 0.1f, PrevNote > 0 ? PrevNote + 12 : -1);
		else if (L == TEXT("piri")) Piri(t, M, Dur, 0.16f);
		else Lead(t, M, Dur, 0.16f, L == TEXT("erhu") || L == TEXT("haegeum"), PrevNote);
		PrevNote = M;
	}
}

// ---------------------------------------------------------------- sound effects (same recipes as the browser game)
void FHRSynthEngine::Sfx(EHRSfx Sound, float v)
{
	switch (Sound)
	{
	case EHRSfx::Beep: Tone(EWave::Square, 660, 660, 0.25f, 0.18f * v); break;
	case EHRSfx::Go: Tone(EWave::Square, 1320, 1320, 0.6f, 0.2f * v); Tone(EWave::Saw, 660, 660, 0.6f, 0.1f * v); break;
	case EHRSfx::Click: Tone(EWave::Tri, 900, 1200, 0.06f, 0.15f * v); break;
	case EHRSfx::Select: Tone(EWave::Tri, 600, 600, 0.08f, 0.15f * v); Tone(EWave::Tri, 900, 900, 0.12f, 0.15f * v, 0.07f); break;
	case EHRSfx::Back: Tone(EWave::Tri, 900, 600, 0.1f, 0.14f * v); break;
	case EHRSfx::Roulette: Tone(EWave::Square, 1500.f + FMath::FRand() * 400.f, 1500, 0.03f, 0.05f * v); break;
	case EHRSfx::Item: { const int32 St[4] = { 0, 4, 7, 12 }; for (int32 i = 0; i < 4; ++i) Tone(EWave::Tri, MidiHz(76.f + St[i]), MidiHz(76.f + St[i]), 0.12f, 0.14f * v, i * 0.05f); break; }
	case EHRSfx::Box: Noise(0.2f, 4000, 8000, 0.15f * v, EFilt::HP); Tone(EWave::Sine, 1200, 2400, 0.15f, 0.1f * v); break;
	case EHRSfx::Throw: Noise(0.3f, 600, 3000, 0.25f * v); break;
	case EHRSfx::Hit: Noise(0.5f, 2000, 200, 0.45f * v, EFilt::LP); Tone(EWave::Sine, 140, 40, 0.4f, 0.5f * v); Tone(EWave::Square, 600, 200, 0.25f, 0.1f * v); break;
	case EHRSfx::Boom: Noise(1.f, 3000, 80, 0.6f * v, EFilt::LP); Tone(EWave::Sine, 90, 30, 0.8f, 0.7f * v); break;
	case EHRSfx::Block: for (float F : { 1200.f, 1730.f, 2610.f }) Tone(EWave::Sine, F, F * 0.98f, 0.6f, 0.1f * v); break;
	case EHRSfx::Boost: Noise(0.7f, 300, 4000, 0.3f * v); Tone(EWave::Saw, 200, 600, 0.5f, 0.08f * v); break;
	case EHRSfx::Spark1: Tone(EWave::Square, 1800, 1800, 0.06f, 0.08f * v); break;
	case EHRSfx::Spark2: Tone(EWave::Square, 2400, 2400, 0.06f, 0.08f * v); Tone(EWave::Square, 3000, 3000, 0.06f, 0.06f * v, 0.06f); break;
	case EHRSfx::Spark3: Tone(EWave::Square, 2400, 2400, 0.06f, 0.08f * v); Tone(EWave::Square, 3000, 3000, 0.06f, 0.07f * v, 0.06f); Tone(EWave::Square, 3600, 3600, 0.08f, 0.07f * v, 0.12f); break;
	case EHRSfx::Bump: Tone(EWave::Sine, 120, 60, 0.18f, 0.35f * v); Noise(0.12f, 800, 200, 0.2f * v, EFilt::LP); break;
	case EHRSfx::Lap: { const int32 St[3] = { 0, 7, 12 }; for (int32 i = 0; i < 3; ++i) Tone(EWave::Tri, MidiHz(72.f + St[i]), MidiHz(72.f + St[i]), 0.2f, 0.18f * v, i * 0.09f); break; }
	case EHRSfx::Final: { const int32 St[5] = { 0, 4, 7, 12, 16 }; for (int32 i = 0; i < 5; ++i) Tone(EWave::Saw, MidiHz(67.f + St[i]), MidiHz(67.f + St[i]), 0.22f, 0.09f * v, i * 0.08f); break; }
	case EHRSfx::Finish: { const int32 St[8] = { 0, 4, 7, 12, 7, 12, 16, 19 }; for (int32 i = 0; i < 8; ++i) Tone(EWave::Tri, MidiHz(72.f + St[i]), MidiHz(72.f + St[i]), 0.25f, 0.18f * v, i * 0.11f); break; }
	case EHRSfx::Shield: Tone(EWave::Sine, 400, 900, 0.3f, 0.15f * v); break;
	case EHRSfx::Whoosh: Noise(0.6f, 300, 2500, 0.3f * v, EFilt::BP, 0, 0.8f); break;
	case EHRSfx::Splat: Noise(0.35f, 900, 200, 0.4f * v, EFilt::LP); Tone(EWave::Sine, 300, 80, 0.3f, 0.25f * v); break;
	case EHRSfx::Drop: Tone(EWave::Sine, 500, 150, 0.2f, 0.2f * v); break;
	case EHRSfx::Cheer: { const int32 St[6] = { 0, 3, 7, 10, 12, 15 }; for (int32 i = 0; i < 6; ++i) Tone(EWave::Tri, MidiHz(79.f + St[i]), MidiHz(79.f + St[i]), 0.12f, 0.12f * v, i * 0.04f); break; }
	default: break;
	}
}

// ---------------------------------------------------------------- rendering
void FHRSynthEngine::RenderVoices(float* ML, float* MR, float* Rv, float* SL, float* SR, int32 N)
{
	const float Dt = 1.f / Rate, BlockT = N * Dt;
	for (FVoice& V : Voices)
	{
		if (!V.bOn) continue;
		if (V.Delay > 0) { V.Delay -= BlockT; if (V.Delay > 0) continue; V.T = 0; V.Env0 = 0; }
		const float t = V.T, tm = t + BlockT * 0.5f;
		// pitch (glide + detune + vibrato) at mid-block
		float F = V.Glide > 0 && tm < V.Glide ? V.F0 * FMath::Pow(V.F1 / FMath::Max(1.f, V.F0), tm / V.Glide) : V.F1;
		float Cents = V.Cents;
		if (V.VibDepth > 0) Cents += V.VibDepth * (V.VibRamp > 0 ? FMath::Min(1.f, tm / V.VibRamp) : 1.f) * FMath::Sin(2.f * UE_PI * V.VibRate * tm);
		if (Cents != 0) F *= FMath::Pow(2.f, Cents / 1200.f);
		const double PhInc = FMath::Clamp(F, 1.f, Rate * 0.45f) / Rate;
		// filter coefficients (TPT state-variable filter)
		if (V.Filt != EFilt::None)
		{
			float C = V.C1;
			if (t < V.CA) C = FMath::Lerp(V.C0, V.C1, t / V.CA);
			else if (V.CT > 0) C = V.C1 * FMath::Pow(V.C2 / FMath::Max(1.f, V.C1), FMath::Min(1.f, (t - V.CA) / V.CT));
			C = FMath::Clamp(C, 20.f, Rate * 0.45f);
			const float G = FMath::Tan(UE_PI * C / Rate); V.Fk = 1.f / FMath::Max(0.1f, V.Q);
			V.Fa1 = 1.f / (1.f + G * (G + V.Fk)); V.Fa2 = G * V.Fa1; V.Fa3 = G * V.Fa2;
		}
		const float E0 = V.Env0, E1 = EnvAt(V, t + BlockT) * V.Amp;
		const float Pan = FMath::Clamp(V.Pan, -1.f, 1.f), GL = FMath::Cos((Pan + 1.f) * UE_PI * 0.25f), GR = FMath::Sin((Pan + 1.f) * UE_PI * 0.25f);
		float* OL = V.bMusic ? ML : SL; float* OR = V.bMusic ? MR : SR;
		for (int32 i = 0; i < N; ++i)
		{
			float s;
			const double Ph = V.Phase;
			switch (V.Wave)
			{
			case EWave::Sine: s = FMath::Sin(2.f * UE_PI * (float)Ph); break;
			case EWave::Tri: s = 4.f * FMath::Abs((float)Ph - 0.5f) - 1.f; break;
			case EWave::Saw: s = (float)(2.0 * Ph - 1.0) - PolyBlep(Ph, PhInc); break;
			case EWave::Square: { s = Ph < 0.5 ? 1.f : -1.f; s += PolyBlep(Ph, PhInc); double P2 = Ph + 0.5; if (P2 >= 1.0) P2 -= 1.0; s -= PolyBlep(P2, PhInc); break; }
			default: V.Rng ^= V.Rng << 13; V.Rng ^= V.Rng >> 17; V.Rng ^= V.Rng << 5; s = (V.Rng / 2147483648.f) - 1.f; break;
			}
			V.Phase += PhInc; if (V.Phase >= 1.0) V.Phase -= 1.0;
			if (V.Filt != EFilt::None)
			{
				const float V3 = s - V.Ic2, V1 = V.Fa1 * V.Ic1 + V.Fa2 * V3, V2 = V.Ic2 + V.Fa2 * V.Ic1 + V.Fa3 * V3;
				V.Ic1 = 2.f * V1 - V.Ic1; V.Ic2 = 2.f * V2 - V.Ic2;
				s = V.Filt == EFilt::LP ? V2 : V.Filt == EFilt::BP ? V1 : (s - V.Fk * V1 - V2);
			}
			const float Out = s * (E0 + (E1 - E0) * ((i + 1) / (float)N));
			OL[i] += Out * GL; OR[i] += Out * GR;
			if (V.Rev > 0) Rv[i] += Out * V.Rev;
		}
		if (FMath::Abs(V.Ic1) < 1e-15f) { V.Ic1 = 0; }
		if (FMath::Abs(V.Ic2) < 1e-15f) { V.Ic2 = 0; }
		V.T += BlockT; V.Env0 = E1;
		if (V.T >= V.Dur + V.R || !FMath::IsFinite(V.Env0)) V.bOn = false;
	}
}

void FHRSynthEngine::Render(float* Out, int32 Frames)
{
	int32 Done = 0;
	const float Dt = 1.f / Rate;
	while (Done < Frames)
	{
		const int32 N = FMath::Min(Block, Frames - Done);
		const double BlockEnd = Clock + N * Dt;
		if (bSong)
			while (NextStepAt < BlockEnd)
			{
				ScheduleStep(Step);
				NextStepAt += 60.0 / (Song.Bpm * (Intensity > 1.05f ? 1.06f : 1.f)) / 4.0; ++Step;
			}
		for (TArray<float>* A : { &ScratchML, &ScratchMR, &ScratchRev, &ScratchSL, &ScratchSR }) FMemory::Memzero(A->GetData(), sizeof(float) * Block);
		float* ML = ScratchML.GetData(); float* MR = ScratchMR.GetData(); float* Rv = ScratchRev.GetData(); float* SL = ScratchSL.GetData(); float* SR = ScratchSR.GetData();
		RenderVoices(ML, MR, Rv, SL, SR, N);

		// kart engine + drift hiss (player only)
		const float TargetF = 55.f + EngSpeed * 2.1f + (bEngBoost ? 40.f : 0.f);
		const float TargetG = bEngOn ? 0.05f + FMath::Min(EngSpeed, 60.f) * 0.0008f : 0.f;
		const float TargetC = 500.f + EngSpeed * 25.f, TargetD = (bEngOn && bEngDrift) ? 0.05f : 0.f;
		const float BT = N * Dt;
		EngF += (TargetF - EngF) * (1.f - FMath::Exp(-BT / 0.05f));
		EngCut += (TargetC - EngCut) * (1.f - FMath::Exp(-BT / 0.08f));
		const float G0 = EngGain, D0 = DriftGain;
		EngGain += (TargetG - EngGain) * (1.f - FMath::Exp(-BT / 0.1f));
		DriftGain += (TargetD - DriftGain) * (1.f - FMath::Exp(-BT / 0.05f));
		if (G0 > 1e-5f || EngGain > 1e-5f || D0 > 1e-5f || DriftGain > 1e-5f)
		{
			const double Inc1 = EngF / Rate, Inc2 = EngF * 0.5 / Rate;
			const float G = FMath::Tan(UE_PI * FMath::Clamp(EngCut, 20.f, Rate * 0.45f) / Rate), K = 1.4142f;
			const float A1 = 1.f / (1.f + G * (G + K)), A2 = G * A1, A3 = G * A2;
			const float GD = FMath::Tan(UE_PI * 2500.f / Rate), KD = 0.25f, B1 = 1.f / (1.f + GD * (GD + KD)), B2 = GD * B1, B3 = GD * B2;
			for (int32 i = 0; i < N; ++i)
			{
				const float a = (i + 1) / (float)N;
				float s = (float)(2.0 * EngPh1 - 1.0) - PolyBlep(EngPh1, Inc1);
				float q = EngPh2 < 0.5 ? 1.f : -1.f; q += PolyBlep(EngPh2, Inc2); { double P2 = EngPh2 + 0.5; if (P2 >= 1) P2 -= 1; q -= PolyBlep(P2, Inc2); }
				EngPh1 += Inc1; if (EngPh1 >= 1) EngPh1 -= 1; EngPh2 += Inc2; if (EngPh2 >= 1) EngPh2 -= 1;
				const float x = s + q * 0.4f;
				const float V3 = x - EIc2, V1 = A1 * EIc1 + A2 * V3, V2 = EIc2 + A2 * EIc1 + A3 * V3; EIc1 = 2 * V1 - EIc1; EIc2 = 2 * V2 - EIc2;
				EngRng ^= EngRng << 13; EngRng ^= EngRng >> 17; EngRng ^= EngRng << 5; const float n = (EngRng / 2147483648.f) - 1.f;
				const float W3 = n - DIc2, W1 = B1 * DIc1 + B2 * W3, W2 = DIc2 + B2 * DIc1 + B3 * W3; DIc1 = 2 * W1 - DIc1; DIc2 = 2 * W2 - DIc2;
				const float e = V2 * (G0 + (EngGain - G0) * a) + W1 * (D0 + (DriftGain - D0) * a);
				SL[i] += e; SR[i] += e;
			}
		}

		// reverb on the music send, then mix and limit
		const float MusG = MusicVol * 0.55f * Duck, SfxG = SfxVol * 1.4f;
		for (int32 i = 0; i < N; ++i)
		{
			const float In = Rv[i] * 0.03f; float WL = 0, WR = 0;
			for (int32 c = 0; c < 4; ++c)
			{
				for (FComb* Cb : { &CombL[c], &CombR[c] })
				{
					const float o = Cb->Buf[Cb->I]; Cb->Store = o * 0.8f + Cb->Store * 0.2f; Cb->Buf[Cb->I] = In + Cb->Store * 0.84f;
					if (++Cb->I >= Cb->Buf.Num()) Cb->I = 0;
					(Cb == &CombL[c] ? WL : WR) += o;
				}
			}
			for (int32 a = 0; a < 2; ++a)
			{
				{ FAllpass& P = ApL[a]; const float b = P.Buf[P.I]; const float o = -WL + b; P.Buf[P.I] = WL + b * 0.5f; if (++P.I >= P.Buf.Num()) P.I = 0; WL = o; }
				{ FAllpass& P = ApR[a]; const float b = P.Buf[P.I]; const float o = -WR + b; P.Buf[P.I] = WR + b * 0.5f; if (++P.I >= P.Buf.Num()) P.I = 0; WR = o; }
			}
			const float L = ((ML[i] + WL * 0.55f) * MusG + SL[i] * SfxG) * 0.9f;
			const float R = ((MR[i] + WR * 0.55f) * MusG + SR[i] * SfxG) * 0.9f;
			Out[(Done + i) * 2] = SoftClip(FMath::IsFinite(L) ? L : 0.f);
			Out[(Done + i) * 2 + 1] = SoftClip(FMath::IsFinite(R) ? R : 0.f);
		}
		Clock = BlockEnd; Done += N;
	}
}

// ---------------------------------------------------------------- component
UHRSynth::UHRSynth(const FObjectInitializer& ObjectInitializer) : Super(ObjectInitializer)
{
	NumChannels = 2;
	bIsUISound = true;            // keeps playing while the game is paused (menus)
	bAllowSpatialization = false;
}

bool UHRSynth::Init(int32& SampleRate)
{
	NumChannels = 2;
	Engine.SetSampleRate((float)SampleRate);
	return true;
}

int32 UHRSynth::OnGenerateAudio(float* OutAudio, int32 NumSamples)
{
	FCmd C;
	while (Cmds.Dequeue(C))
	{
		switch (C.Type)
		{
		case 0: Engine.PlaySong(C.Music, C.bFlag); break;
		case 1: Engine.StopSong(); break;
		case 2: Engine.Sfx(C.Sfx, C.A); break;
		case 3: Engine.SetEngine(C.bFlag, C.A, C.bB, C.bC); break;
		case 4: Engine.MusicVol = C.A; Engine.SfxVol = C.B; break;
		case 5: Engine.Intensity = C.A; break;
		case 6: Engine.Duck = C.A; break;
		default: break;
		}
	}
	Engine.Render(OutAudio, NumSamples / 2);
	return NumSamples;
}

void UHRSynth::PlaySong(const FHRMusicDef& Music, bool bMenu) { FCmd C; C.Type = 0; C.Music = Music; C.bFlag = bMenu; Cmds.Enqueue(C); }
void UHRSynth::StopSong() { FCmd C; C.Type = 1; Cmds.Enqueue(C); }
void UHRSynth::PlaySfx(EHRSfx Sound, float Volume) { FCmd C; C.Type = 2; C.Sfx = Sound; C.A = Volume; Cmds.Enqueue(C); }
void UHRSynth::SetEngine(bool bOn, float Speed, bool bBoost, bool bDrift) { FCmd C; C.Type = 3; C.bFlag = bOn; C.A = Speed; C.bB = bBoost; C.bC = bDrift; Cmds.Enqueue(C); }
void UHRSynth::SetVolumes(float Music, float Sfx) { FCmd C; C.Type = 4; C.A = Music; C.B = Sfx; Cmds.Enqueue(C); }
void UHRSynth::SetIntensity(float Value) { FCmd C; C.Type = 5; C.A = Value; Cmds.Enqueue(C); }
void UHRSynth::SetDuck(float Value) { FCmd C; C.Type = 6; C.A = Value; Cmds.Enqueue(C); }
