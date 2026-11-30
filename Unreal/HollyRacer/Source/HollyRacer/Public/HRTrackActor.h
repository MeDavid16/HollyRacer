// Holly Wu Race Game - builds one track (road, curbs, walls, terrain, scenery) from data and sets up the sky/light/fog.
// Works in the editor too: set TrackIndex in the Details panel and the track rebuilds (OnConstruction).
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HRData.h"
#include "HRSim.h"
#include "HRTrackActor.generated.h"

class UProceduralMeshComponent;
class UInstancedStaticMeshComponent;
class UMaterialInterface;
class UMaterialInstanceDynamic;

UCLASS()
class HOLLYRACER_API AHRTrackActor : public AActor
{
	GENERATED_BODY()
public:
	AHRTrackActor();

	/** 0..24, see Content/Data/HollyRacer.json (0 = Sakura Shrine Circuit). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "HollyRacer", meta = (ClampMin = 0, ClampMax = 24))
	int32 TrackIndex = 0;

	/** Optional: replace the generated surfaces with your own materials (e.g. Megascans asphalt). Must expose a "Color" vector parameter to be tinted. */
	UPROPERTY(EditAnywhere, Category = "HollyRacer|Materials") TObjectPtr<UMaterialInterface> RoadMaterial;
	UPROPERTY(EditAnywhere, Category = "HollyRacer|Materials") TObjectPtr<UMaterialInterface> GroundMaterial;
	UPROPERTY(EditAnywhere, Category = "HollyRacer|Materials") TObjectPtr<UMaterialInterface> SurfaceMaterial;

	UPROPERTY(EditAnywhere, Category = "HollyRacer") bool bBuildScenery = true;

	/** Spawns sun, sky atmosphere, volumetric clouds, sky light, height fog and post process tuned to this track's theme. Safe to call again. */
	UFUNCTION(CallInEditor, BlueprintCallable, Category = "HollyRacer") void BuildEnvironment();
	UFUNCTION(CallInEditor, BlueprintCallable, Category = "HollyRacer") void Rebuild();

	/** Called every frame by the game mode to show item boxes, projectiles and traps. */
	void SyncItems(const FHRRaceSim& Sim, float Time);

	const FHRTrackDef& Def() const { return TrackDef; }
	const FHRTrackPath& Path() const { return TrackPath; }

	virtual void OnConstruction(const FTransform& Transform) override;
	virtual void BeginPlay() override;

private:
	bool LoadData();
	void BuildRoad();
	void BuildScenery();
	UMaterialInstanceDynamic* MakeMat(UMaterialInterface* Base, const FLinearColor& Color, float Roughness = 0.8f, float Metallic = 0.f, float Emissive = 0.f);
	UInstancedStaticMeshComponent* MakeISM(const TCHAR* Name, const TCHAR* MeshPath, UMaterialInterface* Mat, bool bShadows = true);

	UPROPERTY(VisibleAnywhere) TObjectPtr<USceneComponent> Root;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UProceduralMeshComponent> Mesh;
	UPROPERTY(Transient) TArray<TObjectPtr<UInstancedStaticMeshComponent>> SceneryISMs;
	UPROPERTY(Transient) TObjectPtr<UInstancedStaticMeshComponent> BoxISM;
	UPROPERTY(Transient) TMap<uint8, TObjectPtr<UInstancedStaticMeshComponent>> ItemISMs;
	TMap<uint8, TArray<FTransform>> ScratchXf; // reused each frame, avoids allocations

	FHRTrackDef TrackDef;
	FHRTrackPath TrackPath;
	int32 BuiltIndex = -1;
};
