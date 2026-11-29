// Holly Wu Race Game - tiny procedural mesh toolkit used to build the food karts and animal drivers in code.
// All shapes are vertex-coloured (the M_HR_SurfaceVC material multiplies Color x VertexColor) and every triangle
// is oriented automatically so it faces outward (Unreal's front-face rule is easy to get backwards).
#pragma once

#include "CoreMinimal.h"
#include "ProceduralMeshComponent.h"

using FHRColorFn = TFunction<FLinearColor(const FVector& Local, float U, float V)>;

struct HOLLYRACER_API FHRMesh
{
	TArray<FVector> V; TArray<int32> I; TArray<FVector> N; TArray<FVector2D> UV; TArray<FLinearColor> C; TArray<FProcMeshTangent> T;

	int32 Vert(const FVector& P, const FVector& Nrm, const FLinearColor& Col, const FVector2D& Tex = FVector2D::ZeroVector);
	/** Adds a triangle facing along OutN (winding chosen automatically). */
	void Tri(int32 A, int32 B, int32 C, const FVector& OutN);
	/** Grid of (Us+1)x(Vs+1) vertices from a parametric surface; normals estimated from neighbours, flipped to face away from Center. */
	void Surface(int32 Us, int32 Vs, TFunctionRef<FVector(float U, float V)> Pos, const FHRColorFn& Col, const FVector& Center, bool bClosedU);

	// Shapes (cm). Rot rotates the shape about its own center.
	void Ellipsoid(const FVector& Ctr, const FVector& Rad, const FHRColorFn& Col, const FRotator& Rot = FRotator::ZeroRotator, float Exp = 1.f, int32 Us = 32, int32 Vs = 20);
	void Ellipsoid(const FVector& Ctr, const FVector& Rad, const FLinearColor& Col, const FRotator& Rot = FRotator::ZeroRotator, float Exp = 1.f, int32 Us = 32, int32 Vs = 20);
	/** Rounded box: superellipsoid with small exponent. */
	void RBox(const FVector& Ctr, const FVector& Half, const FLinearColor& Col, float Round = 0.25f, const FRotator& Rot = FRotator::ZeroRotator);
	void Cylinder(const FVector& A, const FVector& B, float R0, float R1, const FHRColorFn& Col, int32 Seg = 24, bool bCaps = true);
	void Cylinder(const FVector& A, const FVector& B, float R, const FLinearColor& Col, int32 Seg = 24, bool bCaps = true) { Cylinder(A, B, R, R, [Col](const FVector&, float, float) { return Col; }, Seg, bCaps); }
	/** Torus around Axis. RadialFn lets the tube radius vary (tyre tread). */
	void Torus(const FVector& Ctr, const FVector& Axis, float R, float TubeR, const FHRColorFn& Col, TFunction<float(float AngAround, float AngTube)> RadialFn = nullptr, int32 Seg = 40, int32 TubeSeg = 14);

	void Commit(UProceduralMeshComponent* PMC, int32 Section) const;
	bool IsEmpty() const { return I.Num() == 0; }
};

inline FHRColorFn Solid(const FLinearColor& C) { return [C](const FVector&, float, float) { return C; }; }
HOLLYRACER_API FLinearColor HRHex(const TCHAR* Hex);
