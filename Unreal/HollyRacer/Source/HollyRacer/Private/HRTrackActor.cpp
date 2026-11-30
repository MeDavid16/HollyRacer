#include "HRTrackActor.h"
#include "ProceduralMeshComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Engine/DirectionalLight.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/VolumetricCloudComponent.h"
#include "Engine/SkyLight.h"
#include "Components/SkyLightComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/PostProcessVolume.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/SkeletalMesh.h"

namespace
{
	constexpr float M = 100.f; // meters -> centimeters
	const TCHAR* SurfaceMatPath = TEXT("/Game/HollyRacer/Materials/M_HR_Surface.M_HR_Surface"); // created by Content/Python/hr_setup.py
	const TCHAR* FallbackMatPath = TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial");
	const FName EnvTag(TEXT("HREnvironment"));
	// Free Quixel Megascans / Megaplants from Fab (added through the editor's Fab panel). Used when present; otherwise the
	// tinted placeholder surfaces are used, so the project still runs on a machine that hasn't downloaded them.
	const TCHAR* FabRoadPath = TEXT("/Game/Fab/Megascans/Surfaces/Asphalt_Road_tiggcjdo/High/tiggcjdo_tier_1/Materials/MI_tiggcjdo.MI_tiggcjdo");
	const TCHAR* FabGrassPath = TEXT("/Game/Fab/Megascans/Surfaces/Grass_pe1jvwp0/High/pe1jvwp0_tier_1/Materials/MI_pe1jvwp0.MI_pe1jvwp0");
	// Photo-scanned trees (Megaplants = skeletal Nanite assemblies, Megascans plants = static meshes), height range in meters
	struct FTreeSet { const TCHAR* Paths[4]; float MinH, MaxH; };
	const FTreeSet TreeAlder  = { { TEXT("/Game/Megaplant_Library/Tree_Black_Alder/Tree_Black_Alder_01/Tree_Black_Alder_01_A.Tree_Black_Alder_01_A"), TEXT("/Game/Megaplant_Library/Tree_Black_Alder/Tree_Black_Alder_01/Tree_Black_Alder_01_B.Tree_Black_Alder_01_B"), TEXT("/Game/Megaplant_Library/Tree_Black_Alder/Tree_Black_Alder_01/Tree_Black_Alder_01_C.Tree_Black_Alder_01_C"), TEXT("/Game/Megaplant_Library/Tree_Black_Alder/Tree_Black_Alder_01/Tree_Black_Alder_01_D.Tree_Black_Alder_01_D") }, 12.f, 20.f };
	const FTreeSet TreeCherry = { { TEXT("/Game/Megaplant_Library/Tree_Yoshino_Cherry/Tree_Yoshino_Cherry_01/Tree_Yoshino_Cherry_01_A.Tree_Yoshino_Cherry_01_A"), TEXT("/Game/Megaplant_Library/Tree_Yoshino_Cherry/Tree_Yoshino_Cherry_01/Tree_Yoshino_Cherry_01_B.Tree_Yoshino_Cherry_01_B"), TEXT("/Game/Megaplant_Library/Tree_Yoshino_Cherry/Tree_Yoshino_Cherry_01/Tree_Yoshino_Cherry_01_C.Tree_Yoshino_Cherry_01_C"), TEXT("/Game/Megaplant_Library/Tree_Yoshino_Cherry/Tree_Yoshino_Cherry_01/Tree_Yoshino_Cherry_01_D.Tree_Yoshino_Cherry_01_D") }, 8.f, 13.f };
	const FTreeSet TreeBamboo = { { TEXT("/Game/Megaplant_Library/Tree_Giant_Bamboo/Tree_Giant_Bamboo_01/Tree_Giant_Bamboo_01_A.Tree_Giant_Bamboo_01_A"), TEXT("/Game/Megaplant_Library/Tree_Giant_Bamboo/Tree_Giant_Bamboo_01/Tree_Giant_Bamboo_01_B.Tree_Giant_Bamboo_01_B"), TEXT("/Game/Megaplant_Library/Tree_Giant_Bamboo/Tree_Giant_Bamboo_01/Tree_Giant_Bamboo_01_C.Tree_Giant_Bamboo_01_C"), TEXT("/Game/Megaplant_Library/Tree_Giant_Bamboo/Tree_Giant_Bamboo_01/Tree_Giant_Bamboo_01_D.Tree_Giant_Bamboo_01_D") }, 10.f, 16.f };
	const FTreeSet TreePalm   = { { TEXT("/Game/Fab/Megascans/Plants/Alexandra_Palm_ukgkcilia/High/ukgkcilia_tier_1/StaticMeshes/SM_ukgkcilia_VarA.SM_ukgkcilia_VarA"), TEXT("/Game/Fab/Megascans/Plants/Alexandra_Palm_ukgkcilia/High/ukgkcilia_tier_1/StaticMeshes/SM_ukgkcilia_VarB.SM_ukgkcilia_VarB"), TEXT("/Game/Fab/Megascans/Plants/Alexandra_Palm_ukgkcilia/High/ukgkcilia_tier_1/StaticMeshes/SM_ukgkcilia_VarC.SM_ukgkcilia_VarC"), TEXT("/Game/Fab/Megascans/Plants/Alexandra_Palm_ukgkcilia/High/ukgkcilia_tier_1/StaticMeshes/SM_ukgkcilia_VarD.SM_ukgkcilia_VarD") }, 7.f, 12.f };
	const TCHAR* FabCliffPath = TEXT("/Game/Fab/Megascans/3D/Sharp_Cliff_rcygn/High/rcygn_tier_1/StaticMeshes/rcygn_tier_1.rcygn_tier_1");

