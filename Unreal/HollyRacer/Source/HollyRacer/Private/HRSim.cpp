#include "HRSim.h"

namespace
{
	constexpr float SubDt = 1.f / 90.f;
	float WrapAngle(float A) { return FMath::UnwindRadians(A); }
	float LerpAngle(float A, float B, float T) { return A + WrapAngle(B - A) * T; }
	FVector2D Dir(float H) { return FVector2D(FMath::Cos(H), FMath::Sin(H)); }

	struct FCC { float Base; float AI; };
	FCC CCFor(int32 CC) { return CC <= 50 ? FCC{ 42, 0.90f } : CC >= 150 ? FCC{ 58, 1.0f } : FCC{ 50, 0.96f }; }

	// Item weights by rank bucket (leader / mid-pack / back), same spirit as web ITEM_W, limited to items ported so far.
	struct FW { EHRItem I; int32 W; };
	const FW Weights0[] = { {EHRItem::Boba, 30}, {EHRItem::Mochi, 26}, {EHRItem::Tofu, 10}, {EHRItem::Daruma, 18}, {EHRItem::Pachinko, 8}, {EHRItem::Mallet, 8} };
	const FW Weights1[] = { {EHRItem::Boba, 12}, {EHRItem::Wasabi, 12}, {EHRItem::Mochi, 8}, {EHRItem::Tofu, 6}, {EHRItem::Pachinko, 8}, {EHRItem::Daruma, 8}, {EHRItem::Tea, 14}, {EHRItem::Firework, 3}, {EHRItem::Cat, 5}, {EHRItem::Mallet, 10}, {EHRItem::Dragon, 7} };
	const FW Weights2[] = { {EHRItem::Wasabi, 16}, {EHRItem::Tea, 18}, {EHRItem::Pachinko, 6}, {EHRItem::Cat, 16}, {EHRItem::Firework, 10}, {EHRItem::Daruma, 6}, {EHRItem::Dragon, 14} };
}

const TCHAR* HRItemId(EHRItem I)
{
	static const TCHAR* Ids[] = { TEXT(""), TEXT("boba"), TEXT("wasabi"), TEXT("pachinko"), TEXT("mochi"), TEXT("tofu"), TEXT("firework"), TEXT("daruma"), TEXT("tea"), TEXT("cat"), TEXT("mallet"), TEXT("dragon") };
	return Ids[FMath::Clamp((int32)I, 0, (int32)EHRItem::Count - 1)];
}
const TCHAR* HRItemName(EHRItem I)
{
	static const TCHAR* Names[] = { TEXT(""), TEXT("Boba Bowl"), TEXT("Wasabi Rocket"), TEXT("Pachinko Fever"), TEXT("Mochi Trap"), TEXT("Stinky Tofu Cloud"), TEXT("Firecracker Strike"), TEXT("Daruma Guard"), TEXT("Bubble Tea Boost"), TEXT("Lucky Cat Rush"), TEXT("Mochi Mallet"), TEXT("Dragon Dance") };
	return Names[FMath::Clamp((int32)I, 0, (int32)EHRItem::Count - 1)];
}

// ---------------------------------------------------------------- track path
void FHRTrackPath::Build(const FHRTrackDef& Def)
{
	P = Def.Points;
	const int32 N = P.Num();
	Tan.SetNum(N); Curv.SetNum(N);
	Total = 0; Bounds = FBox2D(ForceInit);
	for (int32 i = 0; i < N; ++i)
	{
		const FVector2D D = P[(i + 1) % N] - P[(i - 1 + N) % N];
		Tan[i] = D.GetSafeNormal();
		Total += FVector2D::Distance(P[i], P[(i + 1) % N]);
		Bounds += P[i];
	}
	for (int32 i = 0; i < N; ++i)
	{
		const FVector2D& A = Tan[i]; const FVector2D& B = Tan[(i + 8) % N];
		Curv[i] = FMath::Atan2(A.X * B.Y - A.Y * B.X, A.X * B.X + A.Y * B.Y); // + = turning right (toward +Y)
	}
	Step = N > 0 ? Total / N : 2.f;
	HalfWidth = Def.Width * 0.5f;
	WallDist = HalfWidth + Def.WallOffset;
}

int32 FHRTrackPath::Nearest(const FVector2D& Pos, int32 Hint, int32 Back, int32 Fwd) const
{
	double Best = TNumericLimits<double>::Max(); int32 BI = Hint;
	for (int32 o = -Back; o <= Fwd; ++o) { const int32 i = Wrap(Hint + o); const double D = FVector2D::DistSquared(P[i], Pos); if (D < Best) { Best = D; BI = i; } }
	return BI;
}

