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

	Chassis = Part(TEXT("Chassis"), Cube, Body);      Chassis->SetRelativeLocation(FVector(0, 0, 38)); Chassis->SetRelativeScale3D(FVector(2.3f, 1.45f, 0.32f));
	Bumper = Part(TEXT("Bumper"), Cylinder, Body);    Bumper->SetRelativeLocation(FVector(118, 0, 30)); Bumper->SetRelativeRotation(FRotator(0, 0, 90)); Bumper->SetRelativeScale3D(FVector(0.28f, 0.28f, 1.5f));
	Seat = Part(TEXT("Seat"), Cube, Body);            Seat->SetRelativeLocation(FVector(-45, 0, 80)); Seat->SetRelativeScale3D(FVector(0.5f, 0.9f, 0.6f));
	DriverBody = Part(TEXT("DriverBody"), Sphere, Body); DriverBody->SetRelativeLocation(FVector(-10, 0, 105)); DriverBody->SetRelativeScale3D(FVector(0.6f, 0.62f, 0.7f));
	DriverHead = Part(TEXT("DriverHead"), Sphere, Body); DriverHead->SetRelativeLocation(FVector(0, 0, 168)); DriverHead->SetRelativeScale3D(FVector(0.62f, 0.66f, 0.56f));
	EarL = Part(TEXT("EarL"), Cone, DriverHead);       EarL->SetRelativeLocation(FVector(0, -32, 40)); EarL->SetRelativeScale3D(FVector(0.35f, 0.3f, 0.45f)); EarL->SetRelativeRotation(FRotator(0, 0, -20));
	EarR = Part(TEXT("EarR"), Cone, DriverHead);       EarR->SetRelativeLocation(FVector(0, 32, 40)); EarR->SetRelativeScale3D(FVector(0.35f, 0.3f, 0.45f)); EarR->SetRelativeRotation(FRotator(0, 0, 20));
	const FVector WheelPos[] = { {72, -78, 26}, {72, 78, 26}, {-70, -82, 30}, {-70, 82, 30} };
	for (int32 i = 0; i < 4; ++i)
	{
		UStaticMeshComponent* W = Part(*FString::Printf(TEXT("Wheel%d"), i), Cylinder, Body);
		W->SetRelativeLocation(WheelPos[i]); W->SetRelativeRotation(FRotator(0, 0, 90));
		const float S = i < 2 ? 0.5f : 0.6f; W->SetRelativeScale3D(FVector(S, S, 0.34f));
		Wheels.Add(W);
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

void AHRKart::SetupLook(const FHRRacerDef& Racer, const FHRKartDef* Kart, bool bNight, bool bPlayer)
{
	const float Size = Kart ? Kart->Size : 1.f;
	Body->SetRelativeScale3D(FVector(Size));
	Paint(Chassis, Racer.Color, 0.25f, 0.2f);
	Paint(Bumper, FLinearColor(0.8f, 0.8f, 0.85f), 0.15f, 1.f);
	Paint(Seat, FLinearColor(0.05f, 0.05f, 0.06f), 0.6f);
	Paint(DriverBody, Racer.Fur2, 0.8f);
	Paint(DriverHead, Racer.Fur, 0.85f);
	Paint(EarL, Racer.Fur, 0.85f); Paint(EarR, Racer.Fur, 0.85f);
	for (UStaticMeshComponent* W : Wheels) Paint(W, FLinearColor(0.02f, 0.02f, 0.02f), 0.7f);
	Paint(BoostFlame, FLinearColor(1.f, 0.45f, 0.1f), 0.5f, 0.f, 30.f);
	Paint(Shield, FLinearColor(1.f, 0.2f, 0.2f), 0.5f, 0.f, 8.f);
	if (BodyMeshOverride) { Chassis->SetStaticMesh(BodyMeshOverride); Chassis->SetRelativeScale3D(FVector(1)); Bumper->SetVisibility(false); }
	if (DriverMeshOverride) { DriverBody->SetStaticMesh(DriverMeshOverride); DriverBody->SetRelativeScale3D(FVector(1)); DriverHead->SetVisibility(false); }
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
		Wheels[i]->SetRelativeRotation(FRotator(FMath::RadiansToDegrees(-WheelSpin), SteerDeg, 90.f));
	}
	DriverHead->SetRelativeRotation(FRotator(0, K.SteerVis * 20.f, 0));
	const bool bBoost = K.IsBoosting();
	BoostFlame->SetVisibility(bBoost);
	if (bBoost) BoostFlame->SetRelativeScale3D(FVector(0.3f, 0.3f, 0.6f + FMath::FRand() * 0.35f));
	Shield->SetVisibility(K.ShieldT > 0 || K.CatT > 0);
	if (Camera && Camera->IsActive())
	{
		const float TargetFov = 78.f + (bBoost ? 9.f : 0.f) + FMath::Clamp(K.Speed - 40.f, 0.f, 30.f) * 0.15f;
		Camera->SetFieldOfView(FMath::FInterpTo(Camera->FieldOfView, TargetFov, Dt, 4.f));
		Arm->TargetArmLength = FMath::FInterpTo(Arm->TargetArmLength, BaseArmLength * (bBoost ? 1.1f : 1.f), Dt, 3.f);
		Arm->SetRelativeRotation(FRotator(-10.f, bLookBack ? 180.f : 0.f, 0));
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
