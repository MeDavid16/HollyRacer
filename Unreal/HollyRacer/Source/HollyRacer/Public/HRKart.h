// Holly Wu Race Game - visible kart + driver. Movement comes from FHRRaceSim; this actor only mirrors it.
// The look is assembled from engine basic shapes so the project runs out of the box; replace with real meshes
// by assigning BodyMesh / DriverMesh (see Unreal/README.md, "Replace placeholder art").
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

	UPROPERTY(EditAnywhere, Category = "HollyRacer|Art") TObjectPtr<UStaticMesh> BodyMeshOverride;
	UPROPERTY(EditAnywhere, Category = "HollyRacer|Art") TObjectPtr<UStaticMesh> DriverMeshOverride;

	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void PawnClientRestart() override;

protected:
	UPROPERTY(VisibleAnywhere) TObjectPtr<USceneComponent> Root;
	UPROPERTY(VisibleAnywhere) TObjectPtr<USceneComponent> Body;        // spins/tilts; root keeps the travel heading
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> Chassis;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> Bumper;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> Seat;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> DriverBody;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> DriverHead;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> EarL;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> EarR;
	UPROPERTY(VisibleAnywhere) TArray<TObjectPtr<UStaticMeshComponent>> Wheels;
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

	bool bDriftHeld = false, bItemPressed = false;
	float WheelSpin = 0; float BaseArmLength = 650.f;
};