int32 FHRTrackPath::NearestGlobal(const FVector2D& Pos) const
{
	double Best = TNumericLimits<double>::Max(); int32 BI = 0;
	for (int32 i = 0; i < P.Num(); i += 2) { const double D = FVector2D::DistSquared(P[i], Pos); if (D < Best) { Best = D; BI = i; } }
	return Nearest(Pos, BI, 3, 3);
}

// ---------------------------------------------------------------- setup
bool FHRRaceSim::Init(const FHRGameDataBundle& Data, const FConfig& Config, FString& OutError)
{
	if (!Data.Tracks.IsValidIndex(Config.TrackIndex)) { OutError = TEXT("Bad track index"); return false; }
	Cfg = Config; Seed = Config.Seed ? Config.Seed : 1;
	TrackDef = Data.Tracks[Config.TrackIndex];
	Track.Build(TrackDef);
	const FCC CC = CCFor(Config.EngineClass); BaseSpeed = CC.Base;
	Karts.Reset(); Projectiles.Reset(); Traps.Reset(); Boxes.Reset(); FinishOrder.Reset(); Events.Reset();
	Time = -3.0; Accum = 0; PlayerDoneAt = -1; bPlayerAutopilot = Config.bPlayerIsAI;

	// Grid order: visible racers, player starts at the back like the browser version
	TArray<int32> Order;
	for (int32 r = 0; r < Data.Racers.Num() && Order.Num() < Config.NumKarts - 1; ++r)
		if (r != Config.PlayerRacer && !Data.Racers[r].bHidden) Order.Add(r);
	Order.Add(Config.PlayerRacer);
	const float Skills[] = { 0.985f, 0.975f, 0.965f, 0.955f, 0.945f, 0.935f, 0.925f };
	const int32 N = Track.Num();
	for (int32 Slot = 0; Slot < Order.Num(); ++Slot)
	{
		FHRKart K; K.Racer = Order[Slot]; K.Slot = Slot; K.bPlayer = Order[Slot] == Config.PlayerRacer;
		const FHRRacerDef& R = Data.Racers[K.Racer];
		K.KartId = (K.bPlayer && !Config.PlayerKart.IsEmpty()) ? Config.PlayerKart : R.Kart;
		const FHRKartDef* KD = Data.FindKart(K.KartId);
		auto CS = [](int32 V) { return (float)FMath::Clamp(V, 1, 6); };
		K.Stats.Spd = 0.95f + CS(R.Spd + (KD ? KD->Spd : 0)) * 0.02f;
		K.Stats.Acc = 20.f + CS(R.Acc + (KD ? KD->Acc : 0)) * 4.5f;
		K.Stats.Turn = 1.55f + CS(R.Han + (KD ? KD->Han : 0)) * 0.1f;
		K.Stats.Size = KD ? KD->Size : 1.f;
		const int32 Row = Slot / 2; const float Side = (Slot % 2) ? 1.f : -1.f;
		K.Idx = Track.Wrap(N - 4 - Row * 5);
		K.Lat = Side * Track.HalfWidth * 0.45f;
		K.Pos = Track.PointAt(K.Idx, K.Lat);
		K.Heading = Track.Heading(K.Idx);
		K.Lap = 0; K.Prog = -((double)N - K.Idx);
		K.AILane = K.AILaneTarget = K.Lat; K.AILaneT = 1 + Rand() * 2;
		if (!K.bPlayer) K.AISkill = Skills[(Karts.Num() * 3 + Config.TrackIndex) % 7] * CC.AI;
		if (K.bPlayer) PlayerIdx = Karts.Num();
		Karts.Add(K);
	}
	if (Config.bItems)
	{
		const float Ts[] = { 0.16f, 0.4f, 0.62f, 0.86f };
		for (float T : Ts) { const int32 I = (int32)(T * N); for (int32 k = -2; k <= 2; ++k) Boxes.Add({ Track.PointAt(I, k * Track.HalfWidth * 0.33f), I, 0.f }); }
	}
	return true;
}

TArray<int32> FHRRaceSim::Ranking() const
{
	TArray<int32> R; for (int32 i = 0; i < Karts.Num(); ++i) R.Add(i);
	R.Sort([this](int32 A, int32 B)
	{
		const FHRKart& KA = Karts[A]; const FHRKart& KB = Karts[B];
		if (KA.bFinished != KB.bFinished) return KA.bFinished;
		if (KA.bFinished) return KA.FinishTime < KB.FinishTime;
		return KA.Prog > KB.Prog;
	});
	return R;
}

