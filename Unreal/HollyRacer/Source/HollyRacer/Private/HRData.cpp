#include "HRData.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Misc/ConfigCacheIni.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

DEFINE_LOG_CATEGORY_STATIC(LogHRData, Log, All);

namespace
{
	FLinearColor Hex(const TSharedPtr<FJsonObject>& O, const TCHAR* Key, FLinearColor Fallback = FLinearColor::White)
	{
		FString S;
		if (O.IsValid() && O->TryGetStringField(Key, S) && S.Len() >= 4) return FLinearColor(FColor::FromHex(S));
		return Fallback;
	}
	FLinearColor HexStr(const FString& S) { return FLinearColor(FColor::FromHex(S)); }
	FString Str(const TSharedPtr<FJsonObject>& O, const TCHAR* Key) { FString S; if (O.IsValid()) O->TryGetStringField(Key, S); return S; }
	double Num(const TSharedPtr<FJsonObject>& O, const TCHAR* Key, double Def = 0) { double D = Def; if (O.IsValid()) O->TryGetNumberField(Key, D); return D; }
	bool Bool(const TSharedPtr<FJsonObject>& O, const TCHAR* Key) { bool B = false; if (O.IsValid()) O->TryGetBoolField(Key, B); return B; }
	const TArray<TSharedPtr<FJsonValue>>& Arr(const TSharedPtr<FJsonObject>& O, const TCHAR* Key)
	{
		static const TArray<TSharedPtr<FJsonValue>> Empty;
		const TArray<TSharedPtr<FJsonValue>>* A = nullptr;
		return (O.IsValid() && O->TryGetArrayField(Key, A) && A) ? *A : Empty;
	}
}

FString FHRGameDataBundle::DefaultPath()
{
	return FPaths::Combine(FPaths::ProjectContentDir(), TEXT("Data/HollyRacer.json"));
}

bool FHRGameDataBundle::LoadFromFile(const FString& Path, FString& OutError)
{
	FString Json;
	if (!FFileHelper::LoadFileToString(Json, *Path)) { OutError = FString::Printf(TEXT("Could not read %s"), *Path); return false; }
	return LoadFromString(Json, OutError);
}

