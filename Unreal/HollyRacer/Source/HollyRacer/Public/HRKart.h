// Holly Wu Race Game - visible kart + driver. Movement comes from FHRRaceSim; this actor only mirrors it.
// Karts and drivers are generated procedurally (HRKartArt.cpp), so the project needs no character assets.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "InputActionValue.h"
#include "HRSim.h"
#include "HRKart.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class UInputAction;
class UInputMappingContext;
class USpotLightComponent;
class UProceduralMeshComponent;
class UMaterialInterface;

UCLASS()
class HOLLYRACER_API AHRKart : public APawn
{
	GENERATED_BODY()
public:
	AHRKart();

	void SetupLook(const FHRRacerDef& Racer, const FHRKartDef* Kart, bool bNight, bool bPlayer);
	void SyncFromSim(const FHRKart& K, float Dt, float Time);

	/** Latest input sampled from Enhanced Input (read by the game mode each frame). */
	FHRInput ConsumeInput();
	bool bLookBack = false;
	float ShowcaseYaw = -1.f; // >= 0: menu showcase camera orbiting the kart


	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void PawnClientRestart() override;

protected:
	UPROPERTY(VisibleAnywhere) TObjectPtr<USceneComponent> Root;
	UPROPERTY(VisibleAnywhere) TObjectPtr<USceneComponent> Body;        // spins/tilts; root keeps the travel heading
	UPROPERTY(VisibleAnywhere) TObjectPtr<UProceduralMeshComponent> KartMesh;   // food body + chassis (built per kart in SetupLook)
	UPROPERTY(VisibleAnywhere) TObjectPtr<UProceduralMeshComponent> DriverMesh; // animal driver body
	UPROPERTY(VisibleAnywhere) TObjectPtr<UProceduralMeshComponent> HeadMesh;   // head turns with steering
	UPROPERTY(VisibleAnywhere) TArray<TObjectPtr<UProceduralMeshComponent>> Wheels;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> BoostFlame;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> Shield;
	UPROPERTY(VisibleAnywhere) TObjectPtr<USpotLightComponent> HeadLight;
	UPROPERTY(VisibleAnywhere) TObjectPtr<USpringArmComponent> Arm;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Camera;

	UPROPERTY(Transient) TObjectPtr<UInputMappingContext> Mapping;
	UPROPERTY(Transient) TObjectPtr<UInputAction> AThrottle;
	UPROPERTY(Transient) TObjectPtr<UInputAction> ABrake;
	UPROPERTY(Transient) TObjectPtr<UInputAction> ASteer;
	UPROPERTY(Transient) TObjectPtr<UInputAction> ADrift;
	UPROPERTY(Transient) TObjectPtr<UInputAction> AItem;
	UPROPERTY(Transient) TObjectPtr<UInputAction> ALook;

private:
	void BuildInput();
	UStaticMeshComponent* Part(const TCHAR* Name, const TCHAR* Mesh, USceneComponent* Parent);
	void Paint(UStaticMeshComponent* C, const FLinearColor& Color, float Roughness = 0.4f, float Metallic = 0.f, float Emissive = 0.f);
	UMaterialInterface* Mat(float Roughness, float Metallic, float Emissive = 0.f, const FLinearColor& Color = FLinearColor::White);

	bool bDriftHeld = false, bItemPressed = false;
	float WheelSpin = 0; float BaseArmLength = 650.f;
};