bool FHRRaceSim::IsFinished() const
{
	if (FinishOrder.Num() == Karts.Num()) return true;
	return PlayerDoneAt >= 0 && Time - PlayerDoneAt > 12.0;
}

void FHRRaceSim::Step(float Dt, const FHRInput& PlayerInput)
{
	Events.Reset();
	Accum += FMath::Min(Dt, 0.1f);
	FHRInput In = PlayerInput;
	while (Accum >= SubDt)
	{
		Substep(SubDt, In);
		In.bDriftPressed = false; In.bItem = false; // edge-triggered inputs apply once
		Accum -= SubDt;
	}
}

void FHRRaceSim::Substep(float Dt, const FHRInput& PlayerInput)
{
	Time += Dt;
	if (Time < 0) return; // countdown: karts wait on the grid
	for (int32 i = 0; i < Karts.Num(); ++i)
	{
		FHRKart& K = Karts[i];
		FHRInput In = (K.bPlayer && !bPlayerAutopilot && !K.bFinished) ? PlayerInput : AIInput(K, i, Dt);
		UpdateKart(K, Dt, In);
		if (In.bItem && K.Item != EHRItem::None && K.RouletteT <= 0) UseItem(i, In.bBack);
		if (K.RouletteT > 0) K.RouletteT -= Dt;
	}
	KartCollisions();
	UpdateItems(Dt);
	// item boxes
	for (FHRItemBox& B : Boxes)
	{
		if (B.Respawn > 0) { B.Respawn -= Dt; continue; }
		for (int32 i = 0; i < Karts.Num(); ++i)
		{
			FHRKart& K = Karts[i];
			if (FVector2D::DistSquared(K.Pos, B.Pos) < FMath::Square(1.2f + K.Radius()) && K.Y < 2.f)
			{
				B.Respawn = 2.f;
				if (K.Item == EHRItem::None)
				{
					const TArray<int32> R = Ranking(); const int32 Rank = R.IndexOfByKey(i);
					K.Item = RollItem(Rank); K.ItemCount = K.Item == EHRItem::Tea ? 3 : 1; K.RouletteT = 1.2f; K.AIHoldT = 0;
					Events.Add({ FHREvent::Pickup, i, -1, K.Item });
				}
				break;
			}
		}
	}
	// places
	const TArray<int32> R = Ranking();
	for (int32 p = 0; p < R.Num(); ++p) Karts[R[p]].Place = p + 1;
}

EHRItem FHRRaceSim::RollItem(int32 Rank)
{
	const FW* W; int32 Cnt;
	if (Rank <= 0) { W = Weights0; Cnt = UE_ARRAY_COUNT(Weights0); }
	else if (Rank < 4) { W = Weights1; Cnt = UE_ARRAY_COUNT(Weights1); }
	else { W = Weights2; Cnt = UE_ARRAY_COUNT(Weights2); }
	int32 Tot = 0; for (int32 i = 0; i < Cnt; ++i) Tot += W[i].W;
	float X = Rand() * Tot;
	for (int32 i = 0; i < Cnt; ++i) { X -= W[i].W; if (X <= 0) return W[i].I; }
	return EHRItem::Boba;
}

// ---------------------------------------------------------------- kart physics
void FHRRaceSim::EndDrift(FHRKart& K, bool bCancel, int32 KI)
{
	if (!K.bDrifting) return;
	K.bDrifting = false;
	if (!bCancel && K.DriftTier > 0)
	{
		const float T[] = { 0.f, 0.7f, 1.15f, 1.7f };
		K.BoostT = FMath::Max(K.BoostT, T[K.DriftTier]); K.BoostTier = K.DriftTier;
		Events.Add({ FHREvent::Boost, KI, -1, EHRItem::None, K.DriftTier });
	}
	K.DriftT = 0; K.DriftTier = 0;
}

