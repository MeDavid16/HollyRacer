// Holly Wu Race Game — atmospheric sky, terrain, grass, water and weather
(function () {
  const T = THREE, W = World;

  // per-track weather presets
  W.WX = {
    sakura: { cloud: 0.38, petals: 1, wind: [1.2, 0.4] },
    shibuya: { cloud: 0.62, rain: 0.35, wind: [0.4, 0.2], cityGlow: 1 },
    fuji: { cloud: 0.42, mist: 0.35, wind: [0.6, 0.2] },
    kyoto: { cloud: 0.5, fireflies: 1, leaves: 1, mist: 0.35, wind: [0.5, 0.5] },
    osaka: { cloud: 0.55, wind: [0.8, 0.1], cityGlow: 0.5 },
    shilin: { cloud: 0.5, steam: 1, wind: [0.3, 0.3], cityGlow: 1 },
    taipei: { cloud: 0.9, rain: 0.85, storm: 1, wind: [1.6, 0.6], cityGlow: 0.6 },
    jiufen: { cloud: 0.92, rain: 1, mist: 0.55, wind: [1.0, -0.4], cityGlow: 0.4 },
    sunmoon: { cloud: 0.4, mist: 0.65, wind: [0.4, 0.2] },
    taroko: { cloud: 0.66, mist: 0.45, rain: 0.22, wind: [0.7, 0.3] },
    seoul: { cloud: 0.7, rain: 0.4, wind: [0.5, 0.2], cityGlow: 1 },
    gyeongbok: { cloud: 0.35, ginkgo: 1, wind: [1.0, 0.3] },
    busan: { cloud: 0.45, wind: [1.2, 0.5], mist: 0.25 },
    jeju: { cloud: 0.5, wind: [2.0, 0.8], petals: 0 },
    seorak: { cloud: 0.75, snow: 1, mist: 0.4, wind: [0.8, 0.3] },
    marina: { cloud: 0.5, wind: [0.4, 0.2], cityGlow: 1 },
    gardens: { cloud: 0.8, rain: 0.55, fireflies: 1, wind: [0.6, 0.3], cityGlow: 0.6 },
    chinatown: { cloud: 0.45, steam: 1, wind: [0.4, 0.2] },
    sentosa: { cloud: 0.3, wind: [0.8, 0.3] },
    jewel: { cloud: 0.95, rain: 1, storm: 1, mist: 0.4, wind: [1.4, 0.6] },
    manila: { cloud: 0.5, wind: [0.5, 0.2], cityGlow: 0.5 },
    intramuros: { cloud: 0.4, fireflies: 1, wind: [0.3, 0.2], cityGlow: 0.6 },
    banaue: { cloud: 0.8, mist: 0.75, rain: 0.25, wind: [0.5, 0.3] },
    mayon: { cloud: 0.55, ash: 1, mist: 0.3, wind: [1.0, 0.4] },
    chocolate: { cloud: 0.4, wind: [0.6, 0.2] },
  };

  const NOISE = `
    float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
    float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }`;

  // ---------- sky ----------
  W.makeSky2 = function (th, wx) {
    const sunDir = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - th.sun.el, th.sun.az);
    const L = h => new T.Color(h).convertSRGBToLinear();
    const storm = wx.storm ? 1 : 0, rainy = Math.min(1, (wx.rain || 0) + storm);
    const uni = {
      top: { value: L(th.sky[0]) }, hor: { value: L(th.sky[1]) }, bot: { value: L(th.sky[2]) }, fogC: { value: L(th.fog) },
      sun: { value: sunDir }, sunC: { value: L(th.sun.c) }, night: { value: th.night ? 1 : 0 },
      time: { value: 0 }, cover: { value: wx.cloud || 0.4 }, dark: { value: rainy }, flash: { value: 0 },
      wind: { value: new T.Vector2(...(wx.wind || [0.5, 0.2])) }, glow: { value: wx.cityGlow || 0 },
    };
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: uni,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 top, hor, bot, fogC, sun, sunC; uniform float night, time, cover, dark, flash, glow; uniform vec2 wind; varying vec3 vP;
        ${NOISE}
        float fbm6(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<6;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(3.1,7.7); a*=0.5; } return s; }
        float cloudD(vec2 p, float cov){ vec2 q = vec2(fbm(p + vec2(0.0, time * 0.004)), fbm(p + vec2(5.2, 1.3))); float n = fbm6(p + q * 1.6); return smoothstep(1.0 - cov - 0.08, 1.0 - cov + 0.32, n); }
        void main(){
          vec3 d = normalize(vP); float h = d.y; vec3 sd = normalize(sun);
          float day = 1.0 - night; float sunEl = clamp(sd.y, 0.0, 1.0);
          // base gradient with zenith darkening and horizon brightening (Rayleigh-like)
          vec3 col = h > 0.0 ? mix(hor, top, pow(clamp(h, 0.0, 1.0), 0.42)) : mix(hor, bot, clamp(-h * 5.0, 0.0, 1.0));
          col *= 1.0 + 0.12 * exp(-max(h, 0.0) * 18.0) * day;
          float sa = max(dot(d, sd), 0.0);
          // Mie forward scattering + sunset reddening toward the sun
          vec3 mie = sunC * (pow(sa, 5.0) * 0.2 + pow(sa, 40.0) * 0.55 + pow(sa, 400.0) * 1.2);
          vec3 sunset = vec3(1.0, 0.45, 0.18) * exp(-max(h, 0.0) * 5.0) * pow(sa, 3.0) * (1.0 - sunEl) * 0.8;
          col += (mie + sunset) * day * (1.0 - dark * 0.85);
          col = mix(col, col * 0.55 + vec3(0.06, 0.065, 0.075) * (day + 0.12), dark * 0.85);
          // sun disc / textured moon
          float disc = smoothstep(0.99955, 0.99975, sa);
          if (night < 0.5) col += sunC * 30.0 * disc * (1.0 - dark);
          else { vec3 up = abs(sd.y) > 0.9 ? vec3(1,0,0) : vec3(0,1,0); vec3 tx = normalize(cross(up, sd)), ty = cross(sd, tx); vec2 mp = vec2(dot(d, tx), dot(d, ty)) * 180.0;
            float cr = fbm(mp * 1.3 + 4.0); col += vec3(2.1, 2.15, 2.3) * disc * (0.75 + 0.35 * cr) * (1.0 - dark); col += vec3(0.22, 0.25, 0.34) * pow(sa, 90.0) * (1.0 - dark); }
          // stars with colour + Milky Way
          if (night > 0.5 && h > 0.0) {
            vec3 q = floor(d * 420.0); float s = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float tw = 0.55 + 0.45 * sin(time * (2.0 + s * 4.0) + s * 60.0);
            vec3 sc = mix(vec3(0.75, 0.85, 1.25), vec3(1.25, 1.05, 0.8), fract(s * 91.7));
            float vis = smoothstep(0.0, 0.25, h) * (1.0 - cover * 0.9) * (1.0 - glow * 0.5);
            col += sc * step(0.9978, s) * tw * vis * (0.6 + 1.2 * step(0.9995, s));
            vec3 mwN = normalize(vec3(0.35, 0.55, 0.75)); float band = exp(-pow(dot(d, mwN) / 0.16, 2.0));
            float dust = fbm6(d.xz * 9.0 + d.y * 4.0); col += vec3(0.07, 0.075, 0.1) * band * smoothstep(0.35, 0.75, dust) * vis * 1.6;
            col -= vec3(0.02) * band * smoothstep(0.55, 0.8, fbm(d.xz * 22.0)) * vis;
          }
          col += vec3(0.55, 0.3, 0.12) * glow * night * exp(-max(h, 0.0) * 9.0) * 0.35;
          // clouds: perspective-correct layers with self-shadowing toward the sun
          if (h > 0.005) {
            vec2 p = d.xz / (h + 0.06) * 1.25 + wind * time * 0.012;
            float c = cloudD(p, cover);
            vec2 ls = normalize(sd.xz + 0.0001) * 0.07; float occ = 0.0;
            occ += cloudD(p + ls, cover); occ += cloudD(p + ls * 2.0, cover) * 0.7; occ += cloudD(p + ls * 3.5, cover) * 0.5;
            float light = exp(-occ * 1.1);
            c *= smoothstep(0.0, 0.1, h);
            vec3 lit = mix(vec3(1.0), sunC, 0.4) * (day * 1.25 + night * 0.08);
            vec3 sh = mix(hor * 0.5 + vec3(0.05) * day, vec3(0.08, 0.09, 0.1) * (day + 0.2), dark);
            vec3 cc = mix(sh, lit, light * (1.0 - dark * 0.7));
            cc += sunC * pow(sa, 8.0) * (1.0 - c) * 1.6 * day * (1.0 - dark);      // silver lining
            cc += vec3(1.0, 0.55, 0.3) * (1.0 - sunEl) * day * 0.25 * light;      // warm underside at dusk
            cc += vec3(0.6, 0.35, 0.15) * glow * night * 0.1;
            cc += vec3(1.6, 1.7, 2.0) * flash * (0.4 + occ * 0.4);
            col = mix(col, cc, c * 0.96);
            // high cirrus streaks
            vec2 pc = d.xz / (h + 0.03) * vec2(0.35, 1.6) + wind * time * 0.02 + 30.0;
            float ci = smoothstep(0.55, 0.85, fbm(pc)) * (1.0 - c) * smoothstep(0.05, 0.3, h) * (1.0 - dark) * (0.25 + 0.4 * (1.0 - cover));
            col = mix(col, lit * 0.95 + sunC * pow(sa, 6.0) * 0.6, ci * 0.5);
          }
          col = mix(col, fogC, exp(-max(h, 0.0) * 16.0) * 0.55);
          col += vec3(0.5, 0.55, 0.7) * flash * 0.4;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const mesh = new T.Mesh(new T.SphereGeometry(4000, 48, 24), mat); mesh.renderOrder = -10; mesh.frustumCulled = false;
    return { mesh, sunDir, uni };
  };

  // ---------- JS value noise for terrain ----------
  function mkNoise(seed) {
    const r = W.rng(seed), P = new Float32Array(512); for (let i = 0; i < 512; i++) P[i] = r();
    const h = (x, z) => P[((x * 73856093) ^ (z * 19349663)) & 511];
    const vn = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v; };
    return (x, z) => { let a = 0.5, s = 0, f = 1; for (let i = 0; i < 4; i++) { s += a * vn(x * f, z * f); f *= 2.1; a *= 0.5; } return s / 0.9375; };
  }
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // distance-to-road grid + height function
  W.makeHeight = function (S, wallD, th, waters, seed) {
    const amp = th.hills != null ? th.hills : ({ grass: 26, moss: 34, stone: 44, river: 70, city: 0, snow: 52, sand: 5 }[th.ground] ?? 20);
    const bb = S.bbox, pad = 1100, cell = 8;
    const x0 = bb.minx - pad, z0 = bb.minz - pad, nx = Math.ceil((bb.maxx - bb.minx + pad * 2) / cell), nz = Math.ceil((bb.maxz - bb.minz + pad * 2) / cell);
    const grid = new Float32Array(nx * nz).fill(999), R = 190, rc = Math.ceil(R / cell);
    for (let i = 0; i < S.N; i += 2) {
      const gx = Math.floor((S.px[i] - x0) / cell), gz = Math.floor((S.pz[i] - z0) / cell);
      for (let a = -rc; a <= rc; a++) for (let b = -rc; b <= rc; b++) {
        const X = gx + a, Z = gz + b; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue;
        const d = Math.hypot(x0 + (X + 0.5) * cell - S.px[i], z0 + (Z + 0.5) * cell - S.pz[i]); const k = Z * nx + X; if (d < grid[k]) grid[k] = d;
      }
    }
    const dist = (x, z) => { const fx = (x - x0) / cell - 0.5, fz = (z - z0) / cell - 0.5, X = Math.floor(fx), Z = Math.floor(fz); if (X < 0 || Z < 0 || X >= nx - 1 || Z >= nz - 1) return 999; const u = fx - X, v = fz - Z, g = (a, b) => grid[(Z + b) * nx + X + a]; return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v; };
    const nz1 = mkNoise(seed), nz2 = mkNoise(seed + 9);
    const pads = [];
    const H0 = (x, z) => {
      if (!amp) return 0;
      for (const w of waters) { const dw = Math.hypot(x - w.x, z - w.z); if (dw < w.r + 14) return dw < w.r ? -3 : -3 + (dw - w.r) / 14 * 3; }
      const d = dist(x, z); const f = smooth(wallD + 18, wallD + 170, d);
      if (f <= 0) return 0;
      const n = nz1(x / 160, z / 160), ridge = 1 - Math.abs(nz2(x / 90, z / 90) * 2 - 1);
      return f * amp * (n * 1.25 + ridge * 0.45 - 0.2) + f * f * amp * 0.6;
    };
    const H = (x, z) => { let h = H0(x, z); for (const p of pads) { const d = Math.hypot(x - p[0], z - p[1]); if (d < p[2] * 1.6) { const k = smooth(p[2], p[2] * 1.6, d); h = h * k; } } return h; };
    return { H, dist, amp, pads };
  };

  // terrain mesh with slope-based vertex colours
  W.makeTerrain = function (cx, cz, ext, Hf, th, gtex, env, coast) {
    const seg = 220, g = new T.PlaneGeometry(ext, ext, seg, seg); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setY(i, Hf.H(x, z)); }
    g.computeVertexNormals();
    const n = g.attributes.normal, cols = new Float32Array(p.count * 3);
    const sandC = new T.Color('#d8c294').convertSRGBToLinear().multiplyScalar(1.05), rock = new T.Color(th.ground === 'river' ? '#b8b4a8' : '#8a8274').convertSRGBToLinear(), base = new T.Color(1, 1, 1), dry = new T.Color(th.ground === 'grass' || th.ground === 'moss' ? '#c8c890' : '#ffffff').convertSRGBToLinear(), c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const slope = 1 - n.getY(i), y = p.getY(i);
      c.copy(base).lerp(dry, Math.min(1, Math.max(0, y / (Hf.amp * 1.4 + 1))) * 0.35).lerp(rock, smooth(0.18, 0.45, slope));
      if (coast && y < -0.2) c.lerp(sandC, Math.min(1, (-0.2 - y) / 1.6)); if (coast && y < -1.5) c.multiplyScalar(0.6);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    const m = new T.MeshStandardMaterial({ map: gtex, vertexColors: true, roughness: th.wet ? 0.6 : 0.95, envMap: env, envMapIntensity: 0.3 });
    const mesh = new T.Mesh(g, m); mesh.position.set(cx, -0.03, cz); mesh.receiveShadow = true; mesh.frustumCulled = false;
    return mesh;
  };

  // ---------- wind-swayed grass ----------
  W.makeGrass = function (S, halfW, wallD, Hf, th, rng, waters, count) {
    const tex = W.ctex(128, 128, (g, w, h) => {
      for (let i = 0; i < 34; i++) {
        const x = 8 + Math.random() * (w - 16), lean = (Math.random() - 0.5) * 30, ht = h * (0.45 + Math.random() * 0.55);
        const gr = g.createLinearGradient(0, h, 0, h - ht); gr.addColorStop(0, '#46702a'); gr.addColorStop(1, Math.random() < 0.5 ? '#9ad05a' : '#7ab84a');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x - 3, h); g.quadraticCurveTo(x + lean * 0.3, h - ht * 0.6, x + lean, h - ht); g.quadraticCurveTo(x + lean * 0.3 + 2, h - ht * 0.6, x + 3, h); g.fill();
      }
      if (th.flowers) for (let i = 0; i < 5; i++) { g.fillStyle = ['#ffd0e0', '#fff4a0', '#ffffff'][i % 3]; g.beginPath(); g.arc(10 + Math.random() * (w - 20), h * 0.35 + Math.random() * h * 0.3, 4, 0, 7); g.fill(); }
    });
    const geo = new T.BufferGeometry();
    const pos = [], uv = [], idx = [];
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI, c = Math.cos(a) * 0.6, s = Math.sin(a) * 0.6, b = pos.length / 3;
      pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    geo.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3));
    const mat = new T.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.9 });
    const uTime = { value: 0 };
    mat.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sway = sin(uTime * 2.1 + ip.x * 0.13 + ip.z * 0.09) + 0.5 * sin(uTime * 3.7 + ip.x * 0.31);
      transformed.x += sway * 0.12 * position.y * position.y; transformed.z += sway * 0.06 * position.y * position.y;`); };
    const im = new T.InstancedMesh(geo, mat, count); const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), col = new T.Color();
    let n = 0, tries = 0;
    while (n < count && tries++ < count * 4) {
      const i = Math.floor(rng() * S.N), side = rng() < 0.5 ? -1 : 1;
      const band = rng();
      let lat = band < 0.45 ? halfW + 2.4 + rng() * (wallD - halfW - 3.2) : wallD + 1 + rng() * 45;
      const x = S.px[i] - S.tz[i] * side * lat, z = S.pz[i] + S.tx[i] * side * lat;
      if (waters.some(w => Math.hypot(x - w.x, z - w.z) < w.r + 2)) continue;
      if (S.distToRoad(x, z, 60) < halfW + 2.3) continue;
      const s = 0.7 + rng() * 0.9; q.setFromAxisAngle(v.set(0, 1, 0), rng() * 6.28);
      m4.compose(v.set(x, Hf.H(x, z) - 0.05, z), q, sc.set(s * 1.4, s, s * 1.4)); im.setMatrixAt(n, m4);
      col.setHSL(0.22 + rng() * 0.08, 0.5, 0.42 + rng() * 0.2).convertSRGBToLinear(); im.setColorAt(n, col); n++;
    }
    im.count = n; im.receiveShadow = true; im.frustumCulled = false;
    return { mesh: im, uTime };
  };

  // ---------- animated water ----------
  W.waterMaterial = function (th, env) {
    const nm = W.ctex(256, 256, (g, w, h) => {
      const img = g.createImageData(w, h), hgt = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) hgt[y * w + x] = Math.sin(x * 0.15 + Math.sin(y * 0.07) * 2) * 0.5 + Math.sin((x + y) * 0.09) * 0.3 + Math.sin(y * 0.21 + x * 0.03) * 0.4;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = hgt[y * w + (x + 1) % w] - hgt[y * w + (x - 1 + w) % w], dy = hgt[((y + 1) % h) * w + x] - hgt[((y - 1 + h) % h) * w + x]; const i = (y * w + x) * 4; img.data[i] = 128 + dx * 60; img.data[i + 1] = 128 + dy * 60; img.data[i + 2] = 255; img.data[i + 3] = 255; }
      g.putImageData(img, 0, 0);
    }, { repeat: true, linear: true });
    nm.repeat.set(6, 6);
    const m = new T.MeshStandardMaterial({ color: th.night ? '#0a1a30' : '#1a5a78', roughness: 0.06, metalness: 0.35, envMap: env, envMapIntensity: 1.3, normalMap: nm, normalScale: new T.Vector2(0.6, 0.6), transparent: true, opacity: 0.94 });
    m.userData.anim = t => { nm.offset.set(t * 0.012, t * 0.007); };
    return m;
  };

  // ---------- weather effects ----------
  W.makeWeather = function (root, wx, th, ctx) {
    const parts = [];
    const sprite = (draw) => W.ctex(64, 64, draw);
    const soft = sprite(g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    const wind = wx.wind || [0.5, 0.2];
    function drifters(n, tex, color, size, opts) {
      const p = new Float32Array(n * 3), seeds = []; for (let k = 0; k < n; k++) seeds.push([Math.random() * 120 - 60, Math.random() * 40, Math.random() * 120 - 60, Math.random() * 6.28]);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage));
      const m = new T.PointsMaterial({ map: tex, color, size, transparent: true, depthWrite: false, alphaTest: opts.alphaTest || 0, blending: opts.add ? T.AdditiveBlending : T.NormalBlending });
      const pts = new T.Points(g, m); pts.frustumCulled = false; root.add(pts);
      parts.push((t, dt, cam) => { for (let k = 0; k < n; k++) { const s = seeds[k]; let x, y, z; if (opts.fall) { s[1] -= dt * opts.fall; if (s[1] < 0) s[1] += 40; x = s[0] + Math.sin(t * 0.9 + s[3]) * 2 + t * wind[0] * 2.5; y = s[1]; z = s[2] + Math.cos(t * 0.7 + s[3]) * 2 + t * wind[1] * 2.5; } else { x = s[0] + Math.sin(t * 0.3 + s[3]) * 4; y = 1 + (s[1] % 8) + Math.sin(t + s[3]) * 1.5; z = s[2] + Math.cos(t * 0.4 + s[3]) * 4; } x = ((x - cam.x) % 120 + 180) % 120 - 60 + cam.x; z = ((z - cam.z) % 120 + 180) % 120 - 60 + cam.z; p[k * 3] = x; p[k * 3 + 1] = y + (ctx.H ? ctx.H(x, z) : 0) * 0; p[k * 3 + 2] = z; } g.attributes.position.needsUpdate = true; });
    }
    if (wx.petals) drifters(700, sprite(g => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 26, 14, 0.6, 0, 7); g.fill(); }), W.linColor('#ffc0d8'), 0.5, { fall: 2.2, alphaTest: 0.4 });
    if (wx.leaves) drifters(260, sprite(g => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 - 1.57; g.lineTo(32 + Math.cos(a) * 28, 32 + Math.sin(a) * 28); g.lineTo(32 + Math.cos(a + 0.6) * 10, 32 + Math.sin(a + 0.6) * 10); } g.fill(); }), W.linColor('#ff7a2a'), 0.55, { fall: 1.6, alphaTest: 0.4 });
    if (wx.snow) drifters(1600, soft, W.linColor('#ffffff', 1.1), 0.45, { fall: 3.2 });
    if (wx.ash) drifters(900, soft, W.linColor('#8a8078'), 0.4, { fall: 1.4 });
    if (wx.ginkgo) drifters(420, sprite(g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 60); g.lineTo(6, 14); g.quadraticCurveTo(32, 0, 58, 14); g.closePath(); g.fill(); }), W.linColor('#f8c820'), 0.6, { fall: 1.8, alphaTest: 0.4 });
    if (wx.fireflies) drifters(200, soft, new T.Color(3, 2.8, 1.1), 0.32, { add: true });

    let rainLevel = 0;
    if (wx.rain) {
      rainLevel = wx.rain;
      const n = Math.round(800 + 2600 * wx.rain), p = new Float32Array(n * 6), seeds = [];
      for (let k = 0; k < n; k++) seeds.push([Math.random() * 100 - 50, Math.random() * 45, Math.random() * 100 - 50, 0.8 + Math.random() * 0.5]);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage));
      const ls = new T.LineSegments(g, new T.LineBasicMaterial({ color: W.linColor(th.night ? '#8aa0c8' : '#c8d4e0'), transparent: true, opacity: 0.32 + wx.rain * 0.2, depthWrite: false })); ls.frustumCulled = false; root.add(ls);
      const sx = wind[0] * 0.18, sz = wind[1] * 0.18;
      // splashes
      const ns = Math.round(250 * wx.rain), sp = new Float32Array(ns * 3), sd = []; for (let k = 0; k < ns; k++) sd.push([0, 0, Math.random()]);
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3).setUsage(T.DynamicDrawUsage));
      const spm = new T.PointsMaterial({ map: soft, color: W.linColor('#dfe8f4', 1.0), size: 0.16, transparent: true, opacity: 0.55, depthWrite: false }); const spts = new T.Points(sg, spm); spts.frustumCulled = false; root.add(spts);
      parts.push((t, dt, cam) => {
        for (let k = 0; k < n; k++) { const s = seeds[k]; s[1] -= dt * 48 * s[3]; if (s[1] < 0) s[1] += 45; const x = ((s[0] - cam.x) % 100 + 150) % 100 - 50 + cam.x, z = ((s[2] - cam.z) % 100 + 150) % 100 - 50 + cam.z; p.set([x, s[1], z, x + sx * 1.6, s[1] + 1.6, z + sz * 1.6], k * 6); }
        g.attributes.position.needsUpdate = true;
        for (let k = 0; k < ns; k++) { const s = sd[k]; s[2] += dt * 3; if (s[2] > 1) { s[2] = 0; const a = Math.random() * 6.28, r = 9 + Math.random() * 30; s[0] = cam.x + Math.cos(a) * r; s[1] = cam.z + Math.sin(a) * r; } sp.set([s[0], 0.15 + s[2] * 0.25, s[1]], k * 3); }
        sg.attributes.position.needsUpdate = true;
      });
    }
    // mist layers (camera-following, noise alpha)
    if (wx.mist) {
      const mm = new T.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false,
        uniforms: { time: { value: 0 }, col: { value: new T.Color(th.fog).convertSRGBToLinear() }, amt: { value: wx.mist }, off: { value: new T.Vector2() } },
        vertexShader: 'varying vec2 vW; varying vec3 vV; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xz; vV = w.xyz - cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: `uniform float time, amt; uniform vec3 col; varying vec2 vW; varying vec3 vV; ${NOISE}
          void main(){ float n = fbm(vW * 0.012 + vec2(time * 0.01, time * 0.006)); float d = length(vV.xz); float a = smoothstep(0.35, 0.85, n) * amt * 0.5 * smoothstep(4.0, 30.0, d) * (1.0 - smoothstep(260.0, 420.0, d)); gl_FragColor = vec4(col * 1.05, a); }`,
      });
      for (const y of [1.2, 3.5, 7]) { const pl = new T.Mesh(new T.PlaneGeometry(900, 900), mm); pl.rotation.x = -Math.PI / 2; pl.position.y = y; pl.renderOrder = 3; pl.frustumCulled = false; root.add(pl); parts.push((t, dt, cam) => { pl.position.x = cam.x; pl.position.z = cam.z; }); }
      parts.push(t => { mm.uniforms.time.value = t; });
    }
    // food-stall steam
    if (wx.steam && ctx.stalls && ctx.stalls.length) {
      const n = 260, p = new Float32Array(n * 3), sd = []; for (let k = 0; k < n; k++) sd.push([0, 0, 0, Math.random() * 3]);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage));
      const m = new T.PointsMaterial({ map: soft, color: W.linColor('#ffffff', 0.6), size: 2.2, transparent: true, opacity: 0.35, depthWrite: false }); const pts = new T.Points(g, m); pts.frustumCulled = false; root.add(pts);
      parts.push((t, dt, cam) => { for (let k = 0; k < n; k++) { const s = sd[k]; s[3] += dt; if (s[3] > 3) { s[3] = 0; const near = ctx.stalls.filter(st => Math.abs(st[0] - cam.x) + Math.abs(st[1] - cam.z) < 120); const st = near.length ? near[Math.floor(Math.random() * near.length)] : [1e5, 1e5]; s[0] = st[0] + (Math.random() - 0.5) * 3; s[1] = st[1] + (Math.random() - 0.5) * 2; } p.set([s[0] + Math.sin(t + k) * s[3] * 0.4, 1.6 + s[3] * 1.4, s[1]], k * 3); } g.attributes.position.needsUpdate = true; });
    }
    // lightning storm
    const L = { flash: 0, next: 4 + Math.random() * 5, strike: false, bolt: null, boltT: 0 };
    if (wx.storm) {
      const bm = new T.LineBasicMaterial({ color: new T.Color(6, 6, 8), transparent: true, opacity: 1, fog: false });
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(new Float32Array(60 * 3), 3)); const bolt = new T.Line(bg, bm); bolt.visible = false; bolt.frustumCulled = false; root.add(bolt); L.bolt = bolt;
      parts.push((t, dt, cam) => {
        L.next -= dt; L.strike = false;
        if (L.next <= 0) {
          L.next = 6 + Math.random() * 9; L.boltT = 0.45; L.strike = true; L.dist = 300 + Math.random() * 600;
          const a = Math.random() * 6.28, bx = cam.x + Math.cos(a) * L.dist, bz = cam.z + Math.sin(a) * L.dist; const arr = bg.attributes.position.array;
          let x = bx, y = 420, z = bz; for (let i = 0; i < 60; i++) { arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z; x += (Math.random() - 0.5) * 24; z += (Math.random() - 0.5) * 24; y -= 7.2; } bg.attributes.position.needsUpdate = true;
        }
        if (L.boltT > 0) { L.boltT -= dt; const f = L.boltT > 0.3 ? 1 : L.boltT > 0.2 ? 0.2 : L.boltT > 0.1 ? 0.9 : 0.3; L.flash = f * L.boltT * 2.2; bolt.visible = L.boltT > 0.12; } else { L.flash = Math.max(0, L.flash - dt * 4); bolt.visible = false; }
      });
    }
    return { update(t, dt, cam) { for (const f of parts) f(t, dt, cam); }, lightning: L, rain: rainLevel };
  };
})();
