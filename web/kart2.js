// Holly Wu Race Game — detailed food karts + expressive animal drivers
(function () {
  const T = THREE, W = World;
  const TAU = Math.PI * 2;
  const ctex = (w, h, f, o) => W.ctex(w, h, f, o);

  // ---------- shared geometry cache ----------
  const GC = {};
  const keep = g => { g.userData.keep = true; return g; };
  function geo(key, make) { return GC[key] || (GC[key] = keep(make())); }
  const SPH = (w = 32, h = 24) => geo('sph' + w + 'x' + h, () => new T.SphereGeometry(1, w, h));
  const HEMI = () => geo('hemi', () => new T.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2));
  const CYL = (s = 20) => geo('cyl' + s, () => new T.CylinderGeometry(1, 1, 1, s));
  const BOX = () => geo('box', () => new T.BoxGeometry(1, 1, 1));
  const CONE = (s = 16) => geo('cone' + s, () => new T.ConeGeometry(1, 1, s));
  const TOR = (arc, tube = 0.22) => geo('tor' + arc.toFixed(2) + tube, () => new T.TorusGeometry(1, tube, 8, 24, arc));
  const DISC = () => geo('disc', () => new T.CircleGeometry(1, 32));
  function rbox(w, h, d, r) { // rounded box, centered
    const k = ['rb', w, h, d, r].join(':');
    return geo(k, () => {
      const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r;
      s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, h / 2, x, h / 2);
      s.lineTo(-x, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.01, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.9, bevelSegments: 4, curveSegments: 6 });
      g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals(); return g;
    });
  }
  function tube(pts, r, seg = 40, rs = 8) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), seg, r, rs, false); }

  // ---------- material helpers ----------
  let matCache = null; // per-kart material dedupe → fewer draw calls after merging
  const mkey = (t, o) => t + JSON.stringify(o, (k, v) => v && v.isTexture ? v.uuid : v && v.isColor ? v.getHexString() : v);
  function M(o) { const k = mkey('S', o); if (matCache && matCache.has(k)) return matCache.get(k); const m = new T.MeshStandardMaterial(Object.assign({ roughness: 0.6, metalness: 0 }, o)); if (matCache) matCache.set(k, m); return m; }
  function MP(o) { const k = mkey('P', o); if (matCache && matCache.has(k)) return matCache.get(k); const m = new T.MeshPhysicalMaterial(Object.assign({ roughness: 0.4, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2 }, o)); if (matCache) matCache.set(k, m); return m; }
  function add(parent, g, m, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
    const o = new T.Mesh(g, m); o.position.set(p[0], p[1], p[2]);
    if (typeof s === 'number') o.scale.setScalar(s); else o.scale.set(s[0], s[1], s[2]);
    o.rotation.set(r[0], r[1], r[2]); o.castShadow = true; parent.add(o); return o;
  }
  // cylinder between two points
  function limb(parent, a, b, rad, mat) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const o = new T.Mesh(CYL(12), mat); o.scale.set(rad, L, rad); o.position.copy(A).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; parent.add(o);
    add(parent, SPH(14, 10), mat, a, rad); add(parent, SPH(14, 10), mat, b, rad); return o;
  }

  function hollyLeaf() { return geo('hollyLeaf', () => { const sh = new T.Shape(); sh.moveTo(0, -1); const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, y = -1 + t * 2, w = Math.sin(t * Math.PI) * 0.45, sp = i % 2 ? 0.16 : 0; pts.push([w + sp, y]); } pts.forEach(([x, y]) => sh.lineTo(x, y)); for (let i = pts.length - 1; i >= 0; i--) sh.lineTo(-pts[i][0], pts[i][1]); const g = new T.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }); g.translate(0, 0, -0.02); return g; }); }
  W.hollyLeaf = hollyLeaf;
  // ---------- canvas textures ----------
  function noiseStrokes(g, w, h, base, n, len, spread, alpha) {
    const c = new T.Color(base);
    for (let i = 0; i < n; i++) {
      const k = 1 + (Math.random() - 0.5) * spread; g.strokeStyle = `rgba(${Math.min(255, c.r * 255 * k) | 0},${Math.min(255, c.g * 255 * k) | 0},${Math.min(255, c.b * 255 * k) | 0},${alpha})`;
      const x = Math.random() * w, y = Math.random() * h, a = Math.PI / 2 + (Math.random() - 0.5) * 0.8; g.lineWidth = 1 + Math.random();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
    }
  }
  // map a head-space direction to canvas coords on a sphere texture
  function uv(dx, dy, dz, w, h) { const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; let ph = Math.atan2(dz, -dx); if (ph < 0) ph += TAU; return [ph / TAU * w, Math.acos(dy) / Math.PI * h]; }
  function blob(g, x, y, rx, ry, col, rot = 0, soft = 0) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry);
    if (soft) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, col); gr.addColorStop(1 - soft, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; } else g.fillStyle = col;
    g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
  }
  const rgba = (hex, a) => { const c = new T.Color(hex); return `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`; };

  function headTex(rc) {
    const w = 512, h = 256;
    return ctex(w, h, (g) => {
      g.fillStyle = rc.fur; g.fillRect(0, 0, w, h);
      noiseStrokes(g, w, h, rc.fur, 5000, 5, 0.35, 0.5);
      const P = (x, y, z) => uv(x, y, z, w, h);
      const id = rc.id;
      if (id === 'shiba') { // white urajiro cheeks + brow dots handled by brows
        let [x, y] = P(0, -0.45, 0.9); blob(g, x, y, 95, 55, rgba(rc.fur2, 1), 0, 0.35);
        for (const s of [-1, 1]) { [x, y] = P(s * 0.55, -0.25, 0.8); blob(g, x, y, 34, 30, rgba(rc.fur2, 1), 0, 0.4); }
        [x, y] = P(0, 0.95, 0.3); blob(g, x, y, 60, 20, rgba('#b8662a', 0.5), 0, 0.6);
      } else if (id === 'tanuki') {
        for (const s of [-1, 1]) { const [x, y] = P(s * 0.42, 0.05, 0.9); blob(g, x, y, 44, 26, rgba('#2a2018', 0.95), s * -0.3, 0.3); }
        let [x, y] = P(0, -0.5, 0.86); blob(g, x, y, 70, 40, rgba(rc.fur2, 1), 0, 0.4);
        [x, y] = P(0, 0.5, 0.86); blob(g, x, y, 14, 40, rgba('#4a3a2a', 0.6), 0, 0.5);
      } else if (id === 'neko') {
        let [x, y] = P(-0.75, 0.55, 0.2); blob(g, x, y, 70, 45, 'rgba(236,140,48,1)', 0.4, 0.15);
        [x, y] = P(0.7, 0.6, -0.3); blob(g, x, y, 60, 38, 'rgba(40,36,36,1)', -0.3, 0.15);
      } else if (id === 'kappa') {
        for (let i = 0; i < 30; i++) blob(g, Math.random() * w, Math.random() * h, 6 + Math.random() * 8, 4 + Math.random() * 6, rgba('#3f8a3a', 0.35), 0, 0.5);
        let [x, y] = P(0, -0.55, 0.85); blob(g, x, y, 80, 36, rgba(rc.fur2, 0.9), 0, 0.5);
      } else if (id === 'bear') {
        // subtle sheen
        let [x, y] = P(0, 0.6, 0.6); blob(g, x, y, 90, 40, 'rgba(70,70,80,0.35)', 0, 0.8);
      } else if (id === 'leopard') {
        for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = 30 + Math.random() * (h - 40); const front = Math.abs(x - 128) < 70 && y > 80 && y < 170; if (front) continue; blob(g, x, y, 6 + Math.random() * 6, 5 + Math.random() * 4, 'rgba(50,30,14,0.85)', Math.random() * 3, 0.3); }
        for (const s of [-1, 1]) { let [x, y] = P(s * 0.15, 0.7, 0.6); g.strokeStyle = 'rgba(40,24,10,0.85)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 6, 6); g.stroke(); [x, y] = P(s * 0.36, 0.32, 0.86); blob(g, x, y, 30, 9, rgba(rc.fur2, 0.95), s * 0.4, 0.4); }
        let [x, y] = P(0, -0.5, 0.86); blob(g, x, y, 80, 36, rgba(rc.fur2, 1), 0, 0.4);
      } else if (id === 'redpanda') {
        let [x, y] = P(0, -0.5, 0.86); blob(g, x, y, 78, 40, rgba(rc.fur2, 1), 0, 0.35);
        for (const s of [-1, 1]) { [x, y] = P(s * 0.58, -0.2, 0.78); blob(g, x, y, 36, 30, rgba(rc.fur2, 1), 0, 0.35); [x, y] = P(s * 0.42, -0.12, 0.88); g.strokeStyle = 'rgba(110,30,10,0.9)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y - 10); g.quadraticCurveTo(x + s * 4, y + 14, x + s * 10, y + 30); g.stroke(); }
        [x, y] = P(0, 0.9, 0.4); blob(g, x, y, 70, 22, 'rgba(150,50,15,0.6)', 0, 0.6);
      } else if (id === 'rabbit') {
        for (const s of [-1, 1]) { const [x, y] = P(s * 0.6, -0.25, 0.75); blob(g, x, y, 30, 18, 'rgba(255,150,170,0.6)', 0, 0.7); }
      } else if (id === 'tako') {
        for (let i = 0; i < 40; i++) blob(g, Math.random() * w, Math.random() * h, 5 + Math.random() * 7, 5 + Math.random() * 7, rgba('#ff9a80', 0.5), 0, 0.5);
      }
      // blush on everyone except bear
      if (id !== 'bear' && id !== 'rabbit') for (const s of [-1, 1]) { const [x, y] = P(s * 0.62, -0.2, 0.75); blob(g, x, y, 26, 14, 'rgba(255,110,120,0.45)', 0, 0.8); }
    });
  }
  function jacketTex(rc, num) {
    return ctex(256, 128, (g, w, h) => {
      g.fillStyle = rc.color; g.fillRect(0, 0, w, h);
      noiseStrokes(g, w, h, rc.color, 600, 3, 0.2, 0.3);
      g.fillStyle = '#ffffff'; g.fillRect(0, h * 0.42, w, 10); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h * 0.42 + 10, w, 4);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.25, h * 0.62, 18, 0, TAU); g.fill(); g.fillStyle = '#111'; g.font = '900 24px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, w * 0.25, h * 0.63);
      g.fillStyle = '#ffd23f'; g.fillRect(w * 0.7, h * 0.58, 26, 12); g.fillStyle = '#fff'; g.fillRect(w * 0.7, h * 0.72, 18, 6);
    });
  }

  // ---------- face / expressions ----------
  function buildFace(head, R, rc, mats) {
    const face = { parts: {}, expr: 'happy', blinkT: 2 + Math.random() * 3, t: 0 };
    const dark = mats.ink, white = mats.white;
    const eyeDir = s => new T.Vector3(s * 0.37, 0.1, 0.92).normalize();
    const eyeScale = rc.id === 'tako' ? 1.25 : rc.id === 'rabbit' || rc.id === 'neko' ? 1.08 : 1;
    face.eyes = [-1, 1].map(s => {
      const g = new T.Group(); const d = eyeDir(s); g.position.copy(d).multiplyScalar(R * 0.965); g.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), d); head.add(g);
      const k = eyeScale * R;
      const open = new T.Group(); g.add(open);
      const iris = add(open, SPH(24, 18), mats.eye, [0, 0, 0], [0.2 * k, 0.25 * k, 0.1 * k]); iris.castShadow = false;
      const lid = add(g, SPH(20, 12), mats.fur, [0, 0.17 * k, 0.03 * k], [0.24 * k, 0.12 * k, 0.12 * k]); lid.visible = false; lid.castShadow = false;
      const happy = add(g, TOR(Math.PI, 0.2), dark, [0, -0.02 * k, 0.07 * k], [0.13 * k, 0.13 * k, 0.13 * k]); happy.visible = false;
      const x = new T.Group(); g.add(x); x.visible = false;
      add(x, BOX(), dark, [0, 0, 0.07 * k], [0.26 * k, 0.045 * k, 0.03 * k], [0, 0, 0.75]); add(x, BOX(), dark, [0, 0, 0.07 * k], [0.26 * k, 0.045 * k, 0.03 * k], [0, 0, -0.75]);
      const sq = new T.Group(); g.add(sq); sq.visible = false; // > <
      add(sq, BOX(), dark, [0, 0.04 * k, 0.07 * k], [0.18 * k, 0.04 * k, 0.03 * k], [0, 0, s * 0.45]); add(sq, BOX(), dark, [0, -0.04 * k, 0.07 * k], [0.18 * k, 0.04 * k, 0.03 * k], [0, 0, -s * 0.45]);
      const spiral = add(g, DISC(), mats.spiral, [0, 0, 0.1 * k], 0.16 * k); spiral.visible = false; spiral.castShadow = false;
      [happy, ...x.children, ...sq.children].forEach(o => o.castShadow = false);
      return { g, open, iris, lid, happy, x, sq, spiral, s, k };
    });
    // brows
    face.brows = [-1, 1].map(s => {
      const d = new T.Vector3(s * 0.33, 0.42, 0.85).normalize();
      const wb = rc.id === 'shiba' || rc.id === 'redpanda'; const b = add(head, wb ? SPH(14, 10) : rbox(1, 1, 1, 0.3), wb ? mats.fur2 : mats.brow, [d.x * R * 1.0, d.y * R * 1.0, d.z * R * 1.0], wb ? [0.09 * R, 0.065 * R, 0.04 * R] : [0.2 * R, 0.055 * R, 0.05 * R]);
      b.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), d); b.userData.base = b.quaternion.clone(); b.userData.s = s; b.userData.y0 = b.position.y; b.castShadow = false; return b;
    });
    // mouth
    const mz = rc.muzzle ? rc.muzzle : [0, -0.33, 0.9];
    const mg = new T.Group(); const md = new T.Vector3(...mz); mg.position.copy(md); head.add(mg);
    const mk = R;
    const m = {
      smile: add(mg, TOR(Math.PI, 0.22), dark, [0, 0.02 * mk, 0], [0.11 * mk, 0.09 * mk, 0.1 * mk], [0, 0, Math.PI]),
      open: new T.Group(), o: new T.Group(), line: add(mg, rbox(1, 1, 1, 0.3), dark, [0, 0, 0], [0.16 * mk, 0.03 * mk, 0.04 * mk]),
      wavy: new T.Mesh(tube([[-0.1, 0, 0], [-0.05, 0.025, 0], [0, 0, 0], [0.05, 0.025, 0], [0.1, 0, 0]].map(p => p.map(v => v * mk / 0.6 * 0.6)), 0.014 * mk, 20, 6), dark),
      smirk: add(mg, TOR(Math.PI * 0.6, 0.22), dark, [0.02 * mk, 0.03 * mk, 0], [0.1 * mk, 0.08 * mk, 0.1 * mk], [0, 0, Math.PI * 1.05]),
    };
    mg.add(m.open, m.o, m.wavy);
    add(m.open, SPH(20, 14), mats.mouthIn, [0, -0.03 * mk, 0], [0.12 * mk, 0.1 * mk, 0.05 * mk]);
    add(m.open, SPH(14, 10), mats.tongue, [0, -0.08 * mk, 0.025 * mk], [0.07 * mk, 0.04 * mk, 0.03 * mk]);
    if (rc.id === 'rabbit') { add(m.open, BOX(), white, [-0.025 * mk, 0.04 * mk, 0.04 * mk], [0.045 * mk, 0.06 * mk, 0.02 * mk]); add(m.open, BOX(), white, [0.025 * mk, 0.04 * mk, 0.04 * mk], [0.045 * mk, 0.06 * mk, 0.02 * mk]); }
    if (rc.id === 'neko' || rc.id === 'leopard') { add(m.open, CONE(6), white, [-0.06 * mk, 0.04 * mk, 0.035 * mk], [0.018 * mk, 0.04 * mk, 0.018 * mk], [Math.PI, 0, 0]); add(m.open, CONE(6), white, [0.06 * mk, 0.04 * mk, 0.035 * mk], [0.018 * mk, 0.04 * mk, 0.018 * mk], [Math.PI, 0, 0]); }
    add(m.o, TOR(TAU, 0.3), mats.lip, [0, 0, 0], [0.05 * mk, 0.06 * mk, 0.05 * mk]); add(m.o, SPH(12, 8), mats.mouthIn, [0, 0, -0.005], [0.04 * mk, 0.05 * mk, 0.02 * mk]);
    mg.traverse(o => { if (o.isMesh) o.castShadow = false; });
    Object.values(m).forEach(o => o.visible = false);
    face.mouth = m;

    const EX = {
      happy: { eye: 'open', mouth: rc.id === 'tako' ? 'o' : 'smile', brow: 0.0, browY: 0.02, lid: 0 },
      focus: { eye: 'open', mouth: 'line', brow: -0.38, browY: -0.02, lid: 1 },
      excited: { eye: 'happy', mouth: 'open', brow: 0.15, browY: 0.05, lid: 0 },
      dizzy: { eye: 'spiral', mouth: 'o', brow: 0.4, browY: 0.06, lid: 0 },
      ouch: { eye: 'x', mouth: 'open', brow: 0.45, browY: 0.05, lid: 0 },
      stink: { eye: 'sq', mouth: 'wavy', brow: 0.3, browY: 0.0, lid: 0 },
      smug: { eye: 'open', mouth: 'smirk', brow: -0.2, browY: 0.0, lid: 1, asym: true },
      win: { eye: 'happy', mouth: 'open', brow: 0.2, browY: 0.06, lid: 0 },
    };
    face.set = function (e) {
      if (e === face.expr && face.inited) return; face.inited = true; face.expr = e; const x = EX[e] || EX.happy;
      for (const ey of face.eyes) { ey.open.visible = x.eye === 'open'; ey.happy.visible = x.eye === 'happy'; ey.x.visible = x.eye === 'x'; ey.sq.visible = x.eye === 'sq'; ey.spiral.visible = x.eye === 'spiral'; ey.lid.visible = !!x.lid && (!x.asym || ey.s > 0); }
      for (const k in m) m[k].visible = k === x.mouth;
      for (const b of face.brows) { const s = b.userData.s; b.quaternion.copy(b.userData.base); b.rotateZ(s * (x.asym && s < 0 ? -0.35 : x.brow)); b.position.y = b.userData.y0 + (x.asym && s < 0 ? 0.06 : x.browY) * R; }
    };
    face.update = function (dt) {
      face.t += dt; face.blinkT -= dt;
      let sy = 1;
      if (face.blinkT < 0) { sy = Math.abs(face.blinkT + 0.07) / 0.07; if (face.blinkT < -0.14) face.blinkT = 2.5 + Math.random() * 3.5; }
      for (const ey of face.eyes) { ey.open.scale.y = Math.max(0.08, Math.min(1, sy)) * (face.expr === 'focus' ? 0.75 : 1); if (ey.spiral.visible) ey.spiral.rotation.z -= dt * 10; }
      if (m.o.visible && face.expr === 'dizzy') m.o.scale.setScalar(1 + Math.sin(face.t * 14) * 0.15);
    };
    face.set('happy');
    return face;
  }

  // ---------- characters ----------
  function buildDriver(rc, num, envMap) {
    const R = rc.id === 'tako' ? 0.7 : 0.62;
    const furMap = headTex(rc);
    const mats = {
      fur: M({ map: furMap, roughness: 0.92 }), furPlain: M({ color: rc.fur, roughness: 0.92 }), fur2: M({ color: rc.fur2, roughness: 0.9 }),
      ink: M({ color: '#1a1214', roughness: 0.5 }), white: new T.MeshBasicMaterial({ color: '#ffffff' }),
      eye: MP({ roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMap, map: ctex(128, 128, (g, w, h) => {
        // front of the sphere (u = .25) carries the painted iris
        g.fillStyle = '#120c0a'; g.fillRect(0, 0, w, h);
        const cx = w * 0.25, cy = h * 0.5; const ring = rc.id === 'leopard' ? '#8a9a2a' : rc.id === 'tako' ? '#3a3a5a' : rc.id === 'kappa' ? '#3a2a10' : '#5a3418';
        const gr = g.createRadialGradient(cx, cy + 8, 2, cx, cy + 8, 30); gr.addColorStop(0, '#0a0606'); gr.addColorStop(0.45, '#140c08'); gr.addColorStop(0.75, ring); gr.addColorStop(1, '#120c0a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx - 8, cy - 18, 9, 11, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(cx + 9, cy + 14, 4.5, 0, TAU); g.fill();
      }) }),
      brow: M({ color: rc.id === 'neko' || rc.id === 'rabbit' ? '#6a5a5a' : rc.id === 'bear' ? '#3a3a40' : '#3a2412', roughness: 0.8 }),
      mouthIn: M({ color: '#5a1018', roughness: 0.6 }), tongue: M({ color: '#ff7a8a', roughness: 0.5 }), lip: M({ color: '#c8303a', roughness: 0.5 }),
      nose: MP({ color: rc.id === 'rabbit' ? '#ff8aa0' : rc.id === 'neko' ? '#ff9aa8' : '#18141a', roughness: 0.25, clearcoat: 1, envMap }),
      pink: M({ color: '#ffb0c0', roughness: 0.8 }), jacket: M({ map: jacketTex(rc, num), roughness: 0.55, envMap, envMapIntensity: 0.5 }),
      metal: M({ color: '#d8c080', roughness: 0.25, metalness: 1, envMap }), strap: M({ color: '#3a2a20', roughness: 0.7 }),
      lens: MP({ color: '#6ac0ff', roughness: 0.05, metalness: 0.2, clearcoat: 1, envMap, envMapIntensity: 1.5, transparent: true, opacity: 0.6 }),
      spiral: new T.MeshBasicMaterial({ map: ctex(128, 128, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 7; g.beginPath(); for (let a = 0; a < 18; a += 0.1) { const r = a * 3.3; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.stroke(); }), transparent: true }),
      scarf: M({ color: rc.id === 'neko' ? '#ffd23f' : '#ffffff', roughness: 0.8, side: T.DoubleSide }),
    };
    const drv = new T.Group(); drv.position.set(0, 0.62, -0.45);
    // torso + jacket
    const torso = add(drv, SPH(28, 20), mats.jacket, [0, 0.5, 0], [0.5, 0.58, 0.42]);
    add(drv, TOR(TAU, 0.35), mats.jacket, [0, 0.98, 0], [0.3, 0.3, 0.3], [Math.PI / 2, 0, 0]);
    const steer = new T.Group(); steer.position.set(0, 0.45, 1.0); drv.add(steer);
    const pawM = rc.id === 'tako' ? mats.fur : mats.fur2;
    if (rc.id === 'tako') {
      for (const s of [-1, 1]) drv.add(new T.Mesh(tube([[s * 0.38, 0.75, 0.05], [s * 0.6, 0.65, 0.4], [s * 0.42, 0.5, 0.8], [s * 0.26, 0.45, 0.98]], 0.1, 30, 10), mats.fur));
      for (let i = 0; i < 4; i++) { const a = (i / 4 - 0.375) * Math.PI; drv.add(new T.Mesh(tube([[Math.sin(a) * 0.4, 0.15, Math.cos(a) * 0.3 - 0.1], [Math.sin(a) * 0.75, 0.05, Math.cos(a) * 0.5 - 0.3], [Math.sin(a) * 0.9, 0.25, Math.cos(a) * 0.4 - 0.5], [Math.sin(a) * 0.75, 0.35, Math.cos(a) * 0.3 - 0.5]], 0.09, 24, 8), mats.fur)); }
    } else {
      for (const s of [-1, 1]) { limb(drv, [s * 0.44, 0.78, 0.05], [s * 0.36, 0.55, 0.55], 0.12, mats.jacket); limb(drv, [s * 0.36, 0.55, 0.55], [s * 0.26, 0.47, 0.92], 0.1, mats.furPlain); }
    }
    const glove = rc.id === 'tako' ? mats.fur : M({ color: '#f4f4f0', roughness: 0.45 }), cuff = M({ color: rc.color, roughness: 0.5 });
    for (const s of [-1, 1]) { add(steer, SPH(16, 12), glove, [s * 0.26, 0.02, -0.05], [0.13, 0.11, 0.13]); if (rc.id !== 'tako') { add(steer, TOR(TAU, 0.35), cuff, [s * 0.26, 0.0, -0.15], [0.1, 0.1, 0.1]); add(steer, SPH(10, 8), glove, [s * 0.2, 0.08, 0.02], [0.05, 0.05, 0.07]); } }
    // head
    const head = new T.Group(); head.position.set(0, 1.42, 0.05); drv.add(head);
    const hs = rc.id === 'tako' ? [R, R * 1.2, R * 1.02] : [R, R * 0.94, R * 0.96];
    add(head, SPH(40, 30), mats.fur, [0, rc.id === 'tako' ? 0.12 : 0, 0], hs);
    const id = rc.id;
    // cheek fluff
    if (id !== 'tako' && id !== 'kappa') for (const s of [-1, 1]) add(head, SPH(20, 14), mats.fur, [s * R * 0.62, -R * 0.32, R * 0.32], [R * 0.36, R * 0.3, R * 0.32]);
    // muzzle + nose
    if (['shiba', 'tanuki', 'neko', 'bear', 'leopard', 'rabbit', 'redpanda'].includes(id)) {
      const big = id === 'shiba' || id === 'tanuki' || id === 'bear';
      const mzM = id === 'bear' ? M({ color: rc.fur2, roughness: 0.9 }) : mats.fur2;
      add(head, SPH(24, 18), mzM, [0, -R * 0.3, R * 0.7], big ? [R * 0.36, R * 0.27, R * 0.34] : [R * 0.3, R * 0.22, R * 0.26]);
      if (id === 'neko' || id === 'leopard' || id === 'rabbit') for (const s of [-1, 1]) add(head, SPH(16, 12), mzM, [s * R * 0.12, -R * 0.34, R * 0.84], [R * 0.15, R * 0.13, R * 0.12]);
      add(head, SPH(18, 12), mats.nose, [0, -R * 0.17, big ? R * 1.02 : R * 0.96], big ? [R * 0.13, R * 0.09, R * 0.08] : [R * 0.08, R * 0.055, R * 0.05]);
      rc.muzzle = [0, -R * 0.42, big ? R * 0.99 : R * 0.97];
      if (id === 'neko' || id === 'leopard') for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const w = add(head, CYL(4), mats.ink, [s * R * 0.48, -R * (0.28 + j * 0.06), R * 0.82], [0.006, R * 0.55, 0.006], [0, 0, s * (Math.PI / 2 + (j - 1) * 0.15)]); w.castShadow = false; }
    } else if (id === 'kappa') {
      add(head, CONE(20), M({ color: '#f2c53a', roughness: 0.4 }), [0, -R * 0.2, R * 1.0], [R * 0.22, R * 0.36, R * 0.14], [Math.PI / 2 + 0.25, 0, 0]);
      rc.muzzle = [0, -R * 0.5, R * 0.86];
    } else if (id === 'tako') { rc.muzzle = [0, -R * 0.36, R * 0.98]; }
    // ears
    const earsG = new T.Group(); head.add(earsG);
    if (id === 'shiba' || id === 'neko' || id === 'leopard' || id === 'redpanda') {
      const big = id === 'shiba' ? 1 : id === 'redpanda' ? 0.95 : 1.08;
      for (const s of [-1, 1]) {
        const e = new T.Group(); e.position.set(s * R * 0.55, R * 0.72, -R * 0.05); e.rotation.set(-0.15, 0, -s * 0.38); earsG.add(e);
        add(e, CONE(16), id === 'neko' && s < 0 ? M({ color: '#ec8c30', roughness: 0.9 }) : id === 'neko' ? M({ color: '#2a2424', roughness: 0.9 }) : mats.fur, [0, R * 0.22, 0], [R * 0.3 * big, R * 0.5 * big, R * 0.16]);
        add(e, CONE(16), id === 'shiba' || id === 'redpanda' ? mats.fur2 : mats.pink, [0, R * 0.18, R * 0.06], [R * 0.19 * big, R * 0.36 * big, R * 0.08]);
        if (id === 'leopard') add(e, SPH(10, 8), mats.fur2, [0, R * 0.2, -R * 0.13], [R * 0.08, R * 0.1, R * 0.02]);
      }
    } else if (id === 'tanuki' || id === 'bear') {
      for (const s of [-1, 1]) { add(earsG, SPH(18, 12), id === 'tanuki' ? M({ color: '#3a2a20', roughness: 0.9 }) : mats.fur, [s * R * 0.62, R * 0.66, -R * 0.05], [R * 0.25, R * 0.23, R * 0.12]); add(earsG, SPH(14, 10), id === 'bear' ? M({ color: '#4a4048', roughness: 0.9 }) : mats.fur2, [s * R * 0.62, R * 0.64, R * 0.04], [R * 0.14, R * 0.13, R * 0.05]); }
    } else if (id === 'rabbit') {
      for (const s of [-1, 1]) {
        const e = new T.Group(); e.position.set(s * R * 0.32, R * 0.78, -R * 0.08); e.rotation.set(-0.25, 0, -s * 0.18); earsG.add(e); e.userData.flop = s > 0;
        add(e, SPH(20, 16), mats.fur, [0, R * 0.62, 0], [R * 0.2, R * 0.68, R * 0.11]); add(e, SPH(16, 12), mats.pink, [0, R * 0.6, R * 0.07], [R * 0.11, R * 0.54, R * 0.05]);
        if (s > 0) { e.rotation.z = -0.9; e.rotation.x = -0.6; }
      }
    } else if (id === 'kappa') {
      add(head, CYL(32), M({ color: '#e8f4ff', roughness: 0.25, metalness: 0.1, envMap }), [0, R * 0.9, -R * 0.02], [R * 0.5, R * 0.08, R * 0.5]);
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; add(head, CONE(6), M({ color: '#2a4a2a', roughness: 0.8 }), [Math.cos(a) * R * 0.58, R * 0.78, Math.sin(a) * R * 0.58 - R * 0.02], [R * 0.1, R * 0.32, R * 0.08], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]); }
    } else if (id === 'tako') {
      // hachimaki headband with knot
      add(head, TOR(TAU, 0.12), M({ color: '#ffffff', roughness: 0.7 }), [0, R * 0.45, 0], [R * 0.98, R * 0.98, R * 0.98], [Math.PI / 2 - 0.12, 0, 0]);
      add(head, SPH(14, 10), M({ color: '#e8202a', roughness: 0.6 }), [0, R * 0.36, -R * 0.98], R * 0.13);
      add(head, SPH(14, 10), M({ color: '#e8202a', roughness: 0.6 }), [0, R * 0.52, R * 0.88], [R * 0.16, R * 0.1, R * 0.05]);
    }
    // goggles on forehead (not for kappa/tako)
    if (id !== 'kappa' && id !== 'tako') {
      const gg = new T.Group(); gg.position.set(0, R * 0.55, R * 0.62); gg.rotation.x = -0.65; head.add(gg);
      for (const s of [-1, 1]) { add(gg, TOR(TAU, 0.22), mats.metal, [s * R * 0.24, 0, 0], R * 0.17); add(gg, SPH(16, 10), mats.lens, [s * R * 0.24, 0, R * 0.02], [R * 0.16, R * 0.16, R * 0.06]); }
      add(gg, BOX(), mats.metal, [0, 0, 0], [R * 0.14, R * 0.05, R * 0.05]);
      add(head, TOR(TAU, 0.07), mats.strap, [0, R * 0.42, 0], [R * 0.93, R * 0.93, R * 0.93], [Math.PI / 2 - 0.22, 0, 0]);
    }
    if (id === 'redpanda') { const clip = new T.Group(); clip.position.set(R * 0.42, R * 0.72, R * 0.35); clip.rotation.set(0.3, 0.4, -0.5); head.add(clip);
      for (let i = 0; i < 2; i++) add(clip, hollyLeaf(), M({ color: '#1e6a2a', roughness: 0.3 }), [i ? 0.05 : -0.05, 0, 0], 0.22, [0, 0, i ? -0.5 : 0.5]);
      for (let i = 0; i < 3; i++) add(clip, SPH(12, 8), MP({ color: '#e8102a', roughness: 0.15, clearcoat: 1, envMap }), [(i - 1) * 0.06, 0.05 + (i % 2) * 0.04, 0.05], 0.055); }
    // species extras on body
    const extras = new T.Group(); drv.add(extras);
    if (id === 'neko') { add(drv, TOR(TAU, 0.28), M({ color: '#e8202a', roughness: 0.5 }), [0, 0.98, 0.04], [0.33, 0.33, 0.33], [Math.PI / 2 - 0.15, 0, 0]); add(drv, SPH(16, 12), mats.metal, [0, 0.88, 0.38], 0.1); }
    if (id === 'bear') add(drv, TOR(Math.PI, 0.25), M({ color: '#f4f0e0', roughness: 0.8 }), [0, 0.72, 0.4], [0.22, 0.16, 0.2], [0.25, 0, Math.PI]);
    if (id === 'kappa') { const sh = add(drv, SPH(24, 16, 0), M({ map: ctex(256, 128, (g, w, h) => { g.fillStyle = '#6a7a3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a4a1a'; g.lineWidth = 5; for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 24; x < w; x += 48) { g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 6 * TAU; g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 16); } g.stroke(); } }), roughness: 0.55 }), [0, 0.55, -0.32], [0.52, 0.5, 0.28]); }
    // tail
    const tail = new T.Group(); tail.position.set(0, 0.25, -0.42); drv.add(tail);
    if (id === 'shiba') { tail.add(new T.Mesh(tube([[0, 0, 0], [0, 0.35, -0.2], [0.05, 0.6, -0.05], [0.12, 0.5, 0.12], [0.1, 0.35, 0.05]], 0.11, 30, 10), mats.furPlain)); add(tail, SPH(12, 8), mats.fur2, [0.1, 0.36, 0.05], 0.1); }
    else if (id === 'tanuki' || id === 'redpanda') { for (let i = 0; i < 5; i++) add(tail, SPH(16, 12), i % 2 ? M({ color: id === 'redpanda' ? '#6a2410' : '#2a2018', roughness: 0.9 }) : mats.furPlain, [0, 0.1 + i * 0.03, -0.1 - i * 0.16], [0.2 - i * 0.012, 0.2 - i * 0.012, 0.13]); }
    else if (id === 'neko' || id === 'leopard') { tail.add(new T.Mesh(tube([[0, 0, 0], [0, 0.1, -0.35], [0.15, 0.4, -0.55], [0.1, 0.75, -0.5]], 0.07, 30, 8), id === 'leopard' ? mats.furPlain : mats.furPlain)); if (id === 'leopard') for (let i = 0; i < 4; i++) add(tail, TOR(TAU, 0.25), M({ color: '#3a2412', roughness: 0.9 }), [0.03 + i * 0.03, 0.2 + i * 0.15, -0.45 - (i < 2 ? i * 0.05 : 0.05)], 0.075, [0.6, 0, 0]); }
    else if (id === 'rabbit') add(tail, SPH(16, 12), mats.fur, [0, 0.1, -0.08], 0.17);
    else if (id === 'bear') add(tail, SPH(12, 8), mats.fur, [0, 0.1, -0.05], 0.09);
    // scarf (animated ribbon)
    const sg = new T.PlaneGeometry(0.22, 1.2, 1, 10); sg.translate(0, -0.6, 0); sg.rotateX(Math.PI / 2 - 0.25);
    const scarf = new T.Mesh(sg, mats.scarf); scarf.position.set(0.12, 0.98, -0.32); scarf.castShadow = true; drv.add(scarf);
    scarf.userData.base = Float32Array.from(sg.attributes.position.array);
    // waving paw for Maneki
    let wave = null;
    if (id === 'neko') { wave = new T.Group(); wave.position.set(-0.46, 0.85, 0.1); drv.add(wave); limb(wave, [0, 0, 0], [-0.1, 0.45, 0.15], 0.11, mats.jacket); add(wave, SPH(14, 10), mats.fur2, [-0.1, 0.5, 0.17], [0.13, 0.13, 0.12]); wave.visible = false; }
    const face = buildFace(head, R, rc, mats);
    return { drv, head, face, steer, tail, scarf, earsG, wave, mats };
  }

  // ---------- food kart bodies ----------
  function riceTex() { return ctex(256, 256, (g, w, h) => { g.fillStyle = '#e6e0d2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 3; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = Math.random() < 0.5 ? '#f0ece2' : '#d8d2c4'; g.strokeStyle = 'rgba(160,150,130,0.35)'; g.beginPath(); g.ellipse(0, 0, 7, 3.5, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); } }, { repeat: true }); }
  function salmonTex() { return ctex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ff7a45'); gr.addColorStop(0.5, '#ff8a55'); gr.addColorStop(1, '#f06a35'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,240,230,0.85)'; for (let i = -4; i < 12; i++) { g.lineWidth = 6 + Math.random() * 4; g.beginPath(); g.moveTo(i * 30, 0); g.bezierCurveTo(i * 30 + 40, h * 0.3, i * 30 - 10, h * 0.7, i * 30 + 60, h); g.stroke(); } }); }
  function scaleTex(c1, c2) { return ctex(256, 256, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); for (let y = 0; y < h + 20; y += 18) for (let x = (y / 18 % 2) * 14; x < w + 28; x += 28) { const gr = g.createRadialGradient(x, y, 2, x, y, 16); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 14, 0, Math.PI); g.fill(); } g.fillStyle = 'rgba(120,60,10,0.6)'; g.fillRect(0, h * 0.47, w, h * 0.06); }); }
  function decalTex(kind) {
    return ctex(128, 128, (g) => {
      const C = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(64, 64, r, 0, TAU); g.fill(); };
      switch (kind) {
        case 'sushi': C(62, '#1a2a1a'); C(52, '#f4f1ea'); C(22, '#ff8a55'); C(10, '#6ab83a'); break; // maki slice
        case 'taiyaki': C(62, '#9a5a20'); C(54, '#d89a50'); C(40, '#c88438'); g.fillStyle = '#5a2a2a'; g.font = '900 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('餡', 64, 66); break;
        case 'ramen': C(62, '#ffffff'); g.strokeStyle = '#ff5a8a'; g.lineWidth = 8; g.beginPath(); for (let a = 0; a < 14; a += 0.1) g.lineTo(64 + Math.cos(a) * a * 3.8, 64 + Math.sin(a) * a * 3.8); g.stroke(); break; // naruto
        case 'watermelon': C(62, '#2a8a2a'); C(56, '#f4f8e0'); C(50, '#ff3a4a'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.fillStyle = '#1a1010'; g.beginPath(); g.ellipse(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30, 3, 6, a, 0, TAU); g.fill(); } break;
        case 'dumpling': C(62, '#c8a060'); for (let i = 0; i < 16; i++) { g.strokeStyle = i % 2 ? '#a88040' : '#e0c080'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 10 + i * 3.2, 0, TAU); g.stroke(); } break;
        case 'boba': { const gr = g.createRadialGradient(46, 42, 4, 64, 64, 62); gr.addColorStop(0, '#7a5030'); gr.addColorStop(1, '#120804'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill(); break; }
        case 'mochi': C(62, '#ff9ab8'); C(46, '#ffffff'); C(30, '#9ad86a'); break; // dango colours
        case 'holly': C(62, '#d80e24'); C(48, '#1a6a2a'); C(30, '#d80e24'); C(14, '#fff4e0'); break;
        case 'takoyaki': C(62, '#8a4a1a'); C(50, '#4a2410'); g.strokeStyle = '#fff8e0'; g.lineWidth = 5; g.beginPath(); for (let x = -40; x <= 40; x += 10) g.lineTo(64 + x, 64 + (x / 10 % 2 ? -12 : 12)); g.stroke(); for (let i = 0; i < 20; i++) { g.fillStyle = '#4a9a3a'; g.fillRect(30 + Math.random() * 68, 30 + Math.random() * 68, 3, 3); } break;
      }
    });
  }

  function buildBody(rc, body, envMap, kartId) {
    const k = kartId || rc.kart, glossy = o => MP(Object.assign({ envMap, envMapIntensity: 0.8 }, o));
    const out = { steam: [], transparent: [] };
    const dark = M({ color: '#1c1c20', roughness: 0.5, metalness: 0.4, envMap });
    // common chassis
    add(body, rbox(1.7, 0.14, 3.7, 0.06), dark, [0, 0.32, 0.1]);
    add(body, rbox(1.0, 0.75, 0.22, 0.1), M({ color: '#2a2226', roughness: 0.7 }), [0, 0.95, -0.95], 1, [-0.2, 0, 0]);
    add(body, CYL(14), dark, [0, 2.05 - 1.3, 0.85], [0.05, 0.75, 0.05], [0.9, 0, 0]);
    const ex = M({ color: '#d8d8e0', roughness: 0.15, metalness: 1, envMap });
    for (const s of [-1, 1]) add(body, CYL(16), ex, [s * 0.38, 0.62, -1.85], [0.14, 0.7, 0.14], [Math.PI / 2, 0, 0]);
    const tail = new T.MeshBasicMaterial({ color: new T.Color('#ff2020').multiplyScalar(2.2) });
    for (const s of [-1, 1]) add(body, BOX(), tail, [s * 0.75, 0.5, -1.86], [0.3, 0.1, 0.05]);
    add(body, CYL(16), M({ color: rc.color, roughness: 0.35, metalness: 0.3, envMap }), [0, 0.38, 2.12], [0.07, 1.7, 0.07], [0, 0, Math.PI / 2]);
    // extra chassis detail: side skirts with sponsor decals, mirrors, roll hoop, antenna pennant
    const skirt = M({ color: rc.color, roughness: 0.35, metalness: 0.4, envMap });
    const sticker = M({ roughness: 0.4, map: ctex(256, 64, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = '900 34px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOLLY WU', w * 0.36, h / 2 + 2); g.fillStyle = '#ff5a7a'; g.beginPath(); g.arc(w * 0.84, h / 2, 16, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '900 22px sans-serif'; g.fillText('♥', w * 0.84, h / 2 + 2); }) });
    for (const s of [-1, 1]) {
      add(body, rbox(0.14, 0.26, 1.5, 0.05), skirt, [s * 0.9, 0.42, 0.1]);
      const st = add(body, new T.PlaneGeometry(1.3, 0.2), sticker, [s * 0.975, 0.43, 0.1], 1, [0, s * Math.PI / 2, 0]); st.castShadow = false;
      add(body, CYL(8), dark, [s * 0.62, 1.12, 0.55], [0.025, 0.32, 0.025], [0, 0, -s * 0.5]);
      add(body, rbox(0.22, 0.14, 0.05, 0.02), M({ color: '#cfd8e0', roughness: 0.05, metalness: 1, envMap }), [s * 0.75, 1.25, 0.55], 1, [0, s * 0.3, 0]);
    }
    add(body, TOR(Math.PI, 0.12), M({ color: '#d8dce4', roughness: 0.15, metalness: 1, envMap }), [0, 1.0, -1.08], [0.62, 0.72, 0.62]);
    add(body, CYL(6), dark, [-0.7, 1.55, -1.75], [0.02, 1.6, 0.02]);
    const pen = add(body, new T.PlaneGeometry(0.45, 0.28), M({ side: T.DoubleSide, roughness: 0.6, map: ctex(64, 40, (g) => { g.fillStyle = '#ff5a7a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 20); g.lineTo(0, 40); g.fill(); g.fillStyle = '#fff'; g.font = '900 20px sans-serif'; g.fillText('H', 6, 27); }) }), [-0.47, 2.2, -1.75], 1, [0, Math.PI / 2, 0]); pen.castShadow = false;
    // themed shell
    if (k === 'sushi') {
      const rice = M({ map: riceTex(), bumpMap: null, roughness: 0.85 }); rice.map.repeat.set(2, 2);
      add(body, rbox(1.95, 0.6, 3.5, 0.28), rice, [0, 0.66, 0.15]);
      // salmon drape (bent box)
      const sg = new T.BoxGeometry(2.1, 0.28, 2.3, 8, 1, 12); const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), x = p.getX(i); p.setY(i, p.getY(i) - 0.07 * z * z - 0.12 * x * x); } sg.computeVertexNormals();
      add(body, sg, glossy({ map: salmonTex(), roughness: 0.3, clearcoat: 0.9 }), [0, 1.12, 0.95]);
      add(body, rbox(2.06, 0.75, 0.4, 0.06), M({ color: '#1e2a1c', roughness: 0.75 }), [0, 0.74, 0.25]);
      add(body, SPH(16, 12), M({ color: '#7ac83a', roughness: 0.8 }), [0, 1.04, 2.08], [0.32, 0.14, 0.22]);
      // gari ginger wing + chopsticks
      const gari = MP({ color: '#ffb0b8', roughness: 0.3, transparent: true, opacity: 0.85 });
      for (let i = 0; i < 3; i++) add(body, SPH(20, 6), gari, [-0.6 + i * 0.6, 1.55 + (i % 2) * 0.05, -1.55], [0.45, 0.05, 0.35], [0.1, 0, (i - 1) * 0.2]);
      const wood = M({ color: '#d8b070', roughness: 0.6 });
      for (const s of [-1, 1]) add(body, CYL(8), wood, [s * 0.7, 1.15, -1.5], [0.05, 0.9, 0.05], [0, 0, s * 0.25]);
    } else if (k === 'taiyaki') {
      const fish = M({ map: scaleTex('#d8963a', '#9a5a18'), roughness: 0.55 });
      add(body, SPH(40, 28), fish, [0, 0.72, 0.25], [1.05, 0.5, 2.05]);
      const fin = new T.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(-0.6, 0.9, -1.1, 1.0); fin.quadraticCurveTo(-0.8, 0.5, -1.1, 0); fin.quadraticCurveTo(-0.8, -0.5, -1.1, -1.0); fin.quadraticCurveTo(-0.6, -0.9, 0, 0);
      const fg = new T.ExtrudeGeometry(fin, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }); fg.translate(0, 0, -0.06); fg.rotateY(Math.PI / 2);
      add(body, fg, fish, [0, 0.9, -1.55], [1, 0.8, 1]);
      const dfin = new T.Shape(); dfin.moveTo(-0.7, 0); dfin.quadraticCurveTo(-0.3, 0.55, 0.5, 0.15); dfin.lineTo(0.5, 0); const dg = new T.ExtrudeGeometry(dfin, { depth: 0.08, bevelEnabled: false }); dg.translate(0, 0, -0.04); dg.rotateY(-Math.PI / 2);
      add(body, dg, fish, [0, 1.12, 0.95]);
      for (const s of [-1, 1]) { add(body, SPH(16, 12), M({ color: '#fff8ea', roughness: 0.4 }), [s * 0.62, 0.92, 1.55], [0.18, 0.2, 0.15]); add(body, SPH(12, 8), M({ color: '#2a1408', roughness: 0.2 }), [s * 0.7, 0.93, 1.6], [0.1, 0.12, 0.08]); }
      add(body, TOR(Math.PI, 0.3), M({ color: '#7a3a10', roughness: 0.6 }), [0, 0.6, 2.26], [0.18, 0.1, 0.1], [0, 0, Math.PI]);
      // red bean peeking out of a bite
      add(body, SPH(16, 10), M({ color: '#5a1a1a', roughness: 0.5 }), [0.92, 0.82, -0.6], [0.22, 0.18, 0.3]);
    } else if (k === 'ramen') {
      const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new T.Vector2(0.55 + Math.sin(t * Math.PI / 2) * 0.8, t * 0.95)); }
      const lg = new T.LatheGeometry(pts, 48); lg.scale(1, 1, 1.45);
      const bowlTex = ctex(512, 128, (g, w, h) => { g.fillStyle = '#c81e2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff4e8'; g.fillRect(0, h * 0.62, w, h * 0.06); g.fillRect(0, h * 0.1, w, h * 0.05); g.strokeStyle = '#fff4e8'; g.lineWidth = 5; for (let x = 0; x < w; x += 40) { g.beginPath(); g.moveTo(x, h * 0.3); g.lineTo(x + 30, h * 0.3); g.lineTo(x + 30, h * 0.52); g.lineTo(x + 10, h * 0.52); g.lineTo(x + 10, h * 0.4); g.lineTo(x + 20, h * 0.4); g.stroke(); } });
      add(body, lg, glossy({ map: bowlTex, roughness: 0.2, clearcoat: 1, side: T.DoubleSide }), [0, 0.3, 0.15]);
      const broth = ctex(256, 256, (g, w, h) => { g.fillStyle = '#d8a860'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const r = 3 + Math.random() * 10; g.fillStyle = 'rgba(255,220,140,0.6)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, TAU); g.fill(); } });
      add(body, DISC(), glossy({ map: broth, roughness: 0.1, clearcoat: 1 }), [0, 1.12, 0.15], [1.28, 1.86, 1], [-Math.PI / 2, 0, 0]);
      const nood = M({ color: '#f6e0a0', roughness: 0.5 });
      for (let i = 0; i < 9; i++) { const x0 = -0.8 + i * 0.2, pts2 = []; for (let j = 0; j < 8; j++) pts2.push([x0 + Math.sin(j * 1.3 + i) * 0.08, 1.14 + Math.abs(Math.sin(j * 0.9 + i)) * 0.06, 0.55 + j * 0.2]); body.add(new T.Mesh(tube(pts2, 0.035, 40, 6), nood)); }
      add(body, CYL(32), M({ map: decalTex('ramen'), roughness: 0.4 }), [0.55, 1.2, 1.6], [0.32, 0.08, 0.32], [0.35, 0, 0.2]);
      add(body, CYL(32), M({ color: '#c88a6a', roughness: 0.6 }), [-0.55, 1.2, 1.55], [0.4, 0.1, 0.4], [0.3, 0, -0.2]);
      add(body, CYL(32), M({ color: '#f0d0b8', roughness: 0.6 }), [-0.55, 1.26, 1.56], [0.28, 0.05, 0.28], [0.3, 0, -0.2]);
      add(body, SPH(20, 14, 0), M({ color: '#ffffff', roughness: 0.35 }), [0, 1.2, 1.95], [0.3, 0.15, 0.22]); add(body, SPH(16, 12), M({ color: '#ff9a20', roughness: 0.3 }), [0, 1.3, 1.95], [0.15, 0.07, 0.12]);
      const nori = M({ color: '#1a2a1a', roughness: 0.6 });
      for (const s of [-1, 1]) add(body, BOX(), nori, [s * 0.45, 1.6, -1.35], [0.8, 0.9, 0.04], [-0.25, 0, s * 0.12]);
      for (let i = 0; i < 12; i++) add(body, CYL(8), M({ color: '#6ac83a', roughness: 0.6 }), [(Math.random() - 0.5) * 1.4, 1.15, 0.6 + Math.random() * 1.2], [0.05, 0.03, 0.05]);
      const chop = M({ color: '#2a1a14', roughness: 0.4 }); for (const s of [-1, 1]) add(body, CYL(8), chop, [s * 0.05 + 1.0, 1.28, 0.2], [0.04, 2.6, 0.04], [Math.PI / 2, 0.1 * s, 0]);
      out.steam.push([0, 1.3, 0.9]);
    } else if (k === 'watermelon') {
      const rind = ctex(512, 256, (g, w, h) => { g.fillStyle = '#3a9a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e5a1e'; for (let i = 0; i < 16; i++) { const x0 = i * w / 16; g.beginPath(); g.moveTo(x0, 0); for (let y = 0; y <= h; y += 8) g.lineTo(x0 + Math.sin(y * 0.08 + i) * 6, y); for (let y = h; y >= 0; y -= 8) g.lineTo(x0 + 14 + Math.sin(y * 0.08 + i + 1) * 6, y); g.fill(); } });
      const hg = new T.SphereGeometry(1, 48, 20, 0, TAU, Math.PI / 2, Math.PI / 2);
      add(body, hg, glossy({ map: rind, roughness: 0.3, clearcoat: 0.8, side: T.DoubleSide }), [0, 1.0, 0.2], [1.12, 0.82, 1.9]);
      const flesh = ctex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#ff3a4a'); gr.addColorStop(0.86, '#ff5060'); gr.addColorStop(0.9, '#f8f8e0'); gr.addColorStop(0.95, '#cfe8a0'); gr.addColorStop(1, '#2a7a2a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, r = 30 + Math.random() * 70; g.fillStyle = '#1a0a0a'; g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 4, 8, a, 0, TAU); g.fill(); } });
      const fm = M({ map: flesh, roughness: 0.55 });
      // flesh deck with a cockpit hole: ring
      const rg = new T.RingGeometry(0.55, 1, 48, 1); const uvs = rg.attributes.uv, pp = rg.attributes.position; for (let i = 0; i < pp.count; i++) uvs.setXY(i, pp.getX(i) * 0.5 + 0.5, pp.getY(i) * 0.5 + 0.5);
      add(body, rg, fm, [0, 1.0, 0.2], [1.12, 1.9, 1], [-Math.PI / 2, 0, 0]);
      add(body, CYL(24), M({ color: '#d02838', roughness: 0.7 }), [0, 0.6, -0.4], [0.6, 0.6, 0.9]);
      // slice wing
      const sl = new T.Shape(); sl.moveTo(0, 0); sl.absarc(0, 0, 1, Math.PI * 0.15, Math.PI * 0.85, false); sl.lineTo(0, 0);
      const sg = new T.ExtrudeGeometry(sl, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }); sg.translate(0, -1, -0.07);
      const sm = M({ map: flesh, roughness: 0.5 }); const uv2 = sg.attributes.uv, p2 = sg.attributes.position; for (let i = 0; i < p2.count; i++) uv2.setXY(i, p2.getX(i) * 0.5 + 0.5, (p2.getY(i) + 1) * 0.5 + 0.5);
      add(body, sg, sm, [0, 2.05, -1.55], [0.85, 0.8, 1], [0, 0, Math.PI]);
    } else if (k === 'dumpling') {
      const bam = ctex(512, 128, (g, w, h) => { g.fillStyle = '#c8a060'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 6) { g.fillStyle = x % 12 ? '#b89050' : '#d8b070'; g.fillRect(x, 0, 4, h); } g.fillStyle = '#8a6a30'; g.fillRect(0, h * 0.1, w, 8); g.fillRect(0, h * 0.82, w, 8); });
      const bm = M({ map: bam, roughness: 0.75 });
      const cg = new T.CylinderGeometry(1, 1, 0.75, 48, 1, true); cg.scale(1.05, 1, 1.75);
      add(body, cg, M({ map: bam, roughness: 0.75, side: T.DoubleSide }), [0, 0.68, 0.1]);
      add(body, TOR(TAU, 0.06), bm, [0, 1.05, 0.1], [1.05, 1.75, 1.0], [Math.PI / 2, 0, 0]);
      add(body, TOR(TAU, 0.06), bm, [0, 0.33, 0.1], [1.05, 1.75, 1.0], [Math.PI / 2, 0, 0]);
      add(body, CYL(32), bm, [0, 0.4, 0.1], [1.0, 0.08, 1.7]);
      // cabbage leaf + giant xiaolongbao
      add(body, SPH(24, 8, 0), M({ color: '#9ad86a', roughness: 0.6, side: T.DoubleSide }), [0, 0.98, 1.2], [0.85, 0.12, 0.7]);
      const dg = new T.SphereGeometry(1, 48, 32); const pa = dg.attributes.position;
      for (let i = 0; i < pa.count; i++) { let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const a = Math.atan2(z, x); const top = Math.max(0, y); const pleat = 1 + 0.07 * Math.sin(a * 14) * top; const pinch = 1 - 0.75 * Math.pow(Math.max(0, y), 3); x *= pleat * pinch; z *= pleat * pinch; y = y > 0 ? y * 1.05 : y * 0.55; pa.setXYZ(i, x, y, z); } dg.computeVertexNormals();
      add(body, dg, MP({ color: '#fbf4ea', roughness: 0.45, clearcoat: 0.3 }), [0, 1.35, 1.2], [0.72, 0.62, 0.72]);
      add(body, SPH(12, 8), MP({ color: '#fbf4ea', roughness: 0.45 }), [0, 2.0, 1.2], [0.12, 0.08, 0.12]);
      // lid spoiler
      add(body, CYL(32), bm, [0, 1.6, -1.45], [0.9, 0.08, 0.5], [-0.5, 0, 0]);
      out.steam.push([0, 2.1, 1.2]);
    } else if (k === 'boba') {
      const cup = MP({ color: '#e8f4ff', roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.16, envMap, envMapIntensity: 1.4, depthWrite: false, side: T.DoubleSide });
      const tea = MP({ color: '#a8682a', roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false });
      const tm = add(body, rbox(1.5, 0.5, 3.1, 0.24), tea, [0, 0.72, 0.1]); tm.renderOrder = 1; tm.castShadow = false;
      const cg = rbox(1.72, 1.0, 3.5, 0.4); const cm = add(body, cg, cup, [0, 0.85, 0.1]); cm.castShadow = false; cm.renderOrder = 2; out.transparent.push(cm);
      const pearl = MP({ color: '#1a0c06', roughness: 0.12, clearcoat: 1, envMap });
      for (let i = 0; i < 46; i++) add(body, SPH(12, 8), pearl, [(Math.random() - 0.5) * 1.3, 0.55 + Math.random() * 0.22, -1.3 + Math.random() * 2.8], 0.14);
      const film = ctex(256, 256, (g, w, h) => { g.fillStyle = '#fff6fa'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff7ab0'; for (let y = 0; y < h; y += 40) for (let x = (y / 40 % 2) * 20; x < w; x += 40) { g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); } g.fillStyle = '#8a4ad8'; g.beginPath(); g.arc(128, 128, 62, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '900 40px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BOBA', 128, 132); });
      add(body, rbox(1.62, 0.04, 1.5, 0.02), MP({ map: film, roughness: 0.25, clearcoat: 1 }), [0, 1.36, 1.15]);
      add(body, CYL(20), MP({ color: '#ff5aa0', roughness: 0.2, clearcoat: 1, envMap }), [0.5, 2.0, 0.55], [0.16, 2.4, 0.16], [-0.6, 0, -0.15]);
      add(body, TOR(TAU, 0.15), MP({ color: '#ff5aa0', roughness: 0.2 }), [0.68, 3.0, -0.12], 0.16, [0.9, 0, 0]);
    } else if (k === 'mochi') {
      const powder = ctex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fffafc'); gr.addColorStop(1, '#ffd0de'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
      add(body, SPH(40, 28), M({ map: powder, roughness: 0.95 }), [0, 0.7, 0.2], [1.08, 0.52, 1.95]);
      const berry = new T.LatheGeometry([0, 0.15, 0.32, 0.45, 0.5, 0.45, 0.3, 0].map((r, i) => new T.Vector2(r, i / 7 * 1.1)), 32);
      const seeds = ctex(256, 128, (g, w, h) => { g.fillStyle = '#e8202a'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 12) for (let x = (y / 12 % 2) * 8; x < w; x += 16) { g.fillStyle = '#ffd860'; g.beginPath(); g.ellipse(x, y, 2, 3, 0, 0, TAU); g.fill(); } });
      add(body, berry, MP({ map: seeds, roughness: 0.25, clearcoat: 1, envMap }), [0, 0.78, 1.65], [0.95, 0.85, 0.95], [-Math.PI / 2 - 0.3, 0, 0]);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; add(body, CONE(4), M({ color: '#3a9a3a', roughness: 0.6 }), [Math.cos(a) * 0.25, 0.95 + Math.sin(a) * 0.25, 1.15], [0.1, 0.4, 0.04], [Math.PI / 2, 0, a - Math.PI / 2]); }
      const leaf = new T.Shape(); leaf.moveTo(0, -1); leaf.quadraticCurveTo(0.6, 0, 0, 1); leaf.quadraticCurveTo(-0.6, 0, 0, -1);
      const lg = new T.ExtrudeGeometry(leaf, { depth: 0.03, bevelEnabled: false }); lg.rotateX(Math.PI / 2);
      add(body, lg, M({ color: '#6aa83a', roughness: 0.5, side: T.DoubleSide }), [0, 1.5, -1.45], [1.5, 1, 0.55], [0.25, Math.PI / 2, 0]);
      const dango = ['#ff9ab8', '#ffffff', '#8ad86a'];
      for (const s of [-1, 1]) { add(body, CYL(6), M({ color: '#d8b070' }), [s * 1.02, 0.55, 0.15], [0.03, 2.2, 0.03], [Math.PI / 2, 0, 0]); dango.forEach((c, i) => add(body, SPH(16, 12), M({ color: c, roughness: 0.8 }), [s * 1.02, 0.55, 0.85 - i * 0.48], 0.24)); }
    } else if (k === 'holly') {
      const red = glossy({ color: '#d80e24', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 });
      add(body, SPH(48, 32), red, [0, 0.82, 0.25], [1.08, 0.62, 2.0]);
      add(body, SPH(20, 14), M({ color: '#ffffff', roughness: 0.3, transparent: false }), [0.35, 1.25, 1.2], [0.25, 0.12, 0.35]);
      const leafM = glossy({ color: '#1a6a2a', roughness: 0.25, clearcoat: 1 });
      for (const s2 of [-1, 1]) { add(body, hollyLeaf(), leafM, [s2 * 1.25, 0.6, 1.4], [0.55, 0.75, 1], [Math.PI / 2, 0, s2 * 1.2]); add(body, hollyLeaf(), leafM, [s2 * 0.9, 1.55, -1.45], [0.6, 0.85, 1], [0.2, 0, s2 * 1.1]); add(body, SPH(20, 14), red, [s2 * 1.12, 0.62, -0.3], 0.34); }
      add(body, SPH(20, 14), red, [0, 1.55, -1.6], 0.3);
      add(body, CYL(8), M({ color: '#5a3a1a' }), [0, 1.9, -1.55], [0.05, 0.6, 0.05]);
      const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rr = i % 2 ? 0.16 : 0.38; i ? star.lineTo(Math.cos(a) * rr, -Math.sin(a) * rr) : star.moveTo(Math.cos(a) * rr, -Math.sin(a) * rr); }
      const sg = new T.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }); sg.translate(0, 0, -0.04);
      add(body, sg, M({ color: '#ffd23f', roughness: 0.2, metalness: 1, envMap }), [0, 2.35, -1.55]);
      const sash = ctex(512, 64, (g, w, h) => { g.fillStyle = '#fff4e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#d80e24'; g.font = '900 40px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOLLY WU ★ No.1', w / 2, h / 2 + 2); });
      for (const s2 of [-1, 1]) { const p2 = add(body, new T.PlaneGeometry(2.4, 0.3), M({ map: sash, roughness: 0.5, side: T.DoubleSide }), [s2 * 1.09, 0.85, 0.25], 1, [0, s2 * Math.PI / 2, 0]); p2.castShadow = false; }
    } else if (k === 'takoyaki') {
      const boat = new T.Shape(); boat.moveTo(-0.95, -1.9); boat.lineTo(0.95, -1.9); boat.lineTo(1.05, 1.2); boat.quadraticCurveTo(0, 2.6, -1.05, 1.2); boat.lineTo(-0.95, -1.9);
      const hole = new T.Path(); hole.moveTo(-0.82, -1.78); hole.lineTo(-0.92, 1.15); hole.quadraticCurveTo(0, 2.4, 0.92, 1.15); hole.lineTo(0.82, -1.78); hole.lineTo(-0.82, -1.78); boat.holes.push(hole);
      const bgw = new T.ExtrudeGeometry(boat, { depth: 0.6, bevelEnabled: false }); bgw.rotateX(-Math.PI / 2); bgw.translate(0, 0.38, 0);
      const wood = ctex(256, 256, (g, w, h) => { g.fillStyle = '#e8d0a0'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(160,120,70,${Math.random() * 0.25})`; g.fillRect(0, y, w, 2); } }, { repeat: true });
      add(body, bgw, M({ map: wood, roughness: 0.8 }), [0, 0, 0.1]);
      add(body, rbox(1.85, 0.1, 3.5, 0.04), M({ map: wood, roughness: 0.8 }), [0, 0.42, 0.2]);
      const ball = M({ color: '#b8702a', roughness: 0.7 }), sauce = MP({ color: '#4a1e0a', roughness: 0.15, clearcoat: 1, envMap }), mayo = M({ color: '#fff8e0', roughness: 0.4 });
      for (const [x, z] of [[-0.45, 1.55], [0.45, 1.55], [-0.45, 0.75], [0.45, 0.75]]) {
        add(body, SPH(24, 18), ball, [x, 0.85, z], 0.42); add(body, HEMI(), sauce, [x, 0.92, z], [0.4, 0.34, 0.4]);
        body.add(new T.Mesh(tube([[x - 0.3, 1.2, z - 0.1], [x - 0.15, 1.27, z + 0.15], [x, 1.27, z - 0.12], [x + 0.15, 1.27, z + 0.15], [x + 0.3, 1.2, z - 0.1]], 0.035, 30, 6), mayo));
        for (let j = 0; j < 4; j++) add(body, BOX(), M({ color: '#e0a88a', roughness: 0.7, side: T.DoubleSide }), [x + (Math.random() - 0.5) * 0.4, 1.3, z + (Math.random() - 0.5) * 0.4], [0.18, 0.01, 0.12], [Math.random(), Math.random() * 3, Math.random()]);
        for (let j = 0; j < 6; j++) add(body, BOX(), M({ color: '#3a8a2a' }), [x + (Math.random() - 0.5) * 0.5, 1.26, z + (Math.random() - 0.5) * 0.5], 0.04);
      }
      add(body, CYL(8), M({ color: '#d8b070' }), [0.6, 1.6, -1.4], [0.04, 2.2, 0.04]);
      const flag = ctex(128, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8202a'; g.font = '900 40px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('たこ', w / 2, h / 2 + 2); });
      const fl = add(body, new T.PlaneGeometry(0.9, 0.45), M({ map: flag, side: T.DoubleSide }), [0.15, 2.45, -1.4], 1, [0, Math.PI / 2, 0]); out.flag = fl;
    }
    return out;
  }

  // merge static meshes by surface type, baking each part's colour into vertex colours
  function mergeColored(group, into, skip) {
    if (!T.BufferGeometryUtils) return;
    group.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(group.matrixWorld).invert();
    const buckets = new Map(), victims = [];
    group.traverse(o => {
      if (skip) { let p = o; while (p && p !== group) { if (skip.has(p)) return; p = p.parent; } }
      if (!o.isMesh || o.material.transparent || Array.isArray(o.material)) return;
      const m = o.material, std = m.isMeshStandardMaterial;
      const qr = Math.round(m.roughness * 4) / 4, qm = Math.round(m.metalness * 2) / 2, qc = m.clearcoat ? 1 : 0;
      const key = std ? [m.map ? m.map.uuid : (qc ? 'P' : 'S'), qr, qm, qc, m.side, m.envMapIntensity, m.emissive ? m.emissive.getHexString() : ''].join('|') : 'u' + m.uuid;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (std) { const c = m.color.clone().convertSRGBToLinear(), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); }
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!buckets.has(key)) buckets.set(key, { mat: m, gs: [] });
      buckets.get(key).gs.push(g); victims.push(o);
    });
    victims.forEach(o => o.parent.remove(o));
    for (const { mat, gs } of buckets.values()) {
      const mg = T.BufferGeometryUtils.mergeBufferGeometries(gs); gs.forEach(g => g.dispose());
      let mm = mat; if (mat.isMeshStandardMaterial) { mm = mat.clone(); mm.color.setRGB(1, 1, 1); mm.vertexColors = true; mm.userData.linDone = true; mm.roughness = Math.max(0.05, Math.round(mat.roughness * 4) / 4); mm.metalness = Math.round(mat.metalness * 2) / 2; }
      const mesh = new T.Mesh(mg, mm); mesh.castShadow = true; into.add(mesh);
    }
  }

  // ---------- polish helpers ----------
  W.rim = { value: new T.Color(0.3, 0.28, 0.26) };
  function addRim(m) {
    if (!m || !m.isMeshStandardMaterial || m.userData.rim) return; m.userData.rim = 1;
    m.onBeforeCompile = sh => { sh.uniforms.rimC = W.rim; sh.fragmentShader = 'uniform vec3 rimC;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', `
      #ifndef FLAT_SHADED
      { float fr = 1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0); gl_FragColor.rgb += rimC * pow(fr, 2.4) * (0.6 + 0.4 * diffuseColor.rgb); }
      #endif
      #include <tonemapping_fragment>`); };
    m.customProgramCacheKey = () => 'rim';
  }
  W.addRim = addRim;
  let _contact = null;
  function contactMat() { if (_contact) return _contact; const t = ctex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }); _contact = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }); _contact.userData.keep = true; t.userData = { keep: true }; return _contact; }

  // ---------- full kart ----------
  const mergeKeep = new Set();
  W.makeKart = function (rc, num, envMap, kartId) {
    matCache = new Map(); kartId = kartId || rc.kart; const KD = (window.KARTS || []).find(x => x.id === kartId) || { size: 1 };
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const bodyOut = buildBody(rc, body, envMap, kartId);
    const D = buildDriver(rc, num, envMap); body.add(D.drv);
    // steering wheel
    const swm = M({ color: '#1a1a1e', roughness: 0.5 });
    const sw = add(D.steer, TOR(TAU, 0.18), swm, [0, 0, 0], 0.28); sw.rotation.x = -0.25;
    add(D.steer, BOX(), M({ color: rc.color, roughness: 0.4 }), [0, 0, 0], [0.12, 0.08, 0.06]);
    // wheels with themed hub caps
    const rubber = M({ color: '#151518', roughness: 0.85, map: ctex(64, 256, (g, w, h) => { g.fillStyle = '#18181c'; g.fillRect(0, 0, w, h); g.fillStyle = '#0c0c0e'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 7); }, { repeat: true }) });
    const capM = MP({ map: decalTex(kartId), roughness: 0.3, clearcoat: 0.8, envMap });
    const tireF = geo('tireF', () => { const g = new T.CylinderGeometry(0.42, 0.42, 0.36, 28, 1, true); g.rotateZ(Math.PI / 2); return g; });
    const tireR = geo('tireR', () => { const g = new T.CylinderGeometry(0.5, 0.5, 0.52, 28, 1, true); g.rotateZ(Math.PI / 2); return g; });
    const torF = geo('torF', () => { const g = new T.TorusGeometry(0.39, 0.06, 8, 28); g.rotateY(Math.PI / 2); return g; });
    const wheels = [], fronts = [];
    for (const [x, z, f] of [[1.05, 1.35, 1], [-1.05, 1.35, 1], [1.08, -1.15, 0], [-1.08, -1.15, 0]]) {
      const piv = new T.Group(); piv.position.set(x, f ? 0.42 : 0.5, z); root.add(piv);
      const w = new T.Group(); piv.add(w);
      const t = new T.Mesh(f ? tireF : tireR, rubber); t.castShadow = true; w.add(t);
      const rr = f ? 0.42 : 0.5, hw = f ? 0.18 : 0.26;
      for (const s of [-1, 1]) { const c = new T.Mesh(DISC(), capM); c.scale.setScalar(rr * 0.98); c.position.x = s * hw; c.rotation.y = s * Math.PI / 2; w.add(c); const to = new T.Mesh(torF, rubber); to.position.x = s * hw; to.scale.setScalar(rr / 0.42); w.add(to); }
      W._merge(w, w, null); w.children.forEach(c => { c.castShadow = c.material === rubber; });
      wheels.push(w); if (f) fronts.push(piv);
    }
    // flames, shield, daruma, glow (kept from v1 behaviour)
    const fg = geo('flame', () => { const g = new T.ConeGeometry(0.22, 1.4, 12); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.7); return g; });
    const flameMat = new T.MeshBasicMaterial({ color: new T.Color('#ff8a2a').multiplyScalar(3), transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
    const flames = [new T.Mesh(fg, flameMat), new T.Mesh(fg, flameMat)];
    flames[0].position.set(0.38, 0.62, -2.2); flames[1].position.set(-0.38, 0.62, -2.2); flames.forEach(f => { f.visible = false; body.add(f); });
    const shield = new T.Mesh(SPH(), new T.MeshBasicMaterial({ color: new T.Color('#ff5a3a').multiplyScalar(1.5), transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false }));
    shield.scale.setScalar(2.7); shield.position.y = 1.2; shield.visible = false; root.add(shield);
    const dar = new T.Group(); const dRed = MP({ color: '#d8202a', roughness: 0.3, clearcoat: 1 });
    add(dar, SPH(), dRed, [0, 0, 0], [0.55, 0.62, 0.55]); add(dar, SPH(), M({ color: '#fff4e8' }), [0, 0.1, 0.42], [0.34, 0.3, 0.2]);
    for (const s of [-1, 1]) add(dar, SPH(10, 8), M({ color: '#111' }), [s * 0.12, 0.16, 0.6], [0.07, 0.07, 0.03]);
    dar.visible = false; root.add(dar);
    const glow = new T.Mesh(SPH(), new T.MeshBasicMaterial({ color: new T.Color('#ffd23f').multiplyScalar(2), transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false }));
    glow.scale.set(2.3, 1.7, 3.1); glow.position.y = 1.0; glow.visible = false; root.add(glow);

    // headlights + number plates
    const hl = new T.MeshBasicMaterial({ color: new T.Color('#fff4d8').multiplyScalar(2.4) });
    for (const s of [-1, 1]) { add(body, SPH(12, 8), hl, [s * 0.72, 0.42, 2.16], [0.11, 0.09, 0.05]).castShadow = false; add(body, TOR(TAU, 0.3), M({ color: '#d8d8e0', roughness: 0.2, metalness: 1, envMap }), [s * 0.72, 0.42, 2.17], 0.12).castShadow = false; }
    const plate = (txt, fg, bg) => new T.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3, map: ctex(256, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = fg; g.font = '900 64px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 4); }) });
    const rear = add(body, BOX(), plate(rc.plate || (kartId === 'holly' ? 'HOLLY' : 'WU·' + String(num).padStart(2, '0')), '#1a1a1a', '#f4f0e0'), [0, 0.86, -1.93], [0.62, 0.3, 0.02]); rear.rotation.y = Math.PI;
    add(body, BOX(), plate(String(num), '#ffffff', rc.color), [0, 0.52, 2.2], [0.42, 0.24, 0.02]);
    // merge static parts to keep draw calls low; animated / face parts stay separate
    const faceSet = new Set(); D.face.eyes.forEach(e => faceSet.add(e.g)); Object.values(D.face.mouth).forEach(m => faceSet.add(m.parent)); D.face.brows.forEach(b => faceSet.add(b));
    const earAnim = new Set(); if (rc.id === 'rabbit') earAnim.add(D.earsG);
    mergeColored(D.head, D.head, new Set([...faceSet, ...earAnim]));
    [D.tail, D.steer, D.wave].forEach(gp => gp && mergeColored(gp, gp, null));
    mergeColored(body, body, new Set([D.head, D.steer, D.tail, D.scarf, D.wave, ...flames, ...(bodyOut.flag ? [bodyOut.flag] : [])].filter(Boolean)));
    root.traverse(o => { if (o.isMesh && o.castShadow !== false) o.castShadow = true; });
    [flames[0], flames[1], shield, glow].forEach(o => o.castShadow = false);
    faceSet.forEach(g => g.traverse(o => { if (o.isMesh) o.castShadow = false; }));

    // animation state
    const st = { t: Math.random() * 10, wave: 0 };
    const sp = D.scarf.geometry.attributes.position, base = D.scarf.userData.base;
    function anim(dt, s) { // s: {steer, speed, boost, drift, expr, near}
      st.t += dt;
      D.face.set(s.expr); if (s.near) D.face.update(dt);
      D.steer.rotation.z = -s.steer * 0.35;
      D.head.rotation.z = -s.steer * 0.12 + Math.sin(st.t * 7) * 0.02 * Math.min(1, s.speed / 25);
      D.head.rotation.x = -Math.min(0.15, s.speed / 400) + (s.expr === 'dizzy' ? Math.sin(st.t * 9) * 0.15 : 0);
      if (s.expr === 'win' || s.expr === 'excited') D.head.position.y = 1.42 + Math.abs(Math.sin(st.t * 8)) * 0.06; else D.head.position.y = 1.42;
      D.drv.rotation.z = s.steer * 0.08;
      if (D.tail) D.tail.rotation.y = Math.sin(st.t * (s.expr === 'win' || s.expr === 'excited' ? 16 : 6)) * 0.35;
      if (rc.id === 'rabbit') D.earsG.children.forEach((e, i) => { e.rotation.x = (e.userData.flop ? -0.6 : -0.25) - Math.min(0.7, s.speed / 70) + Math.sin(st.t * 10 + i) * 0.05; });
      if (D.wave) { D.wave.visible = s.expr === 'win' || s.speed < 2; D.wave.rotation.x = Math.sin(st.t * 6) * 0.5 - 0.2; }
      if (bodyOut.flag) bodyOut.flag.rotation.y = Math.PI / 2 + Math.sin(st.t * 8) * 0.15 * Math.min(1, s.speed / 20);
      if (s.near) { // scarf flutter
        const amp = 0.05 + Math.min(1, s.speed / 50) * 0.12;
        for (let i = 0; i < sp.count; i++) { const by = base[i * 3 + 1], bz = base[i * 3 + 2]; const f = Math.min(1, Math.abs(bz) / 1.1); sp.setX(i, base[i * 3] + Math.sin(st.t * 14 + bz * 6) * amp * f); sp.setY(i, by + Math.sin(st.t * 11 + bz * 5) * amp * 0.6 * f + Math.min(0.5, s.speed / 120) * f); }
        sp.needsUpdate = true; D.scarf.geometry.computeVertexNormals();
      }
    }
    // soft contact shadow (ambient occlusion under the kart)
    const contact = new T.Mesh(geo('contact', () => { const g = new T.PlaneGeometry(3.4, 5.4); g.rotateX(-Math.PI / 2); return g; }), contactMat()); contact.position.y = 0.07; contact.renderOrder = 1; root.add(contact);
    // rim highlights on every lit material
    root.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(addRim); });
    root.scale.setScalar(KD.size || 1);
    return { size: KD.size || 1, kartId, root, body, wheels, fronts, head: D.head, drv: D.drv, arms: [], flames, shield, daruma: dar, glow, anim, steam: bodyOut.steam, face: D.face, detail: [...faceSet], contact };
  };
})();