	// Which trees each track gets (by track id); anything not listed gets alder
	TArray<const FTreeSet*> TreesFor(const FString& Id)
	{
		static const TMap<FString, TArray<const FTreeSet*>> Map = {
			{ TEXT("sakura"), { &TreeCherry, &TreeCherry, &TreeAlder } }, { TEXT("kyoto"), { &TreeBamboo, &TreeCherry } },
			{ TEXT("gyeongbok"), { &TreeCherry, &TreeAlder } }, { TEXT("shibuya"), { &TreeCherry } }, { TEXT("seoul"), { &TreeCherry, &TreeAlder } },
			{ TEXT("sunmoon"), { &TreeBamboo, &TreeAlder } }, { TEXT("banaue"), { &TreeBamboo, &TreePalm } }, { TEXT("jiufen"), { &TreeBamboo, &TreeAlder } },
			{ TEXT("jeju"), { &TreePalm, &TreeAlder } }, { TEXT("busan"), { &TreePalm, &TreeAlder } },
			{ TEXT("marina"), { &TreePalm } }, { TEXT("gardens"), { &TreePalm, &TreeAlder } }, { TEXT("chinatown"), { &TreePalm } }, { TEXT("sentosa"), { &TreePalm } }, { TEXT("jewel"), { &TreePalm } },
			{ TEXT("manila"), { &TreePalm } }, { TEXT("intramuros"), { &TreePalm, &TreeAlder } }, { TEXT("mayon"), { &TreePalm, &TreeAlder } }, { TEXT("chocolate"), { &TreePalm, &TreeAlder } } };
		if (const TArray<const FTreeSet*>* F = Map.Find(Id)) return *F;
		return { &TreeAlder };
	}
	bool IsRocky(const FString& Id) { return Id == TEXT("taroko") || Id == TEXT("seorak") || Id == TEXT("fuji") || Id == TEXT("mayon") || Id == TEXT("jiufen") || Id == TEXT("banaue"); }
	FBoxSphereBounds AssetBounds(UObject* A)
	{
		if (const USkeletalMesh* SK = Cast<USkeletalMesh>(A)) return SK->GetBounds();
		if (const UStaticMesh* SM = Cast<UStaticMesh>(A)) return SM->GetBounds();
		return FBoxSphereBounds(FVector::ZeroVector, FVector(100), 100);
	}
	bool IsGreen(const FHRTrackTheme& Th) { return Th.Ground == TEXT("grass") || Th.Ground == TEXT("moss") || Th.Ground == TEXT("river"); }

	FLinearColor Haze(const FLinearColor& C, const FLinearColor& Fog, float T) { return FMath::Lerp(C, Fog, T); }
}

AHRTrackActor::AHRTrackActor()
{
	PrimaryActorTick.bCanEverTick = false;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;
	Mesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("TrackMesh"));
	Mesh->SetupAttachment(Root);
	Mesh->bUseAsyncCooking = true;
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Mesh->SetCastShadow(true);
}

void AHRTrackActor::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	Rebuild();
}

void AHRTrackActor::BeginPlay()
{
	Super::BeginPlay();
	// The sim works in world space, so the generated meshes must sit at the origin.
	if (!GetActorTransform().Equals(FTransform::Identity)) SetActorTransform(FTransform::Identity);
	// A level saved from the editor already contains the generated meshes; only rebuild if it doesn't (or the index changed).
	if (!LoadData()) return;
	if (Mesh->GetNumSections() == 0 || (BuiltIndex >= 0 && BuiltIndex != TrackIndex)) Rebuild();
	BuildEnvironment();
}

bool AHRTrackActor::LoadData()
{
	FHRGameDataBundle Data; FString Err;
	if (!Data.LoadFromFile(FHRGameDataBundle::DefaultPath(), Err) || !Data.Tracks.IsValidIndex(TrackIndex))
	{
		UE_LOG(LogTemp, Warning, TEXT("HRTrackActor: cannot load track %d: %s"), TrackIndex, *Err);
		return false;
	}
	TrackDef = Data.Tracks[TrackIndex];
	TrackPath.Build(TrackDef);
	return true;
}

void AHRTrackActor::Rebuild()
{
	if (!LoadData()) return;
	// remove everything a previous build generated (scenery ISMs, lamp lights)
	TArray<UActorComponent*> Old;
	GetComponents(Old);
	// Everything except the two default subobjects was generated by a previous build. (After a save/load Unreal may no
	// longer mark them as construction-script components, so don't rely on CreationMethod.)
	for (UActorComponent* C : Old)
		if (C && C != Mesh && C != Root && !C->IsDefaultSubobject()) { RemoveInstanceComponent(C); C->DestroyComponent(); }
	SceneryISMs.Reset();
	BuildRoad();
	if (bBuildScenery) BuildScenery();
	BuiltIndex = TrackIndex;
}