bool FHRGameDataBundle::LoadFromString(const FString& Json, FString& OutError)
{
	TSharedPtr<FJsonObject> Root;
	const TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Json);
	if (!FJsonSerializer::Deserialize(Reader, Root) || !Root.IsValid()) { OutError = TEXT("Invalid JSON"); return false; }

	Tracks.Reset(); Racers.Reset(); Karts.Reset(); Items.Reset(); Cups.Reset();

	for (const TSharedPtr<FJsonValue>& V : Arr(Root, TEXT("tracks")))
	{
		const TSharedPtr<FJsonObject> O = V->AsObject();
		FHRTrackDef T;
		T.Id = Str(O, TEXT("id")); T.Cup = (int32)Num(O, TEXT("cup")); T.Name = Str(O, TEXT("name")); T.Sub = Str(O, TEXT("sub"));
		T.Width = (float)Num(O, TEXT("width"), 24); T.WallOffset = (float)Num(O, TEXT("wallOffset"), 11);
		const TSharedPtr<FJsonObject>* ThP = nullptr;
		if (O->TryGetObjectField(TEXT("theme"), ThP) && ThP)
		{
			const TSharedPtr<FJsonObject> Th = *ThP; FHRTrackTheme& M = T.Theme;
			for (const TSharedPtr<FJsonValue>& C : Arr(Th, TEXT("sky"))) M.Sky.Add(HexStr(C->AsString()));
			M.Fog = Hex(Th, TEXT("fog"), FLinearColor::Gray); M.FogDensity = (float)Num(Th, TEXT("fogDensity"), 0.002);
			M.SunColor = Hex(Th, TEXT("sunColor")); M.SunIntensity = (float)Num(Th, TEXT("sunIntensity"), 2.5);
			M.SunElevation = (float)Num(Th, TEXT("sunElevation"), 0.6); M.SunAzimuth = (float)Num(Th, TEXT("sunAzimuth"), 0);
			M.Ground = Str(Th, TEXT("ground")); M.GroundColor = Hex(Th, TEXT("groundColor"), FLinearColor::Green);
			M.Road = Hex(Th, TEXT("road"), FLinearColor::Gray); M.Wall = Hex(Th, TEXT("wall"), FLinearColor::Gray); M.WallType = Str(Th, TEXT("wallType"));
			const TArray<TSharedPtr<FJsonValue>>& Curb = Arr(Th, TEXT("curb"));
			if (Curb.Num() >= 2) { M.CurbA = HexStr(Curb[0]->AsString()); M.CurbB = HexStr(Curb[1]->AsString()); }
			M.bNight = Bool(Th, TEXT("night")); M.bWet = Bool(Th, TEXT("wet")); M.Exposure = (float)Num(Th, TEXT("exposure"), 1);
		}
		for (const TSharedPtr<FJsonValue>& H : Arr(O, TEXT("hazards"))) T.Hazards.Add(H->AsString());
		const TSharedPtr<FJsonObject>* MuP = nullptr;
		if (O->TryGetObjectField(TEXT("music"), MuP) && MuP)
		{
			const TSharedPtr<FJsonObject> Mu = *MuP;
			T.Music.Scale = Str(Mu, TEXT("scale")); T.Music.Root = (int32)Num(Mu, TEXT("root"), 50); T.Music.Bpm = (int32)Num(Mu, TEXT("bpm"), 140);
			T.Music.Lead = Str(Mu, TEXT("lead")); T.Music.Seed = (int32)Num(Mu, TEXT("seed"), 1);
		}
		for (const TSharedPtr<FJsonValue>& P : Arr(O, TEXT("points")))
		{
			const TArray<TSharedPtr<FJsonValue>>& XY = P->AsArray();
			if (XY.Num() >= 2) T.Points.Add(FVector2D(XY[0]->AsNumber(), XY[1]->AsNumber()));
		}
		if (T.Points.Num() < 16) { OutError = FString::Printf(TEXT("Track %s has too few points"), *T.Id); return false; }
		Tracks.Add(MoveTemp(T));
	}
	for (const TSharedPtr<FJsonValue>& V : Arr(Root, TEXT("racers")))
	{
		const TSharedPtr<FJsonObject> O = V->AsObject(); FHRRacerDef R;
		R.Id = Str(O, TEXT("id")); R.Name = Str(O, TEXT("name")); R.Species = Str(O, TEXT("species"));
		R.Color = Hex(O, TEXT("color")); R.Fur = Hex(O, TEXT("fur")); R.Fur2 = Hex(O, TEXT("fur2")); R.Kart = Str(O, TEXT("kart"));
		R.Spd = (int32)Num(O, TEXT("spd"), 3); R.Acc = (int32)Num(O, TEXT("acc"), 3); R.Han = (int32)Num(O, TEXT("han"), 3); R.bHidden = Bool(O, TEXT("hidden"));
		Racers.Add(R);
	}
	for (const TSharedPtr<FJsonValue>& V : Arr(Root, TEXT("karts")))
	{
		const TSharedPtr<FJsonObject> O = V->AsObject(); FHRKartDef K;
		K.Id = Str(O, TEXT("id")); K.Name = Str(O, TEXT("name")); K.Size = (float)Num(O, TEXT("size"), 1);
		K.Spd = (int32)Num(O, TEXT("spd")); K.Acc = (int32)Num(O, TEXT("acc")); K.Han = (int32)Num(O, TEXT("han")); K.Desc = Str(O, TEXT("desc")); K.bHidden = Bool(O, TEXT("hidden"));
		Karts.Add(K);
	}
	for (const TSharedPtr<FJsonValue>& V : Arr(Root, TEXT("items")))
	{
		const TSharedPtr<FJsonObject> O = V->AsObject(); FHRItemDef I;
		I.Id = Str(O, TEXT("id")); I.Name = Str(O, TEXT("name")); I.Kind = Str(O, TEXT("kind")); I.Desc = Str(O, TEXT("desc"));
		Items.Add(I);
	}
	for (const TSharedPtr<FJsonValue>& V : Arr(Root, TEXT("cups")))
	{
		const TSharedPtr<FJsonObject> O = V->AsObject(); FHRCupDef C;
		C.Name = Str(O, TEXT("name")); C.Sub = Str(O, TEXT("sub")); C.Color = Hex(O, TEXT("color"));
		for (const TSharedPtr<FJsonValue>& T : Arr(O, TEXT("tracks"))) C.Tracks.Add((int32)T->AsNumber());
		Cups.Add(C);
	}
	if (Tracks.Num() == 0 || Racers.Num() == 0) { OutError = TEXT("No tracks or racers in data"); return false; }
	return true;
}

