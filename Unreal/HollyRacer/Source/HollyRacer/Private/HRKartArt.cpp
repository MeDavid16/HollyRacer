#include "HRKartArt.h"

namespace
{
	float Hash(const FVector& P) { const float H = FMath::Sin(P.X * 12.9898f + P.Y * 78.233f + P.Z * 37.719f) * 43758.5453f; return H - FMath::FloorToFloat(H); }
	FLinearColor Mul(const FLinearColor& C, float K) { return FLinearColor(C.R * K, C.G * K, C.B * K, 1.f); }
	FLinearColor Mix(const FLinearColor& A, const FLinearColor& B, float T) { return FMath::Lerp(A, B, FMath::Clamp(T, 0.f, 1.f)); }

	void Chassis(FHRKartParts& O, const FLinearColor& Accent)
	{
		const FLinearColor Black = HRHex(TEXT("#16161a")), Chrome = HRHex(TEXT("#d8dce4"));
		O.Dark.RBox(FVector(0, 0, 22), FVector(112, 56, 7), Black, 0.3f);                          // floor pan
		O.Paint.RBox(FVector(2, 64, 30), FVector(58, 14, 10), Accent, 0.35f);                      // side pods
		O.Paint.RBox(FVector(2, -64, 30), FVector(58, 14, 10), Accent, 0.35f);
		O.Paint.RBox(FVector(100, 0, 30), FVector(24, 46, 9), Accent, 0.3f);                       // nose
		O.Metal.Cylinder(FVector(130, -62, 26), FVector(130, 62, 26), 5.f, Chrome);                // bumpers
		O.Metal.Cylinder(FVector(-128, -60, 28), FVector(-128, 60, 28), 5.f, Chrome);
		for (float S : { -1.f, 1.f })
		{
			O.Metal.Cylinder(FVector(-96, S * 30, 40), FVector(-138, S * 30, 47), 6.f, 7.5f, Solid(Chrome), 20, true); // exhausts
			O.Dark.Cylinder(FVector(-137, S * 30, 47), FVector(-139, S * 30, 47.3f), 5.5f, Black, 16, true);
		}
		O.Metal.Cylinder(FVector(42, 0, 38), FVector(18, 0, 72), 3.f, Chrome);                     // steering column
		O.Dark.Torus(FVector(16, 0, 74), FVector(1, 0, 0.75f), 15.f, 2.6f, Solid(Black), nullptr, 32, 10); // steering wheel
		O.Dark.Cylinder(FVector(16, -14, 74), FVector(16, 14, 74), 1.6f, Black, 10);
		O.Dark.RBox(FVector(-38, 0, 48), FVector(26, 30, 11), Black, 0.35f);                       // seat
		O.Dark.RBox(FVector(-60, 0, 76), FVector(8, 28, 28), Black, 0.35f, FRotator(-12, 0, 0));
	}
}

void HRKartArt::WheelLayout(TArray<FVector>& Pos, TArray<float>& Radius)
{
	Pos = { FVector(80, -82, 24), FVector(80, 82, 24), FVector(-78, -86, 29), FVector(-78, 86, 29) };
	Radius = { 24.f, 24.f, 29.f, 29.f };
}

