#include "HRProcMesh.h"

FLinearColor HRHex(const TCHAR* Hex) { return FLinearColor(FColor::FromHex(Hex)); }

namespace
{
	float SPow(float X, float E) { return FMath::Sign(X) * FMath::Pow(FMath::Abs(X), E); }
	FVector AnyPerp(const FVector& N) { return (FMath::Abs(N.Z) < 0.9f ? FVector::CrossProduct(N, FVector::UpVector) : FVector::CrossProduct(N, FVector::ForwardVector)).GetSafeNormal(); }
}

int32 FHRMesh::Vert(const FVector& P, const FVector& Nrm, const FLinearColor& Col, const FVector2D& Tex)
{
	V.Add(P); N.Add(Nrm); C.Add(Col); UV.Add(Tex); T.Add(FProcMeshTangent(AnyPerp(Nrm), false));
	return V.Num() - 1;
}

void FHRMesh::Tri(int32 A, int32 B, int32 Cc, const FVector& OutN)
{
	// Unreal treats a triangle as front-facing toward OutN when cross(B-A, C-A) points AWAY from OutN (verified on the track mesh).
	const FVector X = FVector::CrossProduct(V[B] - V[A], V[Cc] - V[A]);
	if (FVector::DotProduct(X, OutN) > 0) I.Append({ A, Cc, B }); else I.Append({ A, B, Cc });
}

void FHRMesh::Surface(int32 Us, int32 Vs, TFunctionRef<FVector(float, float)> Pos, const FHRColorFn& Col, const FVector& Center, bool bClosedU)
{
	const int32 Base = V.Num(); const float E = 1e-3f;
	for (int32 j = 0; j <= Vs; ++j)
		for (int32 i = 0; i <= Us; ++i)
		{
			const float U = (float)i / Us, W = (float)j / Vs;
			const FVector P = Pos(U, W);
			FVector Nn = FVector::CrossProduct(Pos(U + E, W) - Pos(U - E, W), Pos(U, FMath::Min(1.f, W + E)) - Pos(U, FMath::Max(0.f, W - E))).GetSafeNormal();
			const FVector Out = (P - Center).GetSafeNormal();
			if (Nn.IsNearlyZero()) Nn = Out;
			if (FVector::DotProduct(Nn, Out) < 0) Nn = -Nn;
			Vert(P, Nn, Col(P, U, W), FVector2D(U, W));
		}
	const int32 Row = Us + 1;
	for (int32 j = 0; j < Vs; ++j)
		for (int32 i = 0; i < Us; ++i)
		{
			const int32 a = Base + j * Row + i, b = a + 1, c = a + Row, d = c + 1;
			const FVector Mid = (V[a] + V[b] + V[c] + V[d]) * 0.25f, Out = (N[a] + N[b] + N[c] + N[d]).GetSafeNormal();
			if (FVector::DistSquared(V[a], V[b]) + FVector::DistSquared(V[a], V[c]) < 1e-6f) continue;
			Tri(a, b, d, Out.IsNearlyZero() ? (Mid - Center) : Out);
			Tri(a, d, c, Out.IsNearlyZero() ? (Mid - Center) : Out);
		}
}

void FHRMesh::Ellipsoid(const FVector& Ctr, const FVector& Rad, const FHRColorFn& Col, const FRotator& Rot, float Exp, int32 Us, int32 Vs)
{
	const FQuat Q = Rot.Quaternion();
	auto Pos = [&](float U, float W)
	{
		const float Th = U * 2.f * PI, Ph = W * PI - PI * 0.5f;
		const FVector L(Rad.X * SPow(FMath::Cos(Ph), Exp) * SPow(FMath::Cos(Th), Exp), Rad.Y * SPow(FMath::Cos(Ph), Exp) * SPow(FMath::Sin(Th), Exp), Rad.Z * SPow(FMath::Sin(Ph), Exp));
		return Ctr + Q.RotateVector(L);
	};
	// colour function receives the position in the shape's local, unrotated space
	auto LocalCol = [&](const FVector& P, float U, float W) { return Col(Q.UnrotateVector(P - Ctr), U, W); };
	Surface(Us, Vs, Pos, LocalCol, Ctr, true);
}

void FHRMesh::Ellipsoid(const FVector& Ctr, const FVector& Rad, const FLinearColor& Col, const FRotator& Rot, float Exp, int32 Us, int32 Vs)
{
	Ellipsoid(Ctr, Rad, Solid(Col), Rot, Exp, Us, Vs);
}

