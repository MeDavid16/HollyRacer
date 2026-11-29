// Exports the browser game's data (web/tracks.js) to Unreal/HollyRacer/Content/Data/HollyRacer.json.
// Track centerlines are smoothed and resampled exactly like web/world.js (W.sampleTrack) so both versions share the same layouts.
// Usage (from repo root):  cd web && npm install && cd .. && node Unreal/Tools/export_data.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const require = createRequire(path.join(root, 'web/package.json'));
const T = require('three');
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'web/tracks.js'), 'utf8'), ctx);
const { TRACKS, CUPS, RACERS, KARTS, ITEMS } = ctx.window;
const SCALE = 1.5; // must match W.SCALE in web/world.js
function sample(track) {
  const c = new T.CatmullRomCurve3(track.pts.map(p => new T.Vector3(p[0] * SCALE, 0, p[1] * SCALE)), true, 'centripetal');
  let P = c.getSpacedPoints(Math.round(c.getLength() / 2)).slice(0, -1).map(v => [v.x, v.z]);
  for (let it = 0; it < 80; it++) { const n = P.length, Q = new Array(n); for (let i = 0; i < n; i++) { const a = P[(i - 1 + n) % n], b = P[i], d = P[(i + 1) % n]; Q[i] = [b[0] * 0.5 + (a[0] + d[0]) * 0.25, b[1] * 0.5 + (a[1] + d[1]) * 0.25]; } P = Q; }
  const c2 = new T.CatmullRomCurve3(P.filter((_, i) => i % 4 === 0).map(p => new T.Vector3(p[0], 0, p[1])), true, 'catmullrom', 0.5);
  const N = Math.round(c2.getLength() / 2), pts = c2.getSpacedPoints(N).slice(0, N);
  // three.js is right-handed (Y up): looking down +Z, +X points LEFT. Unreal is left-handed (Z up): looking down +X, +Y points RIGHT.
  // Map web (x, z) -> UE (X = z, Y = -x) so the layout is not mirrored. A web heading h becomes UE yaw -h.
  return pts.map(v => [+(v.z.toFixed(2)), +((-v.x).toFixed(2))]);
}
const out = {
  version: 1, units: 'meters; points are [X, Y] in Unreal axes, spaced ~2 m, closed loop',
  cups: CUPS.map(c => ({ name: c.name, sub: c.sub, color: c.color, tracks: c.tracks })),
  racers: RACERS.map(r => ({ id: r.id, name: r.name, species: r.species, color: r.color, fur: r.fur, fur2: r.fur2, kart: r.kart, spd: r.spd, acc: r.acc, han: r.han, hidden: !!r.hidden })),
  karts: KARTS.map(k => ({ id: k.id, name: k.name, size: k.size, spd: k.spd, acc: k.acc, han: k.han, desc: k.desc, hidden: !!k.hidden })),
  items: Object.entries(ITEMS).map(([id, v]) => ({ id, name: v.name, kind: v.kind, desc: v.desc })),
  tracks: TRACKS.map(t => { const th = t.theme; return {
    id: t.id, cup: t.cup, name: t.name, sub: t.sub, width: t.width, wallOffset: 11, // road half-width = width/2; walls at half-width + 11 m (as in web/world.js)
    theme: { sky: th.sky, fog: th.fog, fogDensity: th.fogDensity, sunColor: th.sun.c, sunIntensity: th.sun.i, sunElevation: th.sun.el, sunAzimuth: th.sun.az,
      ground: th.ground, groundColor: th.groundC, road: th.road, curb: th.curb, wall: th.wall, wallType: th.wallType, night: !!th.night, wet: !!th.wet, exposure: th.exposure ?? 1 },
    music: t.music, hazards: (t.hazards || []).map(h => h.type), points: sample(t) }; }),
};
const dst = path.join(root, 'Unreal/HollyRacer/Content/Data/HollyRacer.json');
fs.writeFileSync(dst, JSON.stringify(out));
console.log('wrote', dst, (fs.statSync(dst).size / 1024).toFixed(0) + ' KB', out.tracks.length, 'tracks', out.tracks.map(t => t.points.length).join(','));