void HRKartArt::BuildWheel(float R, float W, const FLinearColor& RimColor, FHRWheelParts& Out)
{
	const FLinearColor Rubber = HRHex(TEXT("#141416")), Side = HRHex(TEXT("#202024"));
	// tyre: torus with chunky tread blocks; built around the wheel's own origin, axle along Y
	Out.Tire.Torus(FVector::ZeroVector, FVector(0, 1, 0), R - W * 0.45f, W * 0.5f,
		[Rubber, Side](const FVector&, float A, float Tt) { return FMath::Abs(FMath::Sin(Tt)) > 0.8f ? Side : Rubber; },
		[](float A, float Tt) { const bool bTread = FMath::Cos(Tt) > 0.55f; return bTread ? (FMath::Sin(A * 20.f) > 0.f ? 1.12f : 0.98f) : 1.f; }, 64, 16);
	// rim: dished disc + hub + 5 spokes
	for (float S : { -1.f, 1.f })
	{
		Out.Rim.Cylinder(FVector(0, S * W * 0.18f, 0), FVector(0, S * W * 0.36f, 0), R * 0.55f, R * 0.5f, Solid(RimColor), 28, true);
		Out.Rim.Cylinder(FVector(0, S * W * 0.36f, 0), FVector(0, S * W * 0.48f, 0), R * 0.16f, R * 0.12f, Solid(HRHex(TEXT("#e8eaf0"))), 16, true);
		for (int32 k = 0; k < 5; ++k)
		{
			const float A = k / 5.f * 2.f * PI;
			Out.Rim.Cylinder(FVector(0, S * W * 0.4f, 0), FVector(FMath::Cos(A) * R * 0.5f, S * W * 0.36f, FMath::Sin(A) * R * 0.5f), 2.2f, HRHex(TEXT("#e8eaf0")), 8, false);
		}
	}
}

