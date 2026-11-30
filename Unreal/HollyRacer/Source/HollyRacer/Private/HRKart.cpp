#include "HRKart.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SpotLightComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Camera/CameraComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/StaticMesh.h"
#include "Engine/LocalPlayer.h"
#include "GameFramework/PlayerController.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "EnhancedPlayerInput.h"
#include "InputMappingContext.h"
#include "InputAction.h"
#include "InputModifiers.h"
#include "UObject/ConstructorHelpers.h"
#include "ProceduralMeshComponent.h"
#include "HRKartArt.h"

namespace
{
	const TCHAR* Cube = TEXT("/Engine/BasicShapes/Cube.Cube");
	const TCHAR* Sphere = TEXT("/Engine/BasicShapes/Sphere.Sphere");
	const TCHAR* Cylinder = TEXT("/Engine/BasicShapes/Cylinder.Cylinder");
	const TCHAR* Cone = TEXT("/Engine/BasicShapes/Cone.Cone");
}

AHRKart::AHRKart()
{
	PrimaryActorTick.bCanEverTick = false; // driven by AHRGameMode::Tick
	AutoPossessAI = EAutoPossessAI::Disabled;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root")); RootComponent = Root;
	Body = CreateDefaultSubobject<USceneComponent>(TEXT("Body")); Body->SetupAttachment(Root);

	KartMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("KartMesh")); KartMesh->SetupAttachment(Body);
	DriverMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("DriverMesh")); DriverMesh->SetupAttachment(Body);
	HeadMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("HeadMesh")); HeadMesh->SetupAttachment(Body);
	for (UProceduralMeshComponent* C : { KartMesh.Get(), DriverMesh.Get(), HeadMesh.Get() }) { C->SetCollisionEnabled(ECollisionEnabled::NoCollision); C->bUseAsyncCooking = true; }
	{
		TArray<FVector> WP; TArray<float> WR; HRKartArt::WheelLayout(WP, WR);
		for (int32 i = 0; i < WP.Num(); ++i)
		{
			UProceduralMeshComponent* W = CreateDefaultSubobject<UProceduralMeshComponent>(*FString::Printf(TEXT("Wheel%d"), i));
			W->SetupAttachment(Body); W->SetRelativeLocation(WP[i]); W->SetCollisionEnabled(ECollisionEnabled::NoCollision);
			Wheels.Add(W);
		}
	}
	BoostFlame = Part(TEXT("BoostFlame"), Cone, Body); BoostFlame->SetRelativeLocation(FVector(-150, 0, 45)); BoostFlame->SetRelativeRotation(FRotator(90, 0, 0)); BoostFlame->SetRelativeScale3D(FVector(0.3f, 0.3f, 0.7f)); BoostFlame->SetCastShadow(false); BoostFlame->SetVisibility(false);
	Shield = Part(TEXT("Shield"), Cylinder, Root); Shield->SetRelativeLocation(FVector(0, 0, 5)); Shield->SetRelativeScale3D(FVector(3.2f, 3.2f, 0.04f)); Shield->SetCastShadow(false); Shield->SetVisibility(false);

	HeadLight = CreateDefaultSubobject<USpotLightComponent>(TEXT("HeadLight"));
	HeadLight->SetupAttachment(Body); HeadLight->SetRelativeLocation(FVector(125, 0, 55)); HeadLight->SetRelativeRotation(FRotator(-8, 0, 0));
	HeadLight->SetIntensityUnits(ELightUnits::Candelas); HeadLight->SetIntensity(4000.f); HeadLight->SetAttenuationRadius(4500.f);
	HeadLight->SetOuterConeAngle(32.f); HeadLight->SetInnerConeAngle(14.f); HeadLight->SetLightColor(FLinearColor(1.f, 0.92f, 0.8f));
	HeadLight->SetCastShadows(false); HeadLight->SetVisibility(false);

	Arm = CreateDefaultSubobject<USpringArmComponent>(TEXT("Arm"));
	Arm->SetupAttachment(Root);
	Arm->TargetArmLength = BaseArmLength; Arm->SocketOffset = FVector(0, 0, 170);
	Arm->SetRelativeRotation(FRotator(-10, 0, 0));
	Arm->bDoCollisionTest = false; Arm->bEnableCameraLag = true; Arm->CameraLagSpeed = 10.f;
	Arm->bEnableCameraRotationLag = true; Arm->CameraRotationLagSpeed = 7.f;
	Arm->bInheritPitch = false; Arm->bInheritRoll = false;
	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(Arm); Camera->SetFieldOfView(78.f);
	Camera->PostProcessSettings.bOverride_MotionBlurAmount = true; Camera->PostProcessSettings.MotionBlurAmount = 0.25f;
}