void FHRRaceSim::UpdateKart(FHRKart& K, float Dt, FHRInput In)
{
	const int32 KI = (int32)(&K - Karts.GetData());
	K.WallCD -= Dt; K.HitCD -= Dt;
	float MaxS = BaseSpeed * K.Stats.Spd * (K.bPlayer && !bPlayerAutopilot ? 1.f : K.AISkill * K.AIRubber);
	if (K.bPlayer && bPlayerAutopilot) MaxS = BaseSpeed * K.Stats.Spd * 0.97f;
	if (K.bFinished && K.bPlayer) MaxS *= 0.85f;
	if (K.SpinT > 0) { K.SpinT -= Dt; In = FHRInput(); K.SpinAngle += Dt * 13.f; if (K.bDrifting) EndDrift(K, true, KI); }
	else K.SpinAngle = LerpAngle(FMath::Fmod(K.SpinAngle, 2.f * PI), 0.f, FMath::Min(1.f, Dt * 10.f));

	float Lim = MaxS;
	if (K.bOffroad && K.BoostT <= 0 && K.CatT <= 0) Lim *= 0.52f;
	if (K.BoostT > 0) { Lim *= 1.3f; K.BoostT -= Dt; }
	if (K.CatT > 0) { Lim *= 1.2f; K.CatT -= Dt; }
	if (K.StinkT > 0) { Lim *= 0.78f; K.StinkT -= Dt; }
	if (K.StuckT > 0) { Lim *= 0.3f; K.StuckT -= Dt; }
	if (K.ShieldT > 0) K.ShieldT -= Dt;
	const bool bBoost = K.IsBoosting();

	// longitudinal
	if (K.SpinT > 0) K.Speed *= FMath::Exp(-3.f * Dt);
	else if (bBoost && K.Speed < Lim) K.Speed = FMath::Min(Lim, K.Speed + 70.f * Dt);
	else if (In.Throttle > 0)
	{
		if (K.Speed < Lim) K.Speed = FMath::Min(Lim, K.Speed + K.Stats.Acc * Dt * In.Throttle * (1.f - 0.5f * FMath::Max(0.f, K.Speed) / Lim));
		else K.Speed = FMath::Max(Lim, K.Speed - 28.f * Dt);
	}
	else if (In.Throttle < 0) { if (K.Speed > 0) K.Speed = FMath::Max(0.f, K.Speed - 55.f * Dt); else K.Speed = FMath::Max(-15.f, K.Speed - 20.f * Dt); }
	else { K.Speed *= FMath::Exp(-0.9f * Dt); if (K.Speed > Lim) K.Speed = FMath::Max(Lim, K.Speed - 28.f * Dt); }

	// steering (player input is smoothed like the browser version)
	if (K.bPlayer && !bPlayerAutopilot)
	{
		const float Tgt = In.Steer; const float Rate = (FMath::Sign(Tgt) != FMath::Sign(K.SteerIn) && Tgt != 0) ? 12.f : 7.f;
		K.SteerIn += FMath::Clamp(Tgt - K.SteerIn, -Rate * Dt, Rate * Dt); In.Steer = K.SteerIn;
	}
	const float Sp = FMath::Abs(K.Speed), Grip = FMath::Min(1.f, Sp / 9.f);
	K.SteerVis += (In.Steer - K.SteerVis) * FMath::Min(1.f, Dt * 10.f);
	float Yaw;
	if (K.bDrifting)
	{
		const float D = (float)K.DriftDir, Amt = 0.55f + 0.5f * (In.Steer * D + 1.f) / 2.f;
		Yaw = D * K.Stats.Turn * Amt * 1.08f;
		K.DriftT += Dt * (0.7f + 0.7f * FMath::Max(0.f, In.Steer * D));
		const int32 Tier = K.DriftT > 2.7f ? 3 : K.DriftT > 1.6f ? 2 : K.DriftT > 0.75f ? 1 : 0;
		if (Tier > K.DriftTier) { K.DriftTier = Tier; Events.Add({ FHREvent::DriftTier, KI, -1, EHRItem::None, Tier }); }
		if (!In.bDrift || Sp < 13.f) EndDrift(K, false, KI);
	}
	else Yaw = In.Steer * K.Stats.Turn * Grip * (1.f - 0.3f * FMath::Min(1.f, Sp / MaxS)) * (K.Speed < -0.5f ? -1.f : 1.f);
	if (K.bHopping) Yaw *= 1.15f;
	K.Heading = WrapAngle(K.Heading + Yaw * Dt);

	// hop / drift
	if (In.bDriftPressed && K.Y < 0.05f && K.SpinT <= 0 && !K.bDrifting) { K.VY = 5.2f; K.bHopping = true; }
	K.VY -= 32.f * Dt; K.Y += K.VY * Dt;
	if (K.Y <= 0)
	{
		K.Y = 0; K.VY = 0;
		if (K.bHopping) { K.bHopping = false; if (In.bDrift && FMath::Abs(In.Steer) > 0.2f && Sp > 15.f) { K.bDrifting = true; K.DriftDir = FMath::Sign(In.Steer) > 0 ? 1 : -1; K.DriftT = 0; K.DriftTier = 0; } }
	}

	// move (drifting slides the body outward of the turn)
	const float Ang = K.Heading - (K.bDrifting ? K.DriftDir * 0.3f : 0.f);
	K.Pos += Dir(Ang) * K.Speed * Dt;
	TrackUpdate(K, KI);
	if (FMath::Cos(WrapAngle(K.Heading - Track.Heading(K.Idx))) < -0.3f && K.Speed > 5) K.WrongT += Dt; else K.WrongT = 0;
}