void HRKartArt::BuildKart(const FString& Id, const FLinearColor& Accent, FHRKartParts& O)
{
	Chassis(O, Accent);
	FHRMesh& P = O.Paint;
	if (Id == TEXT("sushi"))
	{
		const FLinearColor Rice = HRHex(TEXT("#f4f1ea")), Salmon = HRHex(TEXT("#ff7a45")), Fat = HRHex(TEXT("#ffd2b8")), Nori = HRHex(TEXT("#16261a"));
		P.Ellipsoid(FVector(0, 0, 40), FVector(108, 60, 24), [Rice](const FVector& L, float, float) { return Mul(Rice, 0.88f + 0.12f * Hash(L * 0.35f)); }, FRotator::ZeroRotator, 0.55f);
		P.Ellipsoid(FVector(8, 0, 62), FVector(120, 66, 11), [=](const FVector& L, float, float)
		{
			const float S = FMath::Frac((L.X + L.Y * 0.7f) / 24.f + 10.f);
			return S < 0.16f ? Fat : Mix(Salmon, HRHex(TEXT("#ff9a68")), 0.5f + 0.5f * FMath::Sin(L.X * 0.05f));
		}, FRotator(0, 0, 0), 0.6f);
		P.Ellipsoid(FVector(-10, 0, 52), FVector(16, 70, 26), Nori, FRotator::ZeroRotator, 0.3f);
	}
	else if (Id == TEXT("taiyaki"))
	{
		const FLinearColor Crust = HRHex(TEXT("#c8843a")), Dark = HRHex(TEXT("#8a4c18"));
		auto Scales = [=](const FVector& L, float, float) { const float S = FMath::Sin(L.X * 0.16f + FMath::Sin(L.Y * 0.16f) * 2.f); return S > 0.75f ? Dark : Mix(Crust, HRHex(TEXT("#e0a458")), 0.5f + 0.5f * FMath::Sin(L.Z * 0.1f)); };
		P.Ellipsoid(FVector(0, 0, 50), FVector(122, 58, 34), Scales);
		P.Ellipsoid(FVector(-128, 0, 58), FVector(32, 8, 34), Scales, FRotator(0, 0, 0), 0.7f);     // tail fin
		P.Ellipsoid(FVector(10, 0, 86), FVector(36, 5, 16), Scales, FRotator(-10, 0, 0));          // dorsal fin
		for (float S : { -1.f, 1.f })
		{
			P.Ellipsoid(FVector(92, S * 44, 62), FVector(9, 4, 9), HRHex(TEXT("#fff8ec")));
			P.Ellipsoid(FVector(96, S * 47, 62), FVector(5, 3, 5), HRHex(TEXT("#1a0e08")));
		}
	}
	else if (Id == TEXT("ramen"))
	{
		const FLinearColor Bowl = HRHex(TEXT("#b8141e")), Rim = HRHex(TEXT("#f4ece0")), Broth = HRHex(TEXT("#e8c27a")), Noodle = HRHex(TEXT("#f6d870"));
		P.Ellipsoid(FVector(0, 0, 72), FVector(110, 72, 46), [=](const FVector& L, float, float)
		{
			if (L.Z > -6.f) return Rim;
			return FMath::Frac((FMath::Atan2(L.Y, L.X) / (2.f * PI)) * 16.f + 10.f) < 0.12f ? Rim : Bowl;
		}, FRotator::ZeroRotator, 0.9f, 40, 24);
		P.Ellipsoid(FVector(0, 0, 70), FVector(102, 66, 3), Broth);
		for (int32 k = 0; k < 6; ++k) P.Torus(FVector(-30 + k * 12, (k % 2 ? 12 : -10), 72), FVector(0, 0, 1), 26.f + k * 3, 2.2f, Solid(Noodle), nullptr, 28, 6);
		P.Ellipsoid(FVector(48, 30, 74), FVector(14, 11, 5), HRHex(TEXT("#fffaf0")));            // egg white
		P.Ellipsoid(FVector(49, 30, 77), FVector(7, 6, 3), HRHex(TEXT("#ff9a1a")));               // yolk
		P.Ellipsoid(FVector(50, -32, 74), FVector(13, 13, 3), [](const FVector& L, float, float)  // naruto
		{
			const float R = FVector2D(L.X, L.Y).Size(), A = FMath::Atan2(L.Y, L.X);
			return FMath::Frac(R / 4.f - A / (2.f * PI) + 10.f) < 0.3f ? HRHex(TEXT("#ff5a8a")) : HRHex(TEXT("#ffffff"));
		});
		for (float S : { -1.f, 1.f }) O.Paint.Cylinder(FVector(-80, S * 6, 70), FVector(60, S * 10, 118), 2.2f, HRHex(TEXT("#c89a58")), 8);
	}
	else if (Id == TEXT("watermelon"))
	{
		P.Ellipsoid(FVector(0, 0, 50), FVector(118, 70, 40), [](const FVector& L, float, float)
		{
			const float A = FMath::Atan2(L.Y, L.Z);
			return FMath::Sin(A * 9.f + 0.6f * FMath::Sin(L.X * 0.06f)) > 0.25f ? HRHex(TEXT("#1e5a1c")) : HRHex(TEXT("#5aa83a"));
		}, FRotator::ZeroRotator, 1.f, 48, 24);
		P.Ellipsoid(FVector(-118, 0, 54), FVector(6, 10, 10), HRHex(TEXT("#6a4a1a")));           // stem
	}
	else if (Id == TEXT("dumpling"))
	{
		const FLinearColor Dough = HRHex(TEXT("#f4e8d2")), Groove = HRHex(TEXT("#d8c4a0")), Bamboo = HRHex(TEXT("#c89a50"));
		P.Cylinder(FVector(0, 0, 22), FVector(0, 0, 44), 82.f, 84.f, [=](const FVector& L, float U, float) { return FMath::Frac(U * 40.f) < 0.18f ? Mul(Bamboo, 0.7f) : Bamboo; }, 48, true);
		const FVector Ctr(0, 0, 44);
		P.Surface(64, 20, [&](float U, float W)
		{
			const float Th = U * 2.f * PI, Ph = W * PI * 0.5f, Pleat = 1.f + 0.07f * FMath::Sin(Th * 18.f) * W;
			const float Rr = 92.f * FMath::Cos(Ph) * Pleat * (1.f - 0.25f * W * W);
			return Ctr + FVector(FMath::Cos(Th) * Rr * 1.15f, FMath::Sin(Th) * Rr * 0.8f, 60.f * FMath::Pow(FMath::Sin(Ph), 0.85f));
		}, [=](const FVector& Pt, float U, float W) { return FMath::Sin(U * 2.f * PI * 18.f) < -0.6f && W > 0.2f ? Groove : Mul(Dough, 0.94f + 0.06f * Hash(Pt * 0.2f)); }, Ctr, true);
		P.Ellipsoid(FVector(0, 0, 106), FVector(12, 12, 10), Dough, FRotator::ZeroRotator, 0.8f);
	}
	else if (Id == TEXT("boba"))
	{
		const FLinearColor Tea = HRHex(TEXT("#d8a878")), Pearl = HRHex(TEXT("#1e1008")), Lid = HRHex(TEXT("#f4f4f8")), Straw = HRHex(TEXT("#ff6ab0"));
		P.Cylinder(FVector(0, 0, 24), FVector(0, 0, 84), 58.f, 70.f, [=](const FVector& L, float, float V) { return V < 0.5f ? Mix(HRHex(TEXT("#a8784a")), Tea, V * 2.f) : Tea; }, 40, true);
		for (int32 k = 0; k < 22; ++k) { const float A = k / 22.f * 2.f * PI; P.Ellipsoid(FVector(FMath::Cos(A) * 60.f, FMath::Sin(A) * 60.f, 32 + (k % 3) * 9), FVector(7.5f), Pearl, FRotator::ZeroRotator, 1.f, 12, 8); }
		P.Ellipsoid(FVector(0, 0, 84), FVector(72, 72, 14), Lid, FRotator::ZeroRotator, 0.8f);
		P.Cylinder(FVector(20, 18, 84), FVector(48, 42, 150), 5.f, Straw, 12);
	}
	else if (Id == TEXT("mochi"))
	{
		P.Ellipsoid(FVector(0, 0, 46), FVector(108, 68, 30), [](const FVector& L, float, float) { return Mix(HRHex(TEXT("#fff2f4")), HRHex(TEXT("#ffd6e2")), 0.5f + 0.5f * FMath::Sin(L.X * 0.03f)) * (0.95f + 0.05f * Hash(L * 0.4f)); }, FRotator::ZeroRotator, 0.85f);
		P.Cylinder(FVector(-70, 0, 40), FVector(-70, 0, 160), 2.f, HRHex(TEXT("#c89a58")), 8);
		const TCHAR* Dango[] = { TEXT("#ff9ab8"), TEXT("#ffffff"), TEXT("#9ad86a") };
		for (int32 k = 0; k < 3; ++k) P.Ellipsoid(FVector(-70, 0, 96 + k * 22), FVector(13), HRHex(Dango[k]));
	}
	else if (Id == TEXT("takoyaki"))
	{
		P.RBox(FVector(0, 0, 36), FVector(116, 70, 12), HRHex(TEXT("#e8c890")), 0.3f);           // wooden boat
		for (int32 i = 0; i < 3; ++i)
			for (float S : { -1.f, 1.f })
			{
				P.Ellipsoid(FVector(-62 + i * 62, S * 32, 62), FVector(30), [](const FVector& L, float, float)
				{
					const float Z = FMath::Sin(L.X * 0.25f) * 6.f;
					if (L.Z > 14.f && FMath::Abs(L.Y - Z) < 3.f) return HRHex(TEXT("#fff8e0"));            // mayo zigzag
					if (L.Z > 10.f) return Hash(L * 0.5f) > 0.93f ? HRHex(TEXT("#4a9a3a")) : HRHex(TEXT("#4a2410")); // sauce + aonori
					return Mul(HRHex(TEXT("#b8742a")), 0.9f + 0.1f * Hash(L * 0.3f));
				}, FRotator::ZeroRotator, 1.f, 24, 16);
			}
	}
	else // holly
	{
		const FLinearColor Berry = HRHex(TEXT("#d80e24")), Leaf = HRHex(TEXT("#1a6a2a"));
		P.Ellipsoid(FVector(0, 0, 48), FVector(115, 66, 34), [Berry](const FVector& L, float, float) { return Mul(Berry, 0.9f + 0.1f * FMath::Sin(L.X * 0.04f)); });
		for (float S : { -1.f, 1.f })
		{
			P.Ellipsoid(FVector(84, S * 26, 74), FVector(24), Berry);
			P.Ellipsoid(FVector(92, S * 30, 84), FVector(5), HRHex(TEXT("#ffd0d4")));
			P.Ellipsoid(FVector(-70, S * 40, 80), FVector(48, 20, 4), [Leaf](const FVector& L, float, float) { return FMath::Abs(L.Y) < 1.5f ? HRHex(TEXT("#8ac86a")) : Leaf; }, FRotator(0, S * 30.f, S * 25.f), 0.55f);
		}
	}
}

