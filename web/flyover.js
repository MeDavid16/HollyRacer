// Holly Wu Race Game — themed fly-over cheer banners (one style per track)
(function () {
  const T = THREE, W = World;
  const FLY = {
    sakura: { v: 'biplane', c: '#ff8ab0', text: 'がんばれ HOLLY WU!', bg: '#ffe0ec', fg: '#d8306a' },
    shibuya: { v: 'drones', c: '#3fe0ff', text: 'ホリー 最強!', bg: '#120a20', fg: '#ff3fa4' },
    fuji: { v: 'seaplane', c: '#e83a3a', text: 'HOLLY WU いけー!', bg: '#ffffff', fg: '#d8182a' },
    kyoto: { v: 'kite', kite: 'crane', c: '#ffffff', text: 'ホリー 頑張って!', bg: '#fff4e0', fg: '#8a2a1a' },
    osaka: { v: 'balloon', c: '#c8702a', c2: '#4a1e0a', text: 'ホリー めっちゃ速い!', bg: '#fff8e0', fg: '#c8302a' },
    shilin: { v: 'lanterns', c: '#ff9a40', text: '荷莉 加油!', bg: '#d8182a', fg: '#ffd23f' },
    taipei: { v: 'heli', c: '#2a6ad8', text: 'HOLLY WU 加油!', bg: '#ffffff', fg: '#1f4ac8' },
    jiufen: { v: 'lanterns', c: '#ff5a2a', text: '荷莉 必勝!', bg: '#8a1010', fg: '#ffe0a0' },
    sunmoon: { v: 'balloon', c: '#3ab0e8', c2: '#ffffff', text: '荷莉 第一名!', bg: '#ffffff', fg: '#1a6ab0' },
    taroko: { v: 'heli', c: '#e8202a', text: 'GO HOLLY GO!', bg: '#ffffff', fg: '#d8182a' },
    seoul: { v: 'drones', c: '#7a6aff', text: '홀리 화이팅!', bg: '#0a0a20', fg: '#3fe0ff' },
    gyeongbok: { v: 'kite', kite: 'yeon', c: '#ffffff', text: '홀리 최고!', bg: '#fff8ee', fg: '#1a3aa8' },
    busan: { v: 'seaplane', c: '#2a6ad8', text: '홀리 화이팅! 부산', bg: '#ffffff', fg: '#2a4ad8' },
    jeju: { v: 'balloon', c: '#ff8a1a', c2: '#2a8a2a', text: '홀리 1등!', bg: '#fff4e0', fg: '#e86a0a' },
    seorak: { v: 'heli', c: '#d8202a', text: '홀리 파이팅!', bg: '#ffffff', fg: '#c8102a' },
    marina: { v: 'jets', c: '#e8e8f0', text: 'GO HOLLY LAH!', bg: '#ef3340', fg: '#ffffff' },
    gardens: { v: 'balloon', c: '#b04ad8', c2: '#ff7ab0', text: 'HOLLY WU SHIOK!', bg: '#ffffff', fg: '#8a2ab8' },
    chinatown: { v: 'dragonKite', c: '#d8182a', text: '荷莉 加油!', bg: '#ffd23f', fg: '#c8102a' },
    sentosa: { v: 'seaplane', c: '#ffd23f', text: 'HOLLY CAN ONE!', bg: '#ffffff', fg: '#ef3340' },
    jewel: { v: 'drones', c: '#3affc0', text: 'HOLLY WU #1', bg: '#061a1a', fg: '#7affd8' },
    manila: { v: 'biplane', c: '#0038a8', text: 'LABAN HOLLY!', bg: '#fcd116', fg: '#0038a8' },
    intramuros: { v: 'balloon', c: '#ffd23f', c2: '#ce1126', text: 'MABUHAY HOLLY!', bg: '#ce1126', fg: '#fcd116', star: true },
    banaue: { v: 'kite', kite: 'eagle', c: '#7a4a2a', text: 'KAYA MO HOLLY!', bg: '#ffffff', fg: '#0038a8' },
    mayon: { v: 'heli', c: '#fcd116', text: 'GALING MO, HOLLY!', bg: '#ffffff', fg: '#ce1126' },
    chocolate: { v: 'balloon', c: '#0038a8', c2: '#fcd116', text: 'HOLLY WU PANALO!', bg: '#ffffff', fg: '#ce1126' },
  };
  W.FLY = FLY;
  const S = o => new T.MeshStandardMaterial(Object.assign({ roughness: 0.5 }, o));
  const add = (p, g, m, pos, sc, rot) => { const o = new T.Mesh(g, m); o.position.set(...pos); if (sc) (typeof sc === 'number' ? o.scale.setScalar(sc) : o.scale.set(...sc)); if (rot) o.rotation.set(...rot); o.castShadow = true; p.add(o); return o; };
  const box = new T.BoxGeometry(1, 1, 1), sph = new T.SphereGeometry(1, 24, 16), cyl = new T.CylinderGeometry(1, 1, 1, 16), cone = new T.ConeGeometry(1, 1, 16);
  [box, sph, cyl, cone].forEach(g => g.userData.keep = true);

  function bannerTex(cfg, night) {
    return W.ctex(1024, 176, (g, w, h) => {
      g.fillStyle = cfg.bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = cfg.fg; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = cfg.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = 112; g.font = `900 ${fs}px "Dela Gothic One","Hiragino Sans","Malgun Gothic","Noto Sans CJK JP",sans-serif`;
      while (g.measureText(cfg.text).width > w - 150 && fs > 40) { fs -= 6; g.font = `900 ${fs}px "Dela Gothic One","Hiragino Sans","Malgun Gothic","Noto Sans CJK JP",sans-serif`; }
      g.fillText(cfg.text, w / 2, h / 2 + 6);
      g.font = '900 64px sans-serif'; g.fillText('♥', 56, h / 2 + 4); g.fillText('♥', w - 56, h / 2 + 4);
      for (let x = 20; x < w; x += 30) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x, 0, 2, h); }
    });
  }

  W.makeFlyover = function (track, env, night) {
    const cfg = FLY[track.id] || { v: 'biplane', c: '#e83a3a', text: 'GO HOLLY WU!', bg: '#ffffff', fg: '#d8182a' };
    const root = new T.Group(); root.visible = false;
    const craft = new T.Group(); root.add(craft);
    const col = S({ color: cfg.c, metalness: 0.3, roughness: 0.35, envMap: env }), white = S({ color: '#f4f4f4', envMap: env }), dark = S({ color: '#2a2a30' }), glass = S({ color: '#2a3a4a', roughness: 0.1, metalness: 0.6, envMap: env });
    const spin = []; let towed = true, speed = 46, alt = 46, hangY = 0;
    const v = cfg.v;
    if (v === 'biplane' || v === 'seaplane') {
      add(craft, cyl, col, [0, 0, 0], [0.9, 7, 0.9], [Math.PI / 2, 0, 0]); add(craft, cone, col, [0, 0, -4.6], [0.9, 2.2, 0.9], [-Math.PI / 2, 0, 0]);
      add(craft, sph, glass, [0, 0.75, 0.8], [0.6, 0.45, 0.9]);
      for (const y of [-0.5, 1.3]) add(craft, box, y > 0 ? white : col, [0, y, 1.2], [11, 0.18, 1.8]);
      for (const x of [-4, -1.5, 1.5, 4]) add(craft, box, dark, [x, 0.4, 1.2], [0.12, 1.8, 0.12]);
      add(craft, box, col, [0, 0.2, -4.8], [3.6, 0.12, 1.0]); add(craft, box, col, [0, 1.0, -5.0], [0.12, 1.6, 1.0]);
      const prop = new T.Group(); prop.position.set(0, 0, 3.7); craft.add(prop); add(prop, box, dark, [0, 0, 0], [0.25, 3.2, 0.08]); add(prop, sph, col, [0, 0, 0.1], 0.3); spin.push([prop, 'z', 40]);
      if (v === 'seaplane') for (const x of [-1.6, 1.6]) { add(craft, sph, white, [x, -2.2, 0.6], [0.45, 0.4, 2.8]); add(craft, box, dark, [x, -1.3, 0.8], [0.1, 1.6, 0.1]); }
      else for (const x of [-1, 1]) { add(craft, box, dark, [x, -1.1, 1.4], [0.1, 1.2, 0.1]); add(craft, cyl, dark, [x, -1.7, 1.4], [0.45, 0.25, 0.45], [0, 0, Math.PI / 2]); }
    } else if (v === 'heli') {
      add(craft, sph, col, [0, 0, 0], [1.8, 1.7, 3.0]); add(craft, sph, glass, [0, 0.3, 1.9], [1.3, 1.1, 1.3]);
      add(craft, cyl, col, [0, 0.4, -4.5], [0.35, 6, 0.35], [Math.PI / 2, 0, 0]); add(craft, box, col, [0, 1.2, -7.2], [0.15, 1.8, 1.0]);
      for (const x of [-1, 1]) add(craft, box, dark, [x * 1.2, -2.0, 0], [0.15, 0.15, 4.5]);
      const rot = new T.Group(); rot.position.y = 2.0; craft.add(rot); add(rot, cyl, dark, [0, -0.2, 0], [0.2, 0.6, 0.2]); for (let i = 0; i < 4; i++) add(rot, box, dark, [0, 0, 0], [12, 0.08, 0.5], [0, i * Math.PI / 4 * 2, 0]); spin.push([rot, 'y', 28]);
      const tr = new T.Group(); tr.position.set(0.3, 1.2, -7.2); craft.add(tr); add(tr, box, dark, [0, 0, 0], [0.06, 2.2, 0.25]); spin.push([tr, 'x', 40]);
      speed = 36; alt = 42;
    } else if (v === 'jets') {
      const smoke = ['#ef3340', '#ffffff', '#ef3340'];
      [[0, 0, 0], [-7, -1, -6], [7, -1, -6]].forEach(([x, y, z], i) => {
        const j = new T.Group(); j.position.set(x, y, z); craft.add(j);
        add(j, cyl, white, [0, 0, 0], [0.6, 8, 0.6], [Math.PI / 2, 0, 0]); add(j, cone, white, [0, 0, 5.2], [0.6, 2.4, 0.6], [Math.PI / 2, 0, 0]);
        add(j, sph, glass, [0, 0.5, 2.2], [0.45, 0.35, 1.2]);
        const wg = new T.Shape(); wg.moveTo(0, 2); wg.lineTo(4, -2.5); wg.lineTo(-4, -2.5); wg.closePath(); const wgeo = new T.ExtrudeGeometry(wg, { depth: 0.12, bevelEnabled: false }); wgeo.rotateX(Math.PI / 2);
        add(j, wgeo, white, [0, 0, -0.5]); add(j, box, col, [0, 1.0, -3.2], [0.1, 1.8, 1.4]);
        const trail = new T.Mesh(new T.CylinderGeometry(0.5, 2.2, 70, 10, 1, true), new T.MeshBasicMaterial({ color: new T.Color(smoke[i]).convertSRGBToLinear().multiplyScalar(1.1), transparent: true, opacity: 0.5, depthWrite: false })); trail.rotation.x = Math.PI / 2; trail.position.z = -40; trail.castShadow = false; j.add(trail);
      });
      speed = 95; alt = 60;
    } else if (v === 'balloon') {
      const tex = W.ctex(512, 256, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? cfg.c : (cfg.c2 || '#ffffff'); g.fillRect(i * w / 16, 0, w / 16 + 1, h); } g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = '900 54px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.fillText('HOLLY', w * 0.25, h * 0.55); g.fillText('HOLLY', w * 0.75, h * 0.55); if (cfg.star) { g.fillStyle = '#fcd116'; for (const cx of [w * 0.5, 0]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.57, r = i % 2 ? 14 : 34; g.lineTo(cx + Math.cos(a) * r, h * 0.3 + Math.sin(a) * r); } g.fill(); } } });
      const env2 = S({ map: tex, roughness: 0.55, envMap: env, emissive: night ? '#ffffff' : '#000000', emissiveMap: night ? tex : null, emissiveIntensity: night ? 0.35 : 0 });
      const bg = new T.SphereGeometry(1, 32, 20); const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 + y * 0.55; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } bg.computeVertexNormals();
      add(craft, bg, env2, [0, 6, 0], [7, 8.5, 7]);
      add(craft, cyl, S({ color: '#8a5a2a' }), [0, -4.5, 0], [1.3, 1.6, 1.3]);
      for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283; add(craft, cyl, dark, [Math.cos(a) * 1.4, -1.5, Math.sin(a) * 1.4], [0.05, 4.8, 0.05], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]); }
      const fl = new T.Mesh(sph, new T.MeshBasicMaterial({ color: new T.Color(3, 1.6, 0.4) })); fl.position.y = -2.8; fl.scale.setScalar(0.45); craft.add(fl); craft.userData.flame = fl;
      towed = false; speed = 16; alt = 52; hangY = -9;
    } else if (v === 'lanterns') {
      const lm = new T.MeshBasicMaterial({ color: new T.Color(cfg.c).convertSRGBToLinear().multiplyScalar(2.2) });
      for (let i = 0; i < 16; i++) { const l = add(craft, cyl, lm, [(i % 8 - 3.5) * 2.4 + (Math.random() - 0.5), 2 + Math.floor(i / 8) * 3 + Math.random(), (Math.random() - 0.5) * 3], [0.9, 1.6, 0.9]); l.castShadow = false; l.userData.ph = Math.random() * 6; }
      towed = false; speed = 14; alt = 40; hangY = -4;
    } else if (v === 'drones') {
      const dm = new T.MeshBasicMaterial({ color: new T.Color(cfg.c).convertSRGBToLinear().multiplyScalar(2.5) });
      for (let x = 0; x < 12; x++) for (let y = 0; y < 2; y++) { const d = add(craft, sph, dm, [(x - 5.5) * 2.8, y * 7.5, 0], 0.35); d.castShadow = false; }
      towed = false; speed = 22; alt = 38; hangY = 3.6;
    } else if (v === 'kite' || v === 'dragonKite') {
      if (v === 'dragonKite') {
        const dm = S({ color: cfg.c, roughness: 0.6, side: T.DoubleSide }), gm = S({ color: '#ffd23f', roughness: 0.5 });
        add(craft, box, dm, [0, 0, 2], [3, 2.2, 3]); add(craft, box, gm, [0, -0.6, 3.6], [2.6, 0.5, 1]);
        for (const x of [-1, 1]) add(craft, cone, gm, [x * 0.8, 1.6, 1.4], [0.2, 1.4, 0.2]);
        const segs = []; for (let i = 0; i < 14; i++) { const sg = add(craft, cyl, i % 2 ? gm : dm, [0, 0, -i * 1.6], [1.4 - i * 0.06, 0.5, 1.4 - i * 0.06], [0, 0, Math.PI / 2]); segs.push(sg); }
        craft.userData.segs = segs;
      } else {
        const sh = new T.Shape();
        if (cfg.kite === 'yeon') { sh.moveTo(-3.5, -4.5); sh.lineTo(3.5, -4.5); sh.lineTo(3.5, 4.5); sh.lineTo(-3.5, 4.5); sh.closePath(); const hole = new T.Path(); hole.absarc(0, 0, 1.3, 0, 6.283, true); sh.holes.push(hole); }
        else if (cfg.kite === 'eagle') { sh.moveTo(0, 2.5); sh.quadraticCurveTo(4, 2, 8, 3.5); sh.lineTo(6.5, 1); sh.lineTo(7.5, 0.5); sh.lineTo(5, -0.5); sh.lineTo(1.5, -1); sh.lineTo(1.2, -4); sh.lineTo(-1.2, -4); sh.lineTo(-1.5, -1); sh.lineTo(-5, -0.5); sh.lineTo(-7.5, 0.5); sh.lineTo(-6.5, 1); sh.lineTo(-8, 3.5); sh.quadraticCurveTo(-4, 2, 0, 2.5); }
        else { sh.moveTo(0, 4); sh.lineTo(7, 0.5); sh.lineTo(1.5, -0.5); sh.lineTo(0, -3.5); sh.lineTo(-1.5, -0.5); sh.lineTo(-7, 0.5); sh.closePath(); }
        const kt = W.ctex(256, 256, (g, w, h) => { g.fillStyle = cfg.kite === 'eagle' ? '#6a4024' : '#fbf6ea'; g.fillRect(0, 0, w, h); if (cfg.kite === 'yeon') { g.fillStyle = '#d8182a'; g.beginPath(); g.arc(128, 70, 40, 0, 6.283); g.fill(); g.fillStyle = '#1a3aa8'; g.fillRect(0, 210, 256, 46); g.fillRect(0, 0, 30, 256); g.fillRect(226, 0, 30, 256); } else if (cfg.kite === 'eagle') { g.fillStyle = '#f4f0e8'; g.fillRect(100, 0, 56, 90); g.fillStyle = '#3a2412'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 256, 90 + Math.random() * 160, 30, 4); } else { g.fillStyle = '#d8182a'; g.beginPath(); g.arc(128, 128, 30, 0, 6.283); g.fill(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(i) * 140, 128 + Math.sin(i) * 140); g.stroke(); } } });
        const kg = new T.ShapeGeometry(sh); const uv = kg.attributes.uv, pp = kg.attributes.position; for (let i = 0; i < pp.count; i++) uv.setXY(i, pp.getX(i) / 16 + 0.5, pp.getY(i) / 9 + 0.5);
        const km = new T.Mesh(kg, S({ map: kt, side: T.DoubleSide, roughness: 0.7 })); km.rotation.x = -Math.PI / 2 + 0.35; km.castShadow = true; craft.add(km); craft.userData.kite = km;
        if (cfg.kite === 'eagle') { add(craft, sph, S({ color: '#f4f0e8' }), [0, 0.4, 2.6], [0.8, 0.8, 0.8]); add(craft, cone, S({ color: '#f0c020' }), [0, 0.4, 3.5], [0.3, 0.8, 0.3], [Math.PI / 2, 0, 0]); }
      }
      towed = true; speed = 20; alt = 44;
    }
    // banner (cloth)
    const bw = 30, bh = 5.2, bg = new T.PlaneGeometry(bw, bh, 24, 1); bg.translate(towed ? -bw / 2 - 6 : 0, 0, 0);
    if (towed) bg.rotateY(-Math.PI / 2); // runs along -z behind the craft
    const base = Float32Array.from(bg.attributes.position.array);
    const bmat = new T.MeshStandardMaterial({ map: bannerTex(cfg, night), side: T.FrontSide, roughness: 0.65, emissive: '#ffffff', emissiveIntensity: night ? 0.55 : 0.08 }); bmat.emissiveMap = bmat.map;
    const banner = new T.Mesh(bg, bmat); banner.castShadow = true; banner.position.y = towed ? -2.6 : hangY; craft.add(banner);
    { const bm2 = bmat.clone(); bm2.side = T.BackSide; bm2.map = bmat.map.clone(); bm2.map.needsUpdate = true; bm2.map.wrapS = T.RepeatWrapping; bm2.map.repeat.x = -1; bm2.emissiveMap = bm2.map; const b2 = new T.Mesh(bg, bm2); b2.position.copy(banner.position); craft.add(b2); }
    if (towed) { const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute([0, 0, -2, 0, -2.6 + bh / 2, -6, 0, 0, -2, 0, -2.6 - bh / 2, -6], 3)); craft.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#222' }))); }
    craft.scale.setScalar(1.45); W.linearize(root);
    const fly = { root, cfg, active: false, t: 0, dur: 0, next: 7 + Math.random() * 4, p0: new T.Vector3(), p1: new T.Vector3(), announced: false };
    fly.update = function (t, dt, focus, fdir) {
      for (const [o, ax, sp] of spin) o.rotation[ax] += sp * dt;
      if (!fly.active) {
        fly.next -= dt; if (fly.next > 0 || !focus) return false;
        // path crosses the view ahead of the focus point
        const fx = Math.sin(fdir), fz = Math.cos(fdir), rx = -fz, rz = fx, ahead = towed ? 75 : 55, half = towed ? speed * 9 : speed * 9;
        const side = Math.random() < 0.5 ? -1 : 1, skew = (Math.random() - 0.5) * 0.6;
        const cx = focus.x + fx * ahead, cz = focus.z + fz * ahead;
        fly.p0.set(cx - rx * half * side - fx * half * skew, alt, cz - rz * half * side - fz * half * skew);
        fly.p1.set(cx + rx * half * side + fx * half * skew, alt + (towed ? 0 : 10), cz + rz * half * side + fz * half * skew);
        fly.dur = fly.p0.distanceTo(fly.p1) / speed; fly.t = 0; fly.active = true; root.visible = true; fly.announced = false;
      }
      fly.t += dt; const f = fly.t / fly.dur;
      if (f >= 1) { fly.active = false; root.visible = false; fly.next = 22 + Math.random() * 14; return false; }
      craft.position.lerpVectors(fly.p0, fly.p1, f); craft.position.y += Math.sin(t * 0.9) * (towed ? 1.5 : 0.8);
      craft.rotation.y = Math.atan2(fly.p1.x - fly.p0.x, fly.p1.z - fly.p0.z);
      craft.rotation.z = towed ? Math.sin(t * 0.7) * 0.08 : 0;
      if (craft.userData.flame) craft.userData.flame.scale.setScalar(0.35 + Math.random() * 0.2);
      if (craft.userData.kite) craft.userData.kite.rotation.z = Math.sin(t * 2.2) * 0.15;
      if (craft.userData.segs) craft.userData.segs.forEach((s, i) => { s.position.x = Math.sin(t * 4 - i * 0.6) * (0.4 + i * 0.12); s.position.y = Math.cos(t * 3 - i * 0.5) * 0.4; });
      craft.children.forEach(c => { if (c.userData.ph != null) c.position.y += Math.sin(t * 2 + c.userData.ph) * 0.01; });
      // cloth wave
      const p = bg.attributes.position;
      for (let i = 0; i < p.count; i++) { const bx = base[i * 3], bz = base[i * 3 + 2], along = towed ? -bz : bx; const amp = towed ? Math.min(1, Math.abs(along) / 10) : 0.4; const w = Math.sin(t * 6 + along * 0.35) * 0.55 * amp; if (towed) p.setX(i, base[i * 3] + w); else p.setZ(i, base[i * 3 + 2] + w); }
      p.needsUpdate = true; bg.computeVertexNormals();
      return true;
    };
    return fly;
  };
})();