void FHRRaceSim::TrackUpdate(FHRKart& K, int32 KI)
{
	const int32 N = Track.Num(); const int32 Prev = K.Idx;
	K.Idx = Track.Nearest(K.Pos, K.Idx, 25, 45);
	const int32 I = K.Idx;
	K.Lat = Track.Lateral(K.Pos, I);
	const float Along = FVector2D::DotProduct(K.Pos - Track.P[I], Track.Tan[I]);
	if (Prev > N * 0.8 && I < N * 0.2)
	{
		if (K.bPassedHalf)
		{
			K.Lap++; K.bPassedHalf = false;
			if (K.Lap > Cfg.Laps && !K.bFinished)
			{
				K.bFinished = true; K.FinishTime = Time; FinishOrder.Add(KI);
				Events.Add({ FHREvent::Finish, KI, -1, EHRItem::None, FinishOrder.Num() });
				if (K.bPlayer) PlayerDoneAt = Time;
			}
			else Events.Add({ FHREvent::Lap, KI, -1, EHRItem::None, K.Lap });
		}
		else K.Lap++;
	}
	else if (Prev < N * 0.2 && I > N * 0.8) K.Lap--;
	if (I > N * 0.4 && I < N * 0.6) K.bPassedHalf = true;
	K.Prog = (double)K.Lap * N + I + Along / Track.Step;

	// walls
	const float Lim = Track.WallDist - 1.3f;
	if (FMath::Abs(K.Lat) > Lim)
	{
		const float S = FMath::Sign(K.Lat), Over = FMath::Abs(K.Lat) - Lim;
		K.Pos -= Track.Right(I) * S * Over; K.Lat = S * Lim;
		const float Th = Track.Heading(I);
		const float FwdDot = FMath::Cos(WrapAngle(K.Heading - Th)), HitAng = FMath::Abs(FMath::Sin(WrapAngle(K.Heading - Th)));
		if (K.WallCD <= 0 && FMath::Abs(K.Speed) > 8 && HitAng > 0.12f) { K.Speed *= 0.55f + 0.4f * (1 - HitAng); K.WallCD = 0.35f; Events.Add({ FHREvent::WallBump, KI }); }
		K.Heading = FwdDot > 0 ? LerpAngle(K.Heading, Th, 0.12f) : LerpAngle(K.Heading, Th + PI, 0.12f);
		if (K.bDrifting && (float)K.DriftDir == S) EndDrift(K, true, KI); // drifting into the outside wall cancels
	}
	K.bOffroad = FMath::Abs(K.Lat) > Track.HalfWidth + 1.6f && K.Y < 0.3f;
}

void FHRRaceSim::KartCollisions()
{
	for (int32 a = 0; a < Karts.Num(); ++a)
		for (int32 b = a + 1; b < Karts.Num(); ++b)
		{
			FHRKart& A = Karts[a]; FHRKart& B = Karts[b];
			const FVector2D D = B.Pos - A.Pos; const float R = A.Radius() + B.Radius(); const float L2 = D.SizeSquared();
			if (L2 >= R * R || L2 < 1e-6f || FMath::Abs(A.Y - B.Y) > 1.5f) continue;
			const float L = FMath::Sqrt(L2); const FVector2D Nrm = D / L; const float Over = R - L;
			const float MA = FMath::Pow(A.Stats.Size, 3), MB = FMath::Pow(B.Stats.Size, 3);
			A.Pos -= Nrm * Over * MB / (MA + MB); B.Pos += Nrm * Over * MA / (MA + MB);
			if (A.CatT > 0 && B.CatT <= 0) HitKart(b, EHRItem::Cat, a);
			else if (B.CatT > 0 && A.CatT <= 0) HitKart(a, EHRItem::Cat, b);
		}
}