UMaterialInstanceDynamic* AHRTrackActor::MakeMat(UMaterialInterface* Base, const FLinearColor& Color, float Roughness, float Metallic, float Emissive)
{
	if (!Base) Base = SurfaceMaterial;
	if (!Base) Base = LoadObject<UMaterialInterface>(nullptr, SurfaceMatPath);
	if (!Base) Base = LoadObject<UMaterialInterface>(nullptr, FallbackMatPath);
	UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(Base, this);
	MID->SetVectorParameterValue(TEXT("Color"), Color);
	MID->SetScalarParameterValue(TEXT("Roughness"), Roughness);
	MID->SetScalarParameterValue(TEXT("Metallic"), Metallic);
	MID->SetScalarParameterValue(TEXT("Emissive"), Emissive);
	return MID;
}

UInstancedStaticMeshComponent* AHRTrackActor::MakeISM(const TCHAR* Name, const TCHAR* MeshPath, UMaterialInterface* Mat, bool bShadows)
{
	UInstancedStaticMeshComponent* C = NewObject<UInstancedStaticMeshComponent>(this, MakeUniqueObjectName(this, UInstancedStaticMeshComponent::StaticClass(), FName(Name)));
	C->CreationMethod = EComponentCreationMethod::UserConstructionScript; // cleaned up automatically when the actor is reconstructed
	C->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, MeshPath));
	C->SetMaterial(0, Mat);
	C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	C->SetCastShadow(bShadows);
	C->SetupAttachment(Root);
	C->RegisterComponent();
	AddInstanceComponent(C);
	return C;
}

// Road ribbon + curbs + shoulders + walls + start line, all generated from the centerline.
void AHRTrackActor::BuildRoad()
{
	Mesh->ClearAllMeshSections();
	const FHRTrackPath& T = TrackPath; const int32 N = T.Num();
	const FHRTrackTheme& Th = TrackDef.Theme;
	const float HW = T.HalfWidth, CurbW = 1.6f, WD = T.WallDist, WallH = 1.1f;

	struct FStrip { TArray<FVector> V; TArray<int32> I; TArray<FVector> Nrm; TArray<FVector2D> UV; TArray<FLinearColor> C; TArray<FProcMeshTangent> Tan; };
	auto AddRibbon = [&](FStrip& S, float LatA, float LatB, float ZA, float ZB, int32 From, int32 To, float VScale)
	{
		const int32 Base = S.V.Num(); float Dist = 0;
		for (int32 i = From; i <= To; ++i)
		{
			const int32 k = T.Wrap(i);
			const FVector2D A = T.PointAt(k, LatA), B = T.PointAt(k, LatB);
			S.V.Add(FVector(A.X * M, A.Y * M, ZA * M)); S.V.Add(FVector(B.X * M, B.Y * M, ZB * M));
			const FVector Up = (ZA == ZB) ? FVector::UpVector : FVector(-T.Right(k) * FMath::Sign(LatA), 0).GetSafeNormal();
			S.Nrm.Add(Up); S.Nrm.Add(Up);
			// UVs in world meters / tile size, so scanned textures keep their real-world scale
			if (ZA == ZB) { S.UV.Add(FVector2D(LatA * VScale, Dist * VScale)); S.UV.Add(FVector2D(LatB * VScale, Dist * VScale)); }
			else { S.UV.Add(FVector2D(ZA * VScale, Dist * VScale)); S.UV.Add(FVector2D(ZB * VScale, Dist * VScale)); }
			S.C.Add(FLinearColor::White); S.C.Add(FLinearColor::White);
			const FVector Tg = (ZA == ZB) ? FVector(T.Right(k), 0) : FVector(0, 0, ZB > ZA ? 1 : -1); // tangent = +U direction
			S.Tan.Add(FProcMeshTangent(Tg, false)); S.Tan.Add(FProcMeshTangent(Tg, false));
			Dist += T.Step;
		}
		for (int32 i = 0; i < To - From; ++i)
		{
			const int32 a = Base + i * 2; // a = A_i, a+1 = B_i, a+2 = A_i+1, a+3 = B_i+1
			S.I.Append({ a, a + 1, a + 2, a + 1, a + 3, a + 2 }); // Unreal front faces: this order faces +Z for LatA < LatB
		}
	};

	FStrip Road, CurbA, CurbB, Shoulder, Walls, Line;
	AddRibbon(Road, -HW, HW, 0.02f, 0.02f, 0, N, 1.f / 4.f);
	// curbs alternate colour every 4 samples (~8 m), on both sides
	for (int32 i = 0; i < N; i += 4)
	{
		FStrip& S = ((i / 4) % 2) ? CurbB : CurbA;
		AddRibbon(S, HW, HW + CurbW, 0.04f, 0.04f, i, FMath::Min(i + 4, N), 0.5f);
		AddRibbon(S, -HW - CurbW, -HW, 0.04f, 0.04f, i, FMath::Min(i + 4, N), 0.5f);
	}
	AddRibbon(Shoulder, HW + CurbW, WD, 0.015f, 0.015f, 0, N, 1.f / 3.f);
	AddRibbon(Shoulder, -WD, -HW - CurbW, 0.015f, 0.015f, 0, N, 1.f / 3.f);
	// walls: vertical ribbons (LatA == LatB, Z differs)
	AddRibbon(Walls, WD, WD, 0.f, WallH, 0, N, 0.5f);
	AddRibbon(Walls, -WD, -WD, WallH, 0.f, 0, N, 0.5f);
	// start/finish line across the road at sample 0
	AddRibbon(Line, -HW, HW, 0.03f, 0.03f, 0, 1, 0.5f);

	auto Commit = [&](int32 Section, FStrip& S, UMaterialInterface* Mat)
	{
		Mesh->CreateMeshSection_LinearColor(Section, S.V, S.I, S.Nrm, S.UV, S.C, S.Tan, false);
		Mesh->SetMaterial(Section, Mat);
	};
	const float RoadRough = Th.bWet ? 0.25f : 0.85f;
	// Physically based albedo: real asphalt reflects ~8-15% of light, grass ~15-25%. The browser palette was tuned for
	// a stylised renderer, so clamp it into realistic ranges or Lumen renders the road pitch black and grass neon.
	auto Albedo = [](FLinearColor C, float MinL, float MaxL, float Sat)
	{
		const float L = C.GetLuminance(); const FLinearColor Grey(L, L, L);
		C = FMath::Lerp(Grey, C, Sat);
		const float Target = FMath::Clamp(L, MinL, MaxL);
		return L > 1e-4f ? C * (Target / L) : FLinearColor(Target, Target, Target);
	};
	const FLinearColor RoadC = Albedo(Th.Road, 0.09f, 0.16f, 0.6f), GroundC = Albedo(Th.GroundColor, 0.08f, 0.2f, 0.75f);
	// big ground quad (replaces the 1 m engine plane, which stretched textures over kilometres)
	FStrip GroundQ;
	{
		const FVector2D Ctr = T.Bounds.GetCenter(); const float Half = (FMath::Max(T.Bounds.GetSize().X, T.Bounds.GetSize().Y) + 6000.f) * 0.5f, Tile = 4.f;
		const FVector2D Cn[4] = { Ctr + FVector2D(-Half, -Half), Ctr + FVector2D(Half, -Half), Ctr + FVector2D(-Half, Half), Ctr + FVector2D(Half, Half) };
		for (const FVector2D& Q : Cn) { GroundQ.V.Add(FVector(Q.X * M, Q.Y * M, -2.f)); GroundQ.Nrm.Add(FVector::UpVector); GroundQ.UV.Add(FVector2D(Q.Y / Tile, Q.X / Tile)); GroundQ.C.Add(FLinearColor::White); GroundQ.Tan.Add(FProcMeshTangent(FVector(0, 1, 0), false)); }
		GroundQ.I.Append({ 0, 2, 1, 2, 3, 1 }); // same front-face order as the ribbons (faces +Z)
	}
	UMaterialInterface* FabRoad = RoadMaterial ? RoadMaterial.Get() : LoadObject<UMaterialInterface>(nullptr, FabRoadPath);
	UMaterialInterface* FabGround = GroundMaterial ? GroundMaterial.Get() : (IsGreen(Th) ? LoadObject<UMaterialInterface>(nullptr, FabGrassPath) : nullptr);
	UMaterialInterface* GroundMat = MakeMat(FabGround, GroundC, 0.95f);
	Commit(0, Road, MakeMat(FabRoad, RoadC, RoadRough, Th.bWet ? 0.1f : 0.f));
	Commit(1, CurbA, MakeMat(nullptr, Th.CurbA, 0.6f));
	Commit(2, CurbB, MakeMat(nullptr, Th.CurbB, 0.6f));
	Commit(3, Shoulder, GroundMat);
	Commit(4, Walls, MakeMat(nullptr, Th.Wall, 0.5f, Th.WallType == TEXT("rail") ? 0.8f : 0.f));
	Commit(5, Line, MakeMat(nullptr, FLinearColor(0.9f, 0.9f, 0.9f), 0.5f));
	Commit(6, GroundQ, GroundMat);
}