const FHRKartDef* FHRGameDataBundle::FindKart(const FString& Id) const
{
	return Karts.FindByPredicate([&](const FHRKartDef& K) { return K.Id == Id; });
}

void UHRGameData::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	FString Err;
	if (!Bundle.LoadFromFile(FHRGameDataBundle::DefaultPath(), Err))
	{
		UE_LOG(LogHRData, Error, TEXT("HollyRacer data failed to load: %s"), *Err);
	}
	else
	{
		GPPoints.Init(0, Bundle.Racers.Num()); GPPrevPoints = GPPoints;
		LoadSettings();
		UE_LOG(LogHRData, Log, TEXT("HollyRacer data: %d tracks, %d racers, %d karts, %d items"), Bundle.Tracks.Num(), Bundle.Racers.Num(), Bundle.Karts.Num(), Bundle.Items.Num());
	}
}

FHRTrackDef UHRGameData::GetTrack(int32 Index) const
{
	return Bundle.Tracks.IsValidIndex(Index) ? Bundle.Tracks[Index] : FHRTrackDef();
}

namespace { const TCHAR* Section = TEXT("HollyRacer"); }

void UHRGameData::LoadSettings()
{
	if (!GConfig) return;
	GConfig->GetFloat(Section, TEXT("MusicVolume"), MusicVolume, GGameUserSettingsIni);
	GConfig->GetFloat(Section, TEXT("SfxVolume"), SfxVolume, GGameUserSettingsIni);
	GConfig->GetInt(Section, TEXT("EngineClass"), EngineClass, GGameUserSettingsIni);
	GConfig->GetInt(Section, TEXT("Laps"), Laps, GGameUserSettingsIni);
	GConfig->GetInt(Section, TEXT("Racer"), SelectedRacer, GGameUserSettingsIni);
	GConfig->GetString(Section, TEXT("Kart"), SelectedKart, GGameUserSettingsIni);
	MusicVolume = FMath::Clamp(MusicVolume, 0.f, 1.f); SfxVolume = FMath::Clamp(SfxVolume, 0.f, 1.f);
	EngineClass = FMath::Clamp(EngineClass, 50, 150); Laps = FMath::Clamp(Laps, 1, 5);
	if (!Bundle.Racers.IsValidIndex(SelectedRacer) || Bundle.Racers[SelectedRacer].bHidden) SelectedRacer = 0;
	for (const FHRTrackDef& T : Bundle.Tracks)
	{
		FString V; if (GConfig->GetString(Section, *(TEXT("Best_") + T.Id), V, GGameUserSettingsIni)) BestTimes.Add(T.Id, FCString::Atod(*V));
	}
}

void UHRGameData::SaveSettings() const
{
	if (!GConfig) return;
	GConfig->SetFloat(Section, TEXT("MusicVolume"), MusicVolume, GGameUserSettingsIni);
	GConfig->SetFloat(Section, TEXT("SfxVolume"), SfxVolume, GGameUserSettingsIni);
	GConfig->SetInt(Section, TEXT("EngineClass"), EngineClass, GGameUserSettingsIni);
	GConfig->SetInt(Section, TEXT("Laps"), Laps, GGameUserSettingsIni);
	GConfig->SetInt(Section, TEXT("Racer"), SelectedRacer, GGameUserSettingsIni);
	GConfig->SetString(Section, TEXT("Kart"), *SelectedKart, GGameUserSettingsIni);
	for (const TPair<FString, double>& B : BestTimes) GConfig->SetString(Section, *(TEXT("Best_") + B.Key), *FString::Printf(TEXT("%.3f"), B.Value), GGameUserSettingsIni);
	GConfig->Flush(false, GGameUserSettingsIni);
}
