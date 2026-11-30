// Holly Wu Race Game - music and sound effects, synthesised live (no audio files needed).
// Same composer as the browser version (web/audio.js): every track has its own scale, key, tempo and lead
// instrument (shakuhachi, koto, erhu, haegeum, piri, gayageum, kulintang, gamelan, rondalla, synth), so the
// music always matches the stage. FHRSynthEngine is plain C++ (testable headless); UHRSynth plays it.
#pragma once

#include "CoreMinimal.h"
#include "Components/SynthComponent.h"
#include "Containers/Queue.h"
#include "HRData.h"
#include "HRAudio.generated.h"

enum class EHRSfx : uint8
{
	Beep, Go, Click, Select, Back, Roulette, Item, Box, Throw, Hit, Boom, Block, Boost, Spark1, Spark2, Spark3,
	Bump, Lap, Final, Finish, Shield, Whoosh, Splat, Drop, Cheer, Count
};

class HOLLYRACER_API FHRSynthEngine
{
public:
	FHRSynthEngine();
	void SetSampleRate(float InRate);
	/** Renders Frames stereo frames (interleaved L/R) into Out. */
	void Render(float* Out, int32 Frames);

	void PlaySong(const FHRMusicDef& Music, bool bMenu);
	void StopSong();
	void Sfx(EHRSfx Sound, float Volume = 1.f);
	void SetEngine(bool bOn, float Speed, bool bBoost, bool bDrift) { bEngOn = bOn; EngSpeed = Speed; bEngBoost = bBoost; bEngDrift = bDrift; }

	float MusicVol = 0.7f, SfxVol = 0.8f, Intensity = 1.f, Duck = 1.f;
	bool IsPlayingSong() const { return bSong; }
	int32 ActiveVoices() const;

private:
	enum class EWave : uint8 { Sine, Tri, Saw, Square, Noise };
	enum class EFilt : uint8 { None, LP, BP, HP };
	struct FVoice
	{
		bool bOn = false; EWave Wave = EWave::Sine; EFilt Filt = EFilt::None; bool bMusic = true;
		float Delay = 0;                         // seconds until start
		float F0 = 440, F1 = 440, Glide = 0;     // exponential pitch glide F0 -> F1 over Glide seconds
		float Cents = 0, VibRate = 0, VibDepth = 0, VibRamp = 0;
		float C0 = 20000, C1 = 20000, CA = 0, C2 = 20000, CT = 0, Q = 0.707f; // cutoff: C0->C1 linear over CA, then exp to C2 over CT
		float Amp = 0.1f, A = 0.01f, D = 0.1f, S = 1.f, Dur = 0.2f, R = 0.1f;
		float Pan = 0, Rev = 0;
		float T = 0; double Phase = 0; float Env0 = 0; float EnvAtDur = -1;
		float Ic1 = 0, Ic2 = 0, Fa1 = 0, Fa2 = 0, Fa3 = 0, Fk = 1.4f; uint32 Rng = 22222;
	};
	struct FNote { int32 S, D, Deg; bool bRest; };
	struct FSong
	{
		FHRMusicDef Cfg; TArray<int32> Scale; bool bMinor = false; TArray<int32> ProgA, ProgB;
		TArray<FNote> PhA, PhB; FString Drum; float Bpm = 140;
	};

	FVoice& NewVoice(bool bMusic);
	float EnvAt(const FVoice& V, float t) const;
	void RenderVoices(float* MusL, float* MusR, float* Rev, float* SfxL, float* SfxR, int32 N);
	void ScheduleStep(int32 Step);
	static float MidiHz(float M) { return 440.f * FMath::Pow(2.f, (M - 69.f) / 12.f); }

	// instruments (music) and generic tones (sfx)
	void Taiko(float t, float v, bool bBig);
	void Rim(float t, float v);
	void Strings(float t, const TArray<int32>& Notes, float Dur, float v);
	void Brass(float t, const TArray<int32>& Notes, float Dur, float v);
	void Bass(float t, int32 M, float Dur, float v);
	void Pluck(float t, float M, float v, bool bMusic = true);
	void Lead(float t, int32 M, float Dur, float v, bool bErhu, int32 Prev);
	void GongChime(float t, float M, float v);
	void Tremolo(float t, int32 M, float Dur, float v);
	void SynthLead(float t, int32 M, float Dur, float v, int32 Prev);
	void Piri(float t, int32 M, float Dur, float v);
	void Gong(float t, float v);
	void Tone(EWave W, float F0, float F1, float Dur, float v, float Delay = 0);
	void Noise(float Dur, float C0, float C1, float v, EFilt F = EFilt::BP, float Delay = 0, float Q = 1.f);

	float Rate = 48000.f;
	TArray<FVoice> Voices;
	// song state
	bool bSong = false, bMenuMode = false; FSong Song; int32 Step = 0; double NextStepAt = 0, Clock = 0; int32 PrevNote = -1;
	// engine loop
	bool bEngOn = false, bEngBoost = false, bEngDrift = false; float EngSpeed = 0;
	double EngPh1 = 0, EngPh2 = 0; float EngGain = 0, EngF = 55, EngCut = 500, DriftGain = 0; float EIc1 = 0, EIc2 = 0, DIc1 = 0, DIc2 = 0; uint32 EngRng = 777;
	// reverb (Freeverb-style)
	struct FComb { TArray<float> Buf; int32 I = 0; float Store = 0; };
	struct FAllpass { TArray<float> Buf; int32 I = 0; };
	FComb CombL[4], CombR[4]; FAllpass ApL[2], ApR[2];
	TArray<float> ScratchML, ScratchMR, ScratchRev, ScratchSL, ScratchSR;
};

/** Plays FHRSynthEngine. All calls are from the game thread; they are queued to the audio thread. */
UCLASS()
class HOLLYRACER_API UHRSynth : public USynthComponent
{
	GENERATED_BODY()
public:
	UHRSynth(const FObjectInitializer& ObjectInitializer);
	void PlaySong(const FHRMusicDef& Music, bool bMenu);
	void StopSong();
	void PlaySfx(EHRSfx Sound, float Volume = 1.f);
	void SetEngine(bool bOn, float Speed, bool bBoost, bool bDrift);
	void SetVolumes(float Music, float Sfx);
	void SetIntensity(float Value);
	void SetDuck(float Value);

protected:
	virtual bool Init(int32& SampleRate) override;
	virtual int32 OnGenerateAudio(float* OutAudio, int32 NumSamples) override;

private:
	struct FCmd { uint8 Type = 0; FHRMusicDef Music; bool bFlag = false, bB = false, bC = false; EHRSfx Sfx = EHRSfx::Click; float A = 0, B = 0; };
	TQueue<FCmd, EQueueMode::Mpsc> Cmds;
	FHRSynthEngine Engine;
};