// ---------------------------------------------------------------- AI
FHRInput FHRRaceSim::AIInput(FHRKart& K, int32 KI, float Dt)
{
	FHRInput Out; const int32 N = Track.Num(); const float HW = Track.HalfWidth;
	K.AILaneT -= Dt;
	if (K.AILaneT <= 0) { K.AILaneT = 2 + Rand() * 4; K.AILaneTarget = (Rand() * 2 - 1) * HW * 0.55f; }
	const int32 Look = FMath::RoundToInt((12.f + FMath::Max(0.f, K.Speed) * 0.5f) / Track.Step);
	float Lane = K.AILaneTarget;
	if (K.Item == EHRItem::None && K.RouletteT <= 0)
		for (const FHRItemBox& B : Boxes)
		{
			if (B.Respawn > 0) continue;
			const int32 Di = (B.Idx - K.Idx + N) % N;
			if (Di > 5 && Di < 40) { const float BL = Track.Lateral(B.Pos, B.Idx); if (FMath::Abs(BL - K.AILane) < HW * 0.4f) { Lane = BL; break; } }
		}
	for (const FHRTrap& T : Traps)
	{
		const int32 TI = Track.Nearest(T.Pos, K.Idx, 0, 40); const int32 Di = (TI - K.Idx + N) % N;
		if (Di > 2 && Di < 30) { const float TL = Track.Lateral(T.Pos, TI); if (FMath::Abs(TL - K.AILane) < T.Radius + 3) Lane = TL + (TL > 0 ? -1.f : 1.f) * (T.Radius + 4); }
	}
	Lane = FMath::Clamp(Lane, -HW * 0.8f, HW * 0.8f);
	K.AILane += (Lane - K.AILane) * FMath::Min(1.f, Dt * 1.6f);
	const int32 J = Track.Wrap(K.Idx + Look);
	const FVector2D Tgt = Track.PointAt(J, K.AILane);
	const float Diff = WrapAngle(FMath::Atan2(Tgt.Y - K.Pos.Y, Tgt.X - K.Pos.X) - K.Heading);
	float Steer = FMath::Clamp(Diff * 2.6f, -1.f, 1.f), Thr = 1.f;
	const float C = Track.Curv[Track.Wrap(K.Idx + Look / 2)], AC = FMath::Abs(C);
	const float MaxS = BaseSpeed * K.Stats.Spd * K.AISkill;
	bool bDrift = K.bDrifting, bDriftP = false;
	if (!K.bDrifting && AC > 0.32f && K.Speed > MaxS * 0.65f && K.Y == 0 && !K.bHopping && FMath::Sign(C) == FMath::Sign(Steer) && FMath::Abs(Steer) > 0.3f) { bDriftP = true; bDrift = true; }
	if (K.bHopping) bDrift = true;
	if (K.bDrifting && (AC < 0.12f || Steer * K.DriftDir < -0.5f)) bDrift = false;
	if (!K.bDrifting && AC > 0.5f && K.Speed > MaxS * 0.8f) Thr = 0.4f;
	// unstick
	if (K.Speed < 3 && Time > 4 && K.SpinT <= 0) K.AIStuckT += Dt; else K.AIStuckT = 0;
	if (K.AIStuckT > 1.2f) { K.AIRevT = 1.f; K.AIStuckT = 0; }
	if (K.AIRevT > 0) { K.AIRevT -= Dt; Thr = -1; Steer = -Steer; }
	// rubber band against the player
	if (!K.bPlayer)
	{
		const double Gap = (Karts[PlayerIdx].Prog - K.Prog) * Track.Step;
		K.AIRubber = Gap > 80 ? 1.08f : Gap > 30 ? 1.03f : Gap < -150 ? 0.93f : Gap < -60 ? 0.97f : 1.f;
	}
	// items
	if (K.Item != EHRItem::None && K.RouletteT <= 0)
	{
		K.AIHoldT += Dt;
		const FHRKart* Ahead = nullptr; const FHRKart* Behind = nullptr;
		for (const FHRKart& O : Karts)
		{
			if (&O == &K) continue;
			if (O.Prog > K.Prog && O.Prog - K.Prog < 30 && FMath::Abs(O.Lat - K.Lat) < 5) Ahead = &O;
			if (O.Prog < K.Prog && K.Prog - O.Prog < 14) Behind = &O;
		}
		bool bUse = false, bBack = false; const float H = K.AIHoldT;
		switch (K.Item)
		{
		case EHRItem::Boba: case EHRItem::Pachinko: if ((Ahead && H > 0.6f) || H > 7) bUse = true; else if (Behind && H > 2) { bUse = true; bBack = true; } break;
		case EHRItem::Wasabi: bUse = H > 1.2f; break;
		case EHRItem::Mochi: case EHRItem::Tofu: bUse = (Behind && H > 2.5f && Time > 8) || H > 12; break;
		case EHRItem::Tea: case EHRItem::Cat: bUse = AC < 0.15f && H > 0.8f; break;
		case EHRItem::Mallet: bUse = (Ahead && H > 0.4f) || H > 6; break;
		default: bUse = H > 1.0f; break;
		}
		if (bUse) { K.AIHoldT = 0; Out.bItem = true; Out.bBack = bBack; }
	}
	Out.Steer = Steer; Out.Throttle = Thr; Out.bDrift = bDrift; Out.bDriftPressed = bDriftP;
	return Out;
}