// Placeholder scenery from engine basic shapes so every track looks like a place. Swap for Fab/Megascans assets later (see README).
void AHRTrackActor::BuildScenery()
{
	const FHRTrackPath& T = TrackPath; const FHRTrackTheme& Th = TrackDef.Theme;
	FRandomStream R(1234 + TrackIndex * 77);
	const FVector2D Ctr = T.Bounds.GetCenter(); const float Ext = FMath::Max(T.Bounds.GetSize().X, T.Bounds.GetSize().Y);
	const bool bCity = Th.Ground == TEXT("city"), bSnow = Th.Ground == TEXT("snow"), bSand = Th.Ground == TEXT("sand");


	auto FarFromRoad = [&](const FVector2D& P, float Min) { const int32 I = T.NearestGlobal(P); return FVector2D::Distance(T.P[I], P) > Min; };

	// Photo-scanned trees beside the track (set chosen per track). Returns how many were placed.
	auto PlaceRealTrees = [&](int32 MaxCount, float MinLat, float MaxLat) -> int32
	{
		struct FLoaded { UObject* Asset; float MinH, MaxH; };
		TArray<FLoaded> RealTrees;
		for (const FTreeSet* Set : TreesFor(TrackDef.Id))
			for (const TCHAR* TP : Set->Paths) if (UObject* Obj = LoadObject<UObject>(nullptr, TP)) RealTrees.Add({ Obj, Set->MinH, Set->MaxH });
		int32 Placed = 0;
		for (int32 n = 0; n < MaxCount * 3 && RealTrees.Num() && Placed < MaxCount; ++n)
		{
			const int32 i = R.RandRange(0, T.Num() - 1); const float Side = R.FRand() < 0.5f ? -1.f : 1.f;
			const FVector2D P = T.PointAt(i, Side * FMath::Lerp(MinLat, MaxLat, R.FRand()));
			if (!FarFromRoad(P, MinLat - 1.f)) continue;
			const FLoaded& L = RealTrees[R.RandRange(0, RealTrees.Num() - 1)];
			const FBoxSphereBounds B = AssetBounds(L.Asset);
			const float Hm = FMath::Lerp(L.MinH, L.MaxH, R.FRand()), Sc = FMath::Clamp(Hm * M / FMath::Max(1.f, (float)B.BoxExtent.Z * 2.f), 0.05f, 50.f);
			const FTransform Xf(FRotator(0, R.FRand() * 360.f, 0), FVector(P.X * M, P.Y * M, -(B.Origin.Z - B.BoxExtent.Z) * Sc), FVector(Sc));
			UPrimitiveComponent* C = nullptr;
			if (USkeletalMesh* SK = Cast<USkeletalMesh>(L.Asset))
			{
				USkeletalMeshComponent* S = NewObject<USkeletalMeshComponent>(this);
				S->SetSkeletalMeshAsset(SK); S->SetComponentTickEnabled(false); S->bEnableUpdateRateOptimizations = true;
				S->bRenderStatic = true; S->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::OnlyTickPoseWhenRendered; C = S; // no per-frame skinning: big CPU/GPU memory saving
			}
			else if (UStaticMesh* SM = Cast<UStaticMesh>(L.Asset)) { UStaticMeshComponent* S = NewObject<UStaticMeshComponent>(this); S->SetStaticMesh(SM); C = S; }
			if (!C) continue;
			C->LDMaxDrawDistance = 60000.f; C->SetCachedMaxDrawDistance(60000.f); // 600 m
			C->CreationMethod = EComponentCreationMethod::UserConstructionScript;
			C->SetCollisionEnabled(ECollisionEnabled::NoCollision); C->SetupAttachment(Root); C->SetRelativeTransform(Xf);
			C->RegisterComponent(); AddInstanceComponent(C); ++Placed;
		}
		return Placed;
	};

	if (bCity)
	{
		UInstancedStaticMeshComponent* Bld = MakeISM(TEXT("Buildings"), TEXT("/Engine/BasicShapes/Cube.Cube"), MakeMat(nullptr, Th.bNight ? FLinearColor(0.03f, 0.03f, 0.05f) : FLinearColor(0.35f, 0.36f, 0.4f), 0.4f, 0.3f));
		UInstancedStaticMeshComponent* Win = MakeISM(TEXT("Windows"), TEXT("/Engine/BasicShapes/Cube.Cube"), MakeMat(nullptr, FLinearColor(1.f, 0.75f, 0.45f), 0.3f, 0.f, Th.bNight ? 6.f : 0.6f), false);
		for (int32 i = 0; i < T.Num(); i += 9)
			for (float Side : { -1.f, 1.f })
			{
				const float Lat = Side * (T.WallDist + 14.f + R.FRand() * 25.f);
				const FVector2D P = T.PointAt(i, Lat); if (!FarFromRoad(P, T.WallDist + 10.f)) continue;
				const float W = 12.f + R.FRand() * 14.f, H = 20.f + R.FRand() * (Th.bNight ? 90.f : 60.f);
				const FRotator Rot(0, FMath::RadiansToDegrees(T.Heading(i)), 0);
				Bld->AddInstance(FTransform(Rot, FVector(P.X * M, P.Y * M, H * M * 0.5f), FVector(W, W, H)));
				for (int32 f = 1; f < (int32)(H / 4.f); f += 2)
					Win->AddInstance(FTransform(Rot, FVector(P.X * M, P.Y * M, f * 4.f * M), FVector(W * 1.01f, W * 0.8f, 0.9f)));
			}
		SceneryISMs.Append({ Bld, Win });
		PlaceRealTrees(50, T.WallDist + 4.f, T.WallDist + 11.f); // street trees between the wall and the buildings
	}
	else
	{
		const FLinearColor Leaf = bSnow ? FLinearColor(0.08f, 0.16f, 0.1f) : bSand ? FLinearColor(0.12f, 0.35f, 0.08f) : FLinearColor(0.06f, 0.22f, 0.05f);
		UInstancedStaticMeshComponent* Trunk = MakeISM(TEXT("Trunks"), TEXT("/Engine/BasicShapes/Cylinder.Cylinder"), MakeMat(nullptr, FLinearColor(0.12f, 0.07f, 0.04f), 0.9f));
		UInstancedStaticMeshComponent* Crown = MakeISM(bSand ? TEXT("Palms") : TEXT("Crowns"), bSand ? TEXT("/Engine/BasicShapes/Sphere.Sphere") : TEXT("/Engine/BasicShapes/Cone.Cone"), MakeMat(nullptr, Leaf, 0.85f));
		// real trees in a wide band; the simple cone/sphere trees are only used when no tree assets are installed
		const bool bReal = PlaceRealTrees(170, T.WallDist + 6.f, T.WallDist + 110.f) > 0;
		const float NearBand = 0.f;
		for (int32 n = 0; n < (bReal ? 0 : 900); ++n)
		{
			const int32 i = R.RandRange(0, T.Num() - 1); const float Side = R.FRand() < 0.5f ? -1.f : 1.f;
			const FVector2D P = T.PointAt(i, Side * (T.WallDist + 4.f + NearBand + R.FRand() * 160.f));
			if (!FarFromRoad(P, T.WallDist + 3.f)) continue;
			const float S = 0.7f + R.FRand() * 0.9f, H = (bSand ? 9.f : 6.f) * S;
			Trunk->AddInstance(FTransform(FRotator(0, R.FRand() * 360.f, 0), FVector(P.X * M, P.Y * M, H * M * 0.5f), FVector(0.5f * S, 0.5f * S, H)));
			Crown->AddInstance(FTransform(FRotator::ZeroRotator, FVector(P.X * M, P.Y * M, (H + (bSand ? 0.5f : 3.f) * S) * M), bSand ? FVector(3.5f * S, 3.5f * S, 1.2f * S) : FVector(4.f * S, 4.f * S, 8.f * S)));
		}
		SceneryISMs.Append({ Trunk, Crown });
	}

	// distant mountain ring: photo-scanned cliffs when available (cones as fallback)
	if (UStaticMesh* Cliff = LoadObject<UStaticMesh>(nullptr, FabCliffPath))
	{
		const FBoxSphereBounds CB = Cliff->GetBounds();
		UInstancedStaticMeshComponent* Ring = MakeISM(TEXT("CliffRing"), FabCliffPath, nullptr, false);
		Ring->SetMaterial(0, nullptr); // keep the cliff's own Megascans material
		auto PlaceCliff = [&](UInstancedStaticMeshComponent* ISM, const FVector2D& P, float Wm, float Hm, float Yaw, float BaseZm)
		{
			const FVector S(Wm * M / FMath::Max(1.f, (float)CB.BoxExtent.X * 2.f), Wm * M / FMath::Max(1.f, (float)CB.BoxExtent.Y * 2.f), Hm * M / FMath::Max(1.f, (float)CB.BoxExtent.Z * 2.f));
			ISM->AddInstance(FTransform(FRotator(0, Yaw, 0), FVector(P.X * M, P.Y * M, BaseZm * M - (CB.Origin.Z - CB.BoxExtent.Z) * S.Z), S));
		};
		for (int32 k = 0; k < 64; ++k)
		{
			const float A = k / 64.f * 2.f * PI + R.FRand() * 0.08f, D = Ext * 0.5f + 900.f + R.FRand() * 700.f;
			PlaceCliff(Ring, Ctr + FVector2D(FMath::Cos(A), FMath::Sin(A)) * D, 220.f + R.FRand() * 300.f, 90.f + R.FRand() * (bSnow ? 320.f : 220.f), FMath::RadiansToDegrees(A) + 90.f + R.FRand() * 30.f, -20.f);
		}
		SceneryISMs.Add(Ring);
		if (IsRocky(TrackDef.Id))
		{
			UInstancedStaticMeshComponent* Near = MakeISM(TEXT("CliffNear"), FabCliffPath, nullptr, true);
			Near->SetMaterial(0, nullptr);
			for (int32 k = 0; k < 40; ++k)
			{
				const int32 i = R.RandRange(0, T.Num() - 1); const float Side = R.FRand() < 0.5f ? -1.f : 1.f;
				const FVector2D P = T.PointAt(i, Side * (T.WallDist + 25.f + R.FRand() * 60.f));
				if (!FarFromRoad(P, T.WallDist + 18.f)) continue;
				PlaceCliff(Near, P, 25.f + R.FRand() * 35.f, 18.f + R.FRand() * 40.f, FMath::RadiansToDegrees(T.Heading(i)) + (Side > 0 ? 0.f : 180.f), -3.f);
			}
			SceneryISMs.Add(Near);
		}
	}
	else
	{
		UInstancedStaticMeshComponent* Mtn = MakeISM(TEXT("Mountains"), TEXT("/Engine/BasicShapes/Cone.Cone"), MakeMat(nullptr, Haze(bSnow ? FLinearColor(0.7f, 0.72f, 0.78f) : FLinearColor(0.1f, 0.16f, 0.12f), Th.Fog, 0.45f), 0.95f), false);
		for (int32 k = 0; k < 48; ++k)
		{
			const float A = k / 48.f * 2.f * PI + R.FRand() * 0.1f, D = Ext * 0.5f + 900.f + R.FRand() * 700.f;
			const float W = 250.f + R.FRand() * 350.f, H = 120.f + R.FRand() * 260.f;
			Mtn->AddInstance(FTransform(FRotator(0, R.FRand() * 360.f, 0), FVector((Ctr.X + FMath::Cos(A) * D) * M, (Ctr.Y + FMath::Sin(A) * D) * M, H * M * 0.5f - 500.f), FVector(W, W, H)));
		}
		SceneryISMs.Add(Mtn);
	}

	// street lamps (lit on night tracks)
	UInstancedStaticMeshComponent* Pole = MakeISM(TEXT("LampPoles"), TEXT("/Engine/BasicShapes/Cylinder.Cylinder"), MakeMat(nullptr, FLinearColor(0.2f, 0.2f, 0.22f), 0.4f, 0.8f));
	UInstancedStaticMeshComponent* Bulb = MakeISM(TEXT("LampBulbs"), TEXT("/Engine/BasicShapes/Sphere.Sphere"), MakeMat(nullptr, FLinearColor(1.f, 0.8f, 0.55f), 0.3f, 0.f, Th.bNight ? 40.f : 0.f), false);
	int32 Lights = 0;
	for (int32 i = 0; i < T.Num(); i += 22)
	{
		const float Side = ((i / 22) % 2) ? 1.f : -1.f; const FVector2D P = T.PointAt(i, Side * (T.HalfWidth + 6.f));
		Pole->AddInstance(FTransform(FRotator::ZeroRotator, FVector(P.X * M, P.Y * M, 400.f), FVector(0.18f, 0.18f, 8.f)));
		Bulb->AddInstance(FTransform(FRotator::ZeroRotator, FVector(P.X * M, P.Y * M, 820.f), FVector(0.5f)));
		if (Th.bNight && Lights < 72)
		{
			UPointLightComponent* L = NewObject<UPointLightComponent>(this);
			L->CreationMethod = EComponentCreationMethod::UserConstructionScript;
			L->SetupAttachment(Root); L->SetRelativeLocation(FVector(P.X * M, P.Y * M, 780.f));
			L->SetIntensityUnits(ELightUnits::Candelas); L->SetIntensity(900.f); L->SetAttenuationRadius(3200.f);
			L->SetLightColor(FLinearColor(1.f, 0.78f, 0.52f)); L->SetCastShadows(false);
			L->RegisterComponent(); AddInstanceComponent(L); ++Lights;
		}
	}
	SceneryISMs.Append({ Pole, Bulb });
}

