// Runs the real Unreal-side race simulation (Source/HollyRacer/Private/HRSim.cpp) outside Unreal on all 25 tracks.
#include "HRSim.h"
#include <fstream>
#include <iostream>
// HRData.cpp needs Unreal's JSON module, so the one helper HRSim uses is re-implemented here.
const FHRKartDef* FHRGameDataBundle::FindKart(const FString& Id) const { return Karts.FindByPredicate([&](const FHRKartDef& K) { return K.Id == Id; }); }
int main(int argc, char** argv)
{
	std::ifstream f(argc > 1 ? argv[1] : "data.txt"); if (!f) { std::cerr << "run dump_tracks.mjs first\n"; return 2; }
	FHRGameDataBundle D; int n;
	f >> n; for (int i = 0; i < n; ++i) { FHRRacerDef R; std::string id, name, kart; int h; f >> id >> name >> kart >> R.Spd >> R.Acc >> R.Han >> h; R.Id = id; R.Name = name; R.Kart = kart; R.bHidden = h; D.Racers.Add(R); }
	f >> n; for (int i = 0; i < n; ++i) { FHRKartDef K; std::string id; f >> id >> K.Size >> K.Spd >> K.Acc >> K.Han; K.Id = id; D.Karts.Add(K); }
	f >> n; for (int i = 0; i < n; ++i) { FHRTrackDef T; std::string id; int np; f >> id >> T.Width >> T.WallOffset >> np; T.Id = id; for (int j = 0; j < np; ++j) { double x, y; f >> x >> y; T.Points.Add(FVector2D(x, y)); } D.Tracks.Add(T); }
	int fails = 0;
	for (int t = 0; t < D.Tracks.Num(); ++t)
	{
		FHRRaceSim S; FHRRaceSim::FConfig C; C.TrackIndex = t; C.bPlayerIsAI = true; C.Seed = 1 + t; FString err;
		if (!S.Init(D, C, err)) { std::cout << "init failed " << err << "\n"; return 1; }
		FHRInput none; int steps = 0, hits = 0, items = 0, walls = 0; float maxV = 0;
		while (S.FinishOrder.Num() < S.Karts.Num() && S.Time < 420 && steps++ < 30 * 450)
		{
			S.Step(1.f / 30.f, none);
			for (auto& e : S.Events) { hits += e.Type == FHREvent::Hit; items += e.Type == FHREvent::UseItem; walls += e.Type == FHREvent::WallBump; }
			for (auto& k : S.Karts) maxV = std::max(maxV, k.Speed);
		}
		bool ok = S.FinishOrder.Num() == S.Karts.Num(); for (auto& k : S.Karts) ok &= std::isfinite(k.Pos.X) && std::isfinite(k.Pos.Y);
		double win = ok ? S.Karts[S.FinishOrder[0]].FinishTime : 0, last = ok ? S.Karts[S.FinishOrder.back()].FinishTime : 0;
		ok &= win > 45 && win < 300;
		printf("%-11s %s  lap %5.0fm  win %6.1fs  last %6.1fs  items %3d  hits %3d  wallbumps %4d  vmax %4.1f\n", D.Tracks[t].Id.c_str(), ok ? "OK  " : "FAIL", S.Track.Total, win, last, items, hits, walls, maxV);
		fails += !ok;
	}
	printf(fails ? "%d track(s) FAILED\n" : "all tracks OK\n", fails);
	return fails ? 1 : 0;
}