// ---------------------------------------------------------------- items
void FHRRaceSim::UseItem(int32 KI, bool bBack)
{
	FHRKart& K = Karts[KI]; const EHRItem It = K.Item;
	const FVector2D Fwd = Dir(K.Heading);
	auto Spawn = [&](EHRItem T, float AngOff, float Speed, float Life)
	{
		FHRProjectile P; P.Type = T; P.Owner = KI; P.Idx = K.Idx; P.Life = Life;
		const float A = K.Heading + AngOff + (bBack ? PI : 0.f);
		P.Pos = K.Pos + Dir(A) * (K.Radius() + 1.6f); P.Vel = Dir(A) * (Speed + FMath::Max(0.f, K.Speed) * (bBack ? 0.f : 1.f));
		return Projectiles.Add(P);
	};
	switch (It)
	{
	case EHRItem::Boba: Spawn(EHRItem::Boba, 0, bBack ? 45 : 62, 9); break;
	case EHRItem::Pachinko: for (float O : { -0.2f, 0.f, 0.2f }) Spawn(EHRItem::Pachinko, O, 72, 5); break;
	case EHRItem::Wasabi:
	{
		int32 Target = -1; double Best = 1e18;
		for (int32 i = 0; i < Karts.Num(); ++i) if (i != KI && Karts[i].Prog > K.Prog && Karts[i].Prog - K.Prog < Best) { Best = Karts[i].Prog - K.Prog; Target = i; }
		const int32 P = Spawn(EHRItem::Wasabi, 0, 40, 9); Projectiles[P].Target = Target; break;
	}
	case EHRItem::Firework:
	{
		const TArray<int32> R = Ranking(); int32 Leader = R[0] == KI && R.Num() > 1 ? R[1] : R[0];
		FHRProjectile P; P.Type = EHRItem::Firework; P.Owner = KI; P.Target = Leader; P.Pos = K.Pos; P.Life = 2.4f; Projectiles.Add(P); break;
	}
	case EHRItem::Mochi: case EHRItem::Tofu:
	{
		FHRTrap T; T.Type = It; T.Owner = KI; T.Pos = K.Pos - Fwd * (K.Radius() + 2.5f); T.Radius = It == EHRItem::Mochi ? 1.8f : 5.5f; T.Life = It == EHRItem::Mochi ? 45 : 14;
		Traps.Add(T); break;
	}
	case EHRItem::Mallet:
		for (int32 i = 0; i < Karts.Num(); ++i)
			if (i != KI && FVector2D::Distance(Karts[i].Pos, K.Pos + Fwd * 6.f) < 4.5f) HitKart(i, EHRItem::Mallet, KI);
		break;
	case EHRItem::Dragon:
	{
		FHRProjectile P; P.Type = EHRItem::Dragon; P.Owner = KI; P.Idx = K.Idx; P.Pos = K.Pos; P.Life = 4.5f; Projectiles.Add(P); break;
	}
	case EHRItem::Daruma: K.ShieldT = 15; break;
	case EHRItem::Tea: K.BoostT = FMath::Max(K.BoostT, 1.3f); K.BoostTier = 4; Events.Add({ FHREvent::Boost, KI, -1, EHRItem::Tea, 4 }); break;
	case EHRItem::Cat: K.CatT = 7.5f; K.BoostT = FMath::Max(K.BoostT, 0.6f); K.BoostTier = 4; break;
	default: break;
	}
	Events.Add({ FHREvent::UseItem, KI, -1, It });
	if (It == EHRItem::Tea && K.ItemCount > 1) K.ItemCount--; else { K.Item = EHRItem::None; K.ItemCount = 0; }
}

void FHRRaceSim::HitKart(int32 KI, EHRItem Kind, int32 By)
{
	FHRKart& K = Karts[KI];
	if (K.CatT > 0 || K.HitCD > 0) return;
	if (K.ShieldT > 0) { K.ShieldT = 0; K.HitCD = 0.4f; return; }
	if (K.SpinT > 0.3f && Kind != EHRItem::Firework) return;
	float Spin = 1.f;
	switch (Kind)
	{
	case EHRItem::Boba: Spin = 1.1f; break; case EHRItem::Wasabi: Spin = 1.2f; break; case EHRItem::Pachinko: Spin = 0.8f; break;
	case EHRItem::Mochi: Spin = 0.6f; break; case EHRItem::Firework: Spin = 1.6f; break; case EHRItem::Mallet: Spin = 1.2f; break;
	case EHRItem::Dragon: Spin = 1.3f; break; case EHRItem::Cat: Spin = 1.0f; break; default: break;
	}
	if (Kind == EHRItem::Tofu) { K.StinkT = 2.4f; K.Speed *= 0.75f; }
	else { K.SpinT = Spin; K.Speed *= 0.15f; if (K.bDrifting) EndDrift(K, true, KI); }
	if (Kind == EHRItem::Mochi) K.StuckT = 1.4f;
	K.HitCD = 0.5f;
	Events.Add({ FHREvent::Hit, KI, By, Kind });
}