void AHRTrackActor::BuildEnvironment()
{
	UWorld* W = GetWorld(); if (!W) return;
	const FHRTrackTheme& Th = TrackDef.Theme;
	auto Find = [&](UClass* C) -> AActor* { for (TActorIterator<AActor> It(W, C); It; ++It) return *It; return nullptr; };
	auto Spawn = [&](UClass* C) -> AActor* { FActorSpawnParameters P; P.Owner = this; AActor* A = W->SpawnActor<AActor>(C, FTransform::Identity, P); if (A) A->Tags.AddUnique(EnvTag); return A; };
	auto Get = [&](UClass* C) { AActor* A = Find(C); return A ? A : Spawn(C); };

	// Sun (or moon at night). Web azimuth is mirrored because the layouts were converted to Unreal's left-handed axes.
	if (ADirectionalLight* Sun = Cast<ADirectionalLight>(Get(ADirectionalLight::StaticClass())))
	{
		const float Elev = Th.bNight ? 0.55f : FMath::Max(0.05f, Th.SunElevation);
		Sun->SetActorRotation(FRotator(-FMath::RadiansToDegrees(Elev), -FMath::RadiansToDegrees(Th.SunAzimuth), 0));
		if (UDirectionalLightComponent* L = Cast<UDirectionalLightComponent>(Sun->GetLightComponent()))
		{
			L->SetMobility(EComponentMobility::Movable);
			L->SetAtmosphereSunLight(true);
			L->SetIntensity(Th.bNight ? 0.35f : 10.f * Th.SunIntensity / 2.5f);
			L->SetLightColor(Th.bNight ? FLinearColor(0.55f, 0.65f, 1.f) : Th.SunColor);
			L->SetCastShadows(true);
		}
	}
	Get(ASkyAtmosphere::StaticClass());
	Get(AVolumetricCloud::StaticClass());
	if (ASkyLight* Sky = Cast<ASkyLight>(Get(ASkyLight::StaticClass())))
		if (USkyLightComponent* S = Sky->GetLightComponent())
		{
			S->SetMobility(EComponentMobility::Movable);
			S->bRealTimeCapture = true;
			S->SetIntensity(Th.bNight ? 0.4f : 1.f);
			S->SetLowerHemisphereColor(Th.GroundColor * 0.3f);
			S->RecaptureSky();
		}
	if (AExponentialHeightFog* Fog = Cast<AExponentialHeightFog>(Get(AExponentialHeightFog::StaticClass())))
		if (UExponentialHeightFogComponent* F = Fog->GetComponent())
		{
			// Light haze only: the Sky Atmosphere already provides physically based aerial perspective.
			F->SetFogDensity(FMath::Clamp(Th.FogDensity * 3.f, 0.002f, 0.012f) * (Th.bNight ? 0.6f : 1.f));
			F->SetFogHeightFalloff(0.2f);
			F->SetStartDistance(4000.f);
			F->SetFogMaxOpacity(0.75f);
			F->SetFogInscatteringColor(Th.Fog * (Th.bNight ? 0.03f : 0.12f));
			F->SetVolumetricFog(true);
			F->SetVolumetricFogScatteringDistribution(0.6f);
		}
	if (APostProcessVolume* PP = Cast<APostProcessVolume>(Get(APostProcessVolume::StaticClass())))
	{
		PP->bUnbound = true;
		FPostProcessSettings& S = PP->Settings;
		S.bOverride_AutoExposureBias = true; S.AutoExposureBias = (Th.Exposure - 1.f) * 1.5f + (Th.bNight ? 0.5f : 0.f);
		S.bOverride_BloomIntensity = true; S.BloomIntensity = Th.bNight ? 0.8f : 0.35f;
		S.bOverride_VignetteIntensity = true; S.VignetteIntensity = 0.35f;
		S.bOverride_LensFlareIntensity = true; S.LensFlareIntensity = 0.1f;
		S.bOverride_MotionBlurAmount = true; S.MotionBlurAmount = 0.35f;
		S.bOverride_DynamicGlobalIlluminationMethod = true; S.DynamicGlobalIlluminationMethod = EDynamicGlobalIlluminationMethod::Lumen;
		S.bOverride_ReflectionMethod = true; S.ReflectionMethod = EReflectionMethod::Lumen;
		S.bOverride_LumenFinalGatherQuality = true; S.LumenFinalGatherQuality = 2.f;
		S.bOverride_LumenReflectionQuality = true; S.LumenReflectionQuality = 2.f;
		S.bOverride_ColorSaturation = true; S.ColorSaturation = FVector4(1.08f, 1.08f, 1.08f, 1.f);
	}
}