void FHRMesh::RBox(const FVector& Ctr, const FVector& Half, const FLinearColor& Col, float Round, const FRotator& Rot)
{
	Ellipsoid(Ctr, Half, Solid(Col), Rot, FMath::Clamp(Round, 0.1f, 1.f), 28, 16);
}

void FHRMesh::Cylinder(const FVector& A, const FVector& B, float R0, float R1, const FHRColorFn& Col, int32 Seg, bool bCaps)
{
	const FVector Ax = (B - A).GetSafeNormal(), E1 = AnyPerp(Ax), E2 = FVector::CrossProduct(Ax, E1);
	const int32 Base = V.Num();
	for (int32 k = 0; k <= 1; ++k)
		for (int32 i = 0; i <= Seg; ++i)
		{
			const float Ang = (float)i / Seg * 2.f * PI; const FVector Dir = E1 * FMath::Cos(Ang) + E2 * FMath::Sin(Ang);
			const FVector P = (k ? B : A) + Dir * (k ? R1 : R0);
			Vert(P, Dir, Col(P, (float)i / Seg, (float)k), FVector2D((float)i / Seg, (float)k));
		}
	for (int32 i = 0; i < Seg; ++i)
	{
		const int32 a = Base + i, b = a + 1, c = a + Seg + 1, d = c + 1;
		const float Ang = (i + 0.5f) / Seg * 2.f * PI; const FVector Out = E1 * FMath::Cos(Ang) + E2 * FMath::Sin(Ang);
		Tri(a, b, d, Out); Tri(a, d, c, Out);
	}
	if (!bCaps) return;
	for (int32 k = 0; k <= 1; ++k)
	{
		const FVector P0 = k ? B : A, Out = k ? Ax : -Ax; const float R = k ? R1 : R0;
		const int32 Cn = Vert(P0, Out, Col(P0, 0.5f, (float)k));
		const int32 First = V.Num();
		for (int32 i = 0; i <= Seg; ++i) { const float Ang = (float)i / Seg * 2.f * PI; const FVector P = P0 + (E1 * FMath::Cos(Ang) + E2 * FMath::Sin(Ang)) * R; Vert(P, Out, Col(P, (float)i / Seg, (float)k)); }
		for (int32 i = 0; i < Seg; ++i) Tri(Cn, First + i, First + i + 1, Out);
	}
}

void FHRMesh::Torus(const FVector& Ctr, const FVector& Axis, float R, float TubeR, const FHRColorFn& Col, TFunction<float(float, float)> RadialFn, int32 Seg, int32 TubeSeg)
{
	const FVector Ax = Axis.GetSafeNormal(), E1 = AnyPerp(Ax), E2 = FVector::CrossProduct(Ax, E1);
	const int32 Base = V.Num();
	for (int32 i = 0; i <= Seg; ++i)
		for (int32 j = 0; j <= TubeSeg; ++j)
		{
			const float A = (float)i / Seg * 2.f * PI, Tt = (float)j / TubeSeg * 2.f * PI;
			const FVector Rd = E1 * FMath::Cos(A) + E2 * FMath::Sin(A);
			const float r = TubeR * (RadialFn ? RadialFn(A, Tt) : 1.f);
			const FVector Nn = Rd * FMath::Cos(Tt) + Ax * FMath::Sin(Tt);
			const FVector P = Ctr + Rd * R + Nn * r;
			Vert(P, Nn, Col(P - Ctr, A, Tt), FVector2D((float)i / Seg, (float)j / TubeSeg));
		}
	const int32 Row = TubeSeg + 1;
	for (int32 i = 0; i < Seg; ++i)
		for (int32 j = 0; j < TubeSeg; ++j)
		{
			const int32 a = Base + i * Row + j, b = a + 1, c = a + Row, d = c + 1;
			const FVector Out = (N[a] + N[b] + N[c] + N[d]).GetSafeNormal();
			Tri(a, b, d, Out); Tri(a, d, c, Out);
		}
}

void FHRMesh::Commit(UProceduralMeshComponent* PMC, int32 Section) const
{
	if (!PMC || IsEmpty()) return;
	PMC->CreateMeshSection_LinearColor(Section, V, I, N, UV, C, T, false);
}