void FHRRaceSim::UpdateItems(float Dt)
{
	for (int32 p = Projectiles.Num() - 1; p >= 0; --p)
	{
		FHRProjectile& P = Projectiles[p]; P.Life -= Dt; bool bKill = P.Life <= 0;
		if (P.Type == EHRItem::Firework)
		{
			if (Karts.IsValidIndex(P.Target)) { const FVector2D T = Karts[P.Target].Pos; P.Pos = FMath::Lerp(P.Pos, T, FMath::Min(1.f, Dt * 2.2f)); if (P.Life <= 0.15f) { for (int32 i = 0; i < Karts.Num(); ++i) if (FVector2D::Distance(Karts[i].Pos, T) < 6.f) HitKart(i, EHRItem::Firework, P.Owner); bKill = true; } }
			else bKill = true;
		}
		else if (P.Type == EHRItem::Dragon)
		{
			// snakes forward along the centerline at high speed, sweeping the full road width
			const float Adv = 95.f * Dt / Track.Step; P.Lat += Adv; const int32 Steps = (int32)P.Lat; P.Lat -= Steps; P.Idx = Track.Wrap(P.Idx + Steps);
			P.Pos = Track.PointAt(P.Idx, FMath::Sin(P.Life * 4.f) * Track.HalfWidth * 0.5f);
			for (int32 i = 0; i < Karts.Num(); ++i) if (i != P.Owner && FVector2D::Distance(Karts[i].Pos, P.Pos) < 5.5f) HitKart(i, EHRItem::Dragon, P.Owner);
		}
		else
		{
			if (P.Type == EHRItem::Wasabi && Karts.IsValidIndex(P.Target))
			{
				const FVector2D To = (Karts[P.Target].Pos - P.Pos).GetSafeNormal(); const float S = P.Vel.Size();
				P.Vel = (P.Vel.GetSafeNormal() + To * Dt * 3.5f).GetSafeNormal() * FMath::Min(S + 30.f * Dt, 85.f);
			}
			P.Pos += P.Vel * Dt;
			P.Idx = Track.Nearest(P.Pos, P.Idx, 10, 20);
			const float Lat = Track.Lateral(P.Pos, P.Idx), Lim = Track.WallDist - 1.f;
			if (FMath::Abs(Lat) > Lim)
			{
				if (P.Type == EHRItem::Boba && P.Bounces < 6)
				{
					const FVector2D Nrm = Track.Right(P.Idx) * FMath::Sign(Lat);
					P.Vel -= 2.f * FVector2D::DotProduct(P.Vel, Nrm) * Nrm; P.Pos -= Nrm * (FMath::Abs(Lat) - Lim); P.Bounces++;
				}
				else bKill = true;
			}
			for (int32 i = 0; i < Karts.Num() && !bKill; ++i)
			{
				if (i == P.Owner && P.Life > (P.Type == EHRItem::Boba ? 8.4f : 4.6f)) continue; // brief grace so you don't hit yourself
				if (FVector2D::DistSquared(Karts[i].Pos, P.Pos) < FMath::Square(Karts[i].Radius() + 1.f)) { HitKart(i, P.Type, P.Owner); bKill = true; }
			}
		}
		if (bKill) Projectiles.RemoveAtSwap(p);
	}
	for (int32 t = Traps.Num() - 1; t >= 0; --t)
	{
		FHRTrap& T = Traps[t]; T.Life -= Dt; bool bKill = T.Life <= 0;
		for (int32 i = 0; i < Karts.Num() && !bKill; ++i)
		{
			if (FVector2D::DistSquared(Karts[i].Pos, T.Pos) > FMath::Square(T.Radius + Karts[i].Radius() * 0.6f) || Karts[i].Y > 1.f) continue;
			if (T.Type == EHRItem::Tofu) { if (Karts[i].StinkT <= 0) HitKart(i, EHRItem::Tofu, T.Owner); }
			else { HitKart(i, EHRItem::Mochi, T.Owner); bKill = true; }
		}
		if (bKill) Traps.RemoveAtSwap(t);
	}
}
