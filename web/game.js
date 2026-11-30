// Holly Wu Race Game — main game
(function () {
  const T = THREE, Wd = World, AU = AudioFX;
  const $ = s => document.querySelector(s);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const lerpAng = (a, b, t) => a + wrap(b - a) * t;
  const ORD = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  const fmt = t => { if (!isFinite(t)) return '--:--.--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
  const CC = { 50: { base: 42, ai: 0.9 }, 100: { base: 50, ai: 0.96 }, 150: { base: 58, ai: 1.0 } };
  const store = { get(k, d) { try { const v = localStorage.getItem('lrgp_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('lrgp_' + k, JSON.stringify(v)); } catch (e) { } } };

  // ---------------- settings ----------------
  const settings = Object.assign({ quality: 'auto', music: 0.7, sfx: 0.8, fps: false, cc: 100, camDist: 1, shake: true, steer: 1, laps: 3 }, store.get('settings', {}));
  const saveSettings = () => store.set('settings', settings);
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  if (isTouch) document.body.classList.add('touch');
  const QUAL = {
    high: { pr: Math.min(devicePixelRatio, 2), shadow: 4096, bloom: true, shadows: true },
    medium: { pr: Math.min(devicePixelRatio, 1.5), shadow: 2048, bloom: true, shadows: true },
    low: { pr: 1, shadow: 0, bloom: false, shadows: false },
  };
  const qual = () => QUAL[settings.quality === 'auto' ? (isTouch ? 'medium' : 'high') : settings.quality];

  // ---------------- renderer ----------------
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  document.getElementById('stage').appendChild(renderer.domElement);
  Wd.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 9000);
  let composer = null, bloomPass = null, finalPass = null, dynScale = 1;
  const FinalShader = {
    uniforms: { tDiffuse: { value: null }, sunUV: { value: new T.Vector2(0.5, 0.5) }, sunVis: { value: 0 }, sunTint: { value: new T.Color(1, 0.9, 0.7) }, rain: { value: 0 }, aspect: { value: 1.7 }, exposure: { value: 1 }, boost: { value: 0 }, stink: { value: 0 }, time: { value: 0 }, vign: { value: 0.35 }, flash: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float exposure, boost, stink, time, vign, flash, rain, aspect, sunVis; uniform vec2 sunUV; uniform vec3 sunTint; varying vec2 vUv;
      vec3 drop(vec2 uv, float sc, float t){ vec2 g = uv * vec2(aspect, 1.0) * sc; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
        float h = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); float life = fract(t * (0.12 + h * 0.1) + h * 7.0);
        vec2 c = vec2(h - 0.5, fract(h * 7.31) - 0.5) * 0.55; c.y -= life * life * 0.35 * step(0.6, h);
        float r = 0.1 + 0.16 * fract(h * 13.1); float d = length((f - c) * vec2(1.0, 0.85));
        float m = smoothstep(r, r * 0.55, d) * smoothstep(1.0, 0.75, life) * step(0.45, fract(h * 3.7));
        return vec3((f - c) * m, m); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
      vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c,vec3(1.0/2.4))-0.055, step(vec3(0.0031308),c)); }
      void main(){ vec2 uv=vUv;
        if(stink>0.0) uv += vec2(sin(uv.y*22.0+time*3.0), cos(uv.x*18.0+time*2.4))*0.005*stink;
        float dm = 0.0;
        if (rain > 0.01) { vec3 d1 = drop(uv, 7.0, time), d2 = drop(uv + 0.37, 13.0, time * 1.3); vec2 off = (d1.xy * 0.09 + d2.xy * 0.05) * rain; uv -= off; dm = max(d1.z, d2.z * 0.7) * rain; }
        vec3 col = texture2D(tDiffuse, uv).rgb;
        col = mix(col, col * 1.12 + 0.02, dm * 0.5);
        if(boost>0.01){ vec2 d=uv-0.5; float m=smoothstep(0.15,0.6,length(d)); vec3 acc=col; for(int i=1;i<6;i++){ acc+=texture2D(tDiffuse, uv-d*float(i)*0.014*boost*m).rgb; } col=acc/6.0; }
        if (sunVis > 0.001) {
          // god rays: march toward the sun and gather bright, unoccluded sky
          vec2 dir = (sunUV - vUv) / 32.0; vec2 sp = vUv; float acc = 0.0, wgt = 1.0;
          for (int i = 0; i < 32; i++) { sp += dir; vec3 s2 = texture2D(tDiffuse, clamp(sp, 0.0, 1.0)).rgb; acc += max(dot(s2, vec3(0.3, 0.6, 0.1)) - 1.4, 0.0) * wgt; wgt *= 0.95; }
          col += sunTint * acc * 0.022 * sunVis;
          // lens flare ghosts along the sun-centre axis
          vec2 axis = vec2(0.5) - sunUV; float occl = clamp(dot(texture2D(tDiffuse, sunUV).rgb, vec3(0.33)) / 6.0, 0.0, 1.0);
          for (int i = 0; i < 4; i++) { float k = 0.45 + float(i) * 0.38; vec2 g = sunUV + axis * k * 2.0; float r = 0.03 + float(i) * 0.018; float m = smoothstep(r, r * 0.4, length((vUv - g) * vec2(aspect, 1.0)));
            col += sunTint * vec3(0.6 + 0.2 * float(i), 0.7, 1.0 - 0.15 * float(i)) * m * 0.09 * sunVis * occl; }
          float halo = smoothstep(0.42, 0.36, abs(length((vUv - sunUV) * vec2(aspect, 1.0)) - 0.38)) * 0.0; col += halo;
        }
        col *= exposure; col = aces(col);
        col = mix(col, col*vec3(0.8,1.04,0.7)+vec3(0.02,0.05,0.0), stink*0.4);
        float v = smoothstep(0.95,0.3,length((vUv-0.5)*vec2(1.0,0.85))); col *= mix(1.0-vign, 1.0, v);
        col += flash;
        gl_FragColor = vec4(toSRGB(col),1.0); }`
  };
  function setupPipeline() {
    const q = qual();
    renderer.setPixelRatio(q.pr * dynScale);
    renderer.shadowMap.enabled = q.shadows;
    if (q.bloom && T.EffectComposer && T.UnrealBloomPass) {
      renderer.toneMapping = T.NoToneMapping; renderer.outputEncoding = T.LinearEncoding;
      const w = innerWidth, h = innerHeight;
      const RT = renderer.capabilities.isWebGL2 && T.WebGLMultisampleRenderTarget ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget;
      const rt = new RT(w * renderer.getPixelRatio(), h * renderer.getPixelRatio(), { type: T.HalfFloatType, format: T.RGBAFormat });
      if (composer) composer.renderTarget1.dispose(), composer.renderTarget2.dispose();
      composer = new T.EffectComposer(renderer, rt);
      composer.addPass(new T.RenderPass(scene, camera));
      bloomPass = new T.UnrealBloomPass(new T.Vector2(w / 2, h / 2), 0.7, 0.55, 0.9);
      composer.addPass(bloomPass);
      finalPass = new T.ShaderPass(FinalShader); composer.addPass(finalPass);
      composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    } else {
      composer = null; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputEncoding = T.sRGBEncoding;
    }
    scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
    applyLook();
  }
  function applyLook() {
    const th = world && world.theme; if (!th) return;
    const ex = (th.exposure || 1) * 0.92;
    if (composer) { finalPass.uniforms.sunTint.value.set(th.sun.c).convertSRGBToLinear(); finalPass.uniforms.exposure.value = ex; bloomPass.threshold = th.night ? 0.85 : 1.6; bloomPass.strength = th.night ? 0.8 : 0.3; bloomPass.radius = th.night ? 0.55 : 0.4; }
    else renderer.toneMappingExposure = ex * 0.62;
  }
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); }
  });

  // ---------------- input ----------------
  const keys = new Set(); const pressed = new Set();
  addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && state !== 'menu') e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code); keys.add(e.code); AU.init();
    if (e.code === 'KeyM' && !e.repeat) { settings.music = settings.music > 0 ? 0 : 0.7; AU.setMusicVol(settings.music); saveSettings(); tip(settings.music ? 'Music on' : 'Music muted (M)'); }
    if ((e.code === 'Escape' || e.code === 'KeyP') && (state === 'race' || state === 'countdown' || state === 'intro')) { if (state === 'intro') introT = 99; else togglePause(); }
    else if (e.code === 'Escape' && state === 'paused') togglePause();
    if (state === 'intro' && (e.code === 'Enter' || e.code === 'Space')) introT = 99;
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); if (state === 'race' || state === 'countdown') togglePause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); if (state === 'race' || state === 'countdown') togglePause(); else AU.suspend && AU.suspend(); } else if (state !== 'paused') AU.resume && AU.resume(); });
  const touch = { left: 0, right: 0, drift: 0, item: 0, brake: 0, itemEdge: false, driftEdge: false };
  let gpPrev = {};
  function readInput() {
    const k = c => keys.has(c), p = c => pressed.has(c);
    let steer = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0);
    let thr = (k('ArrowUp') || k('KeyW') ? 1 : 0) - (k('ArrowDown') || k('KeyS') ? 1 : 0);
    let drift = k('Space') || k('ShiftLeft') || k('ShiftRight');
    let driftP = p('Space') || p('ShiftLeft') || p('ShiftRight');
    let item = p('KeyE') || p('KeyX') || p('KeyJ') || p('ControlLeft') || p('Enter');
    let back = (k('ArrowDown') || k('KeyS'));
    let look = k('KeyC') || k('KeyR');
    // touch
    if (isTouch && (touch.left || touch.right || touch.drift || touch.brake || touch.used)) {
      touch.used = true; steer += touch.right - touch.left; thr = touch.brake ? -1 : 1; drift = drift || !!touch.drift; driftP = driftP || touch.driftEdge; item = item || touch.itemEdge; back = back || !!touch.brake;
      touch.driftEdge = touch.itemEdge = false;
    }
    // gamepad
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of gps) {
      if (!g) continue; const b = i => g.buttons[i] && g.buttons[i].pressed, bv = i => g.buttons[i] ? g.buttons[i].value : 0;
      const ax = Math.abs(g.axes[0]) > 0.15 ? g.axes[0] : 0; steer += ax + (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
      const gt = Math.max(b(0) ? 1 : 0, bv(7)) - Math.max(b(2) ? 1 : 0, bv(6)); if (gt) thr = gt;
      const dr = b(5); drift = drift || dr; if (dr && !gpPrev.dr) driftP = true;
      const it = b(4) || b(1); if (it && !gpPrev.it) item = true;
      if (b(9) && !gpPrev.st && (state === 'race' || state === 'paused')) togglePause();
      look = look || b(3); back = back || bv(6) > 0.5 || g.axes[1] > 0.6;
      gpPrev = { dr, it, st: b(9) }; break;
    }
    pressed.clear();
    return { steer: clamp(steer, -1, 1), throttle: clamp(thr, -1, 1), drift, driftP, item, back, look };
  }

  // ---------------- particles ----------------
  const fxAdd = new Wd.Particles(1800, true), fxNorm = new Wd.Particles(900, false);
  const LC = (h, k = 1) => Wd.linColor(h, k);
  const COL = { spark1: LC('#4ab8ff', 4), spark2: LC('#ff9a2a', 4), spark3: LC('#ff4aff', 4), flame: LC('#ff8a2a', 3), dust: LC('#b8a888'), smoke: LC('#888888'), white: LC('#ffffff', 3), gold: LC('#ffd23f', 3), green: LC('#8adf4a', 1), boba: LC('#3a2010'), red: LC('#ff3a2a', 4), steam: LC('#ffffff', 1) };

  // ---------------- Holly Wu easter eggs ----------------
  let hollyOn = !!store.get('holly', false);
  const foundBerries = new Set(store.get('berries', []));
  const HOLLY_IDX = RACERS.findIndex(r => r.id === 'redpanda');
  let noticeTO = 0;
  function notice(msg) { const el = $('#notice'); el.textContent = msg; el.className = 'show'; clearTimeout(noticeTO); noticeTO = setTimeout(() => el.className = '', 3600); }
  function unlockHolly(why) {
    if (hollyOn) { notice('Holly is already racing with you! ♥'); return; }
    hollyOn = true; store.set('holly', true); AU.init(); AU.sfx('finish');
    notice(why === 'code' ? 'Hi Holly! Secret racer unlocked: Holly the Red Panda' : '10 holly berries! Secret racer unlocked: Holly the Red Panda');
    if (menuKart) { menuKart.karts[HOLLY_IDX] && (menuKart.karts[HOLLY_IDX].root.visible = true); }
    if (state === 'menu' && menuEl.className === 'm-title') titleScreen();
  }
  let codeBuf = '';
  addEventListener('keydown', e => { if (e.key && e.key.length === 1) { codeBuf = (codeBuf + e.key.toUpperCase()).slice(-5); if (codeBuf === 'HOLLY' && (state === 'menu' || state === 'paused' || state === 'results')) unlockHolly('code'); } });
  const trackLen = {}; const tLen = i => trackLen[i] || (trackLen[i] = Wd.sampleTrack(TRACKS[i]).total);
  const hollyRecord = (i, cc) => Math.round((3 * tLen(i) / ((CC[cc || pendingCfg.cc] || CC[100]).base * 1.05) + 1.8) * 100) / 100;
  const TIPS = [
    'Hold Space (or DRIFT) while steering to drift. Blue, orange, then pink sparks mean a bigger boost.',
    'Press the gas just before GO for a rocket start.',
    'Racers at the back get the best items. Never give up!',
    'Rumor has it Holly Wu has never lost on Sakura Shrine Circuit.',
    `Three holly berries hide on the shoulders of every track. Can you find all ${TRACKS.length * 3}?`,
    'Legend says typing a certain name on the title screen wakes someone up…',
    "Holly's favourite item is the Lucky Cat Rush. Obviously.",
    'Look for HOLLY WU painted somewhere on every track.',
    'Hold C to look behind you. Hold ↓ while using an item to throw it backwards.',
    'Stop for the crossing lights. The 8:15 express does not.',
    'Daruma never fall down. You will, if you hit one at full speed.',
    "Holly's Omamori charms block three hits. She made them herself.",
    'The Holly Wreath Wheel rolls straight through everyone. Holly approves.',
    'Spot the HOLLY WU blimp circling every track.',
    'Pick any character with any kart: small karts accelerate fast, big ones shove others aside.',
    'Wagasa Umbrella blocks everything for 8 seconds. Even Holly’s wreath.',
    'Ninja Smoke makes you vanish. Items and racers pass right through.',
    'Holly says: drift early, drift often.',
    'Five cups, 25 tracks: Japan, Taiwan, Korea, Singapore and the Philippines. Holly has raced them all.',
    'In Seoraksan, black ice will spin you. In Mayon, the lava vents will launch you.',
    'Jeepneys stop wherever they like. So does the carabao.',
  ];

  // ---------------- game state ----------------
  let state = 'boot', world = null, race = null, introT = 0, cdT = 0, frameT = 0, gtime = 0;
  let menuKart = null; const cam = { yaw: 0, shake: 0, fov: 70, pos: new T.Vector3(), look: new T.Vector3() };
  const NONE = { steer: 0, throttle: 0, drift: false, driftP: false, item: false, back: false, look: false };
  let gp = null; // grand prix state
  let pendingCfg = { mode: 'gp', cup: 0, track: 0, racer: store.get('racer', 0), kart: store.get('kart', null), cc: settings.cc };
  if (!pendingCfg.kart || !KARTS.some(k => k.id === pendingCfg.kart)) pendingCfg.kart = RACERS[pendingCfg.racer].kart;

  function clearWorld() {
    if (!world) return;
    AU.truckStop();
    scene.remove(world.root); world.dispose();
    race = null; world = null; menuKart = null;
    scene.remove(fxAdd.points); scene.remove(fxNorm.points);
  }
  let skid = null;
  function makeSkid() {
    const N = 1400, g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const mat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: T.MultiplyBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const im = new T.InstancedMesh(g, mat, N); im.frustumCulled = false; im.renderOrder = 1; const col = new T.Color(1, 1, 1), m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < N; i++) { m4.makeScale(0, 0, 0); im.setMatrixAt(i, m4); im.setColorAt(i, col); }
    const born = new Float32Array(N).fill(-99), dark = world && world.theme.wet ? 0.7 : 0.42; let head = 0, fadeT = 0;
    return { mesh: im,
      add(x0, z0, x1, z1, w, t) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 0.05 || L > 4) return; q.setFromAxisAngle(up, Math.atan2(dx, dz)); m4.compose(v.set((x0 + x1) / 2, 0.05, (z0 + z1) / 2), q, sc.set(w, 1, L + 0.08)); im.setMatrixAt(head, m4); im.setColorAt(head, col.setScalar(dark)); born[head] = t; head = (head + 1) % N; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; },
      update(t, dt) { fadeT += dt; if (fadeT < 0.3) return; fadeT = 0; for (let i = 0; i < N; i++) { const a = t - born[i]; if (a < 0 || a > 22) continue; const f = Math.min(1, Math.max(0, (a - 10) / 12)); im.setColorAt(i, col.setScalar(dark + (1 - dark) * f)); } im.instanceColor.needsUpdate = true; } };
  }
  let _poolMat = null;
  function headlightPool() {
    if (!_poolMat) { const t = Wd.ctex(128, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h * 0.92, 4, w / 2, h * 0.6, h * 0.62); gr.addColorStop(0, 'rgba(255,240,205,1)'); gr.addColorStop(0.45, 'rgba(255,230,180,0.45)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); _poolMat = new T.MeshBasicMaterial({ map: t, color: new T.Color(0.3, 0.28, 0.23), transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); _poolMat.userData.keep = true; t.userData = { keep: true }; }
    const g = new T.PlaneGeometry(6.5, 13); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); const p = new T.Mesh(g, _poolMat); p.position.set(0, 0.06, 8.6); p.renderOrder = 2; return p;
  }
  function buildWorld(ti, mirror) {
    clearWorld();
    const track = mirror ? Object.assign({}, TRACKS[ti], { pts: TRACKS[ti].pts.map(([x, z]) => [-x, z]), mirrored: true }) : TRACKS[ti]; const q = qual();
    world = Wd.build(track, renderer, { shadows: q.shadows, shadowSize: q.shadow });
    Wd.linearize(world.root);
    scene.add(world.root); scene.fog = world.fog; scene.environment = null;
    scene.add(fxAdd.points); scene.add(fxNorm.points); fxAdd.clear(); fxNorm.clear();
    world.ti = ti; world.mirror = !!mirror;
    skid = makeSkid(); world.root.add(skid.mesh);
    renderer.shadowMap.needsUpdate = true;
    applyLook();
    return world;
  }

  // ---------------- karts ----------------
  function makeKartEntity(ri, isPlayer, slot, kartId) {
    const rc = RACERS[ri], m = Wd.makeKart(rc, slot + 1, world.env, kartId || rc.kart);
    const KD = KARTS.find(x => x.id === (kartId || rc.kart)) || { spd: 0, acc: 0, han: 0, size: 1 };
    const cs = v => clamp(v, 1, 6);
    if (world.theme.night) { m.pool = headlightPool(); m.root.add(m.pool); }
    Wd.linearize(m.root);
    world.root.add(m.root);
    const S = world.S, N = S.N;
    const row = Math.floor(slot / 2), side = slot % 2 ? 1 : -1;
    const idx = (N - 4 - row * 5) % N;
    const lat = side * world.halfW * 0.35;
    const x = S.px[idx] - S.tz[idx] * lat - S.tx[idx] * (slot % 2) * 2.5, z = S.pz[idx] + S.tx[idx] * lat - S.tz[idx] * (slot % 2) * 2.5;
    const h = Math.atan2(S.tx[idx], S.tz[idx]);
    const k = {
      ri, rc, isPlayer, m, slot, pos: new T.Vector3(x, 0, z), h, speed: 0, y: 0, vy: 0, hopping: false,
      drift: { on: false, dir: 0, t: 0, tier: 0 }, boostT: 0, boostTier: 0, item: null, itemCount: 0, roulette: 0, rouletteItem: null,
      shieldT: 0, catT: 0, spinT: 0, spinA: 0, stuckT: 0, stinkT: 0, launchT: 0, idx, lat, lap: 0, passedHalf: true, prog: 0,
      finished: false, finishTime: 0, rank: slot, steerVis: 0, offroad: false, wallCD: 0, wrongT: 0, hitCD: 0, lastHitBy: null,
      stats: { spd: 0.95 + cs(rc.spd + KD.spd) * 0.02, acc: 20 + cs(rc.acc + KD.acc) * 4.5, turn: 1.55 + cs(rc.han + KD.han) * 0.1 }, size: m.size || 1, rad: 1.55 * (m.size || 1), mass: Math.pow(m.size || 1, 3),
      ai: { lane: lat, laneTarget: lat, laneT: 1 + Math.random() * 2, skill: 1, rubber: 1, itemT: 0, stuckT: 0, revT: 0, holdT: 0 },
    };
    k.m.root.position.copy(k.pos); k.m.root.rotation.y = h;
    return k;
  }

  function startRace(cfg) {
    state = 'loading'; showLoading(true, TRACKS[cfg.track].name);
    setTimeout(() => {
      buildWorld(cfg.track, cfg.mirror);
      const tt = cfg.mode === 'tt';
      const order = [];
      if (tt) order.push(cfg.racer);
      else {
        let others = RACERS.map((_, i) => i).filter(i => i !== cfg.racer && (hollyOn || !RACERS[i].hidden));
        for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; } others = others.slice(0, 7);
        if (gp && gp.race > 0) { if (gp.field) others = gp.field.filter(i => i !== cfg.racer); const pts = gp.points; const all = [...others, cfg.racer].sort((a, b) => pts[b] - pts[a]); order.push(...all); }
        else { order.push(...others); order.push(cfg.racer); }
      }
      if (gp && !gp.field) gp.field = order.slice();
      const karts = order.map((ri, slot) => makeKartEntity(ri, ri === cfg.racer, slot, ri === cfg.racer ? cfg.kart : null));
      world.berries.forEach(b => { b.found = foundBerries.has(b.id); b.g.visible = !b.found; });
      const ccv = CC[cfg.cc] || CC[100];
      const skills = [0.985, 0.975, 0.965, 0.955, 0.945, 0.935, 0.925];
      karts.filter(k => !k.isPlayer).forEach((k, i) => { k.ai.skill = skills[(i * 3 + cfg.track) % 7] * ccv.ai; });
      race = { cfg, karts, player: karts.find(k => k.isPlayer), proj: [], traps: [], time: 0, laps: (cfg.mode === 'gp' || cfg.mode === 'daily') ? 3 : (settings.laps || 3), finishOrder: [], base: ccv.base, endT: 0, finalLap: false, msgs: [], tt, startBoostWindow: false, thrDuring: 0 };
      if (tt) { race.player.item = 'tea'; race.player.itemCount = 3; }
      race.worstRank = 0; race.pHits = 0; race.pScore = 0; ghostSetup();
      world.boxes.forEach(b => b.respawn = tt ? 1e9 : 0);
      buildMinimap();
      prewarm();
      showLoading(false);
      showMenu(null); $('#hud').hidden = false; setTouch(true);
      state = 'intro'; introT = 0;
      cam.yaw = race.player.h; cam.pos.set(race.player.pos.x, 60, race.player.pos.z);
      showBanner(TRACKS[cfg.track].name, (cfg.mode === 'gp' ? `${CUPS[cfg.cup].name} · Race ${gp.race + 1}/5` : cfg.mode === 'tt' ? 'Time Trial' : cfg.mode === 'daily' ? 'Daily Challenge: ' + dailyGoalText(cfg.daily) : 'Quick Race') + ` · ${cfg.cc}cc` + (cfg.mirror ? ' · Mirror' : ''));
      AU.playSong(TRACKS[cfg.track].music, 'race');
      if (world.hazards.some(h => h.type === 'truck')) AU.truckStart();
      updateHUD(true);
    }, 60);
  }

  // ---------------- physics ----------------
  const tmpV = new T.Vector3();
  function trackUpdate(k) {
    const S = world.S, N = S.N;
    const prev = k.idx;
    k.idx = Wd.nearest(S, k.pos.x, k.pos.z, k.idx, 25, 45);
    const i = k.idx, rx = -S.tz[i], rz = S.tx[i];
    const dx = k.pos.x - S.px[i], dz = k.pos.z - S.pz[i];
    k.lat = dx * rx + dz * rz;
    const along = dx * S.tx[i] + dz * S.tz[i];
    // lap logic
    if (prev > N * 0.8 && i < N * 0.2) { if (k.passedHalf) { k.lap++; k.passedHalf = false; onLap(k); } else k.lap++; }
    else if (prev < N * 0.2 && i > N * 0.8) { k.lap--; }
    if (i > N * 0.4 && i < N * 0.6) k.passedHalf = true;
    k.prog = k.lap * N + i + along / S.step;
    // walls
    const lim = world.wallD - 1.3;
    if (Math.abs(k.lat) > lim) {
      const s = Math.sign(k.lat), over = Math.abs(k.lat) - lim;
      k.pos.x -= rx * s * over; k.pos.z -= rz * s * over; k.lat = s * lim;
      const th = Math.atan2(S.tx[i], S.tz[i]); const fwdDot = Math.cos(wrap(k.h - th));
      const hitAng = Math.abs(Math.sin(wrap(k.h - th)));
      if (k.wallCD <= 0 && Math.abs(k.speed) > 8 && hitAng > 0.12) { k.speed *= 0.55 + 0.4 * (1 - hitAng); k.wallCD = 0.35; if (k.isPlayer) { AU.sfx('bump'); cam.shake = Math.max(cam.shake, 0.25); } for (let n = 0; n < 6; n++) fxAdd.emit(k.pos.x + rx * s * 1.2, 0.6, k.pos.z + rz * s * 1.2, (Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8, 0.35, 0.35, 0.05, COL.white, 14, 2); }
      if (fwdDot > 0) k.h = lerpAng(k.h, th, 0.12); else k.h = lerpAng(k.h, th + Math.PI, 0.12);
      if (k.drift.on && Math.sign(-k.drift.dir) === s) endDrift(k, true);
    }
    k.offroad = Math.abs(k.lat) > world.halfW + 1.6 && k.y < 0.3;
    // pillar colliders
    for (const c of world.colliders) { const ddx = k.pos.x - c.x, ddz = k.pos.z - c.z, d2 = ddx * ddx + ddz * ddz, rr = c.r + 1.4; if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1; k.pos.x = c.x + ddx / d * rr; k.pos.z = c.z + ddz / d * rr; if (k.wallCD <= 0) { k.speed *= 0.5; k.wallCD = 0.3; if (k.isPlayer) AU.sfx('bump'); } } }
  }
  function endDrift(k, cancel) {
    const d = k.drift; if (!d.on) return; d.on = false;
    if (!cancel && d.tier > 0) { k.boostT = Math.max(k.boostT, [0, 0.7, 1.15, 1.7][d.tier]); k.boostTier = d.tier; if (k.isPlayer) { AU.sfx('boost'); if (d.tier >= 3) stick('pink'); } }
    d.t = 0; d.tier = 0;
  }
  function giveBoost(k, t) { k.boostT = Math.max(k.boostT, t); k.boostTier = 4; if (k.isPlayer) AU.sfx('boost'); }

  function updateKart(k, dt, inp) {
    const st = k.stats, S = world.S;
    k.wallCD -= dt; k.hitCD -= dt;
    let maxS = race.base * st.spd * (k.isPlayer ? 1 : k.ai.skill * k.ai.rubber);
    if (k.finished && k.isPlayer) maxS *= 0.85;
    if (k.spinT > 0) { k.spinT -= dt; inp = NONE; k.spinA += dt * 13; if (k.drift.on) endDrift(k, true); } else k.spinA = lerpAng(k.spinA % (Math.PI * 2), 0, Math.min(1, dt * 10));
    let lim = maxS;
    if (k.offroad && k.boostT <= 0 && k.catT <= 0) lim *= 0.52;
    if (k.boostT > 0) { lim *= 1.3; k.boostT -= dt; }
    if (k.catT > 0) { lim *= 1.2; k.catT -= dt; if (k.catT <= 0 && k.isPlayer) AU.setIntensity(race.finalLap ? 1.15 : 1); }
    if (k.stinkT > 0) { lim *= 0.78; k.stinkT -= dt; }
    if (k.stuckT > 0) { lim *= 0.3; k.stuckT -= dt; }
    if (k.shieldT > 0) k.shieldT -= dt;
    const boosting = k.boostT > 0 || k.catT > 0;
    // longitudinal
    if (k.spinT > 0) k.speed *= Math.exp(-3 * dt);
    else if (boosting && k.speed < lim) k.speed = Math.min(lim, k.speed + 70 * dt);
    else if (inp.throttle > 0) {
      if (k.speed < lim) k.speed = Math.min(lim, k.speed + st.acc * dt * inp.throttle * (1 - 0.5 * Math.max(0, k.speed) / lim));
      else k.speed = Math.max(lim, k.speed - 28 * dt);
    } else if (inp.throttle < 0) {
      if (k.speed > 0) k.speed = Math.max(0, k.speed - 55 * dt); else k.speed = Math.max(-15, k.speed - 20 * dt);
    } else { k.speed *= Math.exp(-0.9 * dt); if (k.speed > lim) k.speed = Math.max(lim, k.speed - 28 * dt); }
    // steering
    if (k.isPlayer && !window.__game.autopilot) { const tgt = inp.steer; k.steerIn = k.steerIn || 0; const sm = [0.7, 1, 1.4][settings.steer ?? 1] || 1; const rate = (Math.sign(tgt) !== Math.sign(k.steerIn) && tgt !== 0 ? 12 : 7) * sm; k.steerIn += clamp(tgt - k.steerIn, -rate * dt, rate * dt); inp = Object.assign({}, inp, { steer: k.steerIn }); }
    const sp = Math.abs(k.speed), grip = Math.min(1, sp / 9);
    k.steerVis += (inp.steer - k.steerVis) * Math.min(1, dt * 10);
    let yaw;
    if (k.drift.on) {
      const d = k.drift.dir, amt = 0.55 + 0.5 * (inp.steer * d + 1) / 2;
      yaw = -d * st.turn * amt * 1.08;
      k.drift.t += dt * (0.7 + 0.7 * Math.max(0, inp.steer * d));
      const tier = k.drift.t > 2.7 ? 3 : k.drift.t > 1.6 ? 2 : k.drift.t > 0.75 ? 1 : 0;
      if (tier > k.drift.tier) { k.drift.tier = tier; if (k.isPlayer) AU.sfx(tier === 1 ? 'spark1' : 'spark2'); }
      if (!inp.drift || sp < 13) endDrift(k);
    } else yaw = -inp.steer * st.turn * grip * (1 - 0.3 * Math.min(1, sp / maxS)) * (k.speed < -0.5 ? -1 : 1);
    if (k.hopping) yaw *= 1.15;
    k.h = wrap(k.h + yaw * dt);
    // hop / drift
    if (inp.driftP && k.y < 0.05 && k.spinT <= 0 && !k.drift.on) { k.vy = 5.2; k.hopping = true; }
    k.vy -= 32 * dt; k.y += k.vy * dt;
    if (k.y <= 0) {
      if (k.vy < -9 && k.isPlayer) { AU.sfx('bump', 0.6); cam.shake = 0.2; }
      k.y = 0; k.vy = 0;
      if (k.hopping) { k.hopping = false; if (inp.drift && Math.abs(inp.steer) > 0.2 && sp > 15) { k.drift.on = true; k.drift.dir = Math.sign(inp.steer); k.drift.t = 0; k.drift.tier = 0; } }
    }
    // move
    const ang = k.h + (k.drift.on ? k.drift.dir * 0.3 : 0);
    k.pos.x += Math.sin(ang) * k.speed * dt; k.pos.z += Math.cos(ang) * k.speed * dt;
    trackUpdate(k);
    // wrong way
    const th = Math.atan2(S.tx[k.idx], S.tz[k.idx]);
    if (Math.cos(wrap(k.h - th)) < -0.3 && k.speed > 5) k.wrongT += dt; else k.wrongT = 0;
  }

  function respawnKart(k) {
    const S = world.S, i = (k.idx + 6) % S.N;
    k.pos.set(S.px[i], 0, S.pz[i]); k.h = Math.atan2(S.tx[i], S.tz[i]); k.speed = 0; k.y = 0; k.vy = 0; k.spinT = 0; k.stuckT = 0; k.idx = i; k.ai.revT = 0; k.ai.stuckT = 0;
    k.shieldT = Math.max(k.shieldT, 2); burst(k.pos, COL.gold, 20);
    if (k.isPlayer) { toast('Back on track!', true); cam.yaw = k.h; }
  }
  function kartCollisions(dt) {
    const ks = race.karts;
    for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
      const A = ks[a], B = ks[b]; const dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z, d2 = dx * dx + dz * dz;
      const RR = (A.rad || 1.55) + (B.rad || 1.55); if (d2 > RR * RR || Math.abs(A.y - B.y) > 2 || A.ninjaT > 0 || B.ninjaT > 0) continue;
      const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d, ov = RR - d, mA = A.mass || 1, mB = B.mass || 1, wA = mB / (mA + mB), wB = mA / (mA + mB);
      A.pos.x -= nx * ov * wA; A.pos.z -= nz * ov * wA; B.pos.x += nx * ov * wB; B.pos.z += nz * ov * wB;
      if (A.catT > 0 && B.catT <= 0) hitKart(B, 'ram', A); else if (B.catT > 0 && A.catT <= 0) hitKart(A, 'ram', B);
      else {
        if (A.shieldT > 0 && B.shieldT <= 0) { B.speed *= 0.6; B.pos.x += nx * 0.6; B.pos.z += nz * 0.6; }
        else if (B.shieldT > 0 && A.shieldT <= 0) { A.speed *= 0.6; A.pos.x -= nx * 0.6; A.pos.z -= nz * 0.6; }
        const avg = (A.speed + B.speed) / 2; A.speed = A.speed * 0.85 + avg * 0.15; B.speed = B.speed * 0.85 + avg * 0.15;
        if ((A.isPlayer || B.isPlayer) && A.hitCD <= 0) { AU.sfx('bump', 0.7); A.hitCD = 0.3; cam.shake = Math.max(cam.shake, 0.12); }
      }
    }
  }

  // ---------------- hits & messages ----------------
  const HIT_MSG = {
    boba: 'Bonked by a boba pearl!', wasabi: "Wasabi'd! Sinuses fully cleared.", pachinko: 'Pachinko jackpot… for them.',
    mochi: 'Stuck in mochi!', tofu: 'That smell is… aromatic.', firework: 'Happy festival! You got launched.', ram: 'Flattened by a Lucky Cat!',
    train: 'The train had right of way. It always does.', rush: 'Pushed onto the 8:15 express!', bullet: 'Out-raced by a bullet train.',
    scooters: 'Scooter swarm! Nobody signals.', deer: 'The deer bowed. You did not.', truck: 'Garbage truck! Für Elise intensifies.', daruma: 'Daruma: fall seven times, stand up eight!', post: 'Bonk!', geyser: 'Launched by an onsen geyser!', rock: 'Falling rocks! The sign did warn you.', takoyaki: 'Flattened by a runaway takoyaki!', duck: 'The ducks had right of way.', cart: 'Crashed into a snack cart. Free samples!', mallet: 'Pounded flat by a mochi mallet!', dragon: 'Trampled by the dragon dance!', shuriken: 'Shuriken’d!', typhoon: 'Swept up by a typhoon!', taiko: 'Knocked back by the taiko beat!', baobomb: 'Scalded by a bao bomb!', koi: 'Carp attack!', wreath: 'Run over by Holly’s wreath!', hareubang: 'The stone grandfather did not budge.', durian: 'Spiky durian! It smells worse up close.', jeepney: 'Jeepney! It stops wherever it wants.', carabao: 'The carabao is not in a hurry.', coconut: 'Coconut! Watch your head.', tangerine: 'Splattered by a Jeju tangerine!', snowball: 'Buried in a giant snowball!', lava: 'Lava vent! Too hot to handle.'
  };
  if (Wd.SHIT) for (const [k, v] of Object.entries(Wd.SHIT)) HIT_MSG[k] = v[0];
  function hitKart(k, kind, from, at) {
    if (k.catT > 0 && kind !== 'train') return false;
    if (defend(k, kind, from, at)) return false;
    if (k.shieldT > 0 && kind !== 'train' && kind !== 'bullet' && kind !== 'rush') {
      k.shieldT = 0; burst(k.pos, COL.red, 24); if (k.isPlayer || (from && from.isPlayer)) AU.sfx('block');
      if (k.isPlayer) toast('Daruma Guard blocked it!');
      return false;
    }
    if (k.spinT > 0.3 && kind !== 'firework') return false;
    const sp = { boba: 1.1, wasabi: 1.2, pachinko: 0.8, mochi: 0.6, tofu: 0, firework: 1.6, ram: 1.0, train: 1.7, rush: 1.7, bullet: 1.7, scooters: 0.9, deer: 0.6, truck: 0.7, daruma: 0.6, post: 0.4, geyser: 1.0, rock: 1.3, hareubang: 0.6, durian: 0.8, jeepney: 1.4, carabao: 0.8, coconut: 0.9, tangerine: 1.0, snowball: 1.2, lava: 1.4, mallet: 1.2, dragon: 1.3, shuriken: 1.0, typhoon: 1.6, taiko: 0.9, baobomb: 1.4, koi: 1.1, wreath: 1.2, takoyaki: 1.2, duck: 0.5, cart: 0.9 }[kind] ?? (Wd.SHIT && Wd.SHIT[kind] ? Wd.SHIT[kind][1] : 1);
    if (kind === 'tofu') { k.stinkT = 2.4; k.speed *= 0.75; }
    else { k.spinT = sp; k.speed *= kind === 'deer' || kind === 'truck' || kind === 'post' || kind === 'daruma' || kind === 'duck' || (Wd.SHIT_GENTLE && Wd.SHIT_GENTLE.has(kind)) ? 0.45 : 0.15; }
    if (kind === 'mochi') k.stuckT = 1.4;
    if (kind === 'firework' || kind === 'train' || kind === 'rush' || kind === 'bullet' || kind === 'geyser' || kind === 'takoyaki' || kind === 'lava' || kind === 'jeepney' || kind === 'dragon' || kind === 'typhoon' || kind === 'baobomb') { k.vy = kind === 'geyser' || kind === 'typhoon' ? 16 : 13; k.launchT = 1; }
    endDrift(k, true);
    if (from && from !== k) from.smugT = 1.6;
    if (k.isPlayer) { hitFlash(); toast(HIT_MSG[kind] || 'Ouch!'); AU.sfx(kind === 'tofu' ? 'puff' : kind === 'mochi' ? 'splat' : 'hit'); cam.shake = 0.5; }
    else if (from && from.isPlayer) { toast(`You hit ${k.rc.name}!`, true); AU.sfx('hit', 0.6); }
    burst(k.pos, kind === 'tofu' ? COL.green : COL.white, 14);
    return true;
  }
  function burst(p, col, n) { for (let i = 0; i < n; i++) fxAdd.emit(p.x, (p.y || 0) + 1, p.z, (Math.random() - 0.5) * 16, Math.random() * 10, (Math.random() - 0.5) * 16, 0.6, 0.8, 0.1, col, 12, 1.5); }

  // ---------------- items ----------------
  const ITEM_W = [
    { boba: 24, mochi: 22, tofu: 8, daruma: 14, pachinko: 5, bamboo: 12, umbrella: 7, omamori: 6, ninja: 4, shuriken: 6, mallet: 6 },
    { boba: 10, wasabi: 10, mochi: 6, tofu: 4, pachinko: 6, daruma: 6, tea: 10, firework: 2, cat: 4, mallet: 8, shuriken: 8, taiko: 7, baobomb: 8, koi: 6, wreath: 7, dragon: 5, typhoon: 4, bamboo: 5, umbrella: 5, omamori: 4, ninja: 4 },
    { wasabi: 12, tea: 14, pachinko: 4, cat: 12, firework: 8, daruma: 4, dragon: 10, typhoon: 8, koi: 10, wreath: 8, baobomb: 6, taiko: 6, umbrella: 4, ninja: 6 },
  ];
  function rollItem(rank) {
    const t = ITEM_W[rank === 0 ? 0 : rank < 4 ? 1 : 2]; let tot = 0; for (const k in t) tot += t[k];
    let x = Math.random() * tot; for (const k in t) if ((x -= t[k]) <= 0) return k; return 'boba';
  }
  const itemGeo = {}, itemMat = {};
  function itemMesh(type) {
    if (!itemGeo.sph) {
      itemGeo.sph = new T.SphereGeometry(1, 20, 14); itemGeo.cone = new T.ConeGeometry(0.4, 1.1, 10); itemGeo.cone.rotateX(Math.PI / 2); itemGeo.cyl = new T.CylinderGeometry(0.4, 0.4, 1.6, 10); itemGeo.cyl.rotateX(Math.PI / 2); itemGeo.box = new T.BoxGeometry(1, 1, 1);
      const L = h => Wd.linColor(h);
      itemMat.boba = new T.MeshPhysicalMaterial({ color: L('#2a140a'), roughness: 0.15, clearcoat: 1, metalness: 0.1 });
      itemMat.chrome = new T.MeshStandardMaterial({ color: L('#f0f0f4'), roughness: 0.08, metalness: 1 });
      itemMat.wasabi = new T.MeshStandardMaterial({ color: L('#7acc3a'), roughness: 0.6 });
      itemMat.red = new T.MeshStandardMaterial({ color: L('#e8202a'), roughness: 0.4 });
      itemMat.mochi = new T.MeshStandardMaterial({ color: L('#fff8f4'), roughness: 0.9 });
      itemMat.pink = new T.MeshStandardMaterial({ color: L('#ffb0c8'), roughness: 0.9 });
      itemMat.tofu = new T.MeshStandardMaterial({ color: L('#c88a3a'), roughness: 0.8 });
      itemMat.cloud = new T.MeshBasicMaterial({ color: L('#9adf5a'), transparent: true, opacity: 0.32, depthWrite: false });
      Object.values(itemGeo).forEach(g => g.userData.keep = true); Object.values(itemMat).forEach(m => m.userData.keep = true);
    }
    const g = new T.Group(); const add = (geo, mat, x, y, z, sx, sy, sz) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
    if (type === 'boba') add(itemGeo.sph, itemMat.boba, 0, 1.3, 0, 1.3, 1.3, 1.3);
    else if (type === 'pachinko') add(itemGeo.sph, itemMat.chrome, 0, 0.8, 0, 0.8, 0.8, 0.8);
    else if (type === 'wasabi') { add(itemGeo.cyl, itemMat.wasabi, 0, 1, 0, 1, 1, 1); add(itemGeo.cone, itemMat.wasabi, 0, 1, 1.3, 1, 1, 1); add(itemGeo.box, itemMat.red, 0, 1, -0.6, 1.4, 0.1, 0.5); }
    else if (type === 'firework') { add(itemGeo.cyl, itemMat.red, 0, 0, 0, 0.7, 0.7, 1); add(itemGeo.cone, itemMat.wasabi, 0, 0, 1.2, 0.7, 0.7, 0.7); }
    else if (type === 'mochi') { add(itemGeo.sph, itemMat.mochi, 0, 0.7, 0, 1.6, 0.8, 1.6); add(itemGeo.sph, itemMat.pink, 0, 1.3, 0, 0.9, 0.45, 0.9); }
    else if (type === 'tofu') { add(itemGeo.box, itemMat.tofu, 0, 0.6, 0, 1.4, 1.0, 1.4); for (let i = 0; i < 6; i++) { const m = add(itemGeo.sph, itemMat.cloud, (Math.random() - 0.5) * 6, 2 + Math.random() * 2, (Math.random() - 0.5) * 6, 2.6, 2.2, 2.6); m.castShadow = false; m.userData.ph = Math.random() * 6; } }
    world.root.add(g); return g;
  }
  function useItem(k, back) {
    const it = k.item; if (!it) return;
    const fx = Math.sin(k.h), fz = Math.cos(k.h), S = world.S;
    const spawnProj = (type, angOff, spd, r, life) => {
      const a = k.h + angOff, dir = back ? -1 : 1;
      const p = { type, x: k.pos.x + Math.sin(a) * 3.2 * dir, z: k.pos.z + Math.cos(a) * 3.2 * dir, vx: Math.sin(a) * dir * (Math.max(0, k.speed) * (back ? 0 : 1) + spd), vz: Math.cos(a) * dir * (Math.max(0, k.speed) * (back ? 0 : 1) + spd), r, life, owner: k, grace: 0.25, idx: k.idx, bounces: type === 'boba' ? 6 : 3, mesh: itemMesh(type), target: null };
      race.proj.push(p); return p;
    };
    if (NEW_USE[it]) { NEW_USE[it](k); if (k.isPlayer && ITEMS[it]) toast(ITEMS[it].name + '!', true); }
    else if (it === 'boba') { spawnProj('boba', 0, back ? 45 : 62, 1.3, 9); AU.sfx('throw'); }
    else if (it === 'pachinko') { [-0.2, 0, 0.2].forEach(o => spawnProj('pachinko', o, 72, 0.8, 5)); AU.sfx('throw'); }
    else if (it === 'wasabi') {
      const ahead = race.karts.filter(o => o !== k && !o.finished && o.prog > k.prog).sort((a, b) => a.prog - b.prog)[0];
      const p = spawnProj('wasabi', 0, 40, 1.2, 9); p.target = ahead || null; AU.sfx('throw'); AU.sfx('whistle', 0.6);
    }
    else if (it === 'firework') {
      const leader = race.karts.filter(o => !o.finished).sort((a, b) => b.prog - a.prog)[0];
      race.proj.push({ type: 'firework', t: 0, dur: 2.4, from: k.pos.clone(), target: leader, owner: k, mesh: itemMesh('firework'), life: 3 }); AU.sfx('whistle');
    }
    else if (it === 'mochi' || it === 'tofu') {
      const x = k.pos.x - fx * 3.6, z = k.pos.z - fz * 3.6;
      race.traps.push({ type: it, x, z, r: it === 'mochi' ? 1.8 : 5.5, life: it === 'mochi' ? 45 : 14, owner: k, grace: 0.6, mesh: itemMesh(it), hit: new Set() });
      AU.sfx(it === 'mochi' ? 'drop' : 'puff', k.isPlayer ? 1 : 0.4);
    }
    else if (it === 'daruma') { k.shieldT = 15; if (k.isPlayer) AU.sfx('shield'); }
    else if (it === 'tea') { giveBoost(k, 1.3); }
    else if (it === 'cat') { k.catT = 7.5; giveBoost(k, 0.6); if (k.isPlayer) { AU.sfx('cat'); AU.setIntensity(1.15); } }
    if (it === 'tea' && k.itemCount > 1) k.itemCount--; else { k.item = null; k.itemCount = 0; }
    if (k.isPlayer) updateItemHUD();
  }
  const nearPlayerP = p => race.player && Math.abs(race.player.pos.x - p.x) + Math.abs(race.player.pos.z - p.z) < 120;
  function updateProjectiles(dt) {
    const S = world.S, ks = race.karts;
    for (let i = race.proj.length - 1; i >= 0; i--) {
      const p = race.proj[i]; p.life -= dt;
      let dead = p.life <= 0;
      if (p.type === 'firework') {
        p.t += dt; const tg = p.target; const f = Math.min(1, p.t / p.dur);
        const tx = tg ? tg.pos.x : p.from.x, tz = tg ? tg.pos.z : p.from.z;
        const x = p.from.x + (tx - p.from.x) * f, z = p.from.z + (tz - p.from.z) * f, y = 2 + Math.sin(f * Math.PI) * 45 + (f > 0.8 ? 0 : 0);
        p.mesh.position.set(x, y, z); p.mesh.lookAt(tx, f < 0.5 ? 60 : 0, tz);
        fxAdd.emit(x, y, z, (Math.random() - 0.5) * 3, -2, (Math.random() - 0.5) * 3, 0.5, 1.2, 0.2, COL.gold, 0, 1);
        if (f >= 1) {
          dead = true; AU.sfx('boom', 0.8);
          for (let n = 0; n < 90; n++) { const c = [COL.red, COL.gold, COL.spark1, COL.spark3][n % 4]; const a = Math.random() * 6.28, b = Math.random() * 3.14; fxAdd.emit(x, 3, z, Math.cos(a) * Math.sin(b) * 26, Math.cos(b) * 20 + 8, Math.sin(a) * Math.sin(b) * 26, 1.2, 1.3, 0.2, c, 9, 1.2); }
          for (const k of ks) if (Math.hypot(k.pos.x - x, k.pos.z - z) < 10) hitKart(k, 'firework', p.owner);
          if (race.player && Math.hypot(race.player.pos.x - x, race.player.pos.z - z) < 60) cam.shake = 0.6;
        }
      } else {
        p.grace -= dt;
        if (p.type === 'wasabi') {
          p.idx = Wd.nearest(S, p.x, p.z, p.idx, 10, 30);
          let tx, tz; const tg = p.target;
          if (tg && Math.hypot(tg.pos.x - p.x, tg.pos.z - p.z) < 45) { tx = tg.pos.x; tz = tg.pos.z; }
          else { const j = (p.idx + 10) % S.N; const lat = tg ? clamp(tg.lat, -world.halfW, world.halfW) : 0; tx = S.px[j] - S.tz[j] * lat; tz = S.pz[j] + S.tx[j] * lat; }
          const sp = Math.min(98, Math.hypot(p.vx, p.vz) + 80 * dt), cur = Math.atan2(p.vx, p.vz), des = Math.atan2(tx - p.x, tz - p.z);
          const na = cur + clamp(wrap(des - cur), -5 * dt, 5 * dt); p.vx = Math.sin(na) * sp; p.vz = Math.cos(na) * sp;
          fxAdd.emit(p.x - p.vx * 0.02, 1, p.z - p.vz * 0.02, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 0.4, 0.9, 0.1, COL.green, 0, 1);
        }
        p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.type !== 'wasabi') {
          p.idx = Wd.nearest(S, p.x, p.z, p.idx, 15, 30); const j = p.idx, rx = -S.tz[j], rz = S.tx[j];
          const lat = (p.x - S.px[j]) * rx + (p.z - S.pz[j]) * rz, lim = world.wallD - p.r;
          if (Math.abs(lat) > lim) { const s = Math.sign(lat); p.x -= rx * s * (Math.abs(lat) - lim) * 2; p.z -= rz * s * (Math.abs(lat) - lim) * 2; const dn = p.vx * rx + p.vz * rz; p.vx -= 2 * dn * rx; p.vz -= 2 * dn * rz; if (--p.bounces < 0) dead = true; }
        } else { const j = p.idx; const lat = (p.x - S.px[j]) * -S.tz[j] + (p.z - S.pz[j]) * S.tx[j]; if (Math.abs(lat) > world.wallD) dead = true; }
        p.mesh.position.set(p.x, 0, p.z);
        if (p.type === 'wasabi') p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
        else if (p.type === 'shuriken') { p.mesh.rotation.y += dt * 28; if (nearPlayerP(p) && Math.random() < 0.3) fxAdd.emit(p.x, 1.3, p.z, (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, 0.2, 0.4, 0.05, COL.white, 0, 1); }
        else { const s = Math.hypot(p.vx, p.vz); p.mesh.children[0].rotation.x += s * dt / p.r; p.mesh.rotation.y = Math.atan2(p.vx, p.vz); }
        // vs karts
        for (const k of ks) { if (k === p.owner && p.grace > 0) continue; if (k.y > 3) continue; const d = Math.hypot(k.pos.x - p.x, k.pos.z - p.z); if (d < p.r + 1.5) { hitKart(k, p.type, p.owner, { x: p.x, z: p.z }); dead = true; burst({ x: p.x, y: 0, z: p.z }, p.type === 'wasabi' ? COL.green : COL.white, 18); break; } }
        // vs traps
        if (!dead) for (let t = race.traps.length - 1; t >= 0; t--) { const tr = race.traps[t]; if (tr.type !== 'mochi') continue; if (Math.hypot(tr.x - p.x, tr.z - p.z) < p.r + tr.r) { dead = true; tr.life = 0; burst({ x: p.x, y: 0, z: p.z }, COL.white, 14); AU.sfx('splat', 0.5); break; } }
        // vs other projectiles
        if (!dead) for (const q of race.proj) { if (q === p || q.type === 'firework' || q.dead) continue; if (Math.hypot(q.x - p.x, q.z - p.z) < p.r + q.r) { dead = true; q.dead = true; q.life = 0; burst({ x: p.x, y: 0, z: p.z }, COL.white, 14); break; } }
      }
      if (dead || p.dead) { world.root.remove(p.mesh); race.proj.splice(i, 1); }
    }
    for (let i = race.traps.length - 1; i >= 0; i--) {
      const tr = race.traps[i]; tr.life -= dt; tr.grace -= dt;
      if (tr.type === 'tofu') { tr.mesh.children.forEach((c, j) => { if (j) { c.position.y = 2 + Math.sin(gtime * 1.5 + c.userData.ph) * 0.6; c.scale.setScalar(2.4 + Math.sin(gtime * 2 + c.userData.ph) * 0.3); } }); if (Math.random() < 0.3) fxNorm.emit(tr.x + (Math.random() - 0.5) * 6, 1, tr.z + (Math.random() - 0.5) * 6, 0, 2.5, 0, 1.6, 1.6, 3, COL.green, -0.5, 0.5, 0.35); }
      else tr.mesh.scale.setScalar(1 + Math.sin(gtime * 4 + i) * 0.04);
      for (const k of race.karts) {
        if (k === tr.owner && tr.grace > 0) continue; if (k.y > 2.5) continue;
        if (Math.hypot(k.pos.x - tr.x, k.pos.z - tr.z) < tr.r + 1.4) {
          if (tr.type === 'mochi') { hitKart(k, 'mochi', tr.owner); tr.life = 0; break; }
          else if (!tr.hit.has(k)) { tr.hit.add(k); hitKart(k, 'tofu', tr.owner); }
        }
      }
      if (tr.life <= 0) { world.root.remove(tr.mesh); race.traps.splice(i, 1); }
    }
  }

  // ---------------- new animated items (v4) ----------------
  const ITEM_KINDS = new Set(['boba', 'wasabi', 'pachinko', 'mochi', 'tofu', 'firework', 'ram', 'mallet', 'dragon', 'shuriken', 'typhoon', 'taiko', 'baobomb', 'koi', 'wreath']);
  const IG = {}, IM = {};
  function igeo() {
    if (IG.ready) return; IG.ready = true;
    const keep = o => { o.userData.keep = true; return o; };
    IG.sph = keep(new T.SphereGeometry(1, 24, 16)); IG.cyl = keep(new T.CylinderGeometry(1, 1, 1, 24)); IG.cone = keep(new T.ConeGeometry(1, 1, 16)); IG.box = keep(new T.BoxGeometry(1, 1, 1));
    IG.torus = keep(new T.TorusGeometry(1, 0.08, 8, 48));
    const st = new T.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 0.32 : 1; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(r, 0); } const hole = new T.Path(); hole.absarc(0, 0, 0.16, 0, Math.PI * 2, true); st.holes.push(hole);
    IG.star = keep(new T.ExtrudeGeometry(st, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 2 })); IG.star.rotateX(Math.PI / 2);
    const L = h => Wd.linColor(h), P = o => { const m = new T.MeshPhysicalMaterial(Object.assign({ roughness: 0.35, clearcoat: 0.6 }, o)); m.userData.keep = true; return m; }, S = o => { const m = new T.MeshStandardMaterial(Object.assign({ roughness: 0.6 }, o)); m.userData.keep = true; return m; };
    const tex = (w, h, f) => { const t = Wd.ctex(w, h, f); t.userData = { keep: true }; return t; };
    IM.wood = S({ color: L('#b07a40'), roughness: 0.7 }); IM.woodDark = S({ color: L('#6a4020') }); IM.band = S({ color: L('#2a2a2e'), metalness: 0.6, roughness: 0.3 });
    IM.red = P({ color: L('#d8182a'), roughness: 0.25, clearcoat: 1 }); IM.gold = S({ color: L('#f0c040'), metalness: 1, roughness: 0.25 }); IM.white = S({ color: L('#fff8f0') }); IM.black = S({ color: L('#111114'), roughness: 0.3 });
    IM.steel = S({ color: L('#c8ccd4'), metalness: 1, roughness: 0.18 }); IM.green = P({ color: L('#1a6a2a'), roughness: 0.3, clearcoat: 1 }); IM.berry = P({ color: L('#e8102a'), roughness: 0.12, clearcoat: 1 });
    IM.bun = P({ color: L('#fbf4ea'), roughness: 0.5, clearcoat: 0.2 });
    IM.skin = S({ map: tex(256, 256, g => { g.fillStyle = '#f4e6c8'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#d8202a'; for (let i = 0; i < 3; i++) { g.save(); g.translate(128, 128); g.rotate(i * 2.094); g.beginPath(); g.arc(0, -40, 34, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(-34, -40); g.quadraticCurveTo(-30, 30, 30, 50); g.quadraticCurveTo(0, 10, 34, -40); g.fill(); g.restore(); } }) });
    IM.drumSide = S({ map: tex(512, 128, g => { g.fillStyle = '#7a2a14'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#e8b830'; for (let x = 0; x < 512; x += 32) { g.beginPath(); g.arc(x + 16, 12, 6, 0, 7); g.fill(); g.beginPath(); g.arc(x + 16, 116, 6, 0, 7); g.fill(); } g.strokeStyle = '#f4e6c8'; g.lineWidth = 4; for (let x = 0; x < 512; x += 64) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 32, 108); g.lineTo(x + 64, 20); g.stroke(); } }) });
    IM.umb = S({ side: T.DoubleSide, roughness: 0.7, map: tex(512, 512, g => { const c = 256; for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#d8182a' : '#e8303a'; g.beginPath(); g.moveTo(c, c); g.arc(c, c, 256, i / 24 * 6.283, (i + 1) / 24 * 6.283); g.fill(); } g.strokeStyle = '#fff4e0'; g.lineWidth = 10; for (const r of [70, 200]) { g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); } g.fillStyle = '#fff4e0'; g.font = '900 72px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ホリー', c, c + 130); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(c, c, 30, 0, 7); g.fill(); }) });
    IM.charm = ['#d8182a', '#ff7ab0', '#f0c040'].map((col, i) => S({ roughness: 0.5, map: tex(128, 192, g => { g.fillStyle = col; g.fillRect(0, 0, 128, 192); g.strokeStyle = '#fff4e0'; g.lineWidth = 6; g.strokeRect(10, 30, 108, 150); g.fillStyle = '#fff4e0'; g.font = '900 54px "Hiragino Sans","Noto Sans CJK JP",sans-serif'; g.textAlign = 'center'; g.fillText('ホ', 64, 100); g.font = '900 30px sans-serif'; g.fillText(['守', '幸', '勝'][i], 64, 160); }) }));
    IM.scale = ['#e8202a', '#1a4ad8', '#1a1a1a'].map(c => S({ roughness: 0.5, side: T.DoubleSide, map: tex(256, 128, g => { g.fillStyle = c; g.fillRect(0, 0, 256, 128); g.fillStyle = 'rgba(255,255,255,0.85)'; for (let y = 0; y < 128; y += 22) for (let x = (y / 22 % 2) * 16; x < 256; x += 32) { g.beginPath(); g.arc(x, y, 14, 0, Math.PI); g.fill(); } g.fillStyle = c; for (let y = 0; y < 128; y += 22) for (let x = (y / 22 % 2) * 16; x < 256; x += 32) { g.beginPath(); g.arc(x, y + 3, 10, 0, Math.PI); g.fill(); } }) }));
    IM.dragon = S({ roughness: 0.4, map: tex(256, 128, g => { g.fillStyle = '#d8182a'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#f0c040'; for (let y = 0; y < 128; y += 20) for (let x = (y / 20 % 2) * 14; x < 256; x += 28) { g.beginPath(); g.arc(x, y, 11, 0, Math.PI); g.fill(); } g.fillStyle = '#ffe890'; g.fillRect(0, 100, 256, 28); }) });
    IM.cloud = new T.MeshBasicMaterial({ color: new T.Color(0.5, 0.53, 0.58), transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide }); IM.cloud.userData.keep = true;
    IM.ring = new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.6, 0.6), transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending }); IM.ring.userData.keep = true;
    IM.smoke = new T.MeshBasicMaterial({ color: new T.Color(0.8, 0.8, 0.85), transparent: true, opacity: 0.5, depthWrite: false }); IM.smoke.userData.keep = true;
  }
  const mk = (parent, geo, mat, p, s, r) => { const m = new T.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(s[0], s[1], s[2]); if (r) m.rotation.set(r[0], r[1], r[2]); m.castShadow = true; parent.add(m); return m; };
  const shadowed = g => { g.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; }); return g; };
  const others = (k) => race.karts.filter(o => o !== k);
  const ahead = (k, n) => race.karts.filter(o => o !== k && !o.finished && o.prog > k.prog).sort((a, b) => a.prog - b.prog).slice(0, n);
  function trackPoint(idx, lat) { const S = world.S, i = ((Math.floor(idx) % S.N) + S.N) % S.N; return [S.px[i] - S.tz[i] * lat, S.pz[i] + S.tx[i] * lat, Math.atan2(S.tx[i], S.tz[i])]; }
  function nearPlayer(x, z, d) { const p = race.player; return p && Math.abs(p.pos.x - x) + Math.abs(p.pos.z - z) < d; }

  function spawnEnt(e) { (race.ents || (race.ents = [])).push(e); world.root.add(e.g); return e; }
  function updateEnts(dt) {
    if (!race.ents) return;
    for (let i = race.ents.length - 1; i >= 0; i--) { const e = race.ents[i]; e.t += dt; if (!e.update(dt)) { world.root.remove(e.g); race.ents.splice(i, 1); } }
  }

  const NEW_USE = {
    mallet(k) {
      igeo(); const g = new T.Group(); const piv = new T.Group(); piv.position.y = 3.2; g.add(piv);
      mk(piv, IG.cyl, IM.wood, [0, 0, 3.2], [0.28, 6.4, 0.28], [Math.PI / 2, 0, 0]);
      const head = new T.Group(); head.position.set(0, 0, 6.4); piv.add(head);
      mk(head, IG.cyl, IM.woodDark, [0, 0, 0], [1.5, 3.6, 1.5]); for (const y of [-1.5, 1.5]) mk(head, IG.cyl, IM.band, [0, y, 0], [1.56, 0.25, 1.56]);
      shadowed(g); AU.sfx('whoosh');
      spawnEnt({ g, t: 0, hit: false, update(dt) {
        const f = Math.min(1, this.t / 0.42), sw = -1.9 + (1 - Math.pow(1 - f, 3)) * 2.55; piv.rotation.x = sw;
        g.position.set(k.pos.x, k.y, k.pos.z); g.rotation.y = k.h; g.scale.setScalar(Math.min(1, this.t * 6));
        if (f >= 1 && !this.hit) { this.hit = true; const x = k.pos.x + Math.sin(k.h) * 8, z = k.pos.z + Math.cos(k.h) * 8;
          for (let n = 0; n < 40; n++) fxNorm.emit(x, 0.5, z, (Math.random() - 0.5) * 22, Math.random() * 8, (Math.random() - 0.5) * 22, 0.9, 1.2, 3, COL.dust, 10, 2, 0.6);
          for (const o of others(k)) if (Math.hypot(o.pos.x - x, o.pos.z - z) < 6.5 && o.y < 3) hitKart(o, 'mallet', k, { x: k.pos.x, z: k.pos.z });
          if (nearPlayer(x, z, 80)) { AU.sfx('boom', 0.8); cam.shake = 0.5; } }
        if (this.t > 0.85) g.scale.setScalar(Math.max(0.01, 1 - (this.t - 0.85) * 5));
        return this.t < 1.05; } });
    },
    dragon(k) {
      igeo(); const g = new T.Group(); const segs = [];
      const head = new T.Group(); g.add(head);
      mk(head, IG.box, IM.red, [0, 0, 0.3], [2.0, 1.5, 2.6]); mk(head, IG.box, IM.gold, [0, -0.55, 1.4], [1.7, 0.45, 1.4]);
      const jaw = mk(head, IG.box, IM.red, [0, -0.9, 1.1], [1.6, 0.35, 1.8]);
      for (const s of [-1, 1]) { mk(head, IG.sph, IM.white, [s * 0.62, 0.45, 1.5], 0.32); mk(head, IG.sph, IM.black, [s * 0.66, 0.48, 1.76], 0.15); mk(head, IG.cone, IM.gold, [s * 0.6, 1.3, -0.4], [0.18, 1.4, 0.18], [-0.6, 0, s * 0.35]); mk(head, IG.cyl, IM.gold, [s * 1.2, -0.3, 1.9], [0.05, 2.2, 0.05], [0.4, 0, s * 1.2]); }
      for (let i = 0; i < 4; i++) mk(head, IG.cone, IM.white, [-0.6 + i * 0.4, -0.75, 2.05], [0.1, 0.3, 0.1], [Math.PI, 0, 0]);
      for (let i = 0; i < 16; i++) { const sg = new T.Group(); g.add(sg); const r = 1.0 - i * 0.04; mk(sg, IG.sph, IM.dragon, [0, 0, 0], [r * 1.1, r, r * 1.3]); mk(sg, IG.cone, IM.gold, [0, r * 0.95, 0], [0.2, 0.6, 0.2]); if (i % 3 === 1) for (const s of [-1, 1]) mk(sg, IG.cyl, IM.wood, [s * 0.3, -1.6, 0], [0.08, 2.0, 0.08]); segs.push(sg); }
      shadowed(g); AU.sfx('roar');
      const lat = clamp(k.lat, -world.halfW * 0.6, world.halfW * 0.6), hist = [];
      head.scale.setScalar(1.6); segs.forEach(sg => sg.scale.setScalar(1.6));
      spawnEnt({ g, t: 0, prog: k.idx + 8, hit: new Set(), update(dt) {
        this.prog += 78 * dt / world.S.step; const [hx, hz, hh] = trackPoint(this.prog, lat);
        const hy = 3.8 + Math.sin(this.t * 7) * 0.8; head.position.set(hx, hy, hz); head.rotation.y = hh; jaw.rotation.x = Math.max(0, Math.sin(this.t * 12)) * 0.45;
        segs.forEach((sg, i) => { const [x, z, h] = trackPoint(this.prog - (i + 1) * 1.6, lat + Math.sin(this.t * 4 - i * 0.6) * 2.2); sg.position.set(x, 3.4 + Math.sin(this.t * 7 - i * 0.7) * 1.1, z); sg.rotation.y = h; });
        if (nearPlayer(hx, hz, 150) && Math.random() < 0.6) fxAdd.emit(hx + Math.sin(hh) * 2.4, hy - 0.4, hz + Math.cos(hh) * 2.4, Math.sin(hh) * 14 + (Math.random() - 0.5) * 4, Math.random() * 3, Math.cos(hh) * 14 + (Math.random() - 0.5) * 4, 0.4, 1.4, 0.3, COL.flame, 0, 2);
        const pts = [head.position, ...segs.map(s => s.position)];
        for (const o of others(k)) { if (this.hit.has(o) || o.y > 4) continue; for (const p of pts) if (Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 3.6) { this.hit.add(o); hitKart(o, 'dragon', k, { x: p.x, z: p.z }); break; } }
        const fs = 1.6 * (this.t > 5.6 ? Math.max(0.01, 1 - (this.t - 5.6) * 2.5) : 1); head.scale.setScalar(fs); segs.forEach(sg => sg.scale.setScalar(fs));
        return this.t < 6; } });
    },
    shuriken(k) {
      igeo();
      for (const off of [-0.42, -0.21, 0, 0.21, 0.42]) {
        const g = new T.Group(); mk(g, IG.star, IM.steel, [0, 1.3, 0], 1.6); world.root.add(g);
        const a = k.h + off, sp = Math.max(0, k.speed) + 75;
        race.proj.push({ type: 'shuriken', x: k.pos.x + Math.sin(a) * 3.4, z: k.pos.z + Math.cos(a) * 3.4, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, r: 1.6, life: 5, owner: k, grace: 0.25, idx: k.idx, bounces: 3, mesh: g });
      }
      AU.sfx('whoosh'); AU.sfx('clang', 0.6);
    },
    typhoon(k) {
      igeo(); const g = new T.Group(); const rings = [];
      for (let i = 0; i < 7; i++) { const r = mk(g, IG.torus, IM.cloud, [0, 1 + i * 2.2, 0], [1.6 + i * 0.9, 1.6 + i * 0.9, 6 + i * 3], [Math.PI / 2, 0, 0]); r.castShadow = false; rings.push(r); }
      const core = mk(g, IG.cone, IM.cloud, [0, 7.5, 0], [6.5, 16, 6.5], [Math.PI, 0, 0]); core.castShadow = false;
      AU.sfx('whoosh'); const tgt = ahead(k, 1)[0];
      spawnEnt({ g, t: 0, kind: 'typhoon', tgt, prog: k.idx + 6, lat: k.lat, hit: new Set(), update(dt) {
        this.prog += 62 * dt / world.S.step; if (tgt) this.lat += clamp(tgt.lat - this.lat, -8 * dt, 8 * dt);
        const [x, z] = trackPoint(this.prog, clamp(this.lat, -world.halfW, world.halfW)); g.position.set(x, 0, z);
        rings.forEach((r, i) => { r.rotation.z += dt * (6 - i * 0.5); r.position.x = Math.sin(this.t * 3 + i) * 0.4 * i; }); core.rotation.y += dt * 4;
        if (nearPlayer(x, z, 140)) for (let n = 0; n < 3; n++) { const a = this.t * 8 + n * 2.1, rr = 2 + Math.random() * 6, y = Math.random() * 14; fxNorm.emit(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, -Math.sin(a) * 12, 4, Math.cos(a) * 12, 0.7, 0.8, 1.6, COL.smoke, -2, 1, 0.5); }
        for (const o of others(k)) if (!this.hit.has(o) && Math.hypot(o.pos.x - x, o.pos.z - z) < 6 && o.y < 4) { this.hit.add(o); hitKart(o, 'typhoon', k, { x, z }); }
        g.scale.setScalar(Math.min(1, this.t * 3) * (this.t > 6.5 ? Math.max(0.01, 1 - (this.t - 6.5) * 2) : 1));
        return this.t < 7; } });
    },
    taiko(k) {
      igeo(); const g = new T.Group(); const drum = new T.Group(); drum.position.set(0, 5, 0); drum.rotation.x = -0.5; g.add(drum);
      const side = new T.CylinderGeometry(1.8, 1.8, 2.2, 32, 1, true); side.userData.keep = true;
      mk(drum, side, IM.drumSide, [0, 0, 0], 1); mk(drum, IG.cyl, IM.skin, [0, 1.12, 0], [1.85, 0.05, 1.85]); mk(drum, IG.cyl, IM.skin, [0, -1.12, 0], [1.85, 0.05, 1.85]);
      const sticks = [-1, 1].map(s => { const st = new T.Group(); st.position.set(s * 1.1, 2.4, 0.6); drum.add(st); mk(st, IG.cyl, IM.wood, [0, 0.9, 0], [0.1, 1.8, 0.1]); mk(st, IG.sph, IM.wood, [0, 1.85, 0], 0.16); return st; });
      const waves = [];
      shadowed(g);
      spawnEnt({ g, t: 0, beats: 0, update(dt) {
        g.position.set(k.pos.x, k.y, k.pos.z); g.rotation.y = k.h;
        const bt = [0.3, 0.8, 1.3];
        sticks.forEach((st, i) => { const ph = (this.t + i * 0.25) % 0.5; st.rotation.x = -0.6 + (ph < 0.12 ? ph / 0.12 * 1.1 : Math.max(0, 1.1 - (ph - 0.12) * 3)); });
        if (this.beats < 3 && this.t > bt[this.beats]) {
          this.beats++; const ring = mk(world.root, IG.torus, IM.ring, [k.pos.x, 0.8, k.pos.z], 1, [Math.PI / 2, 0, 0]); ring.castShadow = false;
          waves.push({ ring, r: 1, x: k.pos.x, z: k.pos.z, hit: new Set() }); if (nearPlayer(k.pos.x, k.pos.z, 120)) { AU.sfx('taiko'); cam.shake = Math.max(cam.shake, 0.25); }
          drum.scale.setScalar(1.15);
        }
        drum.scale.lerp(tmpV.set(1, 1, 1), Math.min(1, dt * 8));
        for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.r += 42 * dt; w.ring.scale.set(w.r, w.r, 3); w.ring.material.opacity = 0.8; w.ring.visible = w.r < 22;
          for (const o of others(k)) if (!w.hit.has(o) && o.y < 3) { const d = Math.hypot(o.pos.x - w.x, o.pos.z - w.z); if (Math.abs(d - w.r) < 2.5 && w.r < 22) { w.hit.add(o); hitKart(o, 'taiko', k, { x: w.x, z: w.z }); } }
          if (w.r >= 22) { world.root.remove(w.ring); waves.splice(i, 1); } }
        if (this.t > 1.6) g.scale.setScalar(Math.max(0.01, 1 - (this.t - 1.6) * 4));
        const alive = this.t < 1.85 || waves.length; if (!alive) waves.forEach(w => world.root.remove(w.ring)); return alive; } });
    },
    baobomb(k) {
      igeo(); const g = new T.Group(); const dg = new T.SphereGeometry(1, 40, 28); const pa = dg.attributes.position;
      for (let i = 0; i < pa.count; i++) { let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const a = Math.atan2(z, x), top = Math.max(0, y), pl = 1 + 0.08 * Math.sin(a * 14) * top, pin = 1 - 0.7 * Math.pow(top, 3); pa.setXYZ(i, x * pl * pin, y > 0 ? y * 1.05 : y * 0.6, z * pl * pin); } dg.computeVertexNormals();
      const bun = mk(g, dg, IM.bun, [0, 0, 0], 2.2); mk(g, IG.sph, IM.red, [0, 2.4, 0], 0.25);
      shadowed(g); AU.sfx('throw');
      const sp = Math.max(0, k.speed) + 42;
      spawnEnt({ g, t: 0, x: k.pos.x + Math.sin(k.h) * 3, z: k.pos.z + Math.cos(k.h) * 3, y: 2.5, vx: Math.sin(k.h) * sp, vz: Math.cos(k.h) * sp, vy: 17, done: false, update(dt) {
        if (!this.done) { this.vy -= 32 * dt; this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; bun.rotation.x += dt * 5; bun.rotation.z += dt * 3;
          if (nearPlayer(this.x, this.z, 150)) fxNorm.emit(this.x, this.y + 1, this.z, 0, 2, 0, 0.6, 1, 2, COL.steam, 0, 1, 0.4);
          g.position.set(this.x, this.y, this.z);
          if (this.y <= 1.2) { this.done = true; this.t = 0; g.visible = false;
            for (let n = 0; n < 70; n++) { const a = Math.random() * 6.28, v = 6 + Math.random() * 16; fxNorm.emit(this.x, 1, this.z, Math.cos(a) * v, 3 + Math.random() * 10, Math.sin(a) * v, 1.4, 2, 7, COL.steam, -1, 1.2, 0.55); }
            for (let n = 0; n < 30; n++) fxAdd.emit(this.x, 1, this.z, (Math.random() - 0.5) * 20, Math.random() * 12, (Math.random() - 0.5) * 20, 0.5, 1, 0.2, COL.gold, 10, 1);
            for (const o of race.karts) if (Math.hypot(o.pos.x - this.x, o.pos.z - this.z) < 8.5 && o.y < 4) hitKart(o, 'baobomb', k, { x: this.x, z: this.z });
            if (nearPlayer(this.x, this.z, 100)) { AU.sfx('boom', 0.8); AU.sfx('puff'); cam.shake = 0.45; } }
          return this.t < 6; }
        return this.t < 0.2; } });
    },
    koi(k) {
      igeo(); const tg = ahead(k, 3); AU.sfx('whoosh');
      for (let n = 0; n < 3; n++) {
        const g = new T.Group(); g.scale.setScalar(1.5); const body = []; const mat = IM.scale[n];
        for (let i = 0; i < 6; i++) { const sg = new T.Group(); g.add(sg); const r = 1.1 - i * 0.12; const c = new T.Mesh(IG.cyl, mat); c.scale.set(r, 1.0, r); c.rotation.x = Math.PI / 2; c.castShadow = true; sg.add(c); body.push(sg); }
        const hd = body[0]; mk(hd, IG.torus, IM.white, [0, 0, 0.5], [1.15, 1.15, 3], [0, 0, 0]); for (const s of [-1, 1]) { mk(hd, IG.sph, IM.white, [s * 0.75, 0.35, 0.25], 0.32); mk(hd, IG.sph, IM.black, [s * 0.85, 0.38, 0.33], 0.16); }
        for (const s of [-1, 1]) mk(body[5], IG.cone, mat, [s * 0.4, 0, -0.9], [0.5, 1.4, 0.15], [-Math.PI / 2, 0, s * 0.5]);
        const tgt = tg[n] || null, off = (n - 1) * 0.4; g.userData.s = 1.5; const _o = 0, sp0 = Math.max(0, k.speed) + 30;
        spawnEnt({ g, t: 0, kind: 'koi', tgt, x: k.pos.x, z: k.pos.z, y: 3, vx: Math.sin(k.h + off) * sp0, vz: Math.cos(k.h + off) * sp0, idx: k.idx, done: false, update(dt) {
          if (this.done) return false;
          this.idx = Wd.nearest(world.S, this.x, this.z, this.idx, 10, 30); let tx, tz;
          if (tgt && !tgt.finished && Math.hypot(tgt.pos.x - this.x, tgt.pos.z - this.z) < 50) { tx = tgt.pos.x; tz = tgt.pos.z; } else { [tx, tz] = trackPoint(this.idx + 12, tgt ? clamp(tgt.lat, -world.halfW, world.halfW) : 0); }
          const sp = Math.min(92, Math.hypot(this.vx, this.vz) + 70 * dt), cur = Math.atan2(this.vx, this.vz), des = Math.atan2(tx - this.x, tz - this.z), na = cur + clamp(wrap(des - cur), -4.5 * dt, 4.5 * dt);
          this.vx = Math.sin(na) * sp; this.vz = Math.cos(na) * sp; this.x += this.vx * dt; this.z += this.vz * dt; this.y = 3.6 + Math.sin(this.t * 6 + n) * 0.7;
          g.position.set(this.x, this.y, this.z); g.rotation.y = na;
          body.forEach((sg, i) => { sg.position.set(Math.sin(this.t * 10 - i * 0.9) * 0.25 * i, 0, -i * 0.95); sg.rotation.y = Math.cos(this.t * 10 - i * 0.9) * 0.25; });
          for (const o of others(k)) if (o.y < 5 && Math.hypot(o.pos.x - this.x, o.pos.z - this.z) < 3.2) { hitKart(o, 'koi', k, { x: this.x, z: this.z }); this.done = true; for (let q = 0; q < 20; q++) fxAdd.emit(this.x, this.y, this.z, (Math.random() - 0.5) * 16, Math.random() * 8, (Math.random() - 0.5) * 16, 0.5, 0.9, 0.1, COL.white, 8, 1); }
          return this.t < 8; } });
      }
    },
    wreath(k) {
      igeo(); const g = new T.Group(); const wheel = new T.Group(); wheel.position.y = 2.6; g.add(wheel);
      const tor = new T.TorusGeometry(2.2, 0.55, 12, 40); tor.userData.keep = true; mk(wheel, tor, IM.green, [0, 0, 0], 1, [0, Math.PI / 2, 0]);
      const leaf = Wd.hollyLeaf ? Wd.hollyLeaf() : IG.box;
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; mk(wheel, leaf, IM.green, [0, Math.sin(a) * 2.2, Math.cos(a) * 2.2], 0.7, [a, Math.PI / 2 + (i % 2 ? 0.5 : -0.5), 0]); if (i % 2) for (let b = 0; b < 3; b++) mk(wheel, IG.sph, IM.berry, [(b - 1) * 0.25, Math.sin(a) * 2.75, Math.cos(a) * 2.75 + b * 0.05], 0.22); }
      mk(wheel, IG.box, IM.red, [0, 2.9, 0], [1.4, 0.7, 0.5]); for (const s of [-1, 1]) mk(wheel, IG.box, IM.red, [s * 0.5, 2.1, 0], [0.35, 1.4, 0.15], [0, 0, s * 0.3]);
      shadowed(g); AU.sfx('cat');
      spawnEnt({ g, t: 0, prog: k.idx + 3, lat: k.lat, hit: new Set(), update(dt) {
        this.prog += 88 * dt / world.S.step; const [x, z, h] = trackPoint(this.prog, clamp(this.lat, -world.halfW * 0.8, world.halfW * 0.8));
        g.position.set(x, 0, z); g.rotation.y = h; wheel.rotation.x += 88 * dt / 2.7;
        if (nearPlayer(x, z, 140) && Math.random() < 0.5) fxAdd.emit(x, 0.5, z, (Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6, 0.5, 0.6, 0.1, COL.red, 6, 1);
        for (const o of others(k)) if (!this.hit.has(o) && o.y < 5 && Math.hypot(o.pos.x - x, o.pos.z - z) < 4.2) { this.hit.add(o); hitKart(o, 'wreath', k, { x, z }); }
        g.scale.setScalar(1.35 * Math.min(1, this.t * 4) * (this.t > 6.5 ? Math.max(0.01, 1 - (this.t - 6.5) * 2) : 1));
        return this.t < 7; } });
    },
    bamboo(k) { k.bambooHP = 3; k.bambooT = 18; if (k.isPlayer) AU.sfx('shield'); },
    umbrella(k) { k.umbrellaT = 8; if (k.isPlayer) AU.sfx('shield'); },
    ninja(k) { k.ninjaT = 5; if (k.isPlayer) AU.sfx('puff'); burst(k.pos, COL.smoke, 30); for (let n = 0; n < 30; n++) fxNorm.emit(k.pos.x, 1, k.pos.z, (Math.random() - 0.5) * 8, Math.random() * 4, (Math.random() - 0.5) * 8, 1.2, 1.5, 4, COL.smoke, -1, 1, 0.7); },
    omamori(k) { k.charms = 3; k.charmT = 25; if (k.isPlayer) AU.sfx('cat'); },
  };
  // returns true if the hit was stopped by a defensive item
  function defend(k, kind, from, at) {
    if (!ITEM_KINDS.has(kind)) return false;
    if (k.ninjaT > 0) return true;
    if (k.umbrellaT > 0) { if (k.isPlayer || (from && from.isPlayer)) AU.sfx('block'); if (k.isPlayer) toast('The wagasa umbrella blocked it!', true); burst(k.pos, COL.red, 16); return true; }
    if (k.bambooT > 0 && k.bambooHP > 0 && at) { const dx = at.x - k.pos.x, dz = at.z - k.pos.z; if (dx * Math.sin(k.h) + dz * Math.cos(k.h) < 0.5) { k.bambooHP--; if (k.bambooHP <= 0) k.bambooT = 0; if (k.isPlayer) { AU.sfx('block'); toast(`Bamboo barrier held! (${k.bambooHP} left)`, true); } burst({ x: k.pos.x - Math.sin(k.h) * 3, y: 1, z: k.pos.z - Math.cos(k.h) * 3 }, COL.green, 18); return true; } }
    if (k.charms > 0) { k.charms--; if (k.isPlayer) { AU.sfx('block'); toast(`Holly's omamori protected you! (${k.charms} left)`, true); } burst(k.pos, COL.gold, 22); return true; }
    return false;
  }
  // defensive visuals live on the kart
  function defVis(k, dt) {
    const m = k.m; if (!m.def) {
      igeo(); const d = m.def = {};
      d.umb = new T.Group(); d.umb.position.y = 3.4; mk(d.umb, IG.cyl, IM.wood, [0, -1.0, 0], [0.07, 2.2, 0.07]); const cg = new T.ConeGeometry(2.8, 1.1, 24, 1, true); cg.userData.keep = true; mk(d.umb, cg, IM.umb, [0, 0.4, 0], 1); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; mk(d.umb, IG.cyl, IM.woodDark, [Math.cos(a) * 1.35, 0.4, Math.sin(a) * 1.35], [0.03, 3.0, 0.03], [Math.sin(a) * 1.18, 0, -Math.cos(a) * 1.18]); } m.root.add(d.umb); d.umb.visible = false;
      d.bam = new T.Group(); d.bam.position.set(0, 0, -3.3); for (let i = 0; i < 9; i++) { const h = 1.5 + Math.random() * 0.4; mk(d.bam, IG.cyl, IM.green, [(i - 4) * 0.38, h / 2, (i % 2) * 0.1], [0.17, h, 0.17]); mk(d.bam, IG.cyl, IM.woodDark, [(i - 4) * 0.38, h * 0.55, (i % 2) * 0.1], [0.18, 0.06, 0.18]); } mk(d.bam, IG.box, IM.wood, [0, 0.7, 0.15], [3.5, 0.12, 0.12]); mk(d.bam, IG.box, IM.wood, [0, 1.3, 0.15], [3.5, 0.12, 0.12]); m.root.add(d.bam); d.bam.visible = false;
      d.charms = new T.Group(); d.charms.position.y = 1.6; IM.charm.forEach((cm, i) => { const c = new T.Group(); mk(c, IG.box, cm, [0, 0, 0], [0.55, 0.8, 0.12]); mk(c, IG.torus, IM.gold, [0, 0.55, 0], 0.15); c.userData.a = i / 3 * Math.PI * 2; d.charms.add(c); }); m.root.add(d.charms); d.charms.visible = false;
    }
    const d = m.def;
    if (k.umbrellaT > 0) k.umbrellaT -= dt; if (k.ninjaT > 0) k.ninjaT -= dt; if (k.bambooT > 0) k.bambooT -= dt; if (k.charmT > 0) { k.charmT -= dt; if (k.charmT <= 0) k.charms = 0; }
    d.umb.visible = k.umbrellaT > 0; if (d.umb.visible) { d.umb.rotation.y += dt * 4; d.umb.scale.setScalar(k.umbrellaT < 1.5 && Math.floor(gtime * 10) % 2 ? 0.95 : 1); }
    d.bam.visible = k.bambooT > 0 && k.bambooHP > 0; if (d.bam.visible) d.bam.children.forEach((c, i) => { c.rotation.z = Math.sin(gtime * 6 + i) * 0.04; }); if (d.bam.visible) d.bam.children.slice(0, 18).forEach((c, i) => c.visible = i < 6 * k.bambooHP + 2);
    d.charms.visible = k.charms > 0; if (d.charms.visible) d.charms.children.forEach((c, i) => { c.visible = i < k.charms; const a = c.userData.a + gtime * 2.4; c.position.set(Math.cos(a) * 2.4, Math.sin(gtime * 4 + i) * 0.2, Math.sin(a) * 2.4); c.rotation.y = -a; });
    const ghost = k.ninjaT > 0; m.body.visible = !ghost || Math.floor(gtime * 14) % 3 === 0;
    if (ghost && Math.random() < 0.2) fxNorm.emit(k.pos.x + (Math.random() - 0.5) * 2, 1, k.pos.z + (Math.random() - 0.5) * 2, 0, 1, 0, 0.5, 0.5, 1.2, COL.smoke, -0.5, 2, 0.3);
  }

  // compile every shader the race can need up front, so items / hazards never hitch on first appearance
  function prewarm() {
    try {
      igeo(); const tmp = new T.Group(); tmp.position.set(0, -500, 0);
      ['boba', 'pachinko', 'wasabi', 'firework', 'mochi', 'tofu'].forEach(t => { const m = itemMesh(t); world.root.remove(m); tmp.add(m); });
      for (const m of Object.values(IM)) { if (Array.isArray(m)) m.forEach(mm => tmp.add(new T.Mesh(IG.box, mm))); else if (m && m.isMaterial) tmp.add(new T.Mesh(IG.box, m)); }
      scene.add(tmp);
      const hidden = [], culled = []; scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
      renderer.compile(scene, camera);
      // upload every texture now (textures of off-screen objects would otherwise upload mid-race)
      const seen = new Set(); scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'bumpMap', 'envMap']) { const t = m[k]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch (e) { } } } });
      // one real render pass compiles shadow + instancing variants too
      const oldPos = camera.position.clone(); renderer.shadowMap.needsUpdate = true;
      if (composer) composer.render(); else renderer.render(scene, camera);
      hidden.forEach(o => o.visible = false); culled.forEach(o => o.frustumCulled = true); camera.position.copy(oldPos);
      scene.remove(tmp);
    } catch (e) { console.warn('prewarm', e); }
  }

  // ---------------- AI ----------------
  function aiInput(k, dt) {
    const S = world.S, N = S.N, a = k.ai, hw = world.halfW;
    a.laneT -= dt;
    if (a.laneT <= 0) { a.laneT = 2 + Math.random() * 4; a.laneTarget = (Math.random() * 2 - 1) * hw * 0.55; }
    const look = Math.round((12 + Math.max(0, k.speed) * 0.5) / S.step);
    // seek item boxes / avoid traps ahead
    let lane = a.laneTarget;
    if (!k.item && !k.roulette) { for (const b of world.boxes) { if (b.respawn > 0) continue; const di = (b.idx - k.idx + N) % N; if (di > 5 && di < 40) { const bl = (b.x - S.px[b.idx]) * -S.tz[b.idx] + (b.z - S.pz[b.idx]) * S.tx[b.idx]; if (Math.abs(bl - a.lane) < hw * 0.4) { lane = bl; break; } } } }
    for (const tr of race.traps) { const ti = Wd.nearest(S, tr.x, tr.z, k.idx, 0, 40); const di = (ti - k.idx + N) % N; if (di > 2 && di < 30) { const tl = (tr.x - S.px[ti]) * -S.tz[ti] + (tr.z - S.pz[ti]) * S.tx[ti]; if (Math.abs(tl - a.lane) < tr.r + 3) lane = tl + (tl > 0 ? -1 : 1) * (tr.r + 4); } }
    if (world.obstacles) for (const o of world.obstacles) {
      if (!o.alive || o.x > 1e8 || (o.type === 'geyser' && o.state === 0) || (o.type === 'rock' && o.state === 0)) continue;
      if (Math.abs(o.x - k.pos.x) + Math.abs(o.z - k.pos.z) > 90) continue;
      const ti = Wd.nearest(S, o.x, o.z, k.idx, 0, 45); const di = (ti - k.idx + N) % N;
      if (di > 1 && di < 32) { const tl = (o.x - S.px[ti]) * -S.tz[ti] + (o.z - S.pz[ti]) * S.tx[ti]; if (Math.abs(tl - a.lane) < o.r + 2.6) lane = tl + (tl > a.lane ? -1 : 1) * (o.r + 3.2); }
    }
    lane = clamp(lane, -hw * 0.8, hw * 0.8);
    a.lane += (lane - a.lane) * Math.min(1, dt * 1.6);
    const j = (k.idx + look) % N;
    const tx = S.px[j] - S.tz[j] * a.lane, tz = S.pz[j] + S.tx[j] * a.lane;
    const diff = wrap(Math.atan2(tx - k.pos.x, tz - k.pos.z) - k.h);
    let steer = clamp(-diff * 2.6, -1, 1), thr = 1;
    const c = S.curv[(k.idx + Math.round(look * 0.5)) % N], ac = Math.abs(c);
    const maxS = race.base * k.stats.spd * a.skill;
    let drift = k.drift.on, driftP = false;
    if (!k.drift.on && ac > 0.32 && k.speed > maxS * 0.65 && k.y === 0 && !k.hopping && Math.sign(-c) === Math.sign(steer) && Math.abs(steer) > 0.3) { driftP = true; drift = true; }
    if (k.hopping) drift = true;
    if (k.drift.on) { if (ac < 0.12 || steer * k.drift.dir < -0.5) drift = false; }
    if (!k.drift.on && ac > 0.5 && k.speed > maxS * 0.8) thr = 0.4;
    // stop for level crossings
    for (const hz of world.hazards) if (hz.type === 'train' && hz.blocking) { const ah = ((hz.i - k.idx + N) % N) * S.step; if (ah > 5 && ah < 18 + k.speed * 1.1) { thr = k.speed > 3 ? -1 : 0; drift = false; } }
    // unstick
    if (k.speed < 3 && race.time > 4 && k.spinT <= 0) a.stuckT += dt; else a.stuckT = 0;
    if (a.stuckT > 1.2) { a.revT = 1.0; a.stuckT = 0; }
    if (a.revT > 0) { a.revT -= dt; thr = -1; steer = -steer; }
    // rubber band vs player
    const pl = race.player;
    if (pl && !race.tt) { const gap = (pl.prog - k.prog) * S.step; a.rubber = gap > 80 ? 1.08 : gap > 30 ? 1.03 : gap < -150 ? 0.93 : gap < -60 ? 0.97 : 1; }
    // items
    let item = false, back = false;
    if (k.item && k.roulette <= 0) {
      a.holdT += dt;
      const ahead = race.karts.find(o => o !== k && o.prog > k.prog && o.prog - k.prog < 30 && Math.abs(o.lat - k.lat) < 5);
      const behind = race.karts.find(o => o !== k && o.prog < k.prog && k.prog - o.prog < 14);
      switch (k.item) {
        case 'boba': case 'pachinko': if ((ahead && a.holdT > 0.6) || a.holdT > 7) item = true; else if (behind && a.holdT > 2) { item = true; back = true; } break;
        case 'wasabi': if (a.holdT > 1.2) item = true; break;
        case 'mochi': case 'tofu': if ((behind && a.holdT > 2.5 && race.time > 8) || a.holdT > 12) item = true; break;
        case 'tea': case 'cat': if (ac < 0.15 && a.holdT > 0.8) item = true; break;
        case 'mallet': if ((ahead && a.holdT > 0.4) || a.holdT > 6) item = true; break;
        case 'shuriken': case 'taiko': if (((ahead || behind) && a.holdT > 0.5) || a.holdT > 5) item = true; break;
        case 'dragon': case 'typhoon': case 'koi': case 'wreath': case 'baobomb': if (a.holdT > 1.0) item = true; break;
        case 'bamboo': if ((behind && a.holdT > 0.5) || a.holdT > 4) item = true; break;
        case 'umbrella': case 'ninja': case 'omamori': if (a.holdT > 0.8) item = true; break;
        default: if (a.holdT > 1.5) item = true;
      }
      if (item) a.holdT = 0;
    }
    return { steer, throttle: thr, drift, driftP, item, back, look: false };
  }

  // ---------------- hazards ----------------
  function updateHazards(dt) {
    const S = world.S, pl = race ? race.player : null;
    for (const hz of world.hazards) {
      if (hz.type === 'train') {
        const t = (gtime + hz.phase) % hz.period;
        const warn = t < hz.warn + hz.totalLen / hz.speed + (2 * hz.half) / hz.speed && t > 0.0;
        const front = -hz.half + (t - hz.warn) * hz.speed;
        const live = t >= hz.warn && front - hz.totalLen < hz.half;
        hz.front = live ? front : -1e9;
        hz.train.visible = live;
        if (live) { hz.train.position.set(hz.ox + hz.rx * front, 0, hz.oz + hz.rz * front); hz.train.rotation.y = Math.atan2(hz.rx, hz.rz); }
        const crossingActive = t < hz.warn + 0.5 || (live && front - hz.totalLen < 30 && front > -60);
        hz.blocking = crossingActive || (live && front > -40 && front - hz.totalLen < 40);
        const on = crossingActive && Math.floor(gtime * 3) % 2 === 0;
        hz.lights.forEach((l, i) => { const lit = crossingActive && ((i % 2 === 0) === on); l.material.color.copy(lit ? COL.red : LC('#300')); });
        if (pl && crossingActive && Math.hypot(pl.pos.x - hz.ox, pl.pos.z - hz.oz) < 110) { hz.bellT = (hz.bellT || 0) - dt; if (hz.bellT <= 0) { AU.sfx('bell', 0.7); hz.bellT = 0.55; } }
        if (live && race) for (const k of race.karts) {
          const rx = k.pos.x - hz.ox, rz = k.pos.z - hz.oz; const along = rx * hz.rx + rz * hz.rz; const across = rx * S.tx[hz.i] + rz * S.tz[hz.i];
          if (Math.abs(across) < 3.4 && along < front + 1.5 && along > front - hz.totalLen && k.y < 5) {
            const s = across >= 0 ? 1 : -1; k.pos.x = hz.ox + hz.rx * along + S.tx[hz.i] * s * 4; k.pos.z = hz.oz + hz.rz * along + S.tz[hz.i] * s * 4;
            if (k.spinT <= 0) hitKart(k, hz.bullet ? 'bullet' : hz.kind === 'rush' ? 'rush' : 'train', null);
          }
        }
      } else if (hz.cross) {
        const t = (gtime + hz.phase) % hz.period, i = hz.i, rx = -S.tz[i], rz = S.tx[i], deer = hz.type === 'deer';
        const dirS = Math.floor((gtime + hz.phase) / hz.period) % 2 ? -1 : 1;
        if (t < 0.1) hz.honked = false;
        for (const u of hz.units) {
          const tt = t - u.lag; let d = hz.speed * tt;
          if (deer && d > hz.span) d = Math.max(hz.span, hz.speed * (tt - 2.5));
          const s = (d - hz.span) * dirS;
          const vis = tt > 0 && d <= hz.span * 2;
          u.g.visible = vis; if (!vis) { u.x = 1e9; continue; }
          const x = S.px[i] + rx * s + S.tx[i] * u.off, z = S.pz[i] + rz * s + S.tz[i] * u.off;
          u.g.position.set(x, deer ? 0 : 0, z); u.g.rotation.y = Math.atan2(rx * dirS, rz * dirS) + (deer ? 0 : Math.sin(gtime * 3 + u.off) * 0.1);
          if (deer && u.g.userData.neck) u.g.userData.neck.rotation.x = (d === hz.span) ? 0.9 + Math.sin(gtime * 3) * 0.2 : 0;
          u.x = x; u.z = z;
          if (hz.anim) hz.anim(u, gtime, dt, hz.speed); else if (hz.type === 'roll') { if (['takoyaki', 'coconut', 'tangerine', 'snowball', 'durian'].includes(hz.kind)) u.spin.rotation.x += hz.speed * dt / ({ coconut: 1.6, tangerine: 2.0, snowball: 2.6, durian: 2.0 }[hz.kind] || 2.4); else if (hz.kind === 'carabao') u.spin.rotation.z = Math.sin(gtime * 6 + u.off) * 0.05; else if (hz.kind === 'jeepney') u.spin.position.y = Math.abs(Math.sin(gtime * 9 + u.off)) * 0.08; else if (hz.kind === 'duck') u.spin.rotation.z = Math.sin(gtime * 10 + u.off * 9) * 0.18; }
          if (race) for (const k of race.karts) if (k.y < 2 && Math.hypot(k.pos.x - x, k.pos.z - z) < (hz.rad || 2.3) && k.spinT <= 0) hitKart(k, hz.hitKind || hz.type, null);
          if (pl && !hz.honked && Math.hypot(pl.pos.x - x, pl.pos.z - z) < 45) { hz.honked = true; if (hz.type === 'scooters') AU.sfx('honk', 0.8); if (hz.kind === 'duck') AU.sfx('quack', 0.8); if (hz.kind === 'jeepney' || hz.kind === 'tricycle') AU.sfx('honk', 0.9); if (hz.kind === 'cat' || hz.kind === 'otter') AU.sfx('cat', 0.5); if (hz.kind === 'crowd') AU.sfx('whistle', 0.6); if (hz.kind === 'kalesa' || hz.kind === 'pony') AU.sfx('clang', 0.4); }
        }
      } else if (hz.type === 'truck') {
        hz.frac += hz.speed * dt / S.step; while (hz.frac >= 1) { hz.frac -= 1; hz.idx = (hz.idx + 1) % S.N; }
        hz.laneT -= dt; if (hz.laneT <= 0) { hz.laneT = 6 + Math.random() * 5; hz.laneTarget = (Math.random() < 0.5 ? -1 : 1) * world.halfW * (0.2 + Math.random() * 0.4); }
        hz.lane += ((hz.laneTarget ?? hz.lane) - hz.lane) * Math.min(1, dt * 0.5);
        const i = hz.idx, j = (i + 1) % S.N, f = hz.frac;
        const px = S.px[i] + (S.px[j] - S.px[i]) * f, pz = S.pz[i] + (S.pz[j] - S.pz[i]) * f;
        const rx = -S.tz[i], rz = S.tx[i];
        hz.x = px + rx * hz.lane; hz.z = pz + rz * hz.lane; hz.h = Math.atan2(S.tx[i], S.tz[i]);
        hz.g.position.set(hz.x, 0, hz.z); hz.g.rotation.y = hz.h;
        hz.lamp.material.color.copy(Math.floor(gtime * 4) % 2 ? LC('#ffa020', 3) : LC('#552200'));
        if (race) for (const k of race.karts) {
          const dx = k.pos.x - hz.x, dz = k.pos.z - hz.z, al = dx * S.tx[i] + dz * S.tz[i], la = dx * rx + dz * rz;
          if (Math.abs(al) < 5.2 && Math.abs(la) < 3.0 && k.y < 4) {
            const s = la >= 0 ? 1 : -1; k.pos.x += rx * s * (3.05 - Math.abs(la)); k.pos.z += rz * s * (3.05 - Math.abs(la));
            if (k.spinT <= 0 && k.hitCD <= 0) { k.hitCD = 1; if (k.catT > 0) { k.speed *= 0.9; } else hitKart(k, 'truck', null); }
          }
        }
        if (pl) AU.truckVol(clamp(1 - Math.hypot(pl.pos.x - hz.x, pl.pos.z - hz.z) / 150, 0, 1) * 0.9);
      }
    }
  }

  // ---------------- obstacles ----------------
  function updateObstacles(dt) {
    if (!world.obstacles) return; const ks = race ? race.karts : [], pl = race ? race.player : null, S = world.S;
    for (const o of world.obstacles) {
      if (o.type === 'wob') {
        if (!o.alive) {
          o.vy -= 30 * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y = Math.max(0, o.y + o.vy * dt); if (o.y === 0) { o.vx *= 0.9; o.vz *= 0.9; o.vy = Math.abs(o.vy) * 0.3; }
          o.g.position.set(o.x, o.y, o.z); o.g.rotation.x += dt * 9; o.respawn -= dt;
          if (o.respawn <= 0) { o.alive = true; o.x = o.x0; o.z = o.z0; o.y = 0; o.g.position.set(o.x, 0, o.z); o.g.rotation.x = 0; }
          continue;
        }
        o.wob = Math.max(0, o.wob - dt * 1.2);
        if (o.kind === 'daruma') { o.g.rotation.z = Math.sin(gtime * 1.8 + o.ph) * 0.06 + Math.sin(gtime * 11) * o.wob * 0.45; o.g.rotation.x = Math.cos(gtime * 1.5 + o.ph) * 0.04; }
        for (const k of ks) {
          const dx = k.pos.x - o.x, dz = k.pos.z - o.z, d = Math.hypot(dx, dz), rr = o.r + 1.4; if (d >= rr || k.y > 2.5) continue;
          if (o.scatter) { o.alive = false; o.respawn = 9; const sp = Math.max(10, k.speed); o.vx = Math.sin(k.h) * sp * 0.7 + (Math.random() - 0.5) * 8; o.vz = Math.cos(k.h) * sp * 0.7 + (Math.random() - 0.5) * 8; o.vy = 9 + Math.random() * 4; o.y = 0.1; k.speed *= 0.85; if (k.isPlayer) { AU.sfx('bump', 0.6); cam.shake = 0.15; if (HIT_MSG[o.kind] && (!k._scatMsgT || gtime - k._scatMsgT > 6)) { k._scatMsgT = gtime; toast(HIT_MSG[o.kind]); } if (window.__stick) __stick('scatter', o.kind); } burst({ x: o.x, y: 0.5, z: o.z }, o.kind === 'lantern' ? COL.red : COL.flame, 8); break; }
          const nx = dx / (d || 1), nz = dz / (d || 1); k.pos.x = o.x + nx * rr; k.pos.z = o.z + nz * rr; o.wob = 1;
          if (k.wallCD <= 0) { k.wallCD = 0.4; if (k.speed > 24 && k.catT <= 0) hitKart(k, ['daruma', 'hareubang', 'durian'].includes(o.kind) || (Wd.SHIT && Wd.SHIT[o.kind]) ? o.kind : 'post', null); else { k.speed *= 0.55; if (k.isPlayer) AU.sfx('bump'); } }
        }
      } else if (o.type === 'geyser') {
        const t = (gtime + o.phase) % o.period; const erupt = t > 1.7 && t < 3.5; o.state = t < 1.7 ? 1 : erupt ? 2 : 0;
        o.col.visible = erupt; if (erupt) { const f = Math.min(1, (t - 1.7) * 4) * Math.min(1, (3.5 - t) * 4); o.col.scale.set(0.8 + Math.random() * 0.3, f, 0.8 + Math.random() * 0.3); o.col.position.y = 9 * f; }
        const near = pl && Math.abs(pl.pos.x - o.x) + Math.abs(pl.pos.z - o.z) < 160;
        if (near) { if (o.state === 1 && Math.random() < 0.4) fxNorm.emit(o.x + (Math.random() - 0.5) * 3, 0.5, o.z + (Math.random() - 0.5) * 3, 0, 2 + Math.random() * 2, 0, 1.2, 1, 3, COL.steam, -0.5, 0.6, 0.35);
          if (erupt) for (let n = 0; n < 4; n++) (o.lava ? fxAdd : fxNorm).emit(o.x + (Math.random() - 0.5) * 2, 1, o.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6, 20 + Math.random() * 12, (Math.random() - 0.5) * 6, 1.4, o.lava ? 1.2 : 1.5, o.lava ? 0.4 : 5, o.lava ? COL.flame : COL.steam, o.lava ? 20 : 6, 0.8, 0.5); }
        if (erupt) for (const k of ks) if (k.y < 3 && Math.hypot(k.pos.x - o.x, k.pos.z - o.z) < o.r && k.spinT <= 0) hitKart(k, o.lava ? 'lava' : 'geyser', null);
        if (pl && o.state === 1 && t < 0.05 && near) AU.sfx('puff', 0.5);
      } else if (o.type === 'puddle') {
        for (const k of ks) { k.puddleCD = (k.puddleCD || 0) - dt / ks.length; if (k.y < 0.5 && k.speed > 18 && k.puddleCD <= 0 && Math.hypot(k.pos.x - o.x, k.pos.z - o.z) < o.r) { k.puddleCD = 1.2; k.h += (Math.random() < 0.5 ? -1 : 1) * (o.ice ? 0.35 + Math.random() * 0.25 : 0.18 + Math.random() * 0.15); k.speed *= o.ice ? 0.95 : 0.9; if (k.isPlayer) { toast(o.ice ? 'Black ice!' : 'Aquaplaning!'); AU.sfx('splat', 0.5); cam.shake = 0.15; } for (let n = 0; n < 14; n++) fxNorm.emit(k.pos.x, 0.3, k.pos.z, (Math.random() - 0.5) * 10, 3 + Math.random() * 5, (Math.random() - 0.5) * 10, 0.6, 0.4, 1.0, COL.steam, 14, 1, 0.5); } }
      } else if (o.type === 'rock') {
        o.t += dt;
        if (o.state === 0 && o.t > o.period) { const i = o.i0 + Math.floor(Math.random() * Math.max(1, o.i1 - o.i0)), lat = (Math.random() - 0.5) * world.halfW * 1.5; o.x = S.px[i % S.N] - S.tz[i % S.N] * lat; o.z = S.pz[i % S.N] + S.tx[i % S.N] * lat; o.state = 1; o.t = 0; o.warn.visible = o.sh.visible = true; o.warn.position.set(o.x, 0.08, o.z); o.sh.position.set(o.x, 0.07, o.z); }
        if (o.state === 1) { const f = Math.min(1, o.t / 1.6); o.warn.material.opacity = 0.4 + Math.sin(o.t * 18) * 0.4; o.sh.scale.setScalar(0.3 + f * 0.8); if (o.t > 1.6) { o.rock.visible = true; const ft = (o.t - 1.6) / 0.5; o.rock.position.set(o.x, 40 * (1 - ft * ft) + 1.2, o.z); o.rock.rotation.x += dt * 4; if (ft >= 1) { o.state = 2; o.t = 0; o.warn.visible = o.sh.visible = false; o.rock.position.y = 1.2; burst({ x: o.x, y: 0.5, z: o.z }, COL.dust, 26); if (pl && Math.hypot(pl.pos.x - o.x, pl.pos.z - o.z) < 90) { AU.sfx('boom', 0.6); cam.shake = 0.35; } for (const k of ks) if (Math.hypot(k.pos.x - o.x, k.pos.z - o.z) < 3.4) hitKart(k, 'rock', null); } } }
        else if (o.state === 2) { for (const k of ks) { const dx = k.pos.x - o.x, dz = k.pos.z - o.z, d = Math.hypot(dx, dz); if (d < 3.6) { k.pos.x = o.x + dx / (d || 1) * 3.6; k.pos.z = o.z + dz / (d || 1) * 3.6; if (k.wallCD <= 0) { k.speed *= 0.5; k.wallCD = 0.4; } } } if (o.t > 3) { const f = Math.max(0, 1 - (o.t - 3) * 2); o.rock.scale.set(2.4 * f, 2.0 * f, 2.2 * f); if (f <= 0) { o.state = 0; o.t = 0; o.rock.visible = false; o.rock.scale.set(2.4, 2.0, 2.2); o.x = o.z = 1e9; } } }
      }
    }
  }

  // ---------------- race update ----------------
  function onLap(k) {
    if (k.isPlayer && k.lap >= 2) { const lt = race.time - (k.lapStart || 0); k.lapStart = race.time; (k.laps || (k.laps = [])).push(lt); if (!k.bestLap || lt < k.bestLap) { const first = !k.bestLap; k.bestLap = lt; if (!first) tip(`Best lap! ${fmt(lt)}`); } }
    else if (k.isPlayer && k.lap === 1) k.lapStart = race.time;
    if (k.lap > race.laps && !k.finished) {
      k.finished = true; k.finishTime = race.time; race.finishOrder.push(k);
      if (k.isPlayer) { state = 'finished'; race.endT = 0; AU.sfx('finish'); AU.setIntensity(0.8); const place = race.finishOrder.length; showCenter(place === 1 ? 'WINNER!' : 'FINISH!', place <= 3 ? 'gold' : ''); toast(`You finished ${ORD(place)} · ${fmt(k.finishTime)}`, true); if (race.tt) { const bk = 'best_' + trackKey(race.cfg.track, race.cfg.mirror), best = store.get(bk, null); if (best == null || k.finishTime < best) { store.set(bk, k.finishTime); race.newBest = true; ghostSave(k); } } onPlayerFinish(k, place); }
      return;
    }
    if (k.isPlayer && k.lap >= 2) {
      if (Math.random() < 0.5) setTimeout(() => tip(['Holly is cheering for you!', 'Holly says: keep it up!', 'Team Holly believes in you!', 'Holly Wu fan club is going wild!'][Math.floor(Math.random() * 4)]), 1600);
      if (k.lap === race.laps) { showCenter('FINAL LAP', 'final'); AU.sfx('final'); race.finalLap = true; AU.setIntensity(1.15); }
      else { showCenter(`LAP ${k.lap}`, ''); AU.sfx('lap'); }
    }
  }
  const _bm = new T.Matrix4(), _bq = new T.Quaternion(), _be = new T.Euler(), _bv = new T.Vector3(), _bs = new T.Vector3();
  function updateBoxes(dt) {
    const m = _bm, q = _bq, e = _be, v = _bv, s = _bs;
    world.boxes.forEach((b, i) => {
      if (b.respawn > 0) b.respawn -= dt;
      const sc = b.respawn > 0 ? 0.0001 : Math.min(1, -b.respawn * 3 + 0.0001);
      if (b.respawn <= 0 && b.respawn > -1) b.respawn -= dt;
      e.set(gtime * 0.7 + i, gtime * 1.1 + i, 0.3); q.setFromEuler(e);
      m.compose(v.set(b.x, 1.9 + Math.sin(gtime * 2 + i) * 0.25, b.z), q, s.set(sc, sc, sc)); world.boxIM.setMatrixAt(i, m);
      e.set(-gtime * 1.4, gtime * 2, 0); q.setFromEuler(e); m.compose(v, q, s.set(sc, sc, sc)); world.innerIM.setMatrixAt(i, m);
      if (b.respawn > 0 || !race) return;
      for (const k of race.karts) {
        if (Math.abs(k.pos.x - b.x) < 2.8 && Math.abs(k.pos.z - b.z) < 2.8 && k.y < 3) {
          b.respawn = 2.5; burst({ x: b.x, y: 1, z: b.z }, COL.gold, 16);
          if (k.isPlayer) AU.sfx('box');
          if (!k.item && k.roulette <= 0) {
            k.rouletteItem = rollItem(k.rank); k.roulette = k.isPlayer ? 1.4 : 0.5 + Math.random() * 0.5;
          }
          break;
        }
      }
    });
    world.boxIM.instanceMatrix.needsUpdate = true; world.innerIM.instanceMatrix.needsUpdate = true;
  }
  let rankT = 0;
  function updateRace(dt) {
    race.time += dt;
    const pIn = readInput();
    for (const k of race.karts) {
      let inp;
      if (k.isPlayer && !k.finished) inp = pIn; else inp = aiInput(k, dt);
      if (k.roulette > 0) { k.roulette -= dt; if (k.isPlayer && Math.floor(k.roulette * 18) !== k._rl) { k._rl = Math.floor(k.roulette * 18); AU.sfx('roulette'); updateItemHUD(true); } if (k.roulette <= 0) { k.item = k.rouletteItem; k.itemCount = k.item === 'tea' ? 3 : 1; k.ai.holdT = 0; if (k.isPlayer) { AU.sfx('item'); updateItemHUD(); } } }
      else if (inp.item && k.item && k.spinT <= 0) useItem(k, inp.back);
      updateKart(k, dt, inp);
      k._inp = inp;
    }
    // safety net: put karts that make no progress back on the racing line
    for (const k of race.karts) {
      if (k.finished) continue;
      k.prT = (k.prT || 0) + dt;
      if (k.prT > 10) { if (k.prog - (k.prLast ?? -1e9) < 12) respawnKart(k); k.prLast = k.prog; k.prT = 0; }
    }
    if (world.berries) for (const b of world.berries) {
      if (b.found) continue; b.g.rotation.y += dt * 1.6; b.g.position.y = 1.6 + Math.sin(gtime * 2.5 + b.x) * 0.25;
      const k = race.player; if (k && !k.finished && Math.hypot(k.pos.x - b.x, k.pos.z - b.z) < 3.4 && k.y < 4) {
        b.found = true; b.g.visible = false; foundBerries.add(b.id); store.set('berries', [...foundBerries]);
        giveBoost(k, 0.9); AU.sfx('cat'); burst({ x: b.x, y: 1.5, z: b.z }, COL.red, 30);
        toast(`Holly berry found! (${foundBerries.size}/${TRACKS.length * 3})`, true);
        if (foundBerries.size >= 10 && !hollyOn) setTimeout(() => unlockHolly('berries'), 1200);
        if (foundBerries.size >= 10) stick('berry10'); if (foundBerries.size >= TRACKS.length * 3) stick('berry_all');
      }
    }
    if (race.player && state === 'race' && race.time > 8) race.worstRank = Math.max(race.worstRank || 0, race.player.rank || 0);
    ghostUpdate(dt);
    kartCollisions(dt);
    updateProjectiles(dt);
    updateEnts(dt);
    updateBoxes(dt);
    updateHazards(dt); updateObstacles(dt);
    // ranks
    const sorted = race._sorted || (race._sorted = race.karts.slice()); sorted.sort((a, b) => { if (a.finished && b.finished) return a.finishTime - b.finishTime; if (a.finished) return -1; if (b.finished) return 1; return b.prog - a.prog; });
    sorted.forEach((k, i) => k.rank = i);
    rankT -= dt; if (rankT <= 0) { rankT = 0.5; updateRanksHUD(sorted); }
    if (state === 'finished') {
      race.endT += dt;
      if (race.endT > 5 || race.karts.every(k => k.finished)) finishRace();
    }
  }
  function finishRace() {
    if (state === 'results') return;
    state = 'results';
    const S = world.S;
    // estimate times for unfinished
    const unf = race.karts.filter(k => !k.finished).sort((a, b) => b.prog - a.prog);
    for (const k of unf) { const remain = ((race.laps + 1) * S.N - k.prog) * S.step; k.finishTime = race.time + remain / Math.max(20, race.base * 0.85); k.finished = true; race.finishOrder.push(k); }
    race.finishOrder.sort((a, b) => a.finishTime - b.finishTime);
    AU.truckStop(); AU.stopSong();
    const mus = TRACKS[race.cfg.track].music; setTimeout(() => { if (state === 'results') AU.playSong(mus, 'menu'); }, 400);
    showResults();
  }

  // ---------------- kart visuals ----------------
  function updateKartVisual(k, dt) {
    const m = k.m, r = m.root;
    if (race) defVis(k, dt);
    r.position.set(k.pos.x, k.y, k.pos.z);
    const driftYaw = k.drift.on ? k.drift.dir * -0.28 : 0;
    r.rotation.y = k.h + driftYaw * 0.5 + k.spinA;
    m.body.rotation.z = -k.steerVis * 0.05 * Math.min(1, k.speed / 30) + (k.drift.on ? k.drift.dir * 0.08 : 0);
    m.body.rotation.x = k.launchT > 0 ? Math.sin(k.launchT * 6) * 0.3 : 0;
    if (k.launchT > 0) k.launchT -= dt;
    const sq = k.hopping ? 1.08 : 1; m.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    for (const w of m.wheels) w.rotation.x += k.speed * dt / 0.45;
    for (const f of m.fronts) f.rotation.y = (k.drift.on ? k.drift.dir * 0.35 : k.steerVis * 0.45);
    m.head.rotation.y = k.steerVis * 0.35;
    const camD = Math.abs(k.pos.x - camera.position.x) + Math.abs(k.pos.z - camera.position.z);
    const near = camD < 70;
    if (k.smugT > 0) k.smugT -= dt;
    const expr = k.spinT > 0 ? (k.spinT > 0.6 ? 'dizzy' : 'ouch') : k.stinkT > 0 ? 'stink' : k.finished ? (k.rank < 3 ? 'win' : 'happy') : k.smugT > 0 ? 'smug' : (k.boostT > 0 || k.catT > 0) ? 'excited' : k.drift.on ? 'focus' : 'happy';
    if (m.anim) m.anim(dt, { steer: k.steerVis, speed: Math.max(0, k.speed), expr, near });
    if (m.detail) { const vis = camD < 75; if (m.detailVis !== vis) { m.detailVis = vis; m.detail.forEach(d => d.visible = vis); if (vis && m.face) { m.face.inited = false; m.face.set(m.face.expr); } } }
    if (m.pool) m.pool.position.y = -k.y + 0.06;
    if (m.contact) { m.contact.position.y = -k.y + 0.07; m.contact.material.opacity = 0.85; m.contact.scale.setScalar(1 + Math.min(1.5, k.y * 0.15)); }
    m.body.position.y = Math.sin(gtime * 23 + k.slot) * 0.015 * Math.min(1, k.speed / 20) * (k.offroad ? 4 : 1);
    if (near && m.steam && Math.random() < 0.25) for (const p of m.steam) { const c = Math.cos(r.rotation.y), sn = Math.sin(r.rotation.y); fxNorm.emit(k.pos.x + c * p[0] + sn * p[2], k.y + p[1], k.pos.z - sn * p[0] + c * p[2], (Math.random() - 0.5) * 0.3, 0.9, (Math.random() - 0.5) * 0.3, 0.55, 0.25, 0.7, COL.steam, -0.2, 2, 0.18); }
    const boosting = k.boostT > 0 || k.catT > 0;
    m.flames.forEach(f => { f.visible = boosting; if (boosting) { const s = 0.8 + Math.random() * 0.5; f.scale.set(s, s, s * (1.2 + (k.boostTier >= 3 ? 0.4 : 0))); } });
    if (boosting) { const fc = k.catT > 0 ? COL.gold : k.boostTier === 1 ? COL.spark1 : k.boostTier === 3 ? COL.spark3 : COL.flame; m.flames[0].material.color.copy(fc); }
    m.shield.visible = k.shieldT > 0; m.daruma.visible = k.shieldT > 0;
    if (k.shieldT > 0) { const a = gtime * 3; m.daruma.position.set(Math.cos(a) * 2.2, 1.6 + Math.sin(gtime * 6) * 0.2, Math.sin(a) * 2.2); m.daruma.rotation.y = -a; m.shield.material.opacity = 0.14 + Math.sin(gtime * 8) * 0.05 + (k.shieldT < 2 ? (Math.floor(gtime * 8) % 2) * 0.1 : 0); }
    m.glow.visible = k.catT > 0; if (k.catT > 0) m.glow.material.opacity = 0.25 + Math.sin(gtime * 20) * 0.1;
    // skid marks (drifting, hard turns, spin-outs)
    if (skid && camD < 220) {
      const sr = Math.sin(r.rotation.y), cr = Math.cos(r.rotation.y), marking = k.y < 0.08 && Math.abs(k.speed) > 6 && (k.drift.on || k.spinT > 0 || (Math.abs(k.steerVis) > 0.85 && k.speed > 30));
      if (marking) { if (!k.skidP) k.skidP = []; [-0.95, 0.95].forEach((sx, j) => { const x = k.pos.x + cr * sx - sr * 1.25, z = k.pos.z - sr * sx - cr * 1.25, p = k.skidP[j]; if (p) { if (Math.hypot(x - p[0], z - p[1]) > 0.7) { skid.add(p[0], p[1], x, z, 0.38 * (m.size || 1), gtime); k.skidP[j] = [x, z]; } } else k.skidP[j] = [x, z]; }); }
      else k.skidP = null;
    }
    // particles (only near camera)
    const nearFx = camD < 160;
    if (!nearFx) return;
    const s = Math.sin(r.rotation.y), c = Math.cos(r.rotation.y);
    if (k.drift.on) {
      const col = k.drift.tier === 3 ? COL.spark3 : k.drift.tier === 2 ? COL.spark2 : k.drift.tier === 1 ? COL.spark1 : COL.white;
      for (const sx of [-1.1, 1.1]) { const x = k.pos.x + c * sx - s * 1.3, z = k.pos.z - s * sx - c * 1.3; if (k.drift.tier > 0 || Math.random() < 0.3) fxAdd.emit(x, 0.3, z, (Math.random() - 0.5) * 6 - s * 4, 2 + Math.random() * 4, (Math.random() - 0.5) * 6 - c * 4, 0.25, k.drift.tier ? 0.45 : 0.25, 0.05, col, 18, 1); }
      if (Math.random() < 0.3) fxNorm.emit(k.pos.x - s * 1.6, 0.3, k.pos.z - c * 1.6, (Math.random() - 0.5) * 1.2, 0.8, (Math.random() - 0.5) * 1.2, 0.35, 0.35, 0.9, COL.smoke, -0.5, 3, 0.16);
    }
    if (k.offroad && k.speed > 8 && Math.random() < 0.45) fxNorm.emit(k.pos.x - s * 1.5, 0.3, k.pos.z - c * 1.5, (Math.random() - 0.5) * 2.5, 1 + Math.random(), (Math.random() - 0.5) * 2.5, 0.4, 0.35, 1.0, COL.dust, 3, 3, 0.35);
    if (boosting && Math.random() < 0.6) for (const sx of [-0.38, 0.38]) fxAdd.emit(k.pos.x + c * sx - s * 2.4, 0.65 + k.y, k.pos.z - s * sx - c * 2.4, -s * 4 + (Math.random() - 0.5), Math.random(), -c * 4 + (Math.random() - 0.5), 0.12, 0.35, 0.05, k.catT > 0 ? COL.gold : COL.flame, 0, 2);
    if (k.stinkT > 0 && Math.random() < 0.25) fxNorm.emit(k.pos.x, 2.3, k.pos.z, 0, 1.2, 0, 0.6, 0.6, 1.3, COL.green, -0.5, 1.5, 0.28);
  }

  // ---------------- camera ----------------
  function updateCamera(dt, inp) {
    const k = race.player; if (!k) return;
    // safety: a NaN anywhere in the player state would blank the whole screen through the bloom pass
    if (!isFinite(k.pos.x) || !isFinite(k.pos.z) || !isFinite(k.h) || !isFinite(k.speed) || !isFinite(k.y)) { const S = world.S, i = k.idx || 0; k.pos.x = S.px[i]; k.pos.z = S.pz[i]; k.h = Math.atan2(S.tx[i], S.tz[i]); k.speed = 0; k.y = 0; k.vy = 0; }
    if (!isFinite(cam.yaw)) cam.yaw = k.h;
    const look = inp && inp.look;
    if (k.spinT <= 0) cam.yaw = lerpAng(cam.yaw, k.h + (k.drift.on ? k.drift.dir * 0.12 : 0), 1 - Math.exp(-6 * dt));
    const boosting = k.boostT > 0 || k.catT > 0;
    const cd = [0.8, 1, 1.25][settings.camDist ?? 1] || 1, dir = look ? -1 : 1, dist = (8.6 + (boosting ? 1.2 : 0)) * cd, ht = 3.5 * (0.85 + cd * 0.15);
    const tx = k.pos.x - Math.sin(cam.yaw) * dist * dir, tz = k.pos.z - Math.cos(cam.yaw) * dist * dir, ty = k.y * 0.6 + ht;
    if (look) cam.pos.set(tx, ty, tz); else cam.pos.lerp(tmpV.set(tx, ty, tz), 1 - Math.exp(-12 * dt));
    camera.position.copy(cam.pos);
    if (cam.shake > 0) { cam.shake -= dt; const a = settings.shake === false ? 0 : cam.shake * 0.6; camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; }
    cam.look.set(k.pos.x + Math.sin(cam.yaw) * 6 * dir, k.y * 0.6 + 1.5, k.pos.z + Math.cos(cam.yaw) * 6 * dir);
    camera.lookAt(cam.look);
    const tf = 70 + (boosting ? 9 : 0) + Math.min(1, Math.max(0, k.speed) / 60) * 4;
    cam.fov += (tf - cam.fov) * Math.min(1, dt * 4); camera.fov = cam.fov; camera.updateProjectionMatrix();
    if (finalPass) { finalPass.uniforms.boost.value += ((boosting ? 1 : 0) - finalPass.uniforms.boost.value) * Math.min(1, dt * 5); finalPass.uniforms.stink.value += ((k.stinkT > 0 ? 1 : 0) - finalPass.uniforms.stink.value) * Math.min(1, dt * 3); }
    $('#stink').style.opacity = k.stinkT > 0 ? Math.min(1, k.stinkT) : 0;
    // shadow follows
    const sun = world.sun; sun.target.position.set(k.pos.x + Math.sin(cam.yaw) * 22, 0, k.pos.z + Math.cos(cam.yaw) * 22); sun.position.copy(sun.target.position).addScaledVector(tmpV.copy(world.sunDirN || (world.sunDirN = sun.position.clone().normalize())), 200);
    { const sc = sun.shadow.camera, texel = (sc.right - sc.left) / (sun.shadow.mapSize.x || 2048); sun.target.position.x = Math.round(sun.target.position.x / texel) * texel; sun.target.position.z = Math.round(sun.target.position.z / texel) * texel; sun.position.copy(sun.target.position).addScaledVector(world.sunDirN, 200); }
  }

  // ---------------- HUD ----------------
  const ICON_CACHE = {};
  function itemIcon(type, size = 96) {
    const key = type + size; if (ICON_CACHE[key]) return ICON_CACHE[key];
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); const s = size / 96;
    g.scale(s, s); g.lineJoin = 'round';
    const ball = (x, y, r, c1, c2) => { const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    switch (type) {
      case 'boba': ball(48, 50, 30, '#7a4a2a', '#1a0a04'); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(38, 38, 9, 6, -0.6, 0, 7); g.fill(); break;
      case 'pachinko': [[30, 56], [66, 56], [48, 30]].forEach(([x, y]) => ball(x, y, 17, '#ffffff', '#7a8090')); break;
      case 'wasabi': g.save(); g.translate(48, 48); g.rotate(-0.8); g.fillStyle = '#e8202a'; g.beginPath(); g.moveTo(-14, 22); g.lineTo(-24, 34); g.lineTo(-4, 26); g.fill(); g.beginPath(); g.moveTo(14, 22); g.lineTo(24, 34); g.lineTo(4, 26); g.fill(); g.fillStyle = '#7acc3a'; g.beginPath(); g.moveTo(0, -38); g.quadraticCurveTo(16, -18, 13, 26); g.lineTo(-13, 26); g.quadraticCurveTo(-16, -18, 0, -38); g.fill(); g.fillStyle = '#4a8a1a'; g.fillRect(-13, 4, 26, 6); g.fillStyle = '#ffb030'; g.beginPath(); g.moveTo(-8, 28); g.lineTo(0, 44); g.lineTo(8, 28); g.fill(); g.restore(); break;
      case 'mochi': g.fillStyle = '#fff8f4'; g.beginPath(); g.ellipse(48, 58, 34, 22, 0, 0, 7); g.fill(); g.fillStyle = '#ffb0c8'; g.beginPath(); g.ellipse(48, 42, 22, 14, 0, 0, 7); g.fill(); g.fillStyle = '#3a8a3a'; g.beginPath(); g.ellipse(48, 30, 10, 4, 0.3, 0, 7); g.fill(); break;
      case 'tofu': g.fillStyle = '#9adf5a'; for (const [x, y, r] of [[30, 34, 16], [52, 26, 18], [70, 38, 14]]) { g.globalAlpha = 0.7; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#c88a3a'; g.fillRect(28, 50, 40, 30); g.fillStyle = '#e8b060'; g.fillRect(28, 50, 40, 8); g.strokeStyle = '#6a9a2a'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(36 + i * 12, 46); g.bezierCurveTo(30 + i * 12, 36, 42 + i * 12, 30, 36 + i * 12, 20); g.stroke(); } break;
      case 'firework': g.fillStyle = '#e8202a'; g.fillRect(40, 30, 16, 46); g.fillStyle = '#ffd23f'; g.fillRect(40, 44, 16, 5); g.fillRect(40, 60, 16, 5); g.fillStyle = '#7acc3a'; g.beginPath(); g.moveTo(36, 30); g.lineTo(48, 12); g.lineTo(60, 30); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.beginPath(); g.moveTo(48, 76); g.quadraticCurveTo(58, 84, 52, 92); g.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; g.strokeStyle = ['#ff3a3a', '#ffd23f', '#3fe0ff', '#ff3fa4'][i % 4]; g.beginPath(); g.moveTo(72 + Math.cos(a) * 5, 22 + Math.sin(a) * 5); g.lineTo(72 + Math.cos(a) * 14, 22 + Math.sin(a) * 14); g.stroke(); } break;
      case 'daruma': ball(48, 52, 32, '#ff5a4a', '#a8101a'); g.fillStyle = '#fff4e8'; g.beginPath(); g.ellipse(48, 46, 20, 17, 0, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(40, 44, 5, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2.5; g.beginPath(); g.arc(56, 44, 5, 0, 7); g.stroke(); g.beginPath(); g.moveTo(40, 56); g.quadraticCurveTo(48, 60, 56, 56); g.stroke(); g.fillStyle = '#ffd23f'; g.fillRect(36, 74, 24, 4); break;
      case 'tea': g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.moveTo(24, 26); g.lineTo(72, 26); g.lineTo(64, 88); g.lineTo(32, 88); g.closePath(); g.fill(); g.fillStyle = '#d8a070'; g.beginPath(); g.moveTo(26, 36); g.lineTo(70, 36); g.lineTo(64, 86); g.lineTo(32, 86); g.closePath(); g.fill(); for (let i = 0; i < 9; i++) ball(36 + (i % 4) * 8 + (i > 3 ? 4 : 0), 80 - Math.floor(i / 4) * 7, 4, '#6a3a1a', '#1a0a04'); g.fillStyle = '#ff3fa4'; g.fillRect(52, 4, 6, 34); g.fillStyle = '#f0f0f0'; g.fillRect(20, 22, 56, 6); break;
      case 'mallet': g.save(); g.translate(48, 48); g.rotate(-0.6); g.fillStyle = '#b07a40'; g.fillRect(-5, -6, 10, 52); g.fillStyle = '#6a4020'; g.fillRect(-26, -38, 52, 30); g.fillStyle = '#2a2a2e'; g.fillRect(-26, -36, 6, 26); g.fillRect(20, -36, 6, 26); g.restore(); g.fillStyle = '#fff8f4'; g.beginPath(); g.ellipse(64, 80, 22, 10, 0, 0, 7); g.fill(); break;
      case 'dragon': g.fillStyle = '#d8182a'; for (let i = 5; i >= 0; i--) { g.beginPath(); g.arc(18 + i * 11, 58 + Math.sin(i * 1.2) * 10, 13 - i, 0, 7); g.fill(); } g.fillStyle = '#d8182a'; g.fillRect(56, 26, 30, 24); g.fillStyle = '#f0c040'; g.fillRect(58, 44, 30, 8); g.beginPath(); g.moveTo(60, 26); g.lineTo(54, 10); g.lineTo(66, 24); g.fill(); g.beginPath(); g.moveTo(74, 26); g.lineTo(80, 8); g.lineTo(82, 26); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(76, 34, 5, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(77, 34, 2.5, 0, 7); g.fill(); break;
      case 'shuriken': for (const [x, y, s2] of [[34, 40, 22], [64, 62, 18]]) { g.save(); g.translate(x, y); g.rotate(0.4); const gr = g.createLinearGradient(-s2, -s2, s2, s2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#7a808c'); g.fillStyle = gr; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, r = i % 2 ? s2 * 0.32 : s2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(0, 0, s2 * 0.15, 0, 7); g.fill(); g.restore(); } break;
      case 'typhoon': g.strokeStyle = '#c8d0dc'; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.lineWidth = 8 - i; g.beginPath(); g.ellipse(48 + Math.sin(i) * 4, 18 + i * 12, 34 - i * 5, 7, 0, 0, 7); g.stroke(); } g.fillStyle = '#8a9ab0'; g.beginPath(); g.moveTo(30, 18); g.lineTo(66, 18); g.lineTo(50, 90); g.fill(); break;
      case 'taiko': g.fillStyle = '#7a2a14'; g.fillRect(18, 34, 60, 40); g.fillStyle = '#f4e6c8'; g.beginPath(); g.ellipse(48, 34, 30, 10, 0, 0, 7); g.fill(); g.fillStyle = '#d8202a'; g.beginPath(); g.arc(48, 34, 6, 0, 7); g.fill(); g.fillStyle = '#e8b830'; for (let x = 22; x < 78; x += 10) { g.beginPath(); g.arc(x, 40, 2.5, 0, 7); g.fill(); g.beginPath(); g.arc(x, 70, 2.5, 0, 7); g.fill(); } g.strokeStyle = '#b07a40'; g.lineWidth = 5; g.beginPath(); g.moveTo(20, 6); g.lineTo(40, 30); g.moveTo(78, 6); g.lineTo(58, 30); g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.beginPath(); g.arc(48, 54, 44, 3.6, 5.8); g.stroke(); break;
      case 'baobomb': ball(48, 56, 30, '#ffffff', '#e0d4c0'); g.strokeStyle = '#d8ccb4'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(48, 28); g.quadraticCurveTo(28 + i * 7, 40, 26 + i * 7.5, 58); g.stroke(); } g.fillStyle = '#d8182a'; g.beginPath(); g.arc(48, 28, 5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; for (const [x, y] of [[30, 12], [48, 6], [66, 12]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } break;
      case 'koi': [['#e8202a', 26], ['#1a4ad8', 50], ['#1a1a1a', 74]].forEach(([c, y]) => { g.fillStyle = c; g.beginPath(); g.moveTo(14, y); g.quadraticCurveTo(40, y - 12, 72, y - 6); g.lineTo(86, y - 12); g.lineTo(80, y); g.lineTo(86, y + 12); g.lineTo(72, y + 6); g.quadraticCurveTo(40, y + 12, 14, y); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(22, y - 2, 3, 0, 7); g.fill(); }); break;
      case 'wreath': g.strokeStyle = '#1a6a2a'; g.lineWidth = 16; g.beginPath(); g.arc(48, 50, 28, 0, 7); g.stroke(); g.fillStyle = '#2a8a3a'; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.save(); g.translate(48 + Math.cos(a) * 28, 50 + Math.sin(a) * 28); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 10, 5, 0, 0, 7); g.fill(); g.restore(); } for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; ball(48 + Math.cos(a) * 28, 50 + Math.sin(a) * 28, 5, '#ff6a6a', '#b80a1a'); } g.fillStyle = '#d8182a'; g.beginPath(); g.moveTo(48, 22); g.lineTo(34, 12); g.lineTo(34, 30); g.closePath(); g.moveTo(48, 22); g.lineTo(62, 12); g.lineTo(62, 30); g.fill(); break;
      case 'bamboo': for (let i = 0; i < 5; i++) { const x = 16 + i * 16; const gr = g.createLinearGradient(x - 6, 0, x + 6, 0); gr.addColorStop(0, '#3a8a2a'); gr.addColorStop(0.5, '#8ad05a'); gr.addColorStop(1, '#2a6a1a'); g.fillStyle = gr; g.fillRect(x - 6, 12 + (i % 2) * 6, 12, 74); g.fillStyle = '#2a5a1a'; g.fillRect(x - 7, 36, 14, 3); g.fillRect(x - 7, 62, 14, 3); } g.fillStyle = '#b07a40'; g.fillRect(8, 46, 80, 5); break;
      case 'umbrella': g.fillStyle = '#d8182a'; g.beginPath(); g.moveTo(6, 52); g.quadraticCurveTo(48, 0, 90, 52); g.closePath(); g.fill(); g.strokeStyle = '#fff4e0'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(48, 14); g.lineTo(6 + i * 14, 52); g.stroke(); } g.strokeStyle = '#6a4020'; g.lineWidth = 4; g.beginPath(); g.moveTo(48, 14); g.lineTo(48, 88); g.stroke(); break;
      case 'ninja': g.fillStyle = 'rgba(160,160,180,0.85)'; for (const [x, y, r2] of [[30, 60, 20], [52, 48, 24], [70, 64, 18], [46, 70, 18]]) { g.beginPath(); g.arc(x, y, r2, 0, 7); g.fill(); } g.fillStyle = '#1a1a22'; g.beginPath(); g.arc(50, 34, 16, 0, 7); g.fill(); g.fillStyle = '#ffe0c0'; g.fillRect(38, 30, 24, 7); g.fillStyle = '#111'; g.fillRect(43, 32, 5, 3); g.fillRect(52, 32, 5, 3); g.fillStyle = '#d8182a'; g.fillRect(64, 26, 14, 4); break;
      case 'omamori': [['#d8182a', 22, -0.25], ['#ff7ab0', 48, 0], ['#f0c040', 74, 0.25]].forEach(([c, x, a]) => { g.save(); g.translate(x, 54); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(-12, -16); g.lineTo(0, -26); g.lineTo(12, -16); g.lineTo(12, 26); g.lineTo(-12, 26); g.closePath(); g.fill(); g.fillStyle = '#fff4e0'; g.font = '900 14px sans-serif'; g.textAlign = 'center'; g.fillText('ホ', 0, 6); g.strokeStyle = '#f0c040'; g.lineWidth = 2; g.beginPath(); g.arc(0, -30, 5, 0, 7); g.stroke(); g.restore(); }); break;
      case 'cat': ball(48, 56, 28, '#fff8d0', '#e0b040'); ball(48, 30, 20, '#fffbe0', '#e8c050'); g.fillStyle = '#e8c050'; g.beginPath(); g.moveTo(30, 22); g.lineTo(32, 6); g.lineTo(42, 16); g.fill(); g.beginPath(); g.moveTo(66, 22); g.lineTo(64, 6); g.lineTo(54, 16); g.fill(); g.strokeStyle = '#3a2a10'; g.lineWidth = 2.5; g.beginPath(); g.arc(41, 30, 4, 3.4, 6); g.stroke(); g.beginPath(); g.arc(55, 30, 4, 3.4, 6); g.stroke(); g.fillStyle = '#e8202a'; g.fillRect(32, 46, 32, 5); ball(48, 54, 5, '#fff8a0', '#d09010'); g.fillStyle = '#fffbe0'; g.beginPath(); g.ellipse(74, 34, 7, 14, 0.3, 0, 7); g.fill(); break;
    }
    ICON_CACHE[key] = c; return c;
  }
  const ITEM_ORDER = Object.keys(ITEMS);
  function updateItemHUD(rolling) {
    const k = race && race.player; if (!k) return;
    const cv = $('#itemIcon'), g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    let t = rolling ? ITEM_ORDER[Math.floor(Math.random() * ITEM_ORDER.length)] : k.item;
    if (t) g.drawImage(itemIcon(t, 96), 0, 0, cv.width, cv.height);
    $('#itemCount').textContent = !rolling && k.item === 'tea' ? '×' + k.itemCount : '';
    $('#itemName').textContent = !rolling && k.item ? ITEMS[k.item].name : '';
    $('#itemHint').innerHTML = !rolling && k.item ? (isTouch ? 'Tap ITEM' : 'Press <span id="itemKey">E</span>') : '';
    $('#itembox').classList.toggle('has', !!k.item && !rolling);
    $('#itembox').classList.toggle('rolling', !!rolling);
  }
  let lastHud = {};
  function updateHUD(force) {
    const k = race.player; if (!k) return;
    const lap = clamp(k.lap, 1, race.laps), pos = k.rank + 1;
    if (force || lastHud.lap !== lap) { $('#lapN').textContent = lap; $('#lapT').textContent = race.laps; lastHud.lap = lap; }
    if (force || lastHud.pos !== pos) { const el = $('#pos'); if (!force && lastHud.pos && race.time > 3) { const pd = $('#posDelta'); pd.textContent = pos < lastHud.pos ? '▲' : '▼'; pd.className = pos < lastHud.pos ? 'up' : 'dn'; clearTimeout(pd._t); pd._t = setTimeout(() => pd.className = '', 900); } el.innerHTML = `<span class="n">${pos}</span><span class="suf">${ORD(pos).slice(-2)}</span>`; el.className = 'p' + Math.min(pos, 4); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); lastHud.pos = pos; }
    const tcs = Math.floor(race.time * 100); if (lastHud.t !== tcs) { lastHud.t = tcs; $('#time').textContent = fmt(race.time); if (k.lap >= 1 && !k.finished) $('#curLap').textContent = 'Lap ' + fmt(race.time - (k.lapStart || 0)).replace(/(\.\d)\d$/, '$1'); }
    if (lastHud.best !== k.bestLap) { lastHud.best = k.bestLap; $('#bestLap').textContent = k.bestLap ? 'Best ' + fmt(k.bestLap) : ''; }
    const bst = k.boostT > 0 || k.catT > 0; if (lastHud.bst !== bst) { lastHud.bst = bst; $('#spd').classList.toggle('boost', bst); }
    // incoming-threat warning
    let threat = null; if (race.proj) for (const p of race.proj) { if (p.owner === k) continue; if ((p.type === 'wasabi' && p.target === k) || (p.type === 'firework' && p.target === k)) { threat = p.type === 'firework' ? 'Firecracker incoming!' : 'Wasabi Rocket behind you!'; break; } }
    if (!threat && race.ents) for (const e of race.ents) if (e.tgt === k && e.t < 6) { threat = e.kind === 'koi' ? 'Carp incoming!' : 'Typhoon approaching!'; break; }
    if (lastHud.threat !== threat) { lastHud.threat = threat; $('#warn').hidden = !threat; if (threat) { $('#warnTxt').textContent = threat; AU.sfx('spark2', 0.6); } }
    const kmh = Math.max(0, Math.round(k.speed * 3.1));
    if (lastHud.kmh !== kmh) { $('#spdN').textContent = kmh; lastHud.kmh = kmh; $('#spdBar').style.transform = `scaleX(${clamp(k.speed / (race.base * 1.35), 0, 1)})`; }
    const d = k.drift.on ? Math.min(1, k.drift.t / 2.7) : 0, tier = k.drift.on ? k.drift.tier : 0;
    if (lastHud.d !== d) { const b = $('#driftBar'); b.style.transform = `scaleX(${d})`; b.className = 't' + tier; lastHud.d = d; }
    $('#wrong').hidden = !(k.wrongT > 1.2);
    if (race.tt) $('#posWrap').hidden = true; else $('#posWrap').hidden = false;
  }
  function updateRanksHUD(sorted) {
    const el = $('#ranks'); if (race.tt) { el.innerHTML = ''; return; }
    const pl = race.player, sp = Math.max(25, pl.speed || 25);
    const html = sorted.map((k, i) => { const gap = k.isPlayer || k.finished ? '' : ((k.prog - pl.prog) * world.S.step / sp); const g = gap === '' ? '' : `<em>${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)}s</em>`; return `<li class="${k.isPlayer ? 'me' : ''}${k.finished ? ' fin' : ''}"><b>${i + 1}</b><i style="background:${k.rc.color}"></i>${k.rc.name}${g}</li>`; }).join('');
    if (html !== el._h) { el._h = html; el.innerHTML = html; }
  }
  // minimap
  let mmBase = null, mmT = 0;
  function buildMinimap() {
    const S = world.S, cv = $('#minimap'), sz = cv.width, bb = S.bbox, pad = 14;
    const sc = (sz - pad * 2) / Math.max(bb.maxx - bb.minx, bb.maxz - bb.minz);
    const ox = pad + ((sz - pad * 2) - (bb.maxx - bb.minx) * sc) / 2, oz = pad + ((sz - pad * 2) - (bb.maxz - bb.minz) * sc) / 2;
    mmBase = { sc, ox, oz, bb, canvas: document.createElement('canvas') }; mmBase.canvas.width = mmBase.canvas.height = sz;
    const g = mmBase.canvas.getContext('2d'); const P = i => [ox + (S.px[i] - bb.minx) * sc, oz + (S.pz[i] - bb.minz) * sc];
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [w, c] of [[12, 'rgba(0,0,0,0.55)'], [7, 'rgba(255,255,255,0.92)'], [3, 'rgba(60,60,70,0.9)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= S.N; i += 2) { const [x, y] = P(i % S.N); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke(); }
    const [sx, sy] = P(0); g.fillStyle = '#ffd23f'; g.fillRect(sx - 5, sy - 2, 10, 4);
  }
  function drawMinimap() {
    if (!mmBase) return; const cv = $('#minimap'), g = cv.getContext('2d'), { sc, ox, oz, bb } = mmBase;
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(mmBase.canvas, 0, 0);
    const P = (x, z) => [ox + (x - bb.minx) * sc, oz + (z - bb.minz) * sc];
    for (const hz of world.hazards) if (hz.type === 'truck') { const [x, y] = P(hz.x, hz.z); g.fillStyle = '#f2c21a'; g.fillRect(x - 3, y - 3, 6, 6); }
    for (const k of race.karts.slice().reverse()) { const [x, y] = P(k.pos.x, k.pos.z); g.fillStyle = k.rc.color; g.strokeStyle = k.isPlayer ? '#ffd23f' : '#111'; g.lineWidth = k.isPlayer ? 3 : 1.5; g.beginPath(); g.arc(x, y, k.isPlayer ? 6 : 4.5, 0, 7); g.fill(); g.stroke(); }
  }
  let toastTO = 0;
  let tipTO = 0;
  function tip(msg) { const el = $('#tip'); el.textContent = msg; el.className = 'show'; clearTimeout(tipTO); tipTO = setTimeout(() => el.className = '', 3200); }
  function hitFlash() { const el = $('#hitflash'); el.className = 'on'; requestAnimationFrame(() => requestAnimationFrame(() => el.className = '')); }
  function toast(msg, good) { const el = $('#toast'); el.textContent = msg; el.className = good ? 'good show' : 'show'; clearTimeout(toastTO); toastTO = setTimeout(() => el.className = '', 2200); }
  function showCenter(msg, cls) { const el = $('#center'); el.textContent = msg; el.className = ''; void el.offsetWidth; el.className = 'show ' + (cls || ''); }
  function showBanner(title, sub) { const el = $('#banner'); el.innerHTML = `<h2>${title}</h2><p>${sub}</p>`; el.className = ''; void el.offsetWidth; el.className = 'show'; setTimeout(() => el.className = '', 3200); }
  function showLoading(on, name) { const el = $('#loading'); el.hidden = !on; if (on) { el.querySelector('p').textContent = name ? 'Loading ' + name + '…' : 'Loading…'; el.querySelector('.tip').textContent = 'Tip: ' + TIPS[Math.floor(Math.random() * TIPS.length)]; } }

  // touch controls
  function setTouch(on) { $('#touch').hidden = !(on && isTouch); }
  document.querySelectorAll('#touch [data-k]').forEach(b => {
    const k = b.dataset.k;
    const down = e => { e.preventDefault(); AU.init(); touch[k] = 1; touch.used = true; if (k === 'item') touch.itemEdge = true; if (k === 'drift') touch.driftEdge = true; b.classList.add('on'); };
    const up = e => { e.preventDefault(); touch[k] = 0; b.classList.remove('on'); };
    b.addEventListener('touchstart', down, { passive: false }); b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
    b.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') down(e); }); b.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') up(e); });
  });

  // ---------------- menus ----------------
  const menuEl = $('#menu');
  function showMenu(html, cls) {
    if (html == null) { menuEl.hidden = true; menuEl.innerHTML = ''; return; }
    menuEl.hidden = false; menuEl.className = cls || ''; menuEl.innerHTML = html;
    const f = menuEl.querySelector('[autofocus]') || menuEl.querySelector('button'); if (f && !isTouch) setTimeout(() => f.focus({ preventScroll: true }), 30);
  }
  menuEl.addEventListener('keydown', e => {
    const btns = [...menuEl.querySelectorAll('button:not([disabled])')]; const i = btns.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowRight'].includes(e.code)) { e.preventDefault(); btns[(i + 1) % btns.length]?.focus(); }
    if (['ArrowUp', 'ArrowLeft'].includes(e.code)) { e.preventDefault(); btns[(i - 1 + btns.length) % btns.length]?.focus(); }
    if (e.code === 'Escape' || e.code === 'Backspace') { const b = menuEl.querySelector('[data-back]'); if (b) { e.preventDefault(); b.click(); } }
  });
  menuEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; AU.init(); AU.sfx('select'); const a = b.dataset.a; if (a && ACT[a]) ACT[a](b.dataset); });
  menuEl.addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b && b !== menuKart?.hover) { if (menuKart) menuKart.hover = b; if (b.dataset.a === 'pickRacer') previewRacer(+b.dataset.i); } });

  function trackSVG(t) {
    const S = Wd.sampleTrack(t), bb = S.bbox, sc = 100 / Math.max(bb.maxx - bb.minx, bb.maxz - bb.minz);
    let d = ''; for (let i = 0; i < S.N; i += 6) d += (i ? 'L' : 'M') + ((S.px[i] - bb.minx) * sc).toFixed(1) + ' ' + ((S.pz[i] - bb.minz) * sc).toFixed(1);
    return `<svg viewBox="-8 -8 116 116" aria-hidden="true"><path d="${d}Z" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round" opacity=".25"/><path d="${d}Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`;
  }
  const svgCache = {};
  const tSVG = i => svgCache[i] || (svgCache[i] = trackSVG(TRACKS[i]));

  const LOGO = `<div class="logo"><div class="sun"></div><h1><span>HOLLY WU</span><span>RACE GAME</span></h1><div class="gp">GRAND PRIX</div><p class="tag">Kart racing through Japan, Taiwan, Korea, Singapore &amp; the Philippines</p></div>`;
  function titleScreen() {
    state = 'menu'; setTouch(false); $('#hud').hidden = true;
    showMenu(`<section class="title">${LOGO}
      <nav class="mainnav">
        <button data-a="mode" data-m="gp" autofocus><b>Grand Prix</b><small>5 races, points, a trophy</small></button>
        <button data-a="mode" data-m="quick"><b>Quick Race</b><small>Any track, 8 racers</small></button>
        <button data-a="mode" data-m="tt"><b>Time Trial</b><small>Solo, 3 bubble teas, race your own ghost</small></button>
        ${(() => { const d = dailyToday(), dl = daily(), done = dl.last === d.day; return `<button data-a="daily" class="dailybtn${done ? ' done' : ''}"><b>Daily Challenge${done ? ' ✓' : ''}</b><small>${TRACKS[d.track].name} · ${RACERS[d.racer].name} · ${dailyGoalText(d)}${dl.streak && (done || dl.last >= dayKey(new Date(Date.now() - 864e5))) ? ` · streak ${dl.streak}` : ''}</small></button>`; })()}
        <div class="row2 row3"><button data-a="stickers">Sticker book <small>${stickers.size}/${STICKERS.length}</small></button><button data-a="howto">How to play</button><button data-a="settings">Settings</button></div>
      </nav>
      <p class="hint">${isTouch ? 'Tap to choose' : 'Arrow keys + Enter, mouse, or a gamepad'}</p>
      <p class="berrybar">Holly berries found: <b>${foundBerries.size}</b>/${TRACKS.length * 3} · Trophies: <b>${Object.keys(trophies).length}</b>/15${hollyOn ? ' · Holly is racing ♥' : ''}</p><p class="dedic">Made for Holly Wu, the fastest racer we know.</p>
      <a class="donate" href="https://paypal.me/medavid16" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#003087" d="M7.5 21H4.3a.6.6 0 0 1-.6-.7L6.5 3.5A.8.8 0 0 1 7.3 3h6.4c3.2 0 5.2 1.6 4.7 4.6-.6 3.6-3 5-6.3 5H10a.8.8 0 0 0-.8.7z"/><path fill="#009cde" d="M19.6 8.1c-.6 3.4-2.9 5.3-6.4 5.3h-1.5l-1 6.2a.6.6 0 0 1-.6.5H8l.2-1.2 1-6.1a.8.8 0 0 1 .8-.7h1.6c3.3 0 5.7-1.4 6.3-5 .1-.4.1-.8.1-1.1 1.2.6 1.8 1.6 1.6 2.1z"/></svg>Donate to the creator <small>paypal.me/medavid16</small></a></section>`, 'm-title');
    menuCam = 'orbit';
  }
  const ACT = {
    mode(d) { pendingCfg.mode = d.m; if (d.m === 'gp') cupScreen(); else trackScreen(0); },
    daily() { const d = dailyToday(); gp = null; startRace({ mode: 'daily', track: d.track, racer: d.racer, kart: RACERS[d.racer].kart, cc: d.cc, mirror: d.mirror, daily: d, cup: TRACKS[d.track].cup }); },
    stickers() { stickerScreen(); },
    mirror(d) { pendingCfg.mirror = d.v === '1'; racerScreen(); },
    lockedMirror() { notice('Win a gold Holly Cup in any Grand Prix to unlock Mirror mode.'); },
    back() { titleScreen(); },
    howto() {
      showMenu(`<section class="panel wide"><h2>How to play</h2>
        <div class="cols"><div><h3>Drive</h3><ul class="keys">
          <li><kbd>↑</kbd><kbd>W</kbd> Accelerate</li><li><kbd>↓</kbd><kbd>S</kbd> Brake / reverse</li><li><kbd>←</kbd><kbd>→</kbd> Steer</li>
          <li><kbd>Space</kbd><kbd>Shift</kbd> Hop &amp; drift. Hold while steering; release for a mini-turbo. Blue → orange → pink sparks = longer boost.</li>
          <li><kbd>E</kbd><kbd>X</kbd> Use item. Hold <kbd>↓</kbd> to throw backwards.</li><li><kbd>C</kbd> Look behind · <kbd>Esc</kbd> Pause</li>
          <li class="pad">Gamepad: A gas · X brake · RB drift · LB/B item · Start pause</li></ul>
          <h3>Tips</h3><p>Grab the rainbow <b>?</b> boxes. Racers further back get stronger items. Press gas just before <b>GO</b> for a rocket start. Watch for level-crossing lights, scooter swarms and the musical garbage truck.</p><h3>Secrets</h3><p>Three glowing holly berries hide on the shoulders of every track. Collect them for a boost… and maybe a surprise.</p></div>
        <div><h3>Items</h3><ul class="items">${Object.entries(ITEMS).map(([k, v]) => `<li><canvas data-icon="${k}" width="48" height="48"></canvas><div><b>${v.name}</b> <em>${v.kind}</em><br>${v.desc}</div></li>`).join('')}</ul></div></div>
        <button data-a="back" data-back autofocus>Back</button></section>`, 'm-panel');
      menuEl.querySelectorAll('canvas[data-icon]').forEach(c => c.getContext('2d').drawImage(itemIcon(c.dataset.icon, 96), 0, 0, 48, 48));
    },
    settings(d) { settingsScreen(d && d.from); },
    opt(d) { settings[d.k] = +d.v; saveSettings(); settingsScreen(d.from); },
    optLaps(d) { settings.laps = +d.v; saveSettings(); settingsScreen(d.from); },
    q(d) { settings.quality = d.v; saveSettings(); setupPipeline(); settingsScreen(d.from); },
    vol(d) { },
    cup(d) { pendingCfg.cup = +d.i; racerScreen(); },
    track(d) { pendingCfg.track = +d.i; racerScreen(); },
    tab(d) { trackScreen(+d.i); },
    lockedHolly() { notice('Find 10 holly berries… or say her name on the title screen.'); },
    pickRacer(d) { const prevDefault = RACERS[pendingCfg.racer].kart === pendingCfg.kart; pendingCfg.racer = +d.i; if (prevDefault) pendingCfg.kart = RACERS[pendingCfg.racer].kart; store.set('racer', pendingCfg.racer); store.set('kart', pendingCfg.kart); racerScreen(); },
    pickKart(d) { pendingCfg.kart = d.k; store.set('kart', d.k); racerScreen(); },
    cc(d) { pendingCfg.cc = +d.v; settings.cc = +d.v; saveSettings(); racerScreen(); },
    go() {
      const c = pendingCfg;
      if (c.mode === 'gp') { gp = { cup: c.cup, race: 0, points: RACERS.map(() => 0), history: [] }; c.track = CUPS[c.cup].tracks[0]; }
      else gp = null;
      startRace(Object.assign({}, c));
    },
    toCupOrTrack() { if (race && race.cfg.mode === 'daily') { ACT.menu(); return; } if (pendingCfg.mode === 'gp') cupScreen(); else trackScreen(TRACKS[pendingCfg.track].cup); },
    next() { gp.race++; if (gp.race >= 5) { gpFinal(); return; } pendingCfg.track = CUPS[gp.cup].tracks[gp.race]; startRace(Object.assign({}, pendingCfg, { track: pendingCfg.track })); },
    retry() { if (gp) { gp.points = gp.prevPoints.slice(); } startRace(Object.assign({}, race.cfg)); },
    menu() { gp = null; returnToMenu(); },
    resume() { togglePause(); },
    quit() { $('#pause').hidden = true; gp = null; returnToMenu(); },
    restart() { $('#pause').hidden = true; if (gp) gp.points = (gp.prevPoints || gp.points).slice(); startRace(Object.assign({}, race.cfg)); },
  };
  const EMB_TORII = '<svg viewBox="0 0 64 64"><rect x="6" y="10" width="52" height="7" rx="3" fill="#fff"/><rect x="11" y="21" width="42" height="5" fill="#fff"/><rect x="16" y="14" width="6" height="44" fill="#fff"/><rect x="42" y="14" width="6" height="44" fill="#fff"/></svg>';
  const EMB_KR = '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="18" fill="#fff"/><path d="M14 32a9 9 0 0 1 18 0a9 9 0 0 0 18 0a18 18 0 0 1-36 0z" fill="#ffd0d8"/><g stroke="#fff" stroke-width="3"><path d="M6 12l8 6M8 9l8 6M58 12l-8 6M56 9l-8 6M6 52l8-6M8 55l8-6M58 52l-8-6M56 55l-8-6"/></g></svg>';
  const EMB_SG = '<svg viewBox="0 0 64 64"><path d="M30 10a22 22 0 1 0 0 44a18 18 0 1 1 0-44z" fill="#fff"/>' + [...Array(5)].map((_, j) => { const a = -Math.PI / 2 + j * 2 * Math.PI / 5; return `<circle cx="${(42 + Math.cos(a) * 9).toFixed(1)}" cy="${(32 + Math.sin(a) * 9).toFixed(1)}" r="2.8" fill="#fff"/>`; }).join('') + '</svg>';
  const EMB_PH = '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="10" fill="#fff"/>' + [...Array(8)].map((_, j) => `<path d="M32 6l3 13h-6z" fill="#fff" transform="rotate(${j * 45} 32 32)"/>`).join('') + '<g fill="#fff"><circle cx="8" cy="10" r="3"/><circle cx="8" cy="54" r="3"/><circle cx="58" cy="32" r="3"/></g></svg>';
  const EMB_TEA = '<svg viewBox="0 0 64 64"><path d="M14 18h36l-5 40H19z" fill="#fff"/><path d="M17 28h30l-3.6 28H20.6z" fill="#f0c890"/><g fill="#3a2010"><circle cx="25" cy="50" r="3.4"/><circle cx="32" cy="51" r="3.4"/><circle cx="39" cy="50" r="3.4"/><circle cx="28" cy="44" r="3.4"/><circle cx="36" cy="44" r="3.4"/></g><rect x="35" y="4" width="5" height="22" rx="2" fill="#ff7ab0" transform="rotate(12 37 15)"/><rect x="11" y="15" width="42" height="5" rx="2" fill="#fff"/></svg>';
  function cupScreen() {
    showMenu(`<section class="panel cuppanel"><h2>Choose a cup</h2><div class="cups">${CUPS.map((c, i) => `<button class="cup c${i}" data-a="cup" data-i="${i}" ${i === pendingCfg.cup ? 'autofocus' : ''}>
      <div class="emb">${[EMB_TORII, EMB_TEA, EMB_KR, EMB_SG, EMB_PH][i]}</div>
      <b>${c.name}</b><small>${c.sub}</small><span class="tro">${[50, 100, 150].map(cc => `<i class="${trophies[i + '_' + cc] || 'none'}" title="${cc}cc">${cc}</i>`).join('')}</span><ol>${c.tracks.map(t => `<li>${TRACKS[t].name}</li>`).join('')}</ol></button>`).join('')}</div>
      <button data-a="back" data-back class="ghost">Back</button></section>`, 'm-panel');
  }
  function trackScreen(cup) {
    pendingCfg.cupTab = cup;
    const best = i => store.get('best_' + TRACKS[i].id, null);
    showMenu(`<section class="panel wide"><h2>${pendingCfg.mode === 'tt' ? 'Time Trial' : 'Quick Race'}</h2>
      <div class="tabs">${CUPS.map((c, i) => `<button data-a="tab" data-i="${i}" class="${i === cup ? 'on' : ''}">${c.name}</button>`).join('')}</div>
      <div class="tracks">${CUPS[cup].tracks.map((t, j) => `<button class="trk c${cup}" data-a="track" data-i="${t}" ${j === 0 ? 'autofocus' : ''}>${tSVG(t)}<b>${TRACKS[t].name}</b><small>${TRACKS[t].sub}</small>${pendingCfg.mode === 'tt' ? `<em>Best ${fmt(best(t) ?? Infinity)} · Holly ${fmt(hollyRecord(t, pendingCfg.cc))}</em>` : ''}</button>`).join('')}</div>
      <button data-a="back" data-back class="ghost">Back</button></section>`, 'm-panel');
  }
  const portraits = {}, kartPortraits = {};
  function racerScreen() {
    const r = RACERS[pendingCfg.racer], K = KARTS.find(k => k.id === pendingCfg.kart) || KARTS[0];
    if (K.hidden && !hollyOn) pendingCfg.kart = r.kart;
    const cs = v => clamp(v, 1, 6);
    const bar = (v, base) => `<span class="bar"><i style="width:${cs(v) / 6 * 100}%"></i>${v !== base ? `<em class="${v > base ? 'up' : 'dn'}">${v > base ? '+' : ''}${v - base}</em>` : ''}</span>`;
    const sizeWord = K.size >= 1.15 ? 'Large' : K.size <= 0.9 ? 'Small' : 'Medium';
    showMenu(`<section class="panel racer"><h2>Choose your racer &amp; kart</h2>
      <div class="pickers"><h4 class="pick">Character</h4>
      <div class="rgrid">${RACERS.map((rc, i) => rc.hidden && !hollyOn ? `<button class="rc locked" data-a="lockedHolly" style="--c:#888"><img alt="" src=""><b>???</b><small>Secret</small></button>` : `<button class="rc ${i === pendingCfg.racer ? 'on' : ''}" data-a="pickRacer" data-i="${i}" style="--c:${rc.color}" ${i === pendingCfg.racer ? 'autofocus' : ''}><img alt="" src="${portraits[i] || ''}"><b>${rc.name}</b><small>${rc.species}</small></button>`).join('')}</div>
      <h4 class="pick">Kart</h4>
      <div class="rgrid kgrid">${KARTS.map((k, i) => k.hidden && !hollyOn ? `<button class="rc locked" data-a="lockedHolly" style="--c:#888"><img alt="" src=""><b>???</b></button>` : `<button class="rc ${k.id === pendingCfg.kart ? 'on' : ''}" data-a="pickKart" data-k="${k.id}" style="--c:${r.color}"><img alt="" src="${kartPortraits[k.id] || ''}"><b>${k.name}</b></button>`).join('')}</div>
      </div><div class="rinfo"><h3>${r.name} <small>the ${r.species}</small></h3><p class="kname">in the <b>${K.name}</b> · ${sizeWord} · ${K.desc}</p>
        <dl><dt>Speed</dt><dd>${bar(r.spd + K.spd, r.spd)}</dd><dt>Acceleration</dt><dd>${bar(r.acc + K.acc, r.acc)}</dd><dt>Handling</dt><dd>${bar(r.han + K.han, r.han)}</dd></dl>
        <div class="seg">${pendingCfg.mode !== 'tt' ? [50, 100, 150].map(v => `<button data-a="cc" data-v="${v}" class="${pendingCfg.cc === v ? 'on' : ''}">${v}cc</button>`).join('') : ''}</div>
        <div class="seg mir">${mirrorUnlocked() ? `<button data-a="mirror" data-v="0" class="${pendingCfg.mirror ? '' : 'on'}">Normal</button><button data-a="mirror" data-v="1" class="${pendingCfg.mirror ? 'on' : ''}">Mirror ⇋</button>` : '<button data-a="lockedMirror" class="locked">Mirror ⇋ · win a gold cup to unlock</button>'}</div>
        <button class="go" data-a="go">Race! <small>${pendingCfg.mode === 'gp' ? CUPS[pendingCfg.cup].name : TRACKS[pendingCfg.track].name}</small></button>
        <button data-a="toCupOrTrack" data-back class="ghost">Back</button></div></section>`, 'm-racer');
    previewRacer(pendingCfg.racer);
  }
  function stickerScreen() {
    showMenu(`<section class="panel wide"><h2>Sticker book <small>${stickers.size}/${STICKERS.length}</small></h2>
      <div class="stickers">${STICKERS.map(([id, name, desc, glyph, col]) => { const on = stickers.has(id); return `<div class="stk ${on ? 'on' : ''}" style="--c:${col}"><i>${on ? glyph : '?'}</i><b>${on ? name : '???'}</b><small>${desc}</small></div>`; }).join('')}</div>
      <p class="note">Daily streak best: <b>${daily().best || 0}</b> · Tracks raced: <b>${store.get('raced', []).length}</b>/${TRACKS.length} · Things knocked over: <b>${store.get('scatterN', 0)}</b></p>
      <button data-a="back" data-back autofocus>Back</button></section>`, 'm-panel');
  }
  function settingsScreen(from) {
    const qs = ['auto', 'high', 'medium', 'low'];
    const [mv, sv] = [settings.music, settings.sfx];
    const html = `<section class="panel"><h2>Settings</h2>
      <div class="set"><label>Graphics</label><div class="seg">${qs.map(q => `<button data-a="q" data-v="${q}" data-from="${from || ''}" class="${settings.quality === q ? 'on' : ''}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div>
      <p class="note">Auto keeps the frame rate smooth by adjusting resolution on the fly. Low turns off shadows and bloom.</p></div>
      <div class="set"><label for="mv">Music</label><input id="mv" type="range" min="0" max="1" step="0.05" value="${mv}"></div>
      <div class="set"><label for="sv">Sound effects</label><input id="sv" type="range" min="0" max="1" step="0.05" value="${sv}"></div>
      <div class="set"><label>Camera distance</label><div class="seg">${['Close', 'Normal', 'Far'].map((l, i) => `<button data-a="opt" data-k="camDist" data-v="${i}" data-from="${from || ''}" class="${(settings.camDist ?? 1) === i ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="set"><label>Steering response</label><div class="seg">${['Smooth', 'Normal', 'Sharp'].map((l, i) => `<button data-a="opt" data-k="steer" data-v="${i}" data-from="${from || ''}" class="${(settings.steer ?? 1) === i ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="set"><label>Laps (Quick Race &amp; Time Trial)</label><div class="seg">${[1, 3, 5].map(v => `<button data-a="optLaps" data-v="${v}" data-from="${from || ''}" class="${(settings.laps || 3) === v ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      <div class="set"><label for="sk">Screen shake</label><input id="sk" type="checkbox" ${settings.shake !== false ? 'checked' : ''}></div>
      <div class="set"><label for="fp">Show FPS</label><input id="fp" type="checkbox" ${settings.fps ? 'checked' : ''}></div>
      <button data-a="${from === 'pause' ? 'resume' : 'back'}" data-back autofocus>Done</button></section>`;
    if (from === 'pause') { $('#pauseInner').innerHTML = html; bindSettings($('#pauseInner')); $('#pauseInner').onclick = e => { const b = e.target.closest('button'); if (!b) return; AU.sfx('select'); const a = b.dataset.a; if (a === 'q') { settings.quality = b.dataset.v; saveSettings(); setupPipeline(); settingsScreen('pause'); } else if (a === 'opt') { settings[b.dataset.k] = +b.dataset.v; saveSettings(); settingsScreen('pause'); } else if (a === 'optLaps') { settings.laps = +b.dataset.v; saveSettings(); settingsScreen('pause'); } else if (a === 'resume') pauseMenu(); }; }
    else { showMenu(html, 'm-panel'); bindSettings(menuEl); }
  }
  function bindSettings(root) {
    root.querySelector('#mv').oninput = e => { settings.music = +e.target.value; AU.setMusicVol(settings.music); saveSettings(); };
    root.querySelector('#sv').oninput = e => { settings.sfx = +e.target.value; AU.setSfxVol(settings.sfx); saveSettings(); AU.sfx('click'); };
    root.querySelector('#sk').onchange = e => { settings.shake = e.target.checked; saveSettings(); };
    root.querySelector('#fp').onchange = e => { settings.fps = e.target.checked; saveSettings(); $('#fps').hidden = !settings.fps; };
  }
  function pauseMenu() {
    $('#pauseInner').innerHTML = `<section class="panel"><h2>Paused</h2><p class="sub">${race ? TRACKS[race.cfg.track].name + ' · Lap ' + clamp(race.player.lap, 1, race.laps) + '/' + race.laps + ' · ' + ORD(race.player.rank + 1) : ''}</p><nav class="mainnav"><button id="pResume" autofocus><b>Resume</b></button><button id="pRespawn"><b>Back on track</b><small>Stuck? Put me back on the road</small></button><button id="pRestart"><b>Restart race</b></button><button id="pSettings"><b>Settings</b></button><button id="pQuit"><b>Quit to menu</b></button></nav></section>`;
    $('#pauseInner').onclick = e => { const b = e.target.closest('button'); if (!b) return; AU.sfx('select'); ({ pRespawn: () => { togglePause(); if (race && race.player && !race.player.finished) respawnKart(race.player); }, pResume: () => togglePause(), pRestart: () => ACT.restart(), pSettings: () => settingsScreen('pause'), pQuit: () => ACT.quit() })[b.id]?.(); };
    setTimeout(() => $('#pResume') && $('#pResume').focus(), 30);
  }
  let pausedFrom = null;
  function togglePause() {
    if (state === 'paused') { state = pausedFrom; $('#pause').hidden = true; AU.resume && AU.resume(); last = performance.now(); return; }
    if (!race) return; pausedFrom = state; state = 'paused'; $('#pause').hidden = false; pauseMenu(); AU.engine(false, 0); AU.suspend && AU.suspend();
  }
  $('#pauseBtn').addEventListener('click', () => { AU.init(); if (state === 'race' || state === 'countdown' || state === 'paused') togglePause(); });

  // ---------------- replayability: trophies, mirror, ghosts, daily challenge, sticker book ----------------
  const TROPHY_RANK = { gold: 3, silver: 2, bronze: 1 };
  const trophies = store.get('trophies', {}); // `${cup}_${cc}` -> 'gold' | 'silver' | 'bronze'
  function saveTrophy(cup, cc, t) { const k = cup + '_' + cc; if (!trophies[k] || TROPHY_RANK[t] > TROPHY_RANK[trophies[k]]) { trophies[k] = t; store.set('trophies', trophies); } }
  const bestTrophy = cup => [50, 100, 150].map(cc => trophies[cup + '_' + cc]).filter(Boolean).sort((a, b) => TROPHY_RANK[b] - TROPHY_RANK[a])[0] || null;
  const mirrorUnlocked = () => Object.values(trophies).includes('gold');
  const trackKey = (ti, mirror) => TRACKS[ti].id + (mirror ? '_m' : '');

  // sticker book: silly little achievements, saved forever
  const STICKERS = [
    ['first_win', 'First Place Feeling', 'Win any race', '1st', '#f0b400'],
    ['gold_cup', 'Holly Approved', 'Win a gold Holly Cup', '★', '#f0c040'],
    ['all_gold', 'Trophy Cabinet Full', 'Gold in all five cups', '★5', '#ffd23a'],
    ['kiasu', 'Kiasu Champion', 'Win at 150cc (scared to lose, so you didn’t)', '150', '#e8102a'],
    ['clean', 'Not a Scratch', 'Win without getting hit once', '◎', '#3ab0ff'],
    ['comeback', 'Last Is Just First Backwards', 'Win after being in last place', '8→1', '#9a5aff'],
    ['pink', 'Pink Sparks', 'Fire a pink mini-turbo', '≫', '#ff5ab0'],
    ['mirror_win', 'Upside Brain', 'Win a race in Mirror mode', '⇋', '#7ae0ff'],
    ['holly_tt', 'Sorry, Holly', 'Beat Holly’s Time Trial record', '⏱', '#ff7ab0'],
    ['ghost', 'Ghost Buster', 'Beat your own Time Trial ghost', '👻', '#c8d4ff'],
    ['daily', 'Daily Dumpling', 'Finish a Daily Challenge', 'D', '#ffb43a'],
    ['streak7', 'Seven-Day Steamer', 'Daily Challenge streak of 7', '7', '#ff7a2a'],
    ['berry10', 'Berry Picker', 'Find 10 holly berries', '♥', '#e8202a'],
    ['berry_all', 'Berry Hoarder', 'Find all 75 holly berries', '♥75', '#b80c2a'],
    ['tourist', 'Passport Full of Stamps', 'Race on all 25 tracks', '25', '#2aa86a'],
    ['train', 'Looked Both Ways (Eventually)', 'Get flattened by a train', '!', '#7a7a8a'],
    ['menace', 'Snack Menace', 'Hit rivals 8 times in one race', '8', '#ff4a3a'],
    ['bowling', 'Chope Bowling', 'Knock over 30 tissue packs, stools and toys', '⚑', '#4ad0a0'],
    ['dragon', 'Dragon Dancer', 'Use the Dragon Dance item', '龍', '#e8241a'],
    ['night', 'Night Market Hero', 'Win a race on a night track', '☾', '#4a5aff'],
  ];
  const stickers = new Set(store.get('stickers', []));
  let stickQ = [], stickTO = null;
  function stick(id) {
    if (stickers.has(id)) return; const s = STICKERS.find(x => x[0] === id); if (!s) return;
    stickers.add(id); store.set('stickers', [...stickers]);
    stickQ.push(s); if (!stickTO) nextSticker();
  }
  function nextSticker() { const s = stickQ.shift(); if (!s) { stickTO = null; return; } notice(`Sticker unlocked: ${s[1]}!`); AU.sfx('select'); stickTO = setTimeout(nextSticker, 3800); }
  window.__stick = (ev, kind) => { if (ev === 'scatter') { const n = store.get('scatterN', 0) + 1; store.set('scatterN', n); if (n >= 30) stick('bowling'); } };
  { const _hk = hitKart; hitKart = function (k, kind, from, at) { const r = _hk(k, kind, from, at); if (r !== false && race) { if (k.isPlayer) { race.pHits = (race.pHits || 0) + 1; if (kind === 'train') stick('train'); } if (from && from.isPlayer && k !== from && (race.pScore = (race.pScore || 0) + 1) >= 8) stick('menace'); } return r; }; }
  { const _ui = useItem; useItem = function (k, back) { if (k.isPlayer && k.item === 'dragon') stick('dragon'); return _ui(k, back); }; }

  // daily challenge: same track, racer, cc and goal for everyone on a given day
  const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const GOALS = [
    { id: 'win', text: 'Win the race', ok: (pl, place) => place === 1 },
    { id: 'podium', text: 'Finish on the podium (top 3)', ok: (pl, place) => place <= 3 },
    { id: 'clean', text: 'Top 3 and get hit no more than twice', ok: (pl, place) => place <= 3 && (race.pHits || 0) <= 2 },
    { id: 'fast', text: 'Top 3 with a lap under the target time', ok: (pl, place, tgt) => place <= 3 && pl.bestLap && pl.bestLap <= tgt },
  ];
  function dailyToday() {
    let s = dayKey() * 2654435761 >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const track = Math.floor(rnd() * TRACKS.length);
    const racers = RACERS.map((r, i) => i).filter(i => !RACERS[i].hidden);
    const racer = racers[Math.floor(rnd() * racers.length)];
    const cc = rnd() < 0.5 ? 100 : 150, goal = GOALS[Math.floor(rnd() * GOALS.length)];
    const target = Math.round(hollyRecord(track, cc) / 3 * 1.06 * 10) / 10; // a little slower than Holly's lap pace
    const mirror = rnd() < 0.25;
    return { day: dayKey(), track, racer, cc, goal, target, mirror };
  }
  const daily = () => store.get('daily', { last: 0, streak: 0, best: 0 });
  function dailyGoalText(d) { return d.goal.id === 'fast' ? `Top 3 with a lap under ${fmt(d.target)}` : d.goal.text; }

  // time-trial ghost: your best run, replayed as a see-through kart
  function ghostLoad(ti, mirror) { const g = store.get('ghost_' + trackKey(ti, mirror), null); return g && g.d && g.d.length > 8 ? g : null; }
  function ghostSetup() {
    race.rec = []; race.recT = 0;
    if (!race.tt) return;
    const g = ghostLoad(race.cfg.track, race.cfg.mirror); if (!g) return;
    const m = Wd.makeKart(RACERS[g.racer] || RACERS[0], 0, world.env, g.kart); Wd.linearize(m.root);
    m.root.traverse(o => { if (!o.material) return; const mk = mm => { const c = mm.clone(); c.transparent = true; c.opacity = 0.38; c.depthWrite = false; c.emissive && c.emissive.setRGB(0.15, 0.25, 0.5); return c; }; o.material = Array.isArray(o.material) ? o.material.map(mk) : mk(o.material); o.castShadow = false; });
    world.root.add(m.root); race.ghost = { g, m, n: g.d.length / 4 };
    setTimeout(() => tip(`Racing your ghost: ${fmt(g.t)}`), 2500);
  }
  const GHOST_HZ = 8;
  function ghostUpdate(dt) {
    const pl = race.player;
    if (state === 'race' && !pl.finished && race.rec.length < 4 * GHOST_HZ * 900) {
      race.recT -= dt; if (race.recT <= 0) { race.recT += 1 / GHOST_HZ; race.rec.push(Math.round(pl.pos.x * 10) / 10, Math.round(pl.pos.z * 10) / 10, Math.round(pl.y * 10) / 10, Math.round(pl.h * 100) / 100); }
    }
    const G = race.ghost; if (!G) return;
    const f = race.time * GHOST_HZ, i = Math.min(G.n - 2, Math.floor(f)), u = Math.min(1, f - i), d = G.g.d, a = i * 4, b = a + 4;
    const r = G.m.root; r.visible = state !== 'intro' && i < G.n - 2;
    let dh = d[b + 3] - d[a + 3]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    r.position.set(d[a] + (d[b] - d[a]) * u, d[a + 2] + (d[b + 2] - d[a + 2]) * u, d[a + 1] + (d[b + 1] - d[a + 1]) * u); r.rotation.y = d[a + 3] + dh * u;
    if (G.m.wheels) for (const w of G.m.wheels) w.rotation.x += 40 * dt;
  }
  function ghostSave(pl) { if (race.rec && race.rec.length > 32) store.set('ghost_' + trackKey(race.cfg.track, race.cfg.mirror), { t: pl.finishTime, racer: pl.ri, kart: race.cfg.kart, d: race.rec }); }

  // stickers and records checked when the player crosses the line
  function onPlayerFinish(pl, place) {
    const cfg = race.cfg;
    const raced = new Set(store.get('raced', [])); if (!raced.has(TRACKS[cfg.track].id)) { raced.add(TRACKS[cfg.track].id); store.set('raced', [...raced]); } if (raced.size >= TRACKS.length) stick('tourist');
    if (!race.tt && place === 1) {
      stick('first_win'); if (cfg.cc === 150) stick('kiasu'); if (!(race.pHits > 0)) stick('clean'); if (race.worstRank >= race.karts.length - 1) stick('comeback');
      if (cfg.mirror) stick('mirror_win'); if (world.theme.night) stick('night');
    }
    if (race.tt) {
      if (pl.finishTime <= hollyRecord(cfg.track, cfg.cc)) stick('holly_tt');
      if (race.ghost && pl.finishTime < race.ghost.g.t) stick('ghost');
    }
    if (cfg.mode === 'daily') {
      const d = cfg.daily, ok = d.goal.ok(pl, place, d.target), dl = daily();
      race.dailyOk = ok;
      if (ok && dl.last !== d.day) {
        const y = new Date(); y.setDate(y.getDate() - 1);
        dl.streak = dl.last === dayKey(y) ? dl.streak + 1 : 1; dl.last = d.day; dl.best = Math.max(dl.best || 0, dl.streak); store.set('daily', dl);
        stick('daily'); if (dl.streak >= 7) stick('streak7');
      }
    }
  }

  function showResults() {
    const fo = race.finishOrder, isGP = !!gp;
    if (isGP) { gp.prevPoints = gp.points.slice(); fo.forEach((k, i) => gp.points[k.ri] += POINTS[i]); gp.history.push(fo.map(k => k.ri)); }
    const pl = race.player, place = fo.indexOf(pl) + 1;
    const rows = race.tt ? `<tr class="me"><td>—</td><td><i style="background:${pl.rc.color}"></i>${pl.rc.name}</td><td>${fmt(pl.finishTime)}</td><td>${race.newBest ? 'New best!' : 'Best ' + fmt(store.get('best_' + trackKey(race.cfg.track, race.cfg.mirror), Infinity))}<br><small>${pl.finishTime <= hollyRecord(race.cfg.track, race.cfg.cc) ? 'You beat Holly’s record!' : 'Holly is faster by ' + (pl.finishTime - hollyRecord(race.cfg.track, race.cfg.cc)).toFixed(2) + 's'}</small></td></tr>`
      : fo.map((k, i) => `<tr class="${k.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td><i style="background:${k.rc.color}"></i>${k.rc.name}</td><td>${fmt(k.finishTime)}</td><td>${isGP ? `+${POINTS[i]} <b>${gp.points[k.ri]}</b>` : ''}</td></tr>`).join('');
    const title = race.tt ? (pl.finishTime <= hollyRecord(race.cfg.track, race.cfg.cc) ? 'Holly’s record broken!' : 'Time Trial') : place === 1 ? (Math.random() < 0.4 ? 'You won! Holly would be proud.' : 'You won!') : `You finished ${ORD(place)}`;
    const btns = isGP ? `<button data-a="next" autofocus>${gp.race >= 4 ? 'See final standings' : 'Next race'}</button><button data-a="retry">Retry race</button><button data-a="menu" class="ghost">Quit to menu</button>`
      : `<button data-a="retry" autofocus>Race again</button><button data-a="toCupOrTrack">${race.cfg.mode === 'daily' ? 'Main menu' : 'Choose track'}</button>${race.cfg.mode === 'daily' ? '' : '<button data-a="menu" class="ghost">Main menu</button>'}`;
    const dl = daily(), extra = race.cfg.mode === 'daily' ? `<p class="dailyres ${race.dailyOk ? 'ok' : 'no'}">${race.dailyOk ? `Daily Challenge complete! Streak: <b>${dl.streak}</b> day${dl.streak === 1 ? '' : 's'}` : `Daily goal missed: ${dailyGoalText(race.cfg.daily)}. Try again!`}</p>`
      : race.tt && race.ghost ? `<p class="dailyres ${pl.finishTime < race.ghost.g.t ? 'ok' : 'no'}">${pl.finishTime < race.ghost.g.t ? `You beat your ghost by ${(race.ghost.g.t - pl.finishTime).toFixed(2)}s` : `Your ghost wins by ${(pl.finishTime - race.ghost.g.t).toFixed(2)}s. It never eats lunch.`}</p>` : '';
    showMenu(`<section class="panel results"><h2>${title}</h2><p class="sub">${TRACKS[race.cfg.track].name}${race.cfg.mirror ? ' (Mirror)' : ''}${isGP ? ` · ${CUPS[gp.cup].name} race ${gp.race + 1}/5` : ''}</p>${extra}
      <table><thead><tr><th>#</th><th>Racer</th><th>Time</th><th>${isGP ? 'Points' : ''}</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="btns">${btns}</div></section>`, 'm-results');
    $('#hud').hidden = true; setTouch(false);
    menuCam = 'finish';
  }
  function gpFinal() {
    const order = RACERS.map((_, i) => i).sort((a, b) => gp.points[b] - gp.points[a]);
    const pi = order.indexOf(pendingCfg.racer) + 1;
    const trophy = pi <= 3 ? ['gold', 'silver', 'bronze'][pi - 1] : null;
    if (trophy) { saveTrophy(gp.cup, pendingCfg.cc, trophy); if (trophy === 'gold') stick('gold_cup'); if (CUPS.every((c, i) => bestTrophy(i) === 'gold')) stick('all_gold'); }
    showMenu(`<section class="panel results final"><div class="trophy ${trophy || 'none'}"><svg viewBox="0 0 64 64"><path d="M18 8h28v10c0 10-6 18-14 18S18 28 18 18z"/><path d="M18 12H8c0 8 4 12 10 13M46 12h10c0 8-4 12-10 13" fill="none" stroke-width="4"/><rect x="28" y="36" width="8" height="10"/><rect x="20" y="46" width="24" height="8" rx="2"/></svg></div>
      <h2>${trophy ? `${trophy[0].toUpperCase() + trophy.slice(1)} Holly Cup!` : `${ORD(pi)} overall`}</h2>${trophy === 'gold' ? `<p class="sub">Holly Wu personally hands you the trophy. ♥${Object.values(trophies).filter(t => t === 'gold').length === 1 ? '<br><b>Mirror mode unlocked!</b>' : ''}</p>` : ''}<p class="sub">${CUPS[gp.cup].name} · ${pendingCfg.cc}cc final standings</p>
      <table><thead><tr><th>#</th><th>Racer</th><th>Points</th></tr></thead><tbody>${order.map((ri, i) => `<tr class="${ri === pendingCfg.racer ? 'me' : ''}"><td>${i + 1}</td><td><i style="background:${RACERS[ri].color}"></i>${RACERS[ri].name}</td><td><b>${gp.points[ri]}</b></td></tr>`).join('')}</tbody></table>
      <div class="btns"><button data-a="menu" autofocus>Main menu</button></div></section>`, 'm-results');
    if (trophy) { AU.sfx('finish'); for (let i = 0; i < 200; i++) setTimeout(() => confetti(), i * 15); }
  }
  function confetti() { const k = race && race.player; if (!k) return; const c = [COL.red, COL.gold, COL.spark1, COL.spark3, COL.white][Math.floor(Math.random() * 5)]; fxAdd.emit(k.pos.x + (Math.random() - 0.5) * 20, 18, k.pos.z + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6, 3, 0.6, 0.4, c, 4, 0.5); }

  // ---------------- menu backdrop ----------------
  let menuCam = 'orbit', menuT = 0;
  function returnToMenu() {
    state = 'menu'; $('#hud').hidden = true; setTouch(false);
    AU.truckStop();
    if (!world || world.ti !== 0 || race) { buildMenuWorld(); }
    titleScreen();
    AU.playSong(TRACKS[0].music, 'menu');
  }
  function buildMenuWorld() {
    buildWorld(0);
    race = null;
    const S = world.S;
    menuKart = { karts: RACERS.map((rc, i) => { const m = Wd.makeKart(rc, i + 1, world.env); Wd.linearize(m.root); world.root.add(m.root); return m; }), sel: pendingCfg.racer };
    layoutMenuKarts();
  }
  function layoutMenuKarts() {
    const S = world.S, idx = S.N - 8;
    menuKart.karts.forEach((m, i) => { const lat = (i - (RACERS.length - 1) / 2) * 2.9; m.root.position.set(S.px[idx] - S.tz[idx] * lat, 0, S.pz[idx] + S.tx[idx] * lat); m.root.rotation.y = Math.atan2(S.tx[idx], S.tz[idx]) + Math.PI; m.root.visible = true; });
    menuKart.base = idx;
  }
  function previewRacer(i) { if (!menuKart) return; menuKart.sel = i; menuCam = 'racer'; }
  function updateMenu(dt) {
    menuT += dt;
    if (!world) return;
    const S = world.S;
    if (race && menuCam === 'finish') {
      for (const k of race.karts) { if (k.speed > 0 || !k.finished) { const inp = aiInput(k, dt); updateKart(k, dt, inp); } updateKartVisual(k, dt); k.speed *= Math.exp(-0.6 * dt); }
      updateHazards(dt); updateObstacles(dt);
      const k = race.player; const a = menuT * 0.25;
      camera.position.lerp(tmpV.set(k.pos.x + Math.cos(a) * 10, 3.5, k.pos.z + Math.sin(a) * 10), 1 - Math.exp(-3 * dt)); camera.lookAt(k.pos.x, 1.2, k.pos.z);
      camera.fov = 55; camera.updateProjectionMatrix();
      const sun = world.sun; sun.target.position.set(k.pos.x, 0, k.pos.z); sun.position.copy(sun.target.position).addScaledVector(world.sunDirN || (world.sunDirN = sun.position.clone().normalize()), 200);
      return;
    }
    if (!menuKart) return;
    const idx = menuKart.base, cx = S.px[idx], cz = S.pz[idx], th = Math.atan2(S.tx[idx], S.tz[idx]);
    const showRacer = !menuEl.hidden && menuEl.className === 'm-racer';
    if (showRacer) {
      const want = pendingCfg.racer + '|' + pendingCfg.kart;
      if (!menuKart.preview || menuKart.preview.key !== want) {
        if (menuKart.preview) { world.root.remove(menuKart.preview.m.root); }
        const pm = Wd.makeKart(RACERS[pendingCfg.racer], pendingCfg.racer + 1, world.env, pendingCfg.kart); Wd.linearize(pm.root); world.root.add(pm.root);
        pm.root.position.set(cx, 0, cz); pm.root.rotation.y = menuKart.preview ? menuKart.preview.m.root.rotation.y : th + Math.PI; menuKart.preview = { m: pm, key: want };
      }
      const pm = menuKart.preview.m; pm.root.visible = true; pm.root.rotation.y += dt * 0.8; pm.root.position.y = 0.25 + Math.sin(menuT * 2) * 0.1;
      pm.wheels.forEach(w => w.rotation.x += dt * 3); pm.head.rotation.y = Math.sin(menuT * 0.9) * 0.3;
      pm.anim && pm.anim(dt, { steer: Math.sin(menuT * 0.7) * 0.3, speed: 0, expr: Math.floor(menuT / 2.5) % 3 === 1 ? 'excited' : Math.floor(menuT / 2.5) % 3 === 2 ? 'smug' : 'happy', near: true });
    } else if (menuKart.preview) menuKart.preview.m.root.visible = false;
    menuKart.karts.forEach((m, i) => {
      const sel = false;
      m.root.visible = !showRacer && (hollyOn || !RACERS[i].hidden);
      m.root.rotation.y = sel ? m.root.rotation.y + dt * 0.8 : lerpAng(m.root.rotation.y, th + Math.PI, Math.min(1, dt * 4));
      m.root.position.y = sel ? 0.25 + Math.sin(menuT * 2) * 0.1 : 0;
      m.wheels.forEach(w => w.rotation.x += dt * (sel ? 3 : 0));
      m.head.rotation.y = Math.sin(menuT * 0.9 + i) * 0.3;
      if (m.anim) m.anim(dt, { steer: Math.sin(menuT * 0.7 + i) * 0.3, speed: 0, expr: sel ? (Math.floor(menuT / 2.5) % 3 === 1 ? 'excited' : Math.floor(menuT / 2.5) % 3 === 2 ? 'smug' : 'happy') : 'happy', near: true });
    });
    let px, py, pz, lx, ly, lz, fov = 50;
    if (showRacer) {
      const m = menuKart.preview ? menuKart.preview.m.root.position : tmpV.set(cx, 0, cz); const off = innerWidth > 800 ? 1.6 : 0;
      const fx = Math.sin(th + Math.PI), fz = Math.cos(th + Math.PI), rx = -fz, rz = fx;
      px = m.x + fx * 10.5 + rx * off; py = 3.2; pz = m.z + fz * 10.5 + rz * off; lx = m.x + rx * off; ly = 1.3 + (innerWidth > 800 ? 0 : -1.4); lz = m.z + rz * off; fov = 42;
    } else {
      const a = menuT * 0.08; const fx = Math.sin(th + Math.PI), fz = Math.cos(th + Math.PI);
      px = cx + fx * 36 + Math.cos(a) * 10; py = 9 + Math.sin(menuT * 0.2) * 1.5; pz = cz + fz * 36 + Math.sin(a) * 10; lx = cx - fx * 10; ly = 4; lz = cz - fz * 10; fov = 55;
    }
    camera.position.lerp(tmpV.set(px, py, pz), 1 - Math.exp(-3 * dt)); cam.look.lerp(new T.Vector3(lx, ly, lz), 1 - Math.exp(-3 * dt)); camera.lookAt(cam.look);
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
    const sun = world.sun; sun.target.position.set(cx, 0, cz); sun.position.copy(sun.target.position).addScaledVector(world.sunDirN || (world.sunDirN = sun.position.clone().normalize()), 200);
  }
  function makePortraits() {
    try {
      const sz = 160, r2 = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r2.setSize(sz, sz); r2.outputEncoding = T.sRGBEncoding; r2.toneMapping = T.ACESFilmicToneMapping; r2.toneMappingExposure = 1.1;
      const sc = new T.Scene(); sc.add(new T.HemisphereLight('#ffffff', '#444466', 1.2)); const dl = new T.DirectionalLight('#ffffff', 1.6); dl.position.set(3, 5, 6); sc.add(dl);
      const pc = new T.PerspectiveCamera(30, 1, 0.1, 50); pc.position.set(3.4, 3.4, 6.4); pc.lookAt(0, 1.35, 0.2);
      RACERS.forEach((rc, i) => { const m = Wd.makeKart(rc, i + 1, null); Wd.linearize(m.root); m.root.rotation.y = 0.35; m.anim && m.anim(0.016, { steer: 0, speed: 0, expr: 'happy', near: true }); sc.add(m.root); r2.render(sc, pc); portraits[i] = r2.domElement.toDataURL('image/png'); sc.remove(m.root); });
      pc.position.set(3.6, 2.6, 6.2); pc.lookAt(0, 0.9, 0.2);
      KARTS.forEach((kd, i) => { const m = Wd.makeKart(RACERS[0], 1, null, kd.id); m.drv.visible = false; Wd.linearize(m.root); m.root.rotation.y = 0.35; m.root.scale.setScalar(1); sc.add(m.root); r2.render(sc, pc); kartPortraits[kd.id] = r2.domElement.toDataURL('image/png'); sc.remove(m.root); });
      r2.dispose(); r2.forceContextLoss && r2.forceContextLoss();
    } catch (e) { console.warn('portraits', e); }
  }

  // ---------------- main loop ----------------
  let lastDyn = 0, last = performance.now(), fpsAcc = 0, fpsN = 0, perfAcc = 0, perfN = 0, perfT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt);
    render();
    // perf + dynamic resolution
    fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { if (settings.fps) $('#fps').textContent = Math.round(fpsN / fpsAcc) + ' fps · ' + renderer.info.render.calls + ' draws'; fpsAcc = 0; fpsN = 0; }
    if (settings.quality === 'auto' && (state === 'race')) {
      perfAcc += dt; perfN++; perfT += dt;
      if (perfT > 3) { const avg = perfAcc / perfN * 1000; perfT = perfAcc = perfN = 0; const now = performance.now();
        if (avg > 20 && dynScale > 0.55 && now - lastDyn > 3000) { dynScale = Math.max(0.55, dynScale - 0.15); resizeDyn(); lastDyn = now; }
        else if (avg < 12.5 && dynScale < 1 && now - lastDyn > 8000) { dynScale = Math.min(1, dynScale + 0.1); resizeDyn(); lastDyn = now; } }
    }
  }
  function resizeDyn() { renderer.setPixelRatio(qual().pr * dynScale); if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); } }
  const SUB = 1 / 90;
  function step(dt) {
    gtime += dt;
    if (finalPass) { finalPass.uniforms.time.value = gtime; finalPass.uniforms.aspect.value = innerWidth / innerHeight; finalPass.uniforms.rain.value = world && (state === 'race' || state === 'finished' || state === 'countdown') ? (world.wx.rain || 0) : 0; finalPass.uniforms.flash.value = world && world.lightning ? world.lightning.flash * 0.12 : 0; }
    if (finalPass && world && world.sunDir) {
      const sv = tmpV.copy(world.sunDir).multiplyScalar(2000).add(camera.position).project(camera);
      const on = sv.z < 1 && Math.abs(sv.x) < 1.4 && Math.abs(sv.y) < 1.4 && world.sunDir.y > -0.02;
      const dark = world.wx.storm ? 0 : 1 - Math.min(1, (world.wx.rain || 0) * 1.2) * 0.85;
      const target = on ? dark * (world.theme.night ? 0.35 : 1) * Math.min(1, (1.4 - Math.max(Math.abs(sv.x), Math.abs(sv.y))) * 2) : 0;
      finalPass.uniforms.sunVis.value += (target - finalPass.uniforms.sunVis.value) * 0.15;
      finalPass.uniforms.sunUV.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5);
    }
    if (world && world.lightning && world.lightning.strike && (state === 'race' || state === 'countdown' || state === 'intro' || state === 'finished')) { const dl = Math.min(2.5, (world.lightning.dist || 400) / 340); setTimeout(() => AU.sfx('thunder', 0.9), dl * 1000); }
    if (skid && world) skid.update(gtime, dt);
    if (world) { for (const f of world.animated) f(gtime, dt); if (world.weather) world.weather(gtime, dt, camera.position); }
    if (world && world.flyover && state !== 'paused' && state !== 'loading') {
      const pk = race && race.player; const focus = pk ? pk.pos : camera.position, fdir = pk ? pk.h : Math.atan2(cam.look.x - camera.position.x, cam.look.z - camera.position.z);
      const fo = world.flyover, was = fo.active; fo.update(gtime, dt, focus, fdir);
      if (fo.active && !was && pk && (state === 'race' || state === 'countdown')) { setTimeout(() => { if (fo.active) tip('✈ Look up! ' + fo.cfg.text); }, 1800); }
    }
    if (state === 'intro') {
      introT += dt; const k = race.player, S = world.S;
      const f = Math.min(1, introT / 3.2), e = 1 - Math.pow(1 - f, 3);
      const a = k.h + Math.PI * (1 - e) * 1.2;
      const d = 9 + (1 - e) * 50, h = 3.5 + (1 - e) * 30;
      camera.position.set(k.pos.x - Math.sin(a) * d, h, k.pos.z - Math.cos(a) * d); camera.lookAt(k.pos.x, 1.5, k.pos.z);
      cam.pos.copy(camera.position); cam.yaw = k.h; camera.fov = 70; camera.updateProjectionMatrix();
      const sun = world.sun; sun.target.position.set(k.pos.x, 0, k.pos.z); sun.position.copy(sun.target.position).addScaledVector(world.sunDirN || (world.sunDirN = sun.position.clone().normalize()), 200);
      race.karts.forEach(kk => updateKartVisual(kk, dt)); updateBoxes(dt); updateHazards(dt); updateObstacles(dt);
      if (introT >= 3.2) { state = 'countdown'; cdT = 3.999; showCenter('3', 'cd'); AU.sfx('beep'); race.cdLast = 3; if (!store.get('tipRocket', false) && !isTouch) { $('#cdhint').hidden = false; } }
      fxAdd.update(dt); fxNorm.update(dt);
      return;
    }
    if (state === 'countdown') {
      cdT -= dt; const n = Math.ceil(cdT);
      const inp = readInput();
      if (cdT < 1.3 && inp.throttle > 0) race.thrDuring += dt; else if (inp.throttle <= 0 && cdT < 1.3) race.thrDuring = 0;
      if (cdT > 1.3 && inp.throttle > 0) race.early = true;
      if (n !== race.cdLast && n > 0) { race.cdLast = n; showCenter(String(n), 'cd'); AU.sfx('beep'); }
      updateCamera(dt, inp); race.karts.forEach(kk => updateKartVisual(kk, dt)); updateBoxes(dt); updateHazards(dt); updateObstacles(dt);
      for (const kk of race.karts) { kk.m.wheels.forEach(w => w.rotation.x += (kk.isPlayer && inp.throttle > 0 ? 10 : 0) * dt); }
      if (cdT <= 0) {
        state = 'race'; showCenter('GO!', 'go'); AU.sfx('go'); if (!$('#cdhint').hidden) { $('#cdhint').hidden = true; store.set('tipRocket', true); }
        if (race.thrDuring > 0 && race.thrDuring < 1.0 && !race.early) { giveBoost(race.player, 1.2); toast('Rocket start!', true); }
        else if (!store.get('tipDrift', false)) { store.set('tipDrift', true); setTimeout(() => tip(isTouch ? 'Tip: hold DRIFT while steering to drift and boost' : 'Tip: hold Space while steering to drift and boost'), 1500); }
        race.karts.forEach(kk => { if (!kk.isPlayer && Math.random() < 0.5) giveBoost(kk, 0.6 + Math.random() * 0.6); });
      }
      fxAdd.update(dt); fxNorm.update(dt);
      return;
    }
    if (state === 'race' || state === 'finished') {
      let acc = dt; while (acc > 1e-6) { const s = Math.min(SUB, acc); updateRace(s); acc -= s; if (state !== 'race' && state !== 'finished') break; }
      const pinp = race.player._inp;
      race.karts.forEach(k => updateKartVisual(k, dt));
      updateCamera(dt, pinp);
      updateHUD(); mmT -= dt; if (mmT <= 0) { mmT = 1 / 30; drawMinimap(); }
      const k = race.player; AU.engine(true, Math.abs(k.speed), k.boostT > 0 || k.catT > 0, k.drift.on);
      fxAdd.update(dt); fxNorm.update(dt);
      return;
    }
    if (state === 'paused') return;
    AU.engine(false, 0);
    if (state === 'menu' || state === 'results') { updateMenu(dt); if (race) { race.karts.forEach(k => updateKartVisual(k, dt)); } fxAdd.update(dt); fxNorm.update(dt); }
  }
  function render() {
    if (!world) { renderer.clear(); return; }
    if (window.__camOv) { const c = window.__camOv; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); }
    if (composer) composer.render(); else renderer.render(scene, camera);
  }

  // ---------------- boot ----------------
  function boot() {
    setupPipeline();
    AU.setMusicVol(settings.music); AU.setSfxVol(settings.sfx);
    $('#fps').hidden = !settings.fps;
    makePortraits();
    buildMenuWorld();
    titleScreen();
    showLoading(false);
    requestAnimationFrame(frame);
    // start music on first gesture
    const kick = () => { AU.init(); if (state === 'menu' && !kick.done) { kick.done = true; AU.playSong(TRACKS[0].music, 'menu'); } };
    addEventListener('pointerdown', kick); addEventListener('keydown', kick);
  }
  // expose for automated playtesting
  window.__game = {
    get state() { return state; }, get race() { return race; }, get world() { return world; }, renderer, camera, scene,
    start(track, racer = 0, mode = 'quick', cc = 150) { pendingCfg = Object.assign(pendingCfg, { track, racer, mode, cc, cup: TRACKS[track].cup }); gp = mode === 'gp' ? { cup: TRACKS[track].cup, race: 0, points: RACERS.map(() => 0), history: [] } : null; startRace(Object.assign({}, pendingCfg)); },
    skipIntro() { introT = 99; },
    startCfg(c) { pendingCfg = Object.assign(pendingCfg, c); gp = null; startRace(Object.assign({}, pendingCfg)); },
    get stickers() { return [...stickers]; }, get trophies() { return trophies; }, dailyToday,
    give(it) { if (race && race.player) { race.player.item = it; race.player.itemCount = 1; race.player.roulette = 0; updateItemHUD(); } },
    hitMe(kind) { if (race && race.player) hitKart(race.player, kind, null); },
    useNow(it) { if (race && race.player) { race.player.item = it; race.player.itemCount = 1; useItem(race.player, false); } },
    autopilot: false,
    simulate(sec, dtStep = 1 / 60) { let t = 0; while (t < sec) { step(dtStep); t += dtStep; if (state === 'results') break; } },
    aiInput, step, render, ACT, togglePause, titleScreen,
    setPlayerAI(on) { this.autopilot = on; },
  };
  // when autopilot is on, the player kart drives with AI
  const origRead = readInput;
  readInput = function () { const r = origRead(); if (window.__game.autopilot && race && race.player) return aiInput(race.player, SUB); return r; };
  document.fonts && document.fonts.ready ? document.fonts.ready.then(boot) : boot();
})();
