// Holly Wu Race Game - deterministic race simulation (no rendering, no UObjects).
// Ported from the browser version (web/game.js: trackUpdate, updateKart, aiInput, items).
// Units: meters, seconds, radians. Unreal axes: X forward, Y right. Heading 0 = +X, positive = turning right (toward +Y).
// Actors (AHRKart, AHRGameMode) only mirror this state, which lets automation tests run whole races headless.
#pragma once

#include "CoreMinimal.h"
#include "HRData.h"

/** Smoothed closed-loop centerline with fast nearest-sample queries. */
struct HOLLYRACER_API FHRTrackPath
{
	TArray<FVector2D> P;      // positions
	TArray<FVector2D> Tan;    // unit tangents
	TArray<float> Curv;       // signed heading change over the next ~16 m (+ = right turn)
	float Step = 2.f;         // average spacing
	float Total = 0.f;
	float HalfWidth = 12.f;   // road half-width
	float WallDist = 23.f;    // lateral distance of the walls
	FBox2D Bounds;

	void Build(const FHRTrackDef& Def);
	int32 Num() const { return P.Num(); }
	int32 Wrap(int32 I) const { const int32 N = P.Num(); return ((I % N) + N) % N; }
	FVector2D Right(int32 I) const { const FVector2D& T = Tan[Wrap(I)]; return FVector2D(-T.Y, T.X); }
	float Heading(int32 I) const { const FVector2D& T = Tan[Wrap(I)]; return FMath::Atan2(T.Y, T.X); }
	int32 Nearest(const FVector2D& Pos, int32 Hint, int32 Back = 25, int32 Fwd = 45) const;
	int32 NearestGlobal(const FVector2D& Pos) const;
	float Lateral(const FVector2D& Pos, int32 I) const { return FVector2D::DotProduct(Pos - P[Wrap(I)], Right(I)); }
	FVector2D PointAt(int32 I, float Lat) const { return P[Wrap(I)] + Right(I) * Lat; }
};

enum class EHRItem : uint8
{
	None, Boba, Wasabi, Pachinko, Mochi, Tofu, Firework, Daruma, Tea, Cat, Mallet, Dragon, Count
};
HOLLYRACER_API const TCHAR* HRItemId(EHRItem I);
HOLLYRACER_API const TCHAR* HRItemName(EHRItem I);

struct FHRInput
{
	float Steer = 0;     // -1 left .. +1 right
	float Throttle = 0;  // -1 brake/reverse .. +1
	bool bDrift = false; // held
	bool bDriftPressed = false;
	bool bItem = false;  // pressed
	bool bBack = false;  // throw backwards
};

struct FHRKartStats { float Spd = 1.f; float Acc = 33.5f; float Turn = 1.85f; float Size = 1.f; };

struct HOLLYRACER_API FHRKart
{
	int32 Racer = 0; FString KartId; bool bPlayer = false; int32 Slot = 0;
	FHRKartStats Stats;
	FVector2D Pos = FVector2D::ZeroVector; float Heading = 0; float Speed = 0; float Y = 0, VY = 0;
	float SteerVis = 0, SteerIn = 0, SpinAngle = 0;
	int32 Idx = 0; float Lat = 0; int32 Lap = 0; bool bPassedHalf = false; double Prog = 0;
	bool bOffroad = false; float WallCD = 0, HitCD = 0, WrongT = 0;
	// drift
	bool bDrifting = false, bHopping = false; int32 DriftDir = 0; float DriftT = 0; int32 DriftTier = 0;
	// effects
	float BoostT = 0; int32 BoostTier = 0; float SpinT = 0, StuckT = 0, StinkT = 0, ShieldT = 0, CatT = 0;
	// items
	EHRItem Item = EHRItem::None; int32 ItemCount = 0; float RouletteT = 0;
	// race
	bool bFinished = false; double FinishTime = 0; int32 Place = 0;
	// AI
	float AILane = 0, AILaneTarget = 0, AILaneT = 1, AISkill = 1, AIRubber = 1, AIHoldT = 0, AIStuckT = 0, AIRevT = 0;

	float Radius() const { return 1.55f * Stats.Size; }
	bool IsBoosting() const { return BoostT > 0 || CatT > 0; }
};

struct FHRProjectile { EHRItem Type = EHRItem::Boba; FVector2D Pos, Vel; float Life = 6; int32 Owner = -1; int32 Target = -1; int32 Idx = 0; int32 Bounces = 0; float Lat = 0; };
struct FHRTrap { EHRItem Type = EHRItem::Mochi; FVector2D Pos; float Radius = 1.6f; float Life = 40; int32 Owner = -1; };
struct FHRItemBox { FVector2D Pos; int32 Idx = 0; float Respawn = 0; };

/** Events the presentation layer can react to (sounds, particles, messages). Cleared every Step(). */
struct FHREvent { enum EType : uint8 { Lap, Finish, Hit, Pickup, UseItem, Boost, DriftTier, WallBump } Type; int32 Kart = -1; int32 Other = -1; EHRItem Item = EHRItem::None; int32 Value = 0; };

class HOLLYRACER_API FHRRaceSim
{
public:
	struct FConfig { int32 TrackIndex = 0; int32 PlayerRacer = 0; FString PlayerKart; int32 EngineClass = 100; int32 Laps = 3; int32 NumKarts = 8; bool bPlayerIsAI = false; bool bItems = true; uint32 Seed = 1; };

	bool Init(const FHRGameDataBundle& Data, const FConfig& Config, FString& OutError);
	/** Advance by Dt (internally fixed 1/90 s substeps). PlayerInput is ignored if the player is AI-driven. */
	void Step(float Dt, const FHRInput& PlayerInput);

	bool IsCountdown() const { return Time < 0; }
	bool IsFinished() const;            // all karts done, or player done and 12 s passed
	int32 PlayerIndex() const { return PlayerIdx; }

	FHRTrackPath Track;
	FHRTrackDef TrackDef;
	TArray<FHRKart> Karts;
	TArray<FHRProjectile> Projectiles;
	TArray<FHRTrap> Traps;
	TArray<FHRItemBox> Boxes;
	TArray<int32> FinishOrder;
	TArray<FHREvent> Events;
	FConfig Cfg;
	double Time = -3.0;                 // negative during the 3-2-1 countdown
	float BaseSpeed = 50.f;
	bool bPlayerAutopilot = false;

	/** Current ranking (kart indices, best first). */
	TArray<int32> Ranking() const;

private:
	void Substep(float Dt, const FHRInput& PlayerInput);
	void UpdateKart(FHRKart& K, float Dt, FHRInput In);
	void TrackUpdate(FHRKart& K, int32 KI);
	void EndDrift(FHRKart& K, bool bCancel, int32 KI);
	FHRInput AIInput(FHRKart& K, int32 KI, float Dt);
	void UseItem(int32 KI, bool bBack);
	void HitKart(int32 KI, EHRItem Kind, int32 By);
	void UpdateItems(float Dt);
	void KartCollisions();
	EHRItem RollItem(int32 Rank);
	float Rand() { Seed = Seed * 1664525u + 1013904223u; return (Seed >> 8) * (1.f / 16777216.f); }

	uint32 Seed = 1;
	int32 PlayerIdx = 0;
	double Accum = 0;
	double PlayerDoneAt = -1;
};
