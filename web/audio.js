// Procedural orchestral music + SFX (Web Audio)
(function () {
  const A = {};
  let ctx = null, master, musicBus, sfxBus, revIn, comp;
  let musicVol = 0.7, sfxVol = 0.8;
  A.ready = false;

  function mkImpulse(sec, decay) {
    const len = ctx.sampleRate * sec, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  let noiseBuf;
  A.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = musicVol * 0.55; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
    const rev = ctx.createConvolver(); rev.buffer = mkImpulse(2.8, 2.6);
    revIn = ctx.createGain(); revIn.gain.value = 0.55; revIn.connect(rev); rev.connect(musicBus);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.ready = true;
    initEngine();
  };
  A.suspend = () => { if (ctx && ctx.state === 'running') ctx.suspend(); };
  A.resume = () => { if (ctx && ctx.state === 'suspended') ctx.resume(); };
  A.setMusicVol = v => { musicVol = v; if (musicBus) musicBus.gain.value = v * 0.55; };
  A.setSfxVol = v => { sfxVol = v; if (sfxBus) sfxBus.gain.value = v; };
  A.getVols = () => [musicVol, sfxVol];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function env(g, t, a, peak, dec, sus, rel, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + dec);
    g.gain.setValueAtTime(Math.max(0.0001, peak * sus), t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
  }
  function noiseSrc(t, dur) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    s.start(t, Math.random()); s.stop(t + dur + 0.05); return s;
  }

  // ---------- instruments ----------
  function taiko(t, v, big) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(big ? 120 : 160, t);
    o.frequency.exponentialRampToValueAtTime(big ? 42 : 70, t + 0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * (big ? 1.0 : 0.6), t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.9 : 0.4));
    o.connect(g); g.connect(musicBus); g.connect(revIn); o.start(t); o.stop(t + 1);
    const n = noiseSrc(t, 0.12), f = ctx.createBiquadFilter(), ng = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = big ? 700 : 1400;
    ng.gain.setValueAtTime(v * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    n.connect(f); f.connect(ng); ng.connect(musicBus);
  }
  function rim(t, v) {
    const n = noiseSrc(t, 0.05), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 2;
    g.gain.setValueAtTime(v * 0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(f); f.connect(g); g.connect(musicBus);
  }
  function strings(t, notes, dur, v) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; f.Q.value = 0.4;
    const g = ctx.createGain(); env(g, t, 0.35, v, 0.4, 0.8, 0.6, dur);
    f.connect(g); g.connect(musicBus); g.connect(revIn);
    for (const m of notes) for (const det of [-9, 0, 8]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + dur + 0.7);
    }
  }
  function brass(t, notes, dur, v) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(2600, t + 0.08); f.frequency.exponentialRampToValueAtTime(900, t + dur);
    const g = ctx.createGain(); env(g, t, 0.03, v, 0.2, 0.6, 0.25, dur);
    f.connect(g); g.connect(musicBus); g.connect(revIn);
    for (const m of notes) for (const det of [-5, 5]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + dur + 0.3);
    }
  }
  function bass(t, m, dur, v) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = mtof(m); o2.frequency.value = mtof(m);
    f.type = 'lowpass'; f.frequency.value = 500;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    env(g, t, 0.01, v, 0.15, 0.7, 0.1, dur);
    o.connect(g); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(musicBus);
    o.start(t); o2.start(t); o.stop(t + dur + 0.2); o2.stop(t + dur + 0.2);
  }
  function pluck(t, m, v) { // koto-like
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'square'; o.frequency.setValueAtTime(mtof(m) * 1.01, t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.05);
    o2.frequency.value = mtof(m);
    f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.6);
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(musicBus); g.connect(revIn);
    o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2);
  }
  function lead(t, m, dur, v, kind, prev) { // shakuhachi (breathy sine) or erhu (bowed saw w/ vibrato + glide)
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = kind === 'erhu' ? 6.2 : 5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(kind === 'erhu' ? 14 : 8, t + Math.min(0.35, dur * 0.6));
    lfo.connect(lg); lg.connect(o.detune);
    if (kind === 'erhu') {
      o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = mtof(m) * 2.2; f.Q.value = 1.1;
    } else { o.type = 'sine'; f.type = 'lowpass'; f.frequency.value = 3000; }
    if (prev && kind === 'erhu') { o.frequency.setValueAtTime(mtof(prev), t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.07); }
    else o.frequency.setValueAtTime(mtof(m), t);
    env(g, t, kind === 'erhu' ? 0.06 : 0.08, v, 0.2, 0.75, 0.25, dur);
    o.connect(f); f.connect(g); g.connect(musicBus); g.connect(revIn);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.4); lfo.stop(t + dur + 0.4);
    if (kind !== 'erhu') { // breath
      const n = noiseSrc(t, dur), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
      nf.type = 'bandpass'; nf.frequency.value = mtof(m) * 2; nf.Q.value = 3;
      env(ng, t, 0.05, v * 0.35, 0.15, 0.3, 0.2, dur);
      n.connect(nf); nf.connect(ng); ng.connect(musicBus);
    }
  }
  function gongChime(t, m, v) { // kulintang / gamelan bronze pot gong
    for (const [r, d, a] of [[1, 1.2, 1], [2.76, 0.5, 0.35], [5.4, 0.25, 0.15]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = mtof(m) * r; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(musicBus); g.connect(revIn); o.start(t); o.stop(t + d + 0.05); }
  }
  function tremolo(t, m, dur, v) { // rondalla bandurria tremolo
    const n = Math.max(2, Math.floor(dur / 0.055)); for (let i = 0; i < n; i++) pluck(t + i * 0.055, m, v * (i === 0 ? 1 : 0.55));
  }
  function synthLead(t, m, dur, v, prev) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(800, t); f.frequency.linearRampToValueAtTime(4200, t + 0.06); f.frequency.exponentialRampToValueAtTime(1400, t + dur);
    env(g, t, 0.01, v, 0.15, 0.6, 0.15, dur); f.connect(g); g.connect(musicBus); g.connect(revIn);
    for (const d of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; if (prev) { o.frequency.setValueAtTime(mtof(prev), t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.05); } else o.frequency.value = mtof(m); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + 0.2); }
  }
  function piri(t, m, dur, v) { // Korean double-reed: nasal square through a bandpass with wide vibrato
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(mtof(m) * 0.97, t); o.frequency.linearRampToValueAtTime(mtof(m), t + 0.12); f.type = 'bandpass'; f.frequency.value = mtof(m) * 3; f.Q.value = 2.2;
    l.frequency.value = 4.5; lg.gain.value = 22; l.connect(lg); lg.connect(o.detune); env(g, t, 0.05, v * 1.3, 0.2, 0.7, 0.2, dur);
    o.connect(f); f.connect(g); g.connect(musicBus); g.connect(revIn); o.start(t); l.start(t); o.stop(t + dur + 0.3); l.stop(t + dur + 0.3);
  }
  function gong(t, v) {
    for (const [fr, d] of [[110, 3], [167, 2.5], [233, 2], [311, 1.6]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = fr;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(musicBus); g.connect(revIn); o.start(t); o.stop(t + d);
    }
  }

  // ---------- composition ----------
  const SCALES = { yo: [0, 2, 5, 7, 9], in: [0, 1, 5, 7, 8], penta: [0, 2, 4, 7, 9], minpenta: [0, 3, 5, 7, 10], major: [0, 2, 4, 5, 7, 9, 11], pelog: [0, 1, 3, 7, 8] };
  function rngf(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function scaleNote(sc, root, deg) { const n = sc.length; const o = Math.floor(deg / n); return root + o * 12 + sc[((deg % n) + n) % n]; }

  let song = null, timer = null, nextT = 0, step = 0;
  function makeSong(cfg) {
    const r = rngf(cfg.seed || 1), sc = SCALES[cfg.scale] || SCALES.penta;
    const minor = cfg.scale === 'in' || cfg.scale === 'minpenta' || cfg.scale === 'pelog';
    // chord roots in semitones relative to root
    const progs = minor ? [[0, 8, 10, 0], [0, 5, 8, 10], [0, 10, 8, 7]] : [[0, 7, 9, 5], [0, 5, 7, 0], [9, 5, 0, 7]];
    const progA = progs[Math.floor(r() * progs.length)], progB = progs[Math.floor(r() * progs.length)];
    function motif(len) { const m = []; let d = 5 + Math.floor(r() * 3); for (let i = 0; i < len; i++) { const rest = r() < 0.18; d += Math.floor(r() * 5) - 2; d = Math.max(3, Math.min(11, d)); const durs = [2, 2, 4, 1, 3, 2]; m.push({ deg: d, dur: durs[Math.floor(r() * durs.length)], rest }); } return m; }
    const mA = motif(10), mB = motif(10);
    function flatten(mot) { // fill 32 sixteenth steps (2 bars)
      const out = []; let s = 0, i = 0;
      while (s < 32) { const n = mot[i % mot.length]; const d = Math.min(n.dur * 2, 32 - s); out.push({ s, d, deg: n.deg, rest: n.rest }); s += d; i++; }
      return out;
    }
    const drumPat = [];
    const patts = ['X..x..X.x.X.x..x', 'X...x.X.X..xX.x.', 'X..X..x.X.xx..X.'];
    const p = patts[Math.floor(r() * patts.length)];
    for (let i = 0; i < 16; i++) drumPat.push(p[i]);
    return { cfg, sc, minor, progA, progB, phA: flatten(mA), phB: flatten(mB), drum: drumPat, bpm: cfg.bpm || 140 };
  }
  let intensity = 1, prevNote = null, musicMode = 'race';
  function scheduleStep(t, st) {
    const s = song, bar = Math.floor(st / 16), sib = st % 16, sec = Math.floor(bar / 8) % 2; // A/B sections of 8 bars
    const root = s.cfg.root, prog = sec ? s.progB : s.progA, chordRoot = root + prog[bar % 4];
    const third = s.minor ? 3 : 4;
    const spb = 60 / s.bpm / 4; // seconds per 16th
    // drums
    const ch = s.drum[sib];
    if (musicMode !== 'menu' || bar % 2 === 0) {
      if (ch === 'X') taiko(t, 0.9 * intensity, true);
      else if (ch === 'x') taiko(t, 0.5 * intensity, false);
      if (intensity > 1.05 && sib % 2 === 1) rim(t, 0.6);
      if (sib % 4 === 2) rim(t, 0.35);
    }
    if (bar % 16 === 0 && sib === 0) gong(t, 0.8);
    // bass
    if (sib % 4 === 0) bass(t, chordRoot - 12, spb * 3.5, 0.32);
    // strings pad per bar
    if (sib === 0) strings(t, [chordRoot, chordRoot + 7, chordRoot + 12, chordRoot + 12 + third], spb * 16, 0.06);
    // brass stabs on section start + epic hits
    if (musicMode !== 'menu' && (sib === 0 || sib === 6 || sib === 12) && bar % 2 === 1) brass(t, [chordRoot + 12, chordRoot + 19, chordRoot + 24], spb * 2, 0.07 * intensity);
    // koto arps
    if (sib % 2 === 0) { const deg = [0, 2, 4, 2, 5, 4, 2, 1][(sib / 2) % 8], nm = scaleNote(s.sc, chordRoot + 12, deg), L = s.cfg.lead;
      if (L === 'kulintang' || L === 'gamelan') gongChime(t, nm + 12, 0.07); else if (L === 'synth') { if (sib % 4 === 2) rim(t, 0.5); pluck(t, nm, 0.08); } else pluck(t, nm, 0.12); }
    if (s.cfg.lead === 'haegeum' || s.cfg.lead === 'piri' || s.cfg.lead === 'gayageum') { if (sib === 6 || sib === 10) taiko(t, 0.35 * intensity, false); }
    // lead melody (2-bar phrases)
    const ph = (sec ? s.phB : s.phA), local = (bar % 2) * 16 + sib;
    const n = ph.find(x => x.s === local);
    if (n && !n.rest && bar % 8 < 7) {
      const m = scaleNote(s.sc, root + 12, n.deg + (bar % 4 >= 2 ? 1 : 0));
      const L = s.cfg.lead, dur = spb * n.d * 0.95;
      if (L === 'koto' || L === 'synthkoto' || L === 'gayageum') { pluck(t, m + 12, 0.2); pluck(t + spb * 0.5, m, 0.12); if (L === 'gayageum') pluck(t + spb * 0.25, m + 7, 0.08); }
      else if (L === 'kulintang' || L === 'gamelan') { gongChime(t, m + 12, 0.16); if (n.d > 2) gongChime(t + spb, m + (L === 'gamelan' ? 19 : 12), 0.08); }
      else if (L === 'rondalla') tremolo(t, m + 12, dur, 0.14);
      else if (L === 'synth') synthLead(t, m + 12, dur, 0.1, prevNote ? prevNote + 12 : null);
      else if (L === 'piri') piri(t, m, dur, 0.16);
      else lead(t, m, dur, 0.16, L === 'erhu' || L === 'haegeum' ? 'erhu' : 'shaku', prevNote);
      prevNote = m;
    }
  }
  function tick() {
    if (!song) return;
    const spb = 60 / (song.bpm * (intensity > 1.05 ? 1.06 : 1)) / 4;
    while (nextT < ctx.currentTime + 0.15) { scheduleStep(nextT, step); nextT += spb; step++; }
  }
  A.playSong = function (cfg, mode) {
    if (!A.ready) return;
    A.stopSong();
    musicMode = mode || 'race'; intensity = 1; prevNote = null;
    song = makeSong(cfg); step = 0; nextT = ctx.currentTime + 0.1;
    if (mode === 'menu') song.bpm = Math.round(song.bpm * 0.72);
    timer = setInterval(tick, 30);
  };
  A.stopSong = function () { if (timer) clearInterval(timer); timer = null; song = null; };
  A.setIntensity = v => { intensity = v; };

  // ---------- SFX ----------
  function tone(type, f0, f1, dur, v, delay = 0) {
    if (!A.ready) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, f0, f1, v, type = 'bandpass', delay = 0, q = 1) {
    if (!A.ready) return;
    const t = ctx.currentTime + delay, n = noiseSrc(t, dur), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(sfxBus);
  }
  A.sfx = function (name, vol = 1) {
    if (!A.ready) return;
    switch (name) {
      case 'beep': tone('square', 660, 660, 0.25, 0.18 * vol); break;
      case 'go': tone('square', 1320, 1320, 0.6, 0.2 * vol); tone('sawtooth', 660, 660, 0.6, 0.1 * vol); break;
      case 'click': tone('triangle', 900, 1200, 0.06, 0.15 * vol); break;
      case 'select': tone('triangle', 600, 600, 0.08, 0.15 * vol); tone('triangle', 900, 900, 0.12, 0.15 * vol, 0.07); break;
      case 'roulette': tone('square', 1500 + Math.random() * 400, 1500, 0.03, 0.05 * vol); break;
      case 'item': [0, 4, 7, 12].forEach((s, i) => tone('triangle', mtof(76 + s), mtof(76 + s), 0.12, 0.14 * vol, i * 0.05)); break;
      case 'box': noise(0.2, 4000, 8000, 0.15 * vol, 'highpass'); tone('sine', 1200, 2400, 0.15, 0.1 * vol); break;
      case 'throw': noise(0.3, 600, 3000, 0.25 * vol); break;
      case 'hit': noise(0.5, 2000, 200, 0.45 * vol, 'lowpass'); tone('sine', 140, 40, 0.4, 0.5 * vol); tone('square', 600, 200, 0.25, 0.1 * vol); break;
      case 'boom': noise(1.0, 3000, 80, 0.6 * vol, 'lowpass'); tone('sine', 90, 30, 0.8, 0.7 * vol); break;
      case 'block': [1200, 1730, 2610].forEach(f => tone('sine', f, f * 0.98, 0.6, 0.1 * vol)); break;
      case 'boost': noise(0.7, 300, 4000, 0.3 * vol); tone('sawtooth', 200, 600, 0.5, 0.08 * vol); break;
      case 'spark1': tone('square', 1800, 1800, 0.06, 0.08 * vol); break;
      case 'spark2': tone('square', 2400, 2400, 0.06, 0.08 * vol); tone('square', 3000, 3000, 0.06, 0.06 * vol, 0.06); break;
      case 'bump': tone('sine', 120, 60, 0.18, 0.35 * vol); noise(0.12, 800, 200, 0.2 * vol, 'lowpass'); break;
      case 'lap': [0, 7, 12].forEach((s, i) => tone('triangle', mtof(72 + s), mtof(72 + s), 0.2, 0.18 * vol, i * 0.09)); break;
      case 'final': [0, 4, 7, 12, 16].forEach((s, i) => tone('sawtooth', mtof(67 + s), mtof(67 + s), 0.22, 0.09 * vol, i * 0.08)); break;
      case 'finish': [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => tone('triangle', mtof(72 + s), mtof(72 + s), 0.25, 0.18 * vol, i * 0.11)); break;
      case 'bell': tone('sine', 1250, 1250, 0.25, 0.12 * vol); tone('sine', 1650, 1650, 0.25, 0.08 * vol, 0.25); break;
      case 'honk': tone('square', 420, 420, 0.12, 0.06 * vol); tone('square', 420, 420, 0.12, 0.06 * vol, 0.18); break;
      case 'splat': noise(0.35, 900, 200, 0.4 * vol, 'lowpass'); tone('sine', 300, 80, 0.3, 0.25 * vol); break;
      case 'puff': noise(0.8, 500, 150, 0.3 * vol, 'lowpass'); break;
      case 'whistle': tone('sine', 800, 2400, 1.4, 0.08 * vol); break;
      case 'cat': [0, 3, 7, 10, 12, 15].forEach((s, i) => tone('triangle', mtof(79 + s), mtof(79 + s), 0.12, 0.12 * vol, i * 0.04)); break;
      case 'shield': tone('sine', 400, 900, 0.3, 0.15 * vol); break;
      case 'thunder': noise(3.2, 400, 40, 0.7 * vol, 'lowpass', 0, 0.7); noise(1.2, 1800, 200, 0.25 * vol, 'lowpass', 0.05); tone('sine', 55, 30, 2.5, 0.35 * vol); break;
      case 'quack': tone('sawtooth', 520, 380, 0.12, 0.08 * vol); tone('sawtooth', 500, 360, 0.12, 0.08 * vol, 0.18); break;
      case 'taiko': tone('sine', 140, 42, 0.7, 0.7 * vol); noise(0.12, 900, 300, 0.4 * vol, 'lowpass'); break;
      case 'whoosh': noise(0.6, 300, 2500, 0.3 * vol, 'bandpass', 0, 0.8); break;
      case 'roar': tone('sawtooth', 160, 70, 0.9, 0.14 * vol); noise(0.9, 600, 200, 0.25 * vol, 'lowpass'); break;
      case 'clang': [880, 1320, 1975].forEach(f => tone('triangle', f, f * 0.97, 0.5, 0.08 * vol)); break;
      case 'drop': tone('sine', 500, 150, 0.2, 0.2 * vol); break;
    }
  };

  // engine + drift loops for the player
  let eng = null;
  function initEngine() {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0;
    const g2 = ctx.createGain(); g2.gain.value = 0.4;
    o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(sfxBus); o1.start(); o2.start();
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2500; nf.Q.value = 4;
    const ng = ctx.createGain(); ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(sfxBus); n.start();
    eng = { o1, o2, f, g, ng, nf };
  }
  A.engine = function (on, speed, boost, drift) {
    if (!eng) return; const t = ctx.currentTime;
    const f = 55 + speed * 2.1 + (boost ? 40 : 0);
    eng.o1.frequency.setTargetAtTime(f, t, 0.05); eng.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    eng.f.frequency.setTargetAtTime(500 + speed * 25, t, 0.08);
    eng.g.gain.setTargetAtTime(on ? 0.05 + Math.min(speed, 60) * 0.0008 : 0, t, 0.1);
    eng.ng.gain.setTargetAtTime(on && drift ? 0.05 : 0, t, 0.05);
  };

  // Für Elise for the garbage truck (public domain, Beethoven)
  const FE = [[76, 1], [75, 1], [76, 1], [75, 1], [76, 1], [71, 1], [74, 1], [72, 1], [69, 2], [0, 1], [60, 1], [64, 1], [69, 1], [71, 2], [0, 1], [64, 1], [68, 1], [71, 1], [72, 2], [0, 1], [64, 1]];
  let feGain = null, feTimer = null, feIdx = 0, feNext = 0;
  A.truckStart = function () {
    if (!A.ready || feTimer) return;
    feGain = ctx.createGain(); feGain.gain.value = 0; feGain.connect(sfxBus);
    feIdx = 0; feNext = ctx.currentTime + 0.1;
    feTimer = setInterval(() => {
      while (feNext < ctx.currentTime + 0.2) {
        const [m, d] = FE[feIdx % FE.length], dur = d * 0.2;
        if (m) {
          const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = mtof(m);
          g.gain.setValueAtTime(0.0001, feNext); g.gain.linearRampToValueAtTime(0.06, feNext + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, feNext + dur * 0.95);
          o.connect(g); g.connect(feGain); o.start(feNext); o.stop(feNext + dur);
        }
        feNext += dur; feIdx++;
      }
    }, 50);
  };
  A.truckVol = v => { if (feGain) feGain.gain.setTargetAtTime(v, ctx.currentTime, 0.1); };
  A.truckStop = function () { if (feTimer) clearInterval(feTimer); feTimer = null; if (feGain) { feGain.disconnect(); feGain = null; } };

  window.AudioFX = A;
})();