void HRKartArt::BuildDriver(const FHRRacerDef& R, FHRDriverParts& O)
{
	const FString Sp = R.Id;
	const FLinearColor Fur = R.Fur, Fur2 = R.Fur2, Suit = R.Color, Black = HRHex(TEXT("#121214")), White = HRHex(TEXT("#fbfbfb"));
	FHRMesh& B = O.Body; FHRMesh& H = O.Head; FHRMesh& E = O.Eyes;
	const bool bTako = Sp == TEXT("tako");

	// torso in a racing suit with a fur-coloured belly patch
	B.Ellipsoid(FVector(-28, 0, 96), FVector(24, 30, 28), [=](const FVector& L, float, float) { return (L.X > 14.f && FMath::Abs(L.Y) < 14.f) ? (Sp == TEXT("bear") ? HRHex(TEXT("#e8d4a8")) : Fur2) : Suit; });
	B.Ellipsoid(FVector(-22, 0, 118), FVector(16, 26, 8), White);                                  // collar
	// arms reaching for the wheel (octopus: tentacles)
	const int32 Arms = bTako ? 4 : 2;
	for (int32 k = 0; k < Arms; ++k)
	{
		const float S = (k % 2) ? 1.f : -1.f, Up = (k / 2) * 10.f;
		const bool bWave = Sp == TEXT("neko") && S > 0;                                          // lucky cat: one paw raised
		const FVector Sh(-18, S * 28, 108 - Up), Hand = bWave ? FVector(-6, S * 36, 158) : FVector(14, S * 13, 76 + Up * 0.3f);
		B.Cylinder(Sh, Hand, bTako ? 6.f : 7.f, bTako ? 4.f : 6.f, Solid(bTako ? Fur : Suit), 14, false);
		B.Ellipsoid(Hand, FVector(bTako ? 5.f : 7.5f), bTako ? Fur : Fur2);
	}

	// head (built around its own origin)
	auto Spots = [=](const FVector& L, float, float)
	{
		if (Sp == TEXT("leopard")) { const FVector Q = L * 0.22f; return Hash(FVector(FMath::FloorToFloat(Q.X), FMath::FloorToFloat(Q.Y), FMath::FloorToFloat(Q.Z))) > 0.62f && FMath::Frac(Q.X) < 0.5f && FMath::Frac(Q.Z) < 0.5f ? HRHex(TEXT("#4a2e14")) : Fur; }
		if (Sp == TEXT("redpanda") && L.X > 18.f && L.Z > -4.f && FMath::Abs(L.Y) > 9.f && FMath::Abs(L.Y) < 20.f) return White; // cheek/brow markings
		if (Sp == TEXT("tanuki") && L.X > 16.f && FMath::Abs(L.Z - 4.f) < 7.f && FMath::Abs(L.Y) > 6.f) return HRHex(TEXT("#2a2018")); // eye mask
		return Fur;
	};
	if (bTako) H.Ellipsoid(FVector(-4, 0, 10), FVector(34, 34, 40), Spots, FRotator(-10, 0, 0));
	else H.Ellipsoid(FVector::ZeroVector, FVector(30, 31, 28), Spots);
	if (Sp == TEXT("kappa"))
	{
		H.Cylinder(FVector(0, 0, 24), FVector(0, 0, 29), 18.f, HRHex(TEXT("#f4ecd0")), 24);   // head plate
		H.Cylinder(FVector(20, 0, -4), FVector(42, 0, -6), 11.f, 2.f, Solid(HRHex(TEXT("#f0b020"))), 16, true); // beak
	}
	else if (!bTako)
	{
		H.Ellipsoid(FVector(22, 0, -8), FVector(14, 17, 11), Sp == TEXT("redpanda") ? White : Fur2); // muzzle
		E.Ellipsoid(FVector(35, 0, -3), FVector(5, 6, 4.5f), Black);                               // nose
	}
	// ears
	auto Ear = [&](const FVector& Base, const FVector& Tip, float Rad, const FLinearColor& C) { H.Cylinder(Base, Tip, Rad, 1.f, Solid(C), 14, true); };
	if (Sp == TEXT("shiba") || Sp == TEXT("neko") || Sp == TEXT("leopard"))
		for (float S : { -1.f, 1.f }) { Ear(FVector(-2, S * 17, 18), FVector(-4, S * 24, 46), 11.f, Fur); Ear(FVector(1, S * 17, 20), FVector(-1, S * 22, 40), 6.f, Sp == TEXT("neko") ? HRHex(TEXT("#e8283a")) : Fur2); }
	else if (Sp == TEXT("rabbit"))
		for (float S : { -1.f, 1.f }) { H.Ellipsoid(FVector(-6, S * 12, 50), FVector(7, 9, 30), Fur, FRotator(0, 0, S * 10.f)); H.Ellipsoid(FVector(-2, S * 12, 50), FVector(3, 5, 24), HRHex(TEXT("#ffc6d2")), FRotator(0, 0, S * 10.f)); }
	else if (Sp == TEXT("tanuki") || Sp == TEXT("bear") || Sp == TEXT("redpanda"))
		for (float S : { -1.f, 1.f }) H.Ellipsoid(FVector(-4, S * 22, 22), FVector(6, 10, 10), [=](const FVector& L, float, float) { return Sp == TEXT("redpanda") && L.X > 2.f ? White : (Sp == TEXT("tanuki") ? HRHex(TEXT("#3a2a1c")) : Fur); });
	else if (bTako)
		H.Ellipsoid(FVector(10, 0, 30), FVector(26, 38, 6), White, FRotator(-15, 0, 0));          // headband
	// eyes with glints
	const float EyeR = bTako ? 9.f : 7.f, EyeX = bTako ? 26.f : 22.f;
	for (float S : { -1.f, 1.f })
	{
		E.Ellipsoid(FVector(EyeX, S * 12, 6), FVector(EyeR * 0.7f, EyeR, EyeR), White);
		E.Ellipsoid(FVector(EyeX + 4, S * 12, 6), FVector(3, 4.5f, 4.5f), Black);
		E.Ellipsoid(FVector(EyeX + 6, S * 10.5f, 9), FVector(1.2f), White);
	}
	O.HeadPos = FVector(-14, 0, 146);

	// red panda ringed tail behind the seat
	if (Sp == TEXT("redpanda"))
		for (int32 k = 0; k < 7; ++k) B.Ellipsoid(FVector(-78 - k * 9, 0, 60 + k * 9), FVector(12 - k * 0.6f), k % 2 ? HRHex(TEXT("#f0dcc0")) : Fur);
	if (Sp == TEXT("tako"))
		for (int32 k = 0; k < 4; ++k) { const float A = k / 4.f * 2.f * PI + 0.4f; B.Cylinder(FVector(-28, 0, 76), FVector(-28 + FMath::Cos(A) * 46, FMath::Sin(A) * 46, 56), 7.f, 3.f, Solid(Fur), 12, true); }
}