UStaticMeshComponent* AHRKart::Part(const TCHAR* Name, const TCHAR* Mesh, USceneComponent* Parent)
{
	UStaticMeshComponent* C = CreateDefaultSubobject<UStaticMeshComponent>(Name);
	ConstructorHelpers::FObjectFinder<UStaticMesh> Finder(Mesh);
	if (Finder.Succeeded()) C->SetStaticMesh(Finder.Object);
	C->SetupAttachment(Parent);
	C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	C->SetGenerateOverlapEvents(false);
	return C;
}

void AHRKart::Paint(UStaticMeshComponent* C, const FLinearColor& Color, float Roughness, float Metallic, float Emissive)
{
	UMaterialInterface* Base = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/HollyRacer/Materials/M_HR_Surface.M_HR_Surface"));
	if (!Base) Base = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(Base, this);
	MID->SetVectorParameterValue(TEXT("Color"), Color);
	MID->SetScalarParameterValue(TEXT("Roughness"), Roughness);
	MID->SetScalarParameterValue(TEXT("Metallic"), Metallic);
	MID->SetScalarParameterValue(TEXT("Emissive"), Emissive);
	C->SetMaterial(0, MID);
}

UMaterialInterface* AHRKart::Mat(float Roughness, float Metallic, float Emissive, const FLinearColor& Color)
{
	// vertex-coloured material made by Content/Python/hr_setup.py; falls back to the plain surface material
	UMaterialInterface* Base = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/HollyRacer/Materials/M_HR_SurfaceVC.M_HR_SurfaceVC"));
	if (!Base) Base = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/HollyRacer/Materials/M_HR_Surface.M_HR_Surface"));
	if (!Base) Base = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(Base, this);
	MID->SetVectorParameterValue(TEXT("Color"), Color);
	MID->SetScalarParameterValue(TEXT("Roughness"), Roughness);
	MID->SetScalarParameterValue(TEXT("Metallic"), Metallic);
	MID->SetScalarParameterValue(TEXT("Emissive"), Emissive);
	return MID;
}

void AHRKart::SetupLook(const FHRRacerDef& Racer, const FHRKartDef* Kart, bool bNight, bool bPlayer)
{
	const float Size = Kart ? Kart->Size : 1.f;
	Body->SetRelativeScale3D(FVector(Size));

	FHRKartParts KP; HRKartArt::BuildKart(Kart ? Kart->Id : Racer.Kart, Racer.Color, KP);
	KartMesh->ClearAllMeshSections();
	KP.Paint.Commit(KartMesh, 0); KP.Metal.Commit(KartMesh, 1); KP.Dark.Commit(KartMesh, 2);
	KartMesh->SetMaterial(0, Mat(0.32f, 0.f)); KartMesh->SetMaterial(1, Mat(0.16f, 1.f)); KartMesh->SetMaterial(2, Mat(0.6f, 0.f));

	FHRDriverParts DP; HRKartArt::BuildDriver(Racer, DP);
	DriverMesh->ClearAllMeshSections(); HeadMesh->ClearAllMeshSections();
	DP.Body.Commit(DriverMesh, 0); DriverMesh->SetMaterial(0, Mat(0.85f, 0.f));
	DP.Head.Commit(HeadMesh, 0); DP.Eyes.Commit(HeadMesh, 1);
	HeadMesh->SetMaterial(0, Mat(0.85f, 0.f)); HeadMesh->SetMaterial(1, Mat(0.06f, 0.f));
	HeadMesh->SetRelativeLocation(DP.HeadPos);

	TArray<FVector> WP; TArray<float> WR; HRKartArt::WheelLayout(WP, WR);
	for (int32 i = 0; i < Wheels.Num(); ++i)
	{
		FHRWheelParts W; HRKartArt::BuildWheel(WR[i], i < 2 ? 20.f : 26.f, Racer.Color, W);
		Wheels[i]->ClearAllMeshSections(); W.Tire.Commit(Wheels[i], 0); W.Rim.Commit(Wheels[i], 1);
		Wheels[i]->SetMaterial(0, Mat(0.85f, 0.f)); Wheels[i]->SetMaterial(1, Mat(0.22f, 0.85f));
	}
	Paint(BoostFlame, FLinearColor(1.f, 0.45f, 0.1f), 0.5f, 0.f, 30.f);
	Paint(Shield, FLinearColor(1.f, 0.2f, 0.2f), 0.5f, 0.f, 8.f);
	HeadLight->SetVisibility(bNight);
	if (!bPlayer) { Arm->SetActive(false); Camera->SetActive(false); }
}

