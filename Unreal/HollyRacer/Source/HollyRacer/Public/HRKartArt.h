// Holly Wu Race Game - procedural designs for the 9 food karts and 9 animal drivers (mirrors web/kart2.js).
// Kart space: X forward, Y right, Z up, centimeters, origin on the ground under the kart's center.
#pragma once

#include "CoreMinimal.h"
#include "HRProcMesh.h"
#include "HRData.h"

struct FHRKartParts
{
	FHRMesh Paint;   // glossy painted / food surfaces
	FHRMesh Metal;   // chrome: bumpers, exhausts, steering column
	FHRMesh Dark;    // chassis, seat, steering wheel (satin black)
};

struct FHRDriverParts
{
	FHRMesh Body;    // torso, arms, ears, tail (fur, rough)
	FHRMesh Head;    // head built around its own origin so it can turn
	FHRMesh Eyes;    // glossy eyes, nose
	FVector HeadPos = FVector(-18, 0, 140);
};

struct FHRWheelParts { FHRMesh Tire; FHRMesh Rim; };

namespace HRKartArt
{
	HOLLYRACER_API void BuildKart(const FString& KartId, const FLinearColor& Accent, FHRKartParts& Out);
	HOLLYRACER_API void BuildDriver(const FHRRacerDef& Racer, FHRDriverParts& Out);
	HOLLYRACER_API void BuildWheel(float Radius, float Width, const FLinearColor& RimColor, FHRWheelParts& Out);
	/** Axle positions (front-left, front-right, rear-left, rear-right) and radii. */
	HOLLYRACER_API void WheelLayout(TArray<FVector>& Pos, TArray<float>& Radius);
}