void AHRTrackActor::SyncItems(const FHRRaceSim& Sim, float Time)
{
	if (!BoxISM)
	{
		BoxISM = MakeISM(TEXT("ItemBoxes"), TEXT("/Engine/BasicShapes/Cube.Cube"), MakeMat(nullptr, FLinearColor(1.f, 0.75f, 0.15f), 0.2f, 0.f, 3.f), true);
		BoxISM->CreationMethod = EComponentCreationMethod::Instance;
		auto Item = [&](EHRItem I, const TCHAR* MeshPath, FLinearColor C, float Em)
		{
			UInstancedStaticMeshComponent* X = MakeISM(*FString::Printf(TEXT("Item_%s"), HRItemId(I)), MeshPath, MakeMat(nullptr, C, 0.3f, 0.f, Em), true);
			X->CreationMethod = EComponentCreationMethod::Instance; ItemISMs.Add((uint8)I, X);
		};
		Item(EHRItem::Boba, TEXT("/Engine/BasicShapes/Sphere.Sphere"), FLinearColor(0.06f, 0.02f, 0.01f), 0.f);
		Item(EHRItem::Pachinko, TEXT("/Engine/BasicShapes/Sphere.Sphere"), FLinearColor(0.9f, 0.9f, 0.95f), 0.f);
		Item(EHRItem::Wasabi, TEXT("/Engine/BasicShapes/Cone.Cone"), FLinearColor(0.3f, 0.8f, 0.15f), 1.f);
		Item(EHRItem::Firework, TEXT("/Engine/BasicShapes/Sphere.Sphere"), FLinearColor(1.f, 0.2f, 0.1f), 20.f);
		Item(EHRItem::Dragon, TEXT("/Engine/BasicShapes/Sphere.Sphere"), FLinearColor(0.9f, 0.1f, 0.1f), 2.f);
		Item(EHRItem::Mochi, TEXT("/Engine/BasicShapes/Sphere.Sphere"), FLinearColor(1.f, 0.95f, 0.95f), 0.f);
		Item(EHRItem::Tofu, TEXT("/Engine/BasicShapes/Sphere.Sphere"), FLinearColor(0.5f, 0.85f, 0.3f), 0.5f);
	}
	// Gather this frame's transforms, then update each ISM in one batch (no per-instance render-state rebuilds).
	auto Apply = [](UInstancedStaticMeshComponent* X, const TArray<FTransform>& Xf)
	{
		if (X->GetInstanceCount() == Xf.Num()) { if (Xf.Num()) X->BatchUpdateInstancesTransforms(0, Xf, true, true, false); }
		else { X->ClearInstances(); if (Xf.Num()) X->AddInstances(Xf, false, true, false); }
	};
	TArray<FTransform>& Boxes = ScratchXf.FindOrAdd((uint8)255); Boxes.Reset();
	for (const FHRItemBox& B : Sim.Boxes)
		if (B.Respawn <= 0)
			Boxes.Emplace(FRotator(Time * 40.f, Time * 90.f, 0), FVector(B.Pos.X * M, B.Pos.Y * M, 150.f), FVector(1.6f));
	Apply(BoxISM, Boxes);
	for (auto& KV : ItemISMs) ScratchXf.FindOrAdd(KV.Key).Reset();
	for (const FHRProjectile& P : Sim.Projectiles)
		if (TArray<FTransform>* A = ItemISMs.Contains((uint8)P.Type) ? ScratchXf.Find((uint8)P.Type) : nullptr)
		{
			const float S = P.Type == EHRItem::Boba ? 2.2f : P.Type == EHRItem::Dragon ? 4.f : 1.2f;
			const float Z = P.Type == EHRItem::Firework ? 900.f * FMath::Clamp(P.Life / 2.4f, 0.f, 1.f) + 100.f : S * 50.f;
			A->Emplace(FRotator(0, FMath::RadiansToDegrees(FMath::Atan2(P.Vel.Y, P.Vel.X)), 0), FVector(P.Pos.X * M, P.Pos.Y * M, Z), FVector(S));
		}
	for (const FHRTrap& Tr : Sim.Traps)
		if (TArray<FTransform>* A = ItemISMs.Contains((uint8)Tr.Type) ? ScratchXf.Find((uint8)Tr.Type) : nullptr)
			A->Emplace(FRotator::ZeroRotator, FVector(Tr.Pos.X * M, Tr.Pos.Y * M, 60.f), FVector(Tr.Radius * 1.4f, Tr.Radius * 1.4f, Tr.Type == EHRItem::Tofu ? Tr.Radius : 1.2f));
	for (auto& KV : ItemISMs) Apply(KV.Value, ScratchXf[KV.Key]);
}