void AHRKart::SyncFromSim(const FHRKart& K, float Dt, float Time)
{
	SetActorLocationAndRotation(FVector(K.Pos.X * 100.f, K.Pos.Y * 100.f, K.Y * 100.f), FRotator(0, FMath::RadiansToDegrees(K.Heading), 0));
	const float DriftYaw = K.bDrifting ? K.DriftDir * 0.14f : 0.f;
	const float Roll = -K.SteerVis * 3.f * FMath::Min(1.f, K.Speed / 30.f) - (K.bDrifting ? K.DriftDir * 4.f : 0.f);
	const float Bob = FMath::Sin(Time * 23.f + K.Slot) * 1.5f * FMath::Min(1.f, K.Speed / 20.f) * (K.bOffroad ? 4.f : 1.f);
	Body->SetRelativeLocationAndRotation(FVector(0, 0, Bob), FRotator(0, FMath::RadiansToDegrees(K.SpinAngle + DriftYaw), Roll));
	WheelSpin += K.Speed * Dt / 0.28f;
	for (int32 i = 0; i < Wheels.Num(); ++i)
	{
		const float SteerDeg = i < 2 ? (K.bDrifting ? K.DriftDir * 20.f : K.SteerVis * 26.f) : 0.f;
		Wheels[i]->SetRelativeRotation(FRotator(FMath::RadiansToDegrees(-WheelSpin), SteerDeg, 0.f));
	}
	HeadMesh->SetRelativeRotation(FRotator(0, K.SteerVis * 20.f, 0));
	const bool bBoost = K.IsBoosting();
	BoostFlame->SetVisibility(bBoost);
	if (bBoost) BoostFlame->SetRelativeScale3D(FVector(0.3f, 0.3f, 0.6f + FMath::FRand() * 0.35f));
	Shield->SetVisibility(K.ShieldT > 0 || K.CatT > 0);
	if (Camera && Camera->IsActive())
	{
		const float TargetFov = 78.f + (bBoost ? 9.f : 0.f) + FMath::Clamp(K.Speed - 40.f, 0.f, 30.f) * 0.15f;
		Camera->SetFieldOfView(FMath::FInterpTo(Camera->FieldOfView, TargetFov, Dt, 4.f));
		if (ShowcaseYaw >= 0.f)
		{
			Arm->TargetArmLength = FMath::FInterpTo(Arm->TargetArmLength, 430.f, Dt, 2.f);
			Arm->SetRelativeRotation(FRotator(-7.f, ShowcaseYaw, 0));
		}
		else
		{
			Arm->TargetArmLength = FMath::FInterpTo(Arm->TargetArmLength, BaseArmLength * (bBoost ? 1.1f : 1.f), Dt, 3.f);
			Arm->SetRelativeRotation(FRotator(-10.f, bLookBack ? 180.f : 0.f, 0));
		}
	}
}

