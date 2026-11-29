// Converts Content/Data/HollyRacer.json to a flat text file the simcheck harness can read without a JSON library.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const d = JSON.parse(fs.readFileSync(path.join(here, '../../HollyRacer/Content/Data/HollyRacer.json'), 'utf8'));
let o = `${d.racers.length}\n` + d.racers.map(r => `${r.id} ${r.name} ${r.kart} ${r.spd} ${r.acc} ${r.han} ${r.hidden ? 1 : 0}`).join('\n') + '\n';
o += `${d.karts.length}\n` + d.karts.map(k => `${k.id} ${k.size} ${k.spd} ${k.acc} ${k.han}`).join('\n') + '\n';
o += `${d.tracks.length}\n` + d.tracks.map(t => `${t.id} ${t.width} ${t.wallOffset} ${t.points.length}\n` + t.points.map(p => p.join(' ')).join('\n')).join('\n') + '\n';
fs.writeFileSync(path.join(here, 'data.txt'), o);