// ---------------------------------------------------------------- input (created in code so no input assets are needed)
void AHRKart::BuildInput()
{
	if (Mapping) return;
	auto Action = [this](const TCHAR* Name, EInputActionValueType Type) { UInputAction* A = NewObject<UInputAction>(this, Name); A->ValueType = Type; return A; };
	AThrottle = Action(TEXT("IA_Throttle"), EInputActionValueType::Axis1D);
	ABrake = Action(TEXT("IA_Brake"), EInputActionValueType::Axis1D);
	ASteer = Action(TEXT("IA_Steer"), EInputActionValueType::Axis1D);
	ADrift = Action(TEXT("IA_Drift"), EInputActionValueType::Boolean);
	AItem = Action(TEXT("IA_Item"), EInputActionValueType::Boolean);
	ALook = Action(TEXT("IA_LookBack"), EInputActionValueType::Boolean);
	Mapping = NewObject<UInputMappingContext>(this, TEXT("IMC_Kart"));
	auto Neg = [this](FEnhancedActionKeyMapping& M) { M.Modifiers.Add(NewObject<UInputModifierNegate>(this)); };
	for (FKey K : { EKeys::W, EKeys::Up, EKeys::Gamepad_RightTriggerAxis, EKeys::Gamepad_FaceButton_Bottom }) Mapping->MapKey(AThrottle, K);
	for (FKey K : { EKeys::S, EKeys::Down, EKeys::Gamepad_LeftTriggerAxis, EKeys::Gamepad_FaceButton_Left }) Mapping->MapKey(ABrake, K);
	Neg(Mapping->MapKey(ASteer, EKeys::A)); Neg(Mapping->MapKey(ASteer, EKeys::Left));
	Mapping->MapKey(ASteer, EKeys::D); Mapping->MapKey(ASteer, EKeys::Right); Mapping->MapKey(ASteer, EKeys::Gamepad_LeftX);
	for (FKey K : { EKeys::SpaceBar, EKeys::LeftShift, EKeys::RightShift, EKeys::Gamepad_RightShoulder, EKeys::Gamepad_LeftShoulder }) Mapping->MapKey(ADrift, K);
	for (FKey K : { EKeys::E, EKeys::X, EKeys::J, EKeys::LeftControl, EKeys::Enter, EKeys::Gamepad_FaceButton_Right }) Mapping->MapKey(AItem, K);
	for (FKey K : { EKeys::C, EKeys::R, EKeys::Gamepad_FaceButton_Top }) Mapping->MapKey(ALook, K);
}

void AHRKart::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	BuildInput();
}

void AHRKart::PawnClientRestart()
{
	Super::PawnClientRestart();
	BuildInput();
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
		if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			Sub->ClearAllMappings();
			Sub->AddMappingContext(Mapping, 0);
		}
}

FHRInput AHRKart::ConsumeInput()
{
	FHRInput In;
	APlayerController* PC = Cast<APlayerController>(GetController());
	UEnhancedPlayerInput* EPI = PC ? Cast<UEnhancedPlayerInput>(PC->PlayerInput) : nullptr;
	if (!EPI || !Mapping) return In;
	const float Thr = EPI->GetActionValue(AThrottle).Get<float>(), Brk = EPI->GetActionValue(ABrake).Get<float>();
	In.Throttle = FMath::Clamp(Thr - Brk, -1.f, 1.f);
	In.Steer = FMath::Clamp(EPI->GetActionValue(ASteer).Get<float>(), -1.f, 1.f);
	if (FMath::Abs(In.Steer) < 0.12f) In.Steer = 0; // stick dead zone
	const bool bDrift = EPI->GetActionValue(ADrift).Get<bool>();
	const bool bItem = EPI->GetActionValue(AItem).Get<bool>();
	In.bDrift = bDrift; In.bDriftPressed = bDrift && !bDriftHeld; bDriftHeld = bDrift;
	In.bItem = bItem && !bItemPressed; bItemPressed = bItem;
	In.bBack = In.Throttle < -0.5f;
	bLookBack = EPI->GetActionValue(ALook).Get<bool>();
	return In;
}
