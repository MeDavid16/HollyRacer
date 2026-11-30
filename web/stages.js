// Holly Wu Race Game - stage identities.
// Every one of the 25 tracks gets its own look (road paint, curbs, walls, time of day), its own signature props,
// an animated comedy set-piece, joke billboards, painted road gags and extra obstacles. The humour is about places,
// food, signs and famous local habits (hanami tarps, chope tissue packets, fine-city signs, videoke, deer that bow),
// never about people. Loaded after world.js; world.js calls into W.SPROP / W.GAGS / W.SOBS / W.SROLL / W.SWALL.
(function () {
  const T = THREE, W = World;
  const { G, mtx, mesh, ctex } = W._h();

  // ---------------------------------------------------------------- helpers
  const std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7 }, o || {}));
  const glowM = (c, k) => { const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k || 1.6) }); m.noShadow = true; return m; };
  const FONT = '"Dela Gothic One", "Hiragino Sans", "Malgun Gothic", "Microsoft JhengHei", sans-serif';
  function textTex(lines, bg, fg, w = 256, h = 128, border) {
    lines = [].concat(lines);
    return ctex(w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); }
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      const lh = h / lines.length;
      lines.forEach((l, k) => { let fs = Math.min(lh * 0.72, 90); g.font = `900 ${fs}px ${FONT}`; const tw = g.measureText(l).width; if (tw > w * 0.9) { fs *= w * 0.9 / tw; g.font = `900 ${fs}px ${FONT}`; } g.fillText(l, w / 2, lh * (k + 0.5) + 2); });
    });
  }
  // materials with text, cached per world build (ctx) so instancing still batches them
  function signMat(ctx, key, lines, bg, fg, w, h, emissive) {
    ctx._sm = ctx._sm || {};
    if (!ctx._sm[key]) { const tx = textTex(lines, bg, fg, w, h); ctx._sm[key] = emissive || ctx.night ? new T.MeshBasicMaterial({ map: tx, color: new T.Color(ctx.night ? 1.5 : 1.15, ctx.night ? 1.5 : 1.15, ctx.night ? 1.5 : 1.15) }) : new T.MeshStandardMaterial({ map: tx, roughness: 0.6 }); ctx._sm[key].noShadow = true; }
    return ctx._sm[key];
  }
  const pickOf = (r, a) => a[Math.floor(r() * a.length)];
  W.SPROP = {}; W.SPROP_FACE = new Set();
  const P = (name, face, fn) => { W.SPROP[name] = fn; if (face) W.SPROP_FACE.add(name); };

  // ---------------------------------------------------------------- signature props (instanced, cheap)
  // Japan
  P('hanamiTarp', false, (r, M, ctx, add) => { // the famous blue tarps people lay out at dawn to reserve cherry-blossom spots
    const w = 5 + r() * 3, d = 4 + r() * 2;
    add(G.box, M.white, mtx(0, 0, 0, 0, w, 0.06, d), '#2a64d8');
    for (let k = 0; k < 4; k++) add(G.box, M.white, mtx((r() - 0.5) * w * 0.7, 0.06, (r() - 0.5) * d * 0.7, r() * 3, 0.7, 0.3, 0.5), pickOf(r, ['#d8202a', '#1a1a1a', '#f0c040']));
    add(G.cyl, M.white, mtx(w * 0.3, 0.06, d * 0.2, 0, 0.35, 1.0, 0.35), '#f4f0e0');
    add(G.cyl, M.white, mtx(-w / 2 + 0.2, 0, -d / 2 + 0.2, 0, 0.12, 1.6, 0.12), '#8a6a40');
    add(G.box, signMat(ctx, 'tarp', ['RESERVED', 'SINCE 5 AM'], '#ffffff', '#d8202a', 256, 128), mtx(-w / 2 + 0.2, 1.4, -d / 2 + 0.25, 0, 1.6, 0.8, 0.05));
    return Math.max(w, d) * 0.6;
  });
  P('koinobori', false, (r, M, ctx, add) => { // carp streamers on a pole
    add(G.cyl, M.white, mtx(0, 0, 0, 0, 0.25, 11, 0.25), '#e8e0d0'); add(G.sph, M.gold, mtx(0, 11.2, 0, 0, 0.35, 0.35, 0.35));
    const cols = ['#1a1a24', '#d82a2a', '#2a6ad8', '#ff7ab0']; const ry = r() * 6.28;
    for (let k = 0; k < 4; k++) { const y = 10 - k * 1.6, L = 3.6 - k * 0.5; const x = Math.cos(ry) * (L / 2 + 0.3), z = Math.sin(ry) * (L / 2 + 0.3);
      add(G.sph, M.leaf, mtx(x, y, z, -ry, L / 2, 0.5, 0.5), cols[k]); add(G.sph, M.white, mtx(x + Math.cos(ry) * L * 0.4, y + 0.15, z + Math.sin(ry) * L * 0.4, 0, 0.18, 0.18, 0.18)); }
    return 2;
  });
  P('omikuji', false, (r, M, ctx, add) => { // fortune slips tied to a rack
    for (const s of [-1, 1]) add(G.box, M.wood, mtx(s * 1.4, 0, 0, 0, 0.18, 1.8, 0.18));
    for (let y = 0; y < 3; y++) { add(G.box, M.wood, mtx(0, 0.6 + y * 0.5, 0, 0, 3, 0.06, 0.06)); for (let k = 0; k < 9; k++) add(G.box, M.white, mtx(-1.2 + k * 0.3 + (r() - 0.5) * 0.1, 0.48 + y * 0.5, 0, r(), 0.1, 0.18, 0.06), '#fbf8f0'); }
    return 1.8;
  });
  P('vendingRow', true, (r, M, ctx, add) => { // a wall of vending machines (Japan has one for every 23 people)
    const n = 3 + Math.floor(r() * 3), cols = ['#d8202a', '#f4f4f4', '#2a6ad8', '#1a9a4a', '#f0c020'];
    for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 1.25, c = pickOf(r, cols);
      add(G.box, M.white, mtx(x, 0, 0, 0, 1.15, 2.1, 0.85), c);
      add(G.box, M.glow, mtx(x, 1.05, 0.43, 0, 0.95, 0.75, 0.02), '#e8f4ff');
      for (let j = 0; j < 4; j++) add(G.box, M.white, mtx(x - 0.33 + j * 0.22, 1.15, 0.45, 0, 0.12, 0.3, 0.04), pickOf(r, ['#ff4040', '#40a0ff', '#f0c020', '#40c060', '#ffffff']));
      add(G.box, M.black, mtx(x, 0.18, 0.44, 0, 0.8, 0.22, 0.03)); }
    add(G.box, signMat(ctx, 'vend', ['HOT CORN SOUP', 'IN A CAN'], '#ffffff', '#d8202a', 256, 96), mtx(0, 2.15, 0.2, 0, Math.min(4, n * 1.2), 0.45, 0.05));
    return n * 0.7;
  });
  P('gacha', true, (r, M, ctx, add) => { // capsule-toy machines
    for (let k = 0; k < 4; k++) { const x = (k % 2 - 0.5) * 0.9, y = Math.floor(k / 2) * 1.25;
      add(G.box, M.white, mtx(x, y, 0, 0, 0.8, 0.6, 0.6), pickOf(r, ['#ff5a8a', '#4ab8ff', '#ffd23f', '#6ad86a']));
      add(G.sph, M.glass, mtx(x, y + 0.92, 0, 0, 0.36, 0.34, 0.3));
      for (let j = 0; j < 3; j++) add(G.sph, M.white, mtx(x + (r() - 0.5) * 0.35, y + 0.8 + r() * 0.2, (r() - 0.5) * 0.2, 0, 0.1, 0.1, 0.1), pickOf(r, ['#ff4040', '#40a0ff', '#f0c020', '#ffffff'])); }
    return 1.2;
  });
  P('craneGame', true, (r, M, ctx, add) => {
    add(G.box, M.white, mtx(0, 0, 0, 0, 1.6, 0.9, 1.4), '#ff7ab0'); add(G.box, M.glass, mtx(0, 0.9, 0, 0, 1.5, 1.4, 1.3)); add(G.box, M.glow, mtx(0, 2.3, 0, 0, 1.6, 0.3, 1.4), '#ff9ad0');
    for (let k = 0; k < 5; k++) add(G.sph, M.leaf, mtx((r() - 0.5) * 1.1, 1.1, (r() - 0.5) * 1, 0, 0.25, 0.25, 0.25), pickOf(r, ['#f0c020', '#ffffff', '#ff8a4a', '#8ad0ff']));
    add(G.box, M.metal, mtx(0, 1.9, 0, 0, 0.08, 0.4, 0.08));
    return 1.2;
  });
  P('teaHedge', false, (r, M, ctx, add) => { // neat rows of green tea bushes
    for (let k = 0; k < 3; k++) { add(G.box, M.leaf, mtx(0, 0, (k - 1) * 2.2, 0, 7, 1.0, 1.4), '#3e8a32'); add(G.cyl, M.leaf, mtx(0, 1.0, (k - 1) * 2.2, 0, 1.4, 0.35, 1.4, 0, Math.PI / 2), '#4c9a3c'); }
    return 4;
  });
  P('toriiSmall', true, (r, M, ctx, add) => { // the endless vermilion gates of Fushimi Inari
    const c = '#e8501a'; for (const s of [-1, 1]) { add(G.cyl, M.white, mtx(s * 1.4, 0, 0, 0, 0.35, 3.6, 0.35), c); add(G.cyl, M.black, mtx(s * 1.4, 0, 0, 0, 0.42, 0.4, 0.42)); }
    add(G.box, M.white, mtx(0, 2.8, 0, 0, 3.2, 0.25, 0.3), c); add(G.box, M.black, mtx(0, 3.55, 0, 0, 4.0, 0.3, 0.45)); add(G.box, M.white, mtx(0, 3.3, 0, 0, 3.6, 0.25, 0.35), c);
    return 2.2;
  });
  P('senbeiStand', true, (r, M, ctx, add) => {
    add(G.box, M.wood, mtx(0, 0, 0, 0, 1.8, 0.9, 0.8)); for (let k = 0; k < 6; k++) add(G.cyl, M.white, mtx(-0.6 + (k % 3) * 0.6, 0.9, (Math.floor(k / 3) - 0.5) * 0.4, 0, 0.45, 0.05, 0.45), '#d8b070');
    add(G.box, signMat(ctx, 'senbei', ['鹿せんべい', 'DEER CRACKERS ¥200'], '#fff4e0', '#8a2a1a', 256, 128), mtx(0, 1.5, 0, 0, 1.6, 0.8, 0.05));
    add(G.cyl, M.wood, mtx(-0.8, 0.9, 0, 0, 0.08, 1.0, 0.08)); add(G.cyl, M.wood, mtx(0.8, 0.9, 0, 0, 0.08, 1.0, 0.08));
    return 1.4;
  });
  P('pufferLantern', false, (r, M, ctx, add) => { // Osaka's famous puffer-fish shop lanterns
    add(G.cyl, M.black, mtx(0, 0, 0, 0, 0.15, 5, 0.15)); add(G.box, M.black, mtx(0.7, 4.9, 0, 0, 1.6, 0.12, 0.12));
    add(G.sph, ctx.night ? M.glowWarm : M.white, mtx(1.4, 3.6, 0, 0, 1.0, 0.9, 0.9), '#ffe080');
    for (let k = 0; k < 10; k++) { const a = r() * 6.28, b = r() * 3.14; add(G.cone, M.white, mtx(1.4 + Math.sin(b) * Math.cos(a) * 0.95, 3.6 + Math.cos(b) * 0.85, Math.sin(b) * Math.sin(a) * 0.85, 0, 0.12, 0.35, 0.12, b, a), '#f0c040'); }
    for (const s of [-1, 1]) add(G.sph, M.black, mtx(2.2, 3.8, s * 0.35, 0, 0.12, 0.12, 0.12));
    return 1.6;
  });
  // Taiwan
  P('stinkyTofu', true, (r, M, ctx, add) => {
    add(G.box, M.white, mtx(0, 0, 0, 0, 2.4, 1.0, 1.2), '#c8c8c0'); add(G.box, M.metal, mtx(0, 1.0, 0, 0, 2.4, 0.08, 1.2));
    for (let k = 0; k < 5; k++) add(G.box, M.white, mtx(-0.8 + k * 0.4, 1.08, 0, r(), 0.3, 0.25, 0.3), '#d8a040');
    add(G.box, M.white, mtx(0, 2.4, -0.3, 0, 2.8, 0.1, 1.8), '#3aa84a');
    for (const s of [-1, 1]) add(G.cyl, M.metal, mtx(s * 1.3, 1.0, 0.5, 0, 0.06, 1.4, 0.06));
    add(G.box, signMat(ctx, 'tofu', ['臭豆腐', 'STINKY TOFU'], '#1a6a2a', '#d8ff70', 256, 128, true), mtx(0, 2.55, 0.62, 0, 2.2, 0.9, 0.05));
    return 1.8;
  });
  P('stoolStack', false, (r, M, ctx, add) => { // the red plastic stools that hold up all of Asian street food
    const n = 3 + Math.floor(r() * 3), c = pickOf(r, ['#e8241a', '#e8241a', '#2a6ad8', '#f0c020']);
    for (let s = 0; s < 2; s++) for (let k = 0; k < n; k++) add(G.cyl, M.white, mtx(s * 0.9, k * 0.16, 0, 0, 0.7, 0.42, 0.7), c);
    return 0.9;
  });
  P('bobaCup', false, (r, M, ctx, add) => { // giant bubble tea
    const h = 3 + r() * 1.5; add(G.cyl, M.glass, mtx(0, 0, 0, 0, 1.6, h, 1.6)); add(G.cyl, M.white, mtx(0, 0.05, 0, 0, 1.5, h * 0.85, 1.5), pickOf(r, ['#d8b890', '#c89060', '#b8c890', '#e8c0d0']));
    for (let k = 0; k < 14; k++) add(G.sph, M.black, mtx((r() - 0.5) * 1.1, 0.25 + r() * 0.6, (r() - 0.5) * 1.1, 0, 0.18, 0.18, 0.18));
    add(G.cyl, M.white, mtx(0, h, 0, 0, 1.7, 0.12, 1.7), '#f4f4f4'); add(G.cyl, M.white, mtx(0.3, h - 0.5, 0, 0, 0.18, 2.4, 0.18, 0, -0.2), pickOf(r, ['#ff5a8a', '#3fd0ff', '#ffd23f']));
    return 1.2;
  });
  P('lanternString', false, (r, M, ctx, add) => {
    for (const s of [-1, 1]) add(G.cyl, M.black, mtx(s * 3, 0, 0, 0, 0.15, 5, 0.15));
    for (let k = 0; k < 7; k++) { const x = -2.6 + k * 0.87, y = 4.6 - Math.sin(k / 6 * Math.PI) * 0.7; add(G.lantern, M.lanternRed, mtx(x, y - 0.5, 0, 0, 0.6, 0.75, 0.6)); }
    return 3;
  });
  P('catLoaf', false, (r, M, ctx, add) => { // Houtong cat village: cats, loafing on everything
    const c = pickOf(r, ['#e8903a', '#8a8a90', '#2a2a2e', '#f4f0e8', '#c8a070']), y = r() < 0.5 ? 0 : 1.0;
    if (y) add(G.box, M.stone, mtx(0, 0, 0, 0, 1.6, 1.0, 1.2));
    add(G.sph, M.leaf, mtx(0, y + 0.38, 0, 0, 0.55, 0.38, 0.4), c); add(G.sph, M.leaf, mtx(0.45, y + 0.6, 0, 0, 0.26, 0.24, 0.26), c);
    for (const s of [-1, 1]) add(G.cone, M.leaf, mtx(0.5, y + 0.78, s * 0.13, 0, 0.14, 0.2, 0.12), c);
    add(G.sph, M.leaf, mtx(-0.45, y + 0.25, 0.25, 0, 0.35, 0.08, 0.08), c);
    return 0.9;
  });
  P('bikeRack', true, (r, M, ctx, add) => { // rental bikes for the lake loop
    for (let k = 0; k < 5; k++) { const x = (k - 2) * 0.75, c = pickOf(r, ['#2a6ad8', '#ff5a3a', '#f0c020', '#3aaa5a']);
      for (const zz of [-0.55, 0.55]) add(G.cyl, M.black, mtx(x, 0.4, zz, 0, 0.75, 0.06, 0.75, Math.PI / 2));
      add(G.box, M.white, mtx(x, 0.45, 0, 0, 0.06, 0.06, 1.0), c); add(G.box, M.white, mtx(x, 0.45, -0.3, 0, 0.06, 0.55, 0.06), c); add(G.box, M.black, mtx(x, 0.95, -0.3, 0, 0.18, 0.06, 0.3)); }
    return 2;
  });
  P('teaEggPot', true, (r, M, ctx, add) => {
    add(G.cyl, M.black, mtx(0, 0, 0, 0, 1.6, 1.1, 1.6)); for (let k = 0; k < 8; k++) add(G.sph, M.white, mtx((r() - 0.5) * 1, 1.1, (r() - 0.5) * 1, 0, 0.22, 0.28, 0.22), '#7a4a2a');
    add(G.box, signMat(ctx, 'egg', ['FAMOUS', 'TEA EGGS'], '#fff4d8', '#8a3a1a', 256, 128), mtx(0, 1.6, 0.6, 0, 1.4, 0.7, 0.05));
    return 1.2;
  });
  P('helmetStand', true, (r, M, ctx, add) => {
    add(G.box, M.wood, mtx(0, 0, 0, 0, 2.2, 1.2, 0.7)); for (let k = 0; k < 6; k++) add(G.sph, M.white, mtx(-0.8 + (k % 3) * 0.8, 1.2 + Math.floor(k / 3) * 0.1, (Math.floor(k / 3) - 0.5) * 0.3, 0, 0.32, 0.25, 0.32), '#ffd21a');
    add(G.box, signMat(ctx, 'helmet', ['FREE HELMETS', 'ROCKS DO NOT CARE'], '#ffd21a', '#1a1a1a', 256, 128), mtx(0, 1.8, 0, 0, 2.0, 1.0, 0.05));
    return 1.4;
  });
  P('macaque', false, (r, M, ctx, add) => {
    add(G.dode, M.stone, mtx(0, 0, 0, r() * 3, 1.2, 0.8, 1.0)); const y = 1.3;
    add(G.sph, M.leaf, mtx(0, y, 0, 0, 0.4, 0.5, 0.35), '#8a6a4a'); add(G.sph, M.leaf, mtx(0, y + 0.6, 0.05, 0, 0.27, 0.27, 0.27), '#8a6a4a'); add(G.sph, M.leaf, mtx(0, y + 0.58, 0.25, 0, 0.17, 0.15, 0.06), '#e8a898');
    return 1.1;
  });
  P('marbleBlock', false, (r, M, ctx, add) => { const s = 1 + r() * 1.5; add(G.box, M.marble, mtx(0, 0, 0, r() * 3, s * 1.6, s, s * 1.2)); add(G.box, M.marble, mtx(0.2, s, 0, r() * 3, s * 0.9, s * 0.7, s * 0.8)); return s; });
  // Korea
  P('deliveryBike', true, (r, M, ctx, add) => { // the 7-minute delivery heroes
    for (const z of [-0.7, 0.7]) add(G.cyl, M.black, mtx(0, 0.35, z, 0, 0.7, 0.2, 0.7, 0, Math.PI / 2));
    add(G.box, M.white, mtx(0, 0.4, 0, 0, 0.5, 0.45, 1.5), pickOf(r, ['#2a2a2e', '#f4f4f4', '#d8202a']));
    add(G.box, M.white, mtx(0, 0.85, -0.55, 0, 0.75, 0.6, 0.65), '#d8202a'); add(G.box, M.white, mtx(0, 1.45, -0.55, 0, 0.7, 0.5, 0.6), '#f4f4f4'); add(G.box, M.white, mtx(0, 1.95, -0.55, 0, 0.6, 0.4, 0.5), '#f0c020');
    add(G.box, M.metal, mtx(0, 1.0, 0.6, 0, 0.8, 0.06, 0.06));
    return 1.3;
  });
  P('cvsTable', false, (r, M, ctx, add) => { // convenience-store plastic table + instant ramyeon
    add(G.cyl, M.white, mtx(0, 0.75, 0, 0, 1.6, 0.06, 1.6), '#2a9a4a'); add(G.cyl, M.white, mtx(0, 0, 0, 0, 0.15, 0.75, 0.15), '#2a9a4a');
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; add(G.box, M.white, mtx(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1, -a, 0.55, 0.45, 0.55), '#2a9a4a'); }
    for (let k = 0; k < 3; k++) add(G.cyl, M.white, mtx((r() - 0.5) * 0.8, 0.8, (r() - 0.5) * 0.8, 0, 0.32, 0.3, 0.32), '#e8241a');
    return 1.6;
  });
  P('jangseung', true, (r, M, ctx, add) => { // village guardian totems with very dramatic faces
    const h = 3.5 + r(), face = signMat(ctx, 'jang' + (r() < 0.5 ? 'a' : 'b'), [r() < 0.5 ? '天下大將軍' : '地下女將軍'], '#c8a070', '#1a1a1a', 64, 256);
    add(G.cyl, M.wood, mtx(0, 0, 0, 0, 0.9, h, 0.9)); add(G.cyl, M.black, mtx(0, h, 0, 0, 1.1, 0.5, 1.1));
    for (const s of [-1, 1]) { add(G.sph, M.white, mtx(s * 0.22, h - 0.6, 0.38, 0, 0.18, 0.2, 0.1)); add(G.sph, M.black, mtx(s * 0.22, h - 0.6, 0.45, 0, 0.08, 0.1, 0.05)); }
    add(G.box, M.white, mtx(0, h - 1.25, 0.38, 0, 0.6, 0.18, 0.1), '#f4f4f4'); add(G.box, face, mtx(0, 0.4, 0.46, 0, 0.35, 1.8, 0.02));
    return 0.9;
  });
  P('hanbokRack', true, (r, M, ctx, add) => { // hanbok rentals: wear one, get into the palace free
    add(G.box, M.metal, mtx(0, 1.9, 0, 0, 3.4, 0.08, 0.08)); for (const s of [-1, 1]) add(G.box, M.metal, mtx(s * 1.7, 0, 0, 0, 0.08, 1.95, 0.08));
    for (let k = 0; k < 7; k++) { const x = -1.4 + k * 0.47; add(G.cone, M.leaf, mtx(x, 0.4, 0, 0, 0.55, 1.2, 0.45), pickOf(r, ['#ff5a8a', '#3a9ae8', '#ffd23f', '#9a5ad8', '#ff8a3a', '#3ac88a'])); add(G.box, M.leaf, mtx(x, 1.4, 0, 0, 0.5, 0.45, 0.25), pickOf(r, ['#f4f4f4', '#ffd8e0', '#d8f0ff'])); }
    return 1.8;
  });
  P('sotdae', false, (r, M, ctx, add) => { const h = 6 + r() * 2; add(G.cyl, M.wood, mtx(0, 0, 0, 0, 0.18, h, 0.18)); add(G.sph, M.wood, mtx(0, h + 0.2, 0, 0, 0.5, 0.22, 0.2)); add(G.cone, M.wood, mtx(0.45, h + 0.2, 0, 0, 0.1, 0.3, 0.1, 0, -Math.PI / 2)); return 0.6; });
  P('beachUmbrella', false, (r, M, ctx, add) => { // Haeundae in August: one umbrella per person
    for (let k = 0; k < 3; k++) { const x = (k - 1) * 3.2 + (r() - 0.5), z = (r() - 0.5) * 2, c = pickOf(r, ['#ff4a4a', '#3a9ae8', '#ffd23f', '#3ac88a', '#ff7ab0', '#ff8a2a']);
      add(G.cyl, M.white, mtx(x, 0, z, 0, 0.08, 2.4, 0.08), '#f4f4f4'); add(G.cone, M.leaf, mtx(x, 2.2, z, r() * 3, 2.6, 0.7, 2.6), c); add(G.box, M.white, mtx(x + 0.8, 0, z + 0.4, 0, 0.8, 0.08, 1.8), pickOf(r, ['#ffffff', '#ffd8e0', '#d8f0ff'])); }
    return 4;
  });
  P('gamcheonHouse', true, (r, M, ctx, add) => { // Gamcheon's pastel hillside houses
    const cols = ['#7ad8e8', '#ffb8c8', '#ffe08a', '#a8e88a', '#c8a8ff', '#ff9a7a'];
    for (let k = 0; k < 5; k++) { const x = (k % 3 - 1) * 3.4, y = Math.floor(k / 3) * 2.8, z = Math.floor(k / 3) * -2.4; add(G.box, M.white, mtx(x, y, z, 0, 3.2, 2.8, 2.6), pickOf(r, cols)); add(G.box, M.white, mtx(x, y + 2.8, z, 0, 3.4, 0.25, 2.8), '#5a6a8a'); add(G.box, M.black, mtx(x, y + 1.0, z + 1.31, 0, 0.8, 0.8, 0.02)); }
    return 5.5;
  });
  P('fishTank', true, (r, M, ctx, add) => { // fish-market tanks: the octopus is very much alive
    add(G.box, M.white, mtx(0, 0, 0, 0, 3, 0.8, 1.2), '#c8c8d0'); add(G.box, M.glass, mtx(0, 0.8, 0, 0, 2.9, 1.2, 1.1));
    add(G.sph, M.leaf, mtx(-0.7, 1.2, 0, 0, 0.42, 0.35, 0.35), '#b04a8a'); for (let k = 0; k < 4; k++) add(G.box, M.leaf, mtx(-0.7 + (k - 1.5) * 0.18, 0.85, 0.1, 0, 0.08, 0.35, 0.08), '#b04a8a');
    add(G.sph, M.leaf, mtx(0.7, 0.95, 0, 0, 0.45, 0.18, 0.35), '#e8402a');
    add(G.box, signMat(ctx, 'fish', ['LIVE OCTOPUS', '(VERY LIVE)'], '#1a3a8a', '#ffffff', 256, 128), mtx(0, 2.1, 0, 0, 2.6, 0.9, 0.05));
    return 1.8;
  });
  P('tangerineCrate', false, (r, M, ctx, add) => {
    for (let k = 0; k < 3; k++) { const x = (k - 1) * 1.1, y = k === 1 && r() < 0.5 ? 0.6 : 0; add(G.box, M.wood, mtx(x, y, 0, 0, 1.0, 0.55, 0.7)); for (let j = 0; j < 4; j++) add(G.sph, M.leaf, mtx(x + (j % 2 - 0.5) * 0.45, y + 0.6, (Math.floor(j / 2) - 0.5) * 0.3, 0, 0.22, 0.2, 0.22), '#ff8a1a'); }
    return 1.4;
  });
  P('pony', false, (r, M, ctx, add) => { // Jeju ponies
    const c = pickOf(r, ['#7a4a2a', '#4a3a2a', '#c8a070', '#2a2a2a']);
    add(G.box, M.leaf, mtx(0, 1.0, 0, 0, 0.7, 0.75, 1.6), c); for (const x of [-0.25, 0.25]) for (const z of [-0.6, 0.6]) add(G.box, M.leaf, mtx(x, 0, z, 0, 0.18, 1.05, 0.18), c);
    add(G.box, M.leaf, mtx(0, 1.55, 0.85, 0, 0.35, 0.8, 0.35, -0.5), c); add(G.box, M.leaf, mtx(0, 2.05, 1.15, 0, 0.3, 0.32, 0.6), c); add(G.box, M.black, mtx(0, 1.75, 0.75, 0, 0.08, 0.8, 0.3, -0.5));
    return 1.4;
  });
  P('snowman', false, (r, M, ctx, add) => {
    add(G.sph, M.white, mtx(0, 0.8, 0, 0, 0.9, 0.85, 0.9), '#f8fbff'); add(G.sph, M.white, mtx(0, 2.0, 0, 0, 0.62, 0.6, 0.62), '#f8fbff'); add(G.sph, M.white, mtx(0, 2.9, 0, 0, 0.42, 0.42, 0.42), '#f8fbff');
    add(G.cone, M.white, mtx(0, 2.9, 0.4, 0, 0.1, 0.5, 0.1, Math.PI / 2), '#ff7a1a'); add(G.cyl, M.white, mtx(0, 3.25, 0, 0, 0.6, 0.45, 0.6), pickOf(r, ['#d8202a', '#2a6ad8', '#2a2a2a']));
    add(G.box, M.white, mtx(0, 2.45, 0, 0, 1.1, 0.16, 0.7), pickOf(r, ['#d8202a', '#3a9ae8', '#3ac88a']));
    return 1.1;
  });
  P('skiRack', true, (r, M, ctx, add) => { add(G.box, M.wood, mtx(0, 1.4, 0, 0, 3, 0.12, 0.2)); for (let k = 0; k < 8; k++) add(G.box, M.white, mtx(-1.3 + k * 0.37, 0, 0.1, 0, 0.1, 1.8, 0.05, 0.1), pickOf(r, ['#d8202a', '#2a6ad8', '#f0c020', '#f4f4f4', '#2a2a2a'])); return 1.6; });
  // Singapore
  const FINES = [['NO DURIANS', 'FINE $500'], ['NO CHEWING GUM', 'FINE $1000'], ['NO FEEDING', 'PIGEONS $500'], ['NO LITTERING', 'FINE $300'], ['NO SINGING', 'ON THE MRT? $0'], ['NO JAYWALKING', 'FINE $50']];
  P('fineSign', true, (r, M, ctx, add) => { // Singapore: a fine city (two meanings)
    const k = Math.floor(r() * FINES.length);
    add(G.cyl, M.metal, mtx(0, 0, 0, 0, 0.12, 2.6, 0.12)); add(G.box, signMat(ctx, 'fine' + k, FINES[k], '#ffffff', '#c8102e', 256, 128), mtx(0, 2.2, 0, 0, 1.6, 0.8, 0.05));
    add(G.box, M.white, mtx(0, 2.2, -0.04, 0, 1.7, 0.9, 0.04), '#c8102e');
    return 0.8;
  });
  P('miniMerlion', true, (r, M, ctx, add) => { add(G.box, M.stone, mtx(0, 0, 0, 0, 1.4, 1.0, 1.4)); add(G.cone, M.white, mtx(0, 1.0, 0, 0, 1.2, 1.8, 1.0), '#f0ece4'); add(G.sph, M.white, mtx(0, 3.0, 0.2, 0, 0.55, 0.55, 0.6), '#f0ece4'); add(G.box, M.white, mtx(0, 3.4, -0.1, 0, 0.9, 0.3, 0.5), '#f0ece4'); return 1.2; });
  P('giantOrchid', false, (r, M, ctx, add) => {
    const c = pickOf(r, ['#c85ad8', '#ff7ab0', '#f4f0ff', '#ffb040']), h = 2.4 + r() * 1.5;
    add(G.cyl, M.leaf, mtx(0, 0, 0, 0, 0.12, h, 0.12), '#3a8a3a'); for (let k = 0; k < 2; k++) add(G.sph, M.leaf, mtx(0.2 * (k ? 1 : -1), 0.3, 0, k * 1.5, 0.9, 0.15, 0.35), '#2a7a2a');
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; add(G.sph, M.leaf, mtx(Math.cos(a) * 0.45, h + Math.sin(a) * 0.45, 0.1, 0, 0.45, 0.35, 0.08), c); }
    add(G.sph, M.leaf, mtx(0, h, 0.2, 0, 0.22, 0.25, 0.15), '#ffd23f');
    return 1.1;
  });
  P('pitcherPlant', false, (r, M, ctx, add) => { for (let k = 0; k < 4; k++) { const x = (r() - 0.5) * 1.8, z = (r() - 0.5) * 1.8, h = 0.8 + r() * 1.2; add(G.cyl, M.leaf, mtx(x, 0, z, 0, 0.5, h, 0.5), '#6ab84a'); add(G.cyl, M.leaf, mtx(x, h, z, 0, 0.6, 0.15, 0.6), '#c8302a'); } return 1.3; });
  P('hawkerTable', false, (r, M, ctx, add) => { // a tissue packet on the table = this seat is "choped" (reserved). Legally binding.
    add(G.cyl, M.white, mtx(0, 0.75, 0, 0, 1.5, 0.06, 1.5), '#f4f0e8'); add(G.cyl, M.metal, mtx(0, 0, 0, 0, 0.12, 0.75, 0.12));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; add(G.cyl, M.white, mtx(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0, 0, 0.45, 0.45, 0.45), pickOf(r, ['#e8241a', '#2a6ad8', '#f0c020'])); if (r() < 0.6) add(G.box, M.white, mtx(Math.cos(a) * 0.45, 0.8, Math.sin(a) * 0.45, r(), 0.3, 0.08, 0.2), '#f8f8ff'); }
    if (r() < 0.3) add(G.box, signMat(ctx, 'chope', ['CHOPE!'], '#ffffff', '#d8202a', 128, 64), mtx(0, 0.82, 0, 0.3, 0.6, 0.3, 0.04));
    return 1.5;
  });
  P('lifeguardTower', true, (r, M, ctx, add) => {
    for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) add(G.box, M.wood, mtx(x, 0, z, 0, 0.18, 3, 0.18));
    add(G.box, M.white, mtx(0, 3, 0, 0, 2, 0.15, 2), '#f4f4f4'); add(G.box, M.white, mtx(0, 3.1, 0, 0, 2, 0.9, 2), '#e8302a'); add(G.cone4, M.white, mtx(0, 4.2, 0, 0, 3, 0.8, 3), '#f4f4f4');
    add(G.cyl, M.metal, mtx(1.1, 3, 1.1, 0, 0.06, 2.8, 0.06)); add(G.box, M.white, mtx(1.45, 5.3, 1.1, 0, 0.7, 0.45, 0.02), '#ffd21a');
    return 1.8;
  });
  P('sandcastle', false, (r, M, ctx, add) => { const c = '#e8d0a0'; add(G.box, M.white, mtx(0, 0, 0, 0, 2.4, 0.7, 2.4), c); for (const x of [-1, 1]) for (const z of [-1, 1]) add(G.cone, M.white, mtx(x, 0.7, z, 0, 0.7, 1.4, 0.7), c); add(G.cone, M.white, mtx(0, 0.7, 0, 0, 1.1, 2.2, 1.1), c); add(G.box, M.white, mtx(0, 2.9, 0, 0, 0.5, 0.35, 0.02), '#ff4a6a'); return 1.6; });
  P('suitcaseStack', false, (r, M, ctx, add) => { for (let k = 0; k < 5; k++) { const y = k * 0.55; add(G.box, M.white, mtx((r() - 0.5) * 0.4, y, (r() - 0.5) * 0.3, r() * 0.5, 1.3 - k * 0.12, 0.5, 0.9 - k * 0.06), pickOf(r, ['#ffd21a', '#3a9ae8', '#e8302a', '#2a2a2e', '#c85ad8', '#3ac88a'])); } add(G.box, M.metal, mtx(0, 2.75, 0, 0, 0.5, 0.15, 0.08)); return 1.1; });
  const DEST = [['TOKYO', 'BOARDING'], ['TAIPEI', 'LAST CALL'], ['SEOUL', 'GATE CLOSED'], ['MANILA', 'DELAYED (TRAFFIC)'], ['HOLLY-LAND', 'ON TIME!']];
  P('departureBoard', true, (r, M, ctx, add) => { const k = Math.floor(r() * DEST.length); add(G.cyl, M.metal, mtx(0, 0, 0, 0, 0.15, 2.6, 0.15)); add(G.box, signMat(ctx, 'dep' + k, DEST[k], '#101218', '#ffd23f', 256, 128, true), mtx(0, 2.4, 0, 0, 2.4, 1.2, 0.08)); return 1.3; });
  // Philippines
  P('basketballHoop', true, (r, M, ctx, add) => { // a hoop on every street, no exceptions
    add(G.cyl, M.metal, mtx(0, 0, 0, 0, 0.16, 3.4, 0.16), '#8a9aa8'); add(G.box, M.white, mtx(0, 3.3, 0.35, 0, 1.6, 1.1, 0.06), '#f4f4f4'); add(G.box, M.white, mtx(0, 3.55, 0.39, 0, 0.6, 0.45, 0.02), '#e8302a');
    add(G.cyl, M.white, mtx(0, 3.35, 0.75, 0, 0.75, 0.05, 0.75), '#ff6a1a'); add(G.box, M.white, mtx(0, 2.95, 0.75, 0, 0.55, 0.4, 0.55), '#f4f4f4');
    return 1;
  });
  P('videoke', true, (r, M, ctx, add) => { // videoke: score 100 or sing again
    add(G.box, M.black, mtx(0, 0, 0, 0, 1.2, 1.7, 0.9)); add(G.box, M.glow, mtx(0, 1.0, 0.46, 0, 0.9, 0.6, 0.02), '#5ad8ff');
    for (const s of [-1, 1]) { add(G.box, M.black, mtx(s * 1.1, 0, 0, 0, 0.7, 1.3, 0.7)); add(G.cyl, M.metal, mtx(s * 1.1, 0.6, 0.36, 0, 0.45, 0.02, 0.45, Math.PI / 2)); }
    add(G.cyl, M.metal, mtx(0.9, 0, 0.9, 0, 0.05, 1.5, 0.05)); add(G.sph, M.black, mtx(0.9, 1.55, 0.9, 0, 0.1, 0.12, 0.1));
    add(G.box, signMat(ctx, 'videoke', ['VIDEOKE ₱5'], '#e8241a', '#ffffff', 256, 64), mtx(0, 1.8, 0, 0, 1.3, 0.35, 0.04));
    return 1.6;
  });
  P('kalesa', true, (r, M, ctx, add) => { // horse-drawn carriage
    for (const s of [-1, 1]) add(G.cyl, M.wood, mtx(s * 0.9, 0.8, -0.4, 0, 1.6, 0.1, 1.6, 0, Math.PI / 2)); add(G.box, M.white, mtx(0, 0.9, -0.4, 0, 1.7, 0.9, 1.8), '#c8202a'); add(G.box, M.white, mtx(0, 2.0, -0.4, 0, 1.8, 0.1, 2.0), '#f4f0e0');
    for (const s of [-1, 1]) add(G.box, M.gold, mtx(s * 0.8, 1.0, -0.4, 0, 0.06, 1.0, 0.06));
    add(G.box, M.leaf, mtx(0, 1.0, 1.9, 0, 0.6, 0.7, 1.5), '#6a4a2a'); for (const x of [-0.2, 0.2]) for (const z of [1.4, 2.4]) add(G.box, M.leaf, mtx(x, 0, z, 0, 0.14, 1.0, 0.14), '#6a4a2a'); add(G.box, M.leaf, mtx(0, 1.5, 2.75, 0, 0.3, 0.8, 0.3, -0.5), '#6a4a2a');
    return 2.2;
  });
  P('cannon', true, (r, M, ctx, add) => { for (const s of [-1, 1]) add(G.cyl, M.wood, mtx(s * 0.6, 0.55, 0, 0, 1.1, 0.12, 1.1, 0, Math.PI / 2)); add(G.cyl, M.black, mtx(0, 0.9, -0.8, 0, 0.55, 2.4, 0.55, Math.PI / 2 - 0.15)); return 1.4; });
  P('bale', false, (r, M, ctx, add) => { // Ifugao rice granary on stilts, with rat-guard discs
    for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) { add(G.cyl, M.wood, mtx(x, 0, z, 0, 0.25, 2.0, 0.25)); add(G.cyl, M.wood, mtx(x, 1.6, z, 0, 0.6, 0.06, 0.6)); }
    add(G.box, M.wood, mtx(0, 2.0, 0, 0, 2.2, 1.4, 2.2)); add(G.cone4, M.white, mtx(0, 2.9, 0, 0, 4.0, 3.2, 4.0), '#8a7a4a');
    return 2.2;
  });
  P('scarecrow', false, (r, M, ctx, add) => { add(G.cyl, M.wood, mtx(0, 0, 0, 0, 0.12, 2.6, 0.12)); add(G.box, M.wood, mtx(0, 1.8, 0, 0, 1.8, 0.1, 0.1)); add(G.box, M.white, mtx(0, 1.2, 0, 0, 0.8, 0.9, 0.35), pickOf(r, ['#d8202a', '#2a6ad8', '#f0c020'])); add(G.sph, M.white, mtx(0, 2.4, 0, 0, 0.3, 0.3, 0.3), '#e8d8a0'); add(G.cone, M.white, mtx(0, 2.6, 0, 0, 1.2, 0.5, 1.2), '#c8a050'); return 0.9; });
  P('chiliGiant', false, (r, M, ctx, add) => { // Bicol Express and chili ice cream country
    const c = pickOf(r, ['#e8241a', '#e8241a', '#2a9a2a', '#ff8a1a']); add(G.sph, M.leaf, mtx(0, 1.4, 0, r() * 3, 0.45, 1.4, 0.45, 0.2, 0.1), c); add(G.cyl, M.leaf, mtx(0.05, 2.7, 0, 0, 0.18, 0.5, 0.18), '#2a7a2a'); add(G.cyl, M.leaf, mtx(0, 2.55, 0, 0, 0.6, 0.1, 0.6), '#2a7a2a');
    return 0.8;
  });
  P('tarsier', false, (r, M, ctx, add) => { // tarsiers: very small, enormous eyes, judging you
    add(G.cyl, M.wood, mtx(0, 0, 0, 0, 0.3, 1.8, 0.3)); add(G.sph, M.leaf, mtx(0, 2.1, 0, 0, 0.35, 0.4, 0.32), '#a07a5a'); add(G.sph, M.leaf, mtx(0, 2.65, 0, 0, 0.32, 0.3, 0.3), '#a07a5a');
    for (const s of [-1, 1]) { add(G.sph, M.white, mtx(s * 0.15, 2.7, 0.22, 0, 0.16, 0.16, 0.12), '#f8e8a0'); add(G.sph, M.black, mtx(s * 0.15, 2.7, 0.32, 0, 0.1, 0.1, 0.05)); add(G.sph, M.leaf, mtx(s * 0.28, 2.95, 0, 0, 0.14, 0.18, 0.06), '#c8907a'); }
    return 0.7;
  });
  P('chocoBar', true, (r, M, ctx, add) => { for (let k = 0; k < 6; k++) add(G.box, M.white, mtx(-1.25 + (k % 3) * 1.25, 0.2 + Math.floor(k / 3) * 1.25, 0, 0, 1.15, 1.15, 0.5), '#5a2e18'); add(G.box, M.white, mtx(0, 0, -0.3, 0, 4, 2.7, 0.2), '#e8d8b0'); add(G.box, signMat(ctx, 'choco', ['0% CHOCOLATE'], '#d8202a', '#ffffff', 256, 64), mtx(0, 2.75, -0.3, 0, 4, 0.6, 0.05)); return 2.2; });
  P('sariSign', true, (r, M, ctx, add) => { add(G.cyl, M.wood, mtx(0, 0, 0, 0, 0.12, 2.2, 0.12)); add(G.box, signMat(ctx, 'bawal', ['BAWAL TUMAWID', 'NAKAMAMATAY!'], '#ffffff', '#d8202a', 256, 128), mtx(0, 2, 0, 0, 1.8, 0.9, 0.05)); return 0.8; });

  // ---------------------------------------------------------------- walls
  W.SWALL = {
    tarp: (g, w, h) => { g.fillStyle = '#2a64d8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.18)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 2, h); g.fillStyle = '#f4f4f4'; for (let x = 8; x < w; x += 64) { g.beginPath(); g.arc(x, 8, 3, 0, 7); g.fill(); } },
    neon: (g, w, h, col) => { g.fillStyle = '#121018'; g.fillRect(0, 0, w, h); const cs = ['#ff3fa4', '#3fe0ff', '#ffd23f']; for (let k = 0; k < 3; k++) { g.fillStyle = cs[(k + (col === '#555' ? 1 : 0)) % 3]; g.fillRect(0, 10 + k * 18, w, 4); } },
    hedge: (g, w, h) => { g.fillStyle = '#3e7a2e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? '#4e9a3c' : '#2e6a24'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 0, 7); g.fill(); } },
    torii: (g, w, h) => { g.fillStyle = '#e8501a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 8, w, 8); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 10, 3, h - 18); },
    stall: (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#ffffff' : '#e8241a'; g.fillRect(x, 0, 32, h); } g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 10, w, 10); },
    marble: (g, w, h) => { g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18; i++) { g.strokeStyle = `rgba(90,90,100,${0.2 + Math.random() * 0.3})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); let y = Math.random() * h; g.moveTo(0, y); for (let x = 0; x < w; x += 16) { y += (Math.random() - 0.5) * 8; g.lineTo(x, y); } g.stroke(); } },
    dancheong: (g, w, h) => { g.fillStyle = '#2a7a5a'; g.fillRect(0, 0, w, h); const cs = ['#e8302a', '#ffd23f', '#3a6ad8', '#f4f4f4']; for (let x = 0; x < w; x += 32) for (let k = 0; k < 4; k++) { g.fillStyle = cs[k]; g.fillRect(x + 4 + k * 6, 12, 4, h - 24); } g.fillStyle = '#8a2a1a'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); },
    snow: (g, w, h) => { g.fillStyle = '#eef4fa'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8d8e8'; for (let x = 0; x < w; x += 8) g.fillRect(x, h - 10 - Math.sin(x * 0.1) * 4, 8, 10); },
    tires: (g, w, h) => { g.fillStyle = '#1a1a1e'; g.fillRect(0, 0, w, h); for (let x = 16; x < w; x += 32) for (let y = 16; y < h; y += 32) { g.strokeStyle = (x / 32 | 0) % 2 ? '#e8302a' : '#f4f4f4'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); } },
    bamboo2: (g, w, h) => { g.fillStyle = '#c8b070'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 12) { g.fillStyle = x % 24 ? '#a89050' : '#b8a060'; g.fillRect(x, 0, 10, h); } g.fillStyle = '#5a3a1a'; g.fillRect(0, 20, w, 5); g.fillRect(0, 44, w, 5); },
    jeepney: (g, w, h) => { const cs = ['#e8241a', '#ffd23f', '#2a6ad8', '#3ac88a', '#ff7ab0']; for (let x = 0; x < w; x += 16) { g.fillStyle = cs[(x / 16) % 5]; g.fillRect(x, 0, 16, h); } g.fillStyle = '#d8dce2'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); },
    chili: (g, w, h) => { g.fillStyle = '#2a7a2a'; g.fillRect(0, 0, w, h); for (let x = 10; x < w; x += 28) { g.fillStyle = '#e8241a'; g.beginPath(); g.ellipse(x, h / 2, 6, 20, 0.3, 0, 7); g.fill(); } },
    choco: (g, w, h) => { g.fillStyle = '#5a2e18'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a1a0a'; g.lineWidth = 3; for (let x = 0; x < w; x += 32) g.strokeRect(x + 2, 4, 28, h - 8); },
    sand: (g, w, h) => { g.fillStyle = '#e8d8a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8b080'; for (let x = 0; x < w; x += 4) g.fillRect(x, h - 6 - Math.random() * 6, 4, 12); for (let x = 0; x < w; x += 64) { g.fillStyle = '#ff4a4a'; g.fillRect(x, 0, 32, 6); } },
  };
  // the world builder only knows its own wall types; teach it ours
  W.SWALL.rail2 = W.SWALL.neon;

  // export helpers for the next part of this file
  W._S = { std, glowM, textTex, signMat, pickOf, FONT };
})();

// ================================================================ obstacles, crossings and set-pieces
(function () {
  const T = THREE, W = World;
  const { G, mesh, ctex } = W._h(); const { std, glowM, textTex, pickOf } = W._S;
  const phys = (c, env, o) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: 0.35, clearcoat: 0.8, envMap: env }, o || {}));
  const face = (lines, bg, fg, w, h) => new T.MeshBasicMaterial({ map: textTex(lines, bg, fg, w || 256, h || 128) });

  // ---- wobblers: things on the road you bump into (scatter = gets knocked flying and respawns) ----
  W.SOBS = {
    maneki: ({ env }) => { const g = new T.Group(), wh = phys('#f8f4ec', env), red = phys('#d8202a', env), gold = phys('#e8b830', env, { metalness: 0.8 });
      g.add(mesh(G.sph, wh, 0, 1.1, 0, 1.1, 1.1, 1.0)); g.add(mesh(G.sph, wh, 0, 2.5, 0.1, 0.85, 0.75, 0.8)); for (const s of [-1, 1]) g.add(mesh(G.cone, wh, s * 0.5, 3.0, 0.1, 0.35, 0.6, 0.3));
      const paw = mesh(G.sph, wh, 0.75, 3.1, 0.4, 0.3, 0.45, 0.3); g.add(paw); g.add(mesh(G.box, red, 0, 1.85, 0.75, 1.2, 0.18, 0.3)); g.add(mesh(G.sph, gold, 0, 1.6, 0.95, 0.28, 0.28, 0.12));
      g.add(mesh(G.box, gold, -0.6, 0.9, 0.8, 0.5, 0.7, 0.12)); for (const s of [-1, 1]) g.add(mesh(G.box, std('#1a1a1a'), s * 0.3, 2.6, 0.82, 0.25, 0.06, 0.05));
      return { g, r: 1.2, kind: 'maneki' }; },
    kokeshi: ({ env }) => { const g = new T.Group(), wood = std('#e8c890'), red = std(pickOf(Math.random, ['#d8202a', '#2a6ad8', '#e8608a'])), blk = std('#1a1a1a');
      g.add(mesh(G.cyl, wood, 0, 0, 0, 1.3, 2.6, 1.3)); g.add(mesh(G.cyl, red, 0, 0.6, 0, 1.36, 1.3, 1.36)); g.add(mesh(G.sph, wood, 0, 3.4, 0, 1.0, 0.95, 1.0)); g.add(mesh(G.sph, blk, 0, 3.7, -0.15, 1.02, 0.75, 0.95));
      for (const s of [-1, 1]) g.add(mesh(G.box, blk, s * 0.3, 3.35, 0.95, 0.25, 0.05, 0.05)); g.add(mesh(G.sph, red, 0, 3.0, 0.92, 0.1, 0.06, 0.05));
      return { g, r: 1.0, kind: 'kokeshi' }; },
    tanuki: ({ env }) => { const g = new T.Group(), clay = std('#7a5a3a'), lt = std('#d8c8a8'), hat = std('#a08a5a');
      g.add(mesh(G.sph, clay, 0, 1.4, 0, 1.3, 1.4, 1.2)); g.add(mesh(G.sph, lt, 0, 1.2, 0.7, 0.95, 0.95, 0.6)); g.add(mesh(G.sph, clay, 0, 3.0, 0, 0.8, 0.75, 0.75)); g.add(mesh(G.cyl, hat, 0, 3.4, 0, 1.9, 0.2, 1.9)); g.add(mesh(G.cone, hat, 0, 3.5, 0, 1.2, 0.7, 1.2));
      g.add(mesh(G.box, std('#f4f0e0'), 0.9, 1.6, 0.3, 0.5, 0.7, 0.4)); return { g, r: 1.4, kind: 'tanuki' }; },
    gacha: ({ env }) => { const g = new T.Group(); const c = pickOf(Math.random, ['#ff4a6a', '#3fb0ff', '#ffd23f', '#6ad86a']); const top = phys(c, env, { transparent: true, opacity: 0.75 }), bot = phys('#f4f4f4', env);
      g.add(mesh(G.sph, bot, 0, 0.75, 0, 0.75, 0.75, 0.75)); const t2 = new T.Mesh(new T.SphereGeometry(0.77, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), top); t2.position.y = 0.75; g.add(t2); return { g, r: 0.75, kind: 'gacha', scatter: true }; },
    stool: () => { const g = new T.Group(); const red = std(pickOf(Math.random, ['#e8241a', '#e8241a', '#2a6ad8']), { roughness: 0.4 });
      g.add(mesh(G.cyl, red, 0, 0.85, 0, 1.0, 0.12, 1.0)); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78; const l = mesh(G.box, red, Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35, 0.12, 0.88, 0.12); l.rotation.z = Math.cos(a) * 0.15; g.add(l); } return { g, r: 0.6, kind: 'stool', scatter: true }; },
    jangseung: () => { const g = new T.Group(), wood = std('#8a6a4a'); g.add(mesh(G.cyl, wood, 0, 0, 0, 1.3, 4.6, 1.3)); g.add(mesh(G.cyl, std('#1a1a1a'), 0, 4.6, 0, 1.6, 0.7, 1.6));
      const tx = ctex(256, 256, (c) => { c.fillStyle = '#8a6a4a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; for (const x of [70, 186]) { c.beginPath(); c.arc(x, 80, 38, 0, 7); c.fill(); } c.fillStyle = '#111'; for (const x of [80, 196]) { c.beginPath(); c.arc(x, 86, 18, 0, 7); c.fill(); } c.lineWidth = 10; c.strokeStyle = '#111'; c.beginPath(); c.moveTo(40, 30); c.lineTo(110, 50); c.moveTo(216, 30); c.lineTo(146, 50); c.stroke(); c.fillStyle = '#fff'; c.fillRect(54, 160, 148, 46); c.fillStyle = '#111'; for (let x = 54; x < 202; x += 30) c.fillRect(x, 160, 5, 46); });
      const f = mesh(G.plane, new T.MeshBasicMaterial({ map: tx }), 0, 3.3, 0.66, 1.25, 1.6, 1); g.add(f); return { g, r: 1.0, kind: 'jangseung' }; },
    snowman: () => { const g = new T.Group(), sn = std('#f8fbff', { roughness: 0.9 }); g.add(mesh(G.sph, sn, 0, 0.9, 0, 1.0, 0.95, 1.0)); g.add(mesh(G.sph, sn, 0, 2.2, 0, 0.7, 0.68, 0.7)); g.add(mesh(G.cone, std('#ff7a1a'), 0, 2.25, 0.6, 0.12, 0.6, 0.12)); g.children[2].rotation.x = Math.PI / 2; g.add(mesh(G.cyl, std('#d8202a'), 0, 2.75, 0, 0.7, 0.5, 0.7));
      return { g, r: 1.0, kind: 'snowman', scatter: true }; },
    fineSign: () => { const g = new T.Group(); g.add(mesh(G.box, std('#ffd21a'), 0, 0, 0, 1.6, 0.25, 1.0)); g.add(mesh(G.cyl, std('#b8bcc4', { metalness: 0.7 }), 0, 0, 0, 0.15, 2.4, 0.15));
      const p = mesh(G.plane, face(pickOf(Math.random, [['NO DURIANS', '$500'], ['NO GUM', '$1000'], ['NO KARTS?', '(OK FINE)']]), '#ffffff', '#c8102e'), 0, 2.2, 0.08, 1.6, 0.8, 1); g.add(p); const b = p.clone(); b.rotation.y = Math.PI; b.position.z = -0.08; g.add(b);
      return { g, r: 0.6, kind: 'fineSign', scatter: true }; },
    tissue: () => { const g = new T.Group(); g.add(mesh(G.box, std('#f8f8ff', { roughness: 0.6 }), 0, 0, 0, 1.4, 0.55, 0.9)); g.add(mesh(G.box, std('#ff7ab0'), 0, 0.55, 0, 0.6, 0.12, 0.25)); return { g, r: 0.7, kind: 'tissue', scatter: true }; },
    basketball: ({ env }) => { const g = new T.Group(), o = phys('#e8681a', env, { clearcoat: 0.2, roughness: 0.6 }), ln = std('#1a1a1a'); g.add(mesh(G.sph, o, 0, 1.0, 0, 1.0, 1.0, 1.0));
      for (const ry of [0, Math.PI / 2]) { const t = new T.Mesh(new T.TorusGeometry(1.01, 0.04, 6, 32), ln); t.position.y = 1.0; t.rotation.y = ry; g.add(t); } const eq = new T.Mesh(new T.TorusGeometry(1.01, 0.04, 6, 32), ln); eq.position.y = 1.0; eq.rotation.x = Math.PI / 2; g.add(eq);
      return { g, r: 1.0, kind: 'basketball', scatter: true }; },
    tarsierBig: () => { const g = new T.Group(), fur = std('#a07a5a', { roughness: 1 }), eye = std('#f8e8a0', { roughness: 0.2 }), blk = std('#111');
      g.add(mesh(G.sph, fur, 0, 1.3, 0, 1.1, 1.3, 1.0)); g.add(mesh(G.sph, fur, 0, 3.0, 0, 1.0, 0.95, 0.95)); for (const s of [-1, 1]) { g.add(mesh(G.sph, eye, s * 0.45, 3.1, 0.7, 0.5, 0.5, 0.35)); g.add(mesh(G.sph, blk, s * 0.45, 3.1, 1.0, 0.3, 0.3, 0.12)); g.add(mesh(G.sph, std('#c8907a'), s * 0.85, 3.7, 0, 0.4, 0.5, 0.12)); }
      return { g, r: 1.2, kind: 'tarsier' }; },
    fugu: () => { const g = new T.Group(), y = std('#f0c040'); g.add(mesh(G.sph, y, 0, 1.0, 0, 1.0, 0.9, 0.9)); for (let k = 0; k < 18; k++) { const a = Math.random() * 6.28, b = Math.random() * 3.14; const sp = mesh(G.cone, y, Math.sin(b) * Math.cos(a), 1.0 + Math.cos(b) * 0.9, Math.sin(b) * Math.sin(a) * 0.9, 0.12, 0.4, 0.12); sp.lookAt(sp.position.x * 3, (sp.position.y - 1) * 3 + 1, sp.position.z * 3); sp.rotateX(Math.PI / 2); g.add(sp); }
      for (const s of [-1, 1]) g.add(mesh(G.sph, std('#111'), 0.85, 1.25, s * 0.35, 0.14, 0.14, 0.14)); return { g, r: 1.0, kind: 'fugu', scatter: true }; },
  };

  // ---- crossing hazards: groups that cross the road on a timer ----
  // build(spin) adds the model to `spin`; anim(u, t, dt, speed) wiggles it. n units, lateral gap, time lag between units.
  W.SROLL = {
    crowd: { n: 8, gap: 2.2, lag: 0.25, speed: 6, rad: 1.4, period: 16, anim: (u, t) => { u.spin.position.y = Math.abs(Math.sin(t * 7 + u.off * 3)) * 0.12; },
      build: (sp, { k }) => { const umb = std(k % 4 === 3 ? '#ff7ab0' : '#1a1a1e', { roughness: 0.5 }); const c = mesh(G.cone, umb, 0, 2.6, 0, 2.4, 0.7, 2.4); sp.add(c); sp.add(mesh(G.cyl, std('#888'), 0, 0, 0, 0.08, 2.7, 0.08)); sp.add(mesh(G.cyl, std(pickOf(Math.random, ['#2a2a3a', '#3a3a4a', '#4a3a3a'])), 0, 0, 0, 0.9, 1.9, 0.9)); } },
    pearl: { n: 5, gap: 3.2, lag: 0.9, speed: 12, rad: 1.9, period: 14, anim: (u, t, dt, sp) => { u.spin.rotation.x += sp * dt / 1.6; },
      build: (sp, { env }) => { const m = new T.MeshPhysicalMaterial({ color: '#2a1408', roughness: 0.1, clearcoat: 1, transmission: 0.0, envMap: env }); sp.add(mesh(G.sph, m, 0, 0, 0, 1.6, 1.6, 1.6)); sp.position.y = 1.6; } },
    cat: { n: 4, gap: 2.6, lag: 1.6, speed: 4, rad: 1.1, period: 20, anim: (u, t) => { u.spin.rotation.z = Math.sin(t * 9 + u.off) * 0.08; if (u.spin.userData.tail) u.spin.userData.tail.rotation.x = Math.sin(t * 4 + u.off) * 0.6; },
      build: (sp, { k }) => { const c = std(['#e8903a', '#8a8a90', '#2a2a2e', '#f4f0e8'][k % 4], { roughness: 1 }); sp.add(mesh(G.sph, c, 0, 0.7, 0, 0.45, 0.4, 0.8)); sp.add(mesh(G.sph, c, 0, 1.05, 0.75, 0.33, 0.3, 0.3)); for (const s of [-1, 1]) sp.add(mesh(G.cone, c, s * 0.17, 1.28, 0.78, 0.14, 0.24, 0.12)); for (const x of [-0.25, 0.25]) for (const z of [-0.45, 0.45]) sp.add(mesh(G.cyl, c, x, 0, z, 0.14, 0.45, 0.14)); const tl = new T.Group(); tl.position.set(0, 0.9, -0.75); tl.add(mesh(G.cyl, c, 0, 0, 0, 0.1, 0.9, 0.1)); sp.add(tl); sp.userData.tail = tl; } },
    monkey: { n: 3, gap: 3, lag: 1.2, speed: 9, rad: 1.2, period: 15, anim: (u, t) => { u.spin.position.y = Math.abs(Math.sin(t * 8 + u.off)) * 0.6; },
      build: (sp) => { const f = std('#8a6a4a', { roughness: 1 }); sp.add(mesh(G.sph, f, 0, 0.9, 0, 0.5, 0.6, 0.45)); sp.add(mesh(G.sph, f, 0, 1.6, 0.1, 0.35, 0.33, 0.33)); sp.add(mesh(G.sph, std('#e8a898'), 0, 1.58, 0.38, 0.22, 0.18, 0.06)); sp.add(mesh(G.sph, std('#ffe060'), 0.45, 1.1, 0.2, 0.15, 0.3, 0.15)); } },
    kimbap: { n: 3, gap: 5, lag: 1.5, speed: 13, rad: 2.6, period: 14, anim: (u, t, dt, sp) => { u.spin.rotation.x += sp * dt / 2.2; },
      build: (sp) => { const nori = std('#1a2a1a', { roughness: 0.6 }), rice = std('#f8f6f0'); const rl = mesh(G.cyl, nori, 0, -1.6, 0, 4.4, 3.2, 4.4); rl.rotation.z = Math.PI / 2; rl.position.set(-1.6, 0, 0); sp.add(rl); const cap = mesh(G.cyl, rice, 1.62, 0, 0, 4.0, 0.05, 4.0); cap.rotation.z = Math.PI / 2; sp.add(cap); for (const [c, y, z] of [['#ff8a1a', 0.5, 0], ['#3aa84a', -0.5, 0.4], ['#ffd23f', 0, -0.6], ['#e8402a', -0.6, -0.4]]) { const f = mesh(G.box, std(c), 1.64, y, z, 0.02, 0.45, 0.45); sp.add(f); } sp.position.y = 2.2; } },
    crab: { n: 5, gap: 2.4, lag: 0.5, speed: 7, rad: 1.4, period: 13, anim: (u, t) => { const c = u.spin.userData.claws; if (c) c.forEach((cl, j) => cl.rotation.z = Math.sin(t * 10 + j * 2 + u.off) * 0.5); u.spin.rotation.y = Math.PI / 2 + Math.sin(t * 6 + u.off) * 0.1; }, // crabs cross sideways, obviously
      build: (sp, { env }) => { const red = phys('#e8402a', env, { roughness: 0.4 }); sp.add(mesh(G.sph, red, 0, 0.6, 0, 1.0, 0.45, 0.75)); const claws = []; for (const s of [-1, 1]) { const cl = new T.Group(); cl.position.set(s * 1.0, 0.8, 0.4); cl.add(mesh(G.sph, red, s * 0.3, 0.2, 0.2, 0.35, 0.28, 0.25)); sp.add(cl); claws.push(cl); for (let j = 0; j < 3; j++) { const l = mesh(G.box, red, s * (0.8 + j * 0.05), 0, -0.3 + j * 0.3, 0.6, 0.1, 0.1); l.rotation.z = s * 0.6; sp.add(l); } sp.add(mesh(G.sph, std('#111'), s * 0.25, 1.15, 0.5, 0.12, 0.12, 0.12)); } sp.userData.claws = claws; } },
    pony: { n: 2, gap: 4, lag: 2.2, speed: 8, rad: 2.0, period: 17, anim: (u, t) => { u.spin.position.y = Math.abs(Math.sin(t * 6 + u.off)) * 0.25; },
      build: (sp, { k }) => { const c = std(['#7a4a2a', '#c8a070', '#3a2a1a'][k % 3], { roughness: 0.9 }); sp.add(mesh(G.box, c, 0, 1.0, 0, 0.8, 0.8, 1.8)); for (const x of [-0.25, 0.25]) for (const z of [-0.7, 0.7]) sp.add(mesh(G.box, c, x, 0, z, 0.2, 1.05, 0.2)); const n2 = mesh(G.box, c, 0, 1.5, 1.0, 0.4, 0.9, 0.4); n2.rotation.x = -0.5; sp.add(n2); sp.add(mesh(G.box, c, 0, 2.0, 1.35, 0.35, 0.36, 0.7)); sp.add(mesh(G.box, std('#111'), 0, 1.7, 0.85, 0.08, 0.9, 0.35)); } },
    otter: { n: 6, gap: 1.6, lag: 0.45, speed: 5, rad: 1.0, period: 19, anim: (u, t) => { u.spin.position.y = Math.abs(Math.sin(t * 9 + u.off * 4)) * 0.18; u.spin.rotation.x = Math.sin(t * 9 + u.off * 4) * 0.08; }, // the famous Singapore otter family
      build: (sp, { k }) => { const f = std('#6a4a32', { roughness: 0.8 }), s = k === 0 ? 1.25 : 0.85; sp.add(mesh(G.sph, f, 0, 0.45 * s, 0, 0.42 * s, 0.38 * s, 0.95 * s)); sp.add(mesh(G.sph, f, 0, 0.6 * s, 0.85 * s, 0.32 * s, 0.3 * s, 0.32 * s)); sp.add(mesh(G.sph, std('#c8a888'), 0, 0.5 * s, 1.08 * s, 0.18 * s, 0.14 * s, 0.1 * s)); sp.add(mesh(G.cone, f, 0, 0.35 * s, -1.2 * s, 0.25 * s, 0.9 * s, 0.25 * s)); sp.children[3].rotation.x = -Math.PI / 2; } },
    suitcase: { n: 4, gap: 3.4, lag: 1.1, speed: 10, rad: 1.6, period: 14, anim: (u, t) => { u.spin.rotation.z = Math.sin(t * 14 + u.off) * 0.08; },
      build: (sp, { k }) => { const c = phys(['#ffd21a', '#3a9ae8', '#e8302a', '#c85ad8'][k % 4], null, { roughness: 0.3 }); sp.add(mesh(G.box, c, 0, 0.25, 0, 1.0, 1.6, 0.6)); sp.add(mesh(G.box, std('#222'), 0, 1.85, 0, 0.5, 0.6, 0.06)); for (const x of [-0.35, 0.35]) sp.add(mesh(G.sph, std('#222'), x, 0.15, 0, 0.14, 0.14, 0.14)); sp.add(mesh(G.box, std('#f4f4f4'), 0.2, 1.0, 0.31, 0.35, 0.25, 0.02)); } },
    kalesa: { n: 1, gap: 0, lag: 0, speed: 7, rad: 3.0, period: 18, anim: (u, t) => { u.spin.position.y = Math.abs(Math.sin(t * 7)) * 0.08; },
      build: (sp) => { const red = std('#c8202a'), wood = std('#6a4a2a'); for (const s of [-1, 1]) { const w = mesh(G.cyl, wood, s * 1.0, 0.85, -0.6, 1.7, 0.12, 1.7); w.rotation.z = Math.PI / 2; sp.add(w); } sp.add(mesh(G.box, red, 0, 0.9, -0.6, 1.8, 1.0, 2.0)); sp.add(mesh(G.box, std('#f4f0e0'), 0, 2.1, -0.6, 2.0, 0.12, 2.2)); const hb = std('#5a3a20'); sp.add(mesh(G.box, hb, 0, 1.1, 2.0, 0.7, 0.8, 1.6)); for (const x of [-0.22, 0.22]) for (const z of [1.5, 2.5]) sp.add(mesh(G.box, hb, x, 0, z, 0.16, 1.1, 0.16)); const nk = mesh(G.box, hb, 0, 1.7, 2.9, 0.32, 0.9, 0.32); nk.rotation.x = -0.5; sp.add(nk); } },
    tarsier: { n: 3, gap: 2.4, lag: 0.9, speed: 9, rad: 1.0, period: 15, anim: (u, t) => { u.spin.position.y = Math.max(0, Math.sin(t * 7 + u.off)) * 1.4; }, // they hop
      build: (sp) => { const f = std('#a07a5a', { roughness: 1 }); sp.add(mesh(G.sph, f, 0, 0.6, 0, 0.45, 0.55, 0.4)); sp.add(mesh(G.sph, f, 0, 1.3, 0, 0.42, 0.4, 0.4)); for (const s of [-1, 1]) { sp.add(mesh(G.sph, std('#f8e8a0'), s * 0.18, 1.35, 0.3, 0.2, 0.2, 0.14)); sp.add(mesh(G.sph, std('#111'), s * 0.18, 1.35, 0.42, 0.12, 0.12, 0.05)); } } },
  };

  // comedy hit messages + how hard each new thing knocks you (1 = normal spin)
  W.SHIT = {
    maneki: ['Waved at by a Lucky Cat. Lucky… for someone.', 0.6], kokeshi: ['Bonked by a kokeshi doll. She did not blink.', 0.6], tanuki: ['A tanuki statue: excellent hat, terrible traffic sense.', 0.6],
    gacha: ['Capsule toy! You got… a tiny traffic cone.', 0.4], stool: ['Plastic stool! Someone was sitting there.', 0.4], jangseung: ['The village guardian disapproves of your driving.', 0.7],
    snowman: ['Snowman down! He will be rebuilt.', 0.5], fineSign: ['That will be a $500 fine.', 0.4], tissue: ['You hit a choped seat! Very rude.', 0.3], basketball: ['Rebound! Nice hands.', 0.5],
    tarsier: ['The tarsier stared. You blinked first.', 0.6], fugu: ['Puffer fish! Thankfully not the spicy kind.', 0.5],
    crowd: ['Scramble crossing! 3,000 people, 3,000 umbrellas.', 0.6], pearl: ['Flattened by a tapioca pearl the size of a car!', 1.2], cat: ['The cats do not hurry. Ever.', 0.4], monkey: ['A macaque stole your snack!', 0.6],
    kimbap: ['Rolled over by a giant kimbap!', 1.2], crab: ['Pinched! Crabs only go sideways.', 0.6], pony: ['A Jeju pony had right of way.', 0.7], otter: ['The otter family has priority in Singapore.', 0.4],
    suitcase: ['Runaway luggage! Gate 3 is that way.', 0.8], kalesa: ['Beep beep… clip clop! The kalesa wins.', 1.0],
  };
  W.SHIT_GENTLE = new Set(['tissue', 'stool', 'gacha', 'fineSign', 'cat', 'otter', 'basketball', 'snowman', 'fugu', 'crowd', 'maneki', 'kokeshi', 'tanuki', 'jangseung', 'tarsier']);

  // ---- set-pieces: one big animated comedy scene per stage, placed beside the road ----
  const SP = (lines, bg, fg, w, h, night) => { const m = new T.MeshBasicMaterial({ map: textTex(lines, bg, fg, w || 512, h || 128), color: new T.Color(night ? 1.6 : 1.15, night ? 1.6 : 1.15, night ? 1.6 : 1.15), side: T.DoubleSide }); return m; };
  const board = (g, lines, bg, fg, x, y, z, w, h, night) => { const p = mesh(G.plane, SP(lines, bg, fg, 512, Math.round(512 * h / w), night), x, y, z, w, h, 1); p.castShadow = false; g.add(p); for (const s of [-1, 1]) g.add(mesh(G.cyl, std('#444'), x + s * w * 0.42, 0, z - 0.1, 0.2, y - h / 2, 0.2)); return p; };
  W.GAGS = {
    hanamiReserve: ({ night }) => { const g = new T.Group(); const tarp = std('#2a64d8', { roughness: 0.5 });
      for (let k = 0; k < 6; k++) g.add(mesh(G.box, tarp, (k % 3 - 1) * 6.2, 0, Math.floor(k / 3) * 5 - 2.5, 0, 5.8, 0.05, 4.6));
      board(g, ['THIS SPOT RESERVED', 'SINCE 5:00 AM'], '#ffffff', '#d8202a', 0, 3.6, -6, 9, 2.4, night);
      const pole = new T.Group(); pole.position.set(8, 0, -4); g.add(pole); pole.add(mesh(G.cyl, std('#e8e0d0'), 0, 0, 0, 0.35, 16, 0.35));
      const carps = []; ['#1a1a24', '#d82a2a', '#2a6ad8'].forEach((c, k) => { const cp = new T.Group(); cp.position.y = 14.5 - k * 2.6; const body = mesh(G.sph, std(c, { roughness: 0.6, side: T.DoubleSide }), 2.6, 0, 0, 2.6, 0.9, 0.9); cp.add(body); cp.add(mesh(G.sph, std('#ffffff'), 4.6, 0.3, 0.6, 0.3, 0.3, 0.2)); pole.add(cp); carps.push(cp); });
      return { g, keep: carps, update: t => carps.forEach((c, k) => { c.rotation.y = Math.sin(t * 1.3 + k) * 0.4; c.rotation.z = Math.sin(t * 3 + k) * 0.12; c.scale.y = 1 + Math.sin(t * 5 + k * 2) * 0.12; }) }; },
    vendingTower: ({ night }) => { const g = new T.Group(); const cols = ['#d8202a', '#f4f4f4', '#2a6ad8', '#1a9a4a', '#f0c020'];
      for (let y = 0; y < 3; y++) for (let k = 0; k < 6; k++) { g.add(mesh(G.box, std(cols[(k + y) % 5]), (k - 2.5) * 1.6, y * 2.4, 0, 1.5, 2.3, 1.1)); g.add(mesh(G.box, glowM(['#e8f4ff', '#fff0d0', '#d8ffe8'][(k + y) % 3], night ? 1.8 : 1.2), (k - 2.5) * 1.6, y * 2.4 + 1.0, 0.56, 1.2, 0.9, 0.02)); }
      board(g, ['VENDING MACHINE', 'NO. 4,000,000 · HOT CORN SOUP'], '#111', '#ffd23f', 0, 9.2, 0, 9.5, 1.8, true);
      const dog = new T.Group(); dog.position.set(7, 0, 2); g.add(dog); const br = std('#8a6a3a', { metalness: 0.6, roughness: 0.4 }); dog.add(mesh(G.box, std('#888'), 0, 0, 0, 2, 1.2, 2)); dog.add(mesh(G.sph, br, 0, 2.0, 0, 0.7, 0.8, 1.0)); dog.add(mesh(G.sph, br, 0, 3.0, 0.7, 0.45, 0.45, 0.5)); for (const s of [-1, 1]) dog.add(mesh(G.cone, br, s * 0.25, 3.35, 0.65, 0.18, 0.4, 0.15));
      board(g, ['STILL WAITING', 'FOR YOU'], '#f4f0e0', '#333', 7, 2.0, 3.3, 2.6, 0.9, night);
      return { g }; },
    monkeyOnsen: () => { const g = new T.Group(); const pool = new T.Mesh(new T.CircleGeometry(5, 32), new T.MeshStandardMaterial({ color: '#6ac8d8', roughness: 0.1, metalness: 0.3 })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.15; g.add(pool);
      const rim = new T.Mesh(new T.TorusGeometry(5, 0.7, 8, 32), std('#7a7670')); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.2; g.add(rim);
      const monkeys = []; for (let k = 0; k < 5; k++) { const m = new T.Group(); const a = k / 5 * 6.28; m.position.set(Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8); m.rotation.y = -a + Math.PI / 2; const fur = std('#9a8a7a', { roughness: 1 });
        m.add(mesh(G.sph, fur, 0, 0.7, 0, 0.55, 0.5, 0.5)); m.add(mesh(G.sph, std('#e88a8a'), 0, 0.68, 0.42, 0.3, 0.28, 0.12)); m.add(mesh(G.box, std('#ffffff'), 0, 1.15, 0, 0.6, 0.12, 0.5)); g.add(m); monkeys.push(m); }
      board(g, ['MONKEYS ONLY ♨', 'TOWEL ON HEAD PLEASE'], '#7a2a1a', '#fff4e0', 0, 3.2, -6.5, 7, 1.8);
      const steam = []; const sm = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, depthWrite: false }); for (let k = 0; k < 8; k++) { const s = mesh(G.sph, sm, (Math.random() - 0.5) * 6, 1, (Math.random() - 0.5) * 6, 1.2, 1.2, 1.2); s.castShadow = false; g.add(s); steam.push(s); }
      return { g, keep: monkeys, update: t => { monkeys.forEach((m, k) => m.position.y = -0.25 + Math.sin(t * 1.2 + k) * 0.12); steam.forEach((s, k) => { const p = (t * 0.3 + k / 8) % 1; s.position.y = 0.5 + p * 6; s.material.opacity = 0.3 * (1 - p); s.scale.setScalar(1 + p * 2); }); } }; },
    deerBow: () => { const g = new T.Group(); const fur = std('#b07a4a', { roughness: 0.9 }); g.add(mesh(G.box, std('#7a7670'), 0, 0, 0, 3.6, 0.8, 2)); const dr = new T.Group(); dr.position.y = 0.8; g.add(dr);
      dr.add(mesh(G.box, fur, 0, 2.2, 0, 1.2, 1.2, 3.0)); for (const x of [-0.4, 0.4]) for (const z of [-1.1, 1.1]) dr.add(mesh(G.box, fur, x, 0, z, 0.25, 2.3, 0.25));
      const neck = new T.Group(); neck.position.set(0, 3.0, 1.3); dr.add(neck); neck.add(mesh(G.box, fur, 0, 0, 0, 0.6, 1.8, 0.6)); neck.add(mesh(G.box, fur, 0, 1.8, 0.4, 0.55, 0.55, 1.1)); for (const s of [-1, 1]) neck.add(mesh(G.cyl, std('#e8d8b0'), s * 0.25, 2.1, 0.2, 0.07, 1.1, 0.07));
      board(g, ['PLEASE BOW BACK', 'お辞儀してください'], '#fff4e0', '#8a2a1a', 0, 6.5, -1.5, 6, 1.6);
      return { g, keep: [neck], update: t => { const b = Math.max(0, Math.sin(t * 0.9)); neck.rotation.x = b * 1.1; } }; },
    giantCrab: ({ night }) => { const g = new T.Group(); g.add(mesh(G.box, std('#3a3438'), 0, 0, 0, 12, 8, 4)); const red = std('#e8402a', { roughness: 0.4 }); const cr = new T.Group(); cr.position.set(0, 8.6, 1.8); g.add(cr);
      cr.add(mesh(G.sph, red, 0, 0, 0, 3.2, 1.6, 2.2)); for (const s of [-1, 1]) cr.add(mesh(G.sph, std('#111'), s * 0.9, 1.4, 1.6, 0.35, 0.35, 0.35));
      const legs = []; for (const s of [-1, 1]) { for (let j = 0; j < 3; j++) { const l = new T.Group(); l.position.set(s * 2.8, 0, -0.8 + j * 0.8); l.add(mesh(G.box, red, s * 1.5, 0, 0, 3, 0.35, 0.35)); cr.add(l); legs.push([l, s, j]); } const cl = new T.Group(); cl.position.set(s * 2.6, 0.5, 1.6); cl.add(mesh(G.sph, red, s * 1.3, 0.6, 0.6, 1.0, 0.7, 0.6)); cr.add(cl); legs.push([cl, s, 9]); }
      board(g, ['かに · CRAB', 'EAT UNTIL YOU DROP'], '#d8202a', '#ffffff', 0, 4.2, 2.05, 9, 2.6, night);
      return { g, keep: legs.map(l => l[0]), update: t => legs.forEach(([l, s, j]) => { l.rotation.z = s * (j === 9 ? Math.sin(t * 2) * 0.4 : Math.sin(t * 3 + j) * 0.3); }) }; },
    stinkCloud: ({ night }) => { const g = new T.Group(); g.add(mesh(G.box, std('#c8c8c0'), 0, 0, 0, 4, 1.2, 1.8)); g.add(mesh(G.box, std('#3aa84a'), 0, 3.2, 0, 4.6, 0.15, 2.4));
      board(g, ['臭豆腐 STINKY TOFU', 'THE SMELL IS THE FLAVOUR'], '#1a6a2a', '#d8ff70', 0, 4.4, 0.8, 6, 1.6, night);
      const puffs = []; const pm = new T.MeshBasicMaterial({ color: new T.Color(0.5, 1.4, 0.4), transparent: true, opacity: 0.3, depthWrite: false }); for (let k = 0; k < 10; k++) { const p = mesh(G.sph, pm.clone(), 0, 2, 0, 1, 1, 1); p.castShadow = false; g.add(p); puffs.push(p); }
      return { g, update: t => puffs.forEach((p, k) => { const f = (t * 0.25 + k / 10) % 1; p.position.set(Math.sin(k * 3 + t * 0.5) * (1 + f * 4), 1.5 + f * 7, Math.cos(k * 2) * f * 3); p.scale.setScalar(0.8 + f * 2.5); p.material.opacity = 0.35 * (1 - f); }) }; },
    giantBoba: ({ env }) => { const g = new T.Group(); const cup = new T.Mesh(new T.CylinderGeometry(3.6, 3.0, 10, 24, 1, true), new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.35, envMap: env, side: T.DoubleSide })); cup.position.y = 5; g.add(cup);
      const tea = mesh(G.cyl, std('#d8b890'), 0, 0.2, 0, 6.4, 8, 6.4); g.add(tea); g.add(mesh(G.cyl, std('#f4f4f4'), 0, 10, 0, 7.4, 0.3, 7.4)); const straw = mesh(G.cyl, std('#ff5a8a'), 1, 6, 0, 0.6, 9, 0.6); straw.rotation.z = -0.15; g.add(straw);
      const pearls = []; const pm = new T.MeshPhysicalMaterial({ color: '#2a1408', roughness: 0.1, clearcoat: 1, envMap: env }); for (let k = 0; k < 18; k++) { const p = mesh(G.sph, pm, (Math.random() - 0.5) * 4.4, 0.8 + Math.random() * 2, (Math.random() - 0.5) * 4.4, 0.6, 0.6, 0.6); g.add(p); pearls.push([p, p.position.y, Math.random() * 6]); }
      board(g, ['100% SUGAR?', 'OK!'], '#8a4ad8', '#ffffff', 6, 3, 0, 4, 1.6);
      return { g, keep: pearls.map(p => p[0]), update: t => pearls.forEach(([p, y, ph]) => { p.position.y = y + Math.max(0, Math.sin(t * 0.8 + ph)) * 5; }) }; },
    catTower: () => { const g = new T.Group(); const cats = []; for (let k = 0; k < 7; k++) { const y = [0, 0, 0, 1.6, 1.6, 3.2, 4.8][k], x = [-2, 0, 2, -1, 1, 0, 0][k]; g.add(mesh(G.box, std('#8a7a5a'), x, y, 0, 1.8, 1.6, 1.8));
        const c = std(['#e8903a', '#8a8a90', '#2a2a2e', '#f4f0e8', '#c8a070', '#e8903a', '#2a2a2e'][k], { roughness: 1 }); const cat = new T.Group(); cat.position.set(x, y + 1.6, 0); cat.add(mesh(G.sph, c, 0, 0.35, 0, 0.55, 0.35, 0.4)); cat.add(mesh(G.sph, c, 0.45, 0.55, 0, 0.26, 0.24, 0.26)); for (const s of [-1, 1]) cat.add(mesh(G.cone, c, 0.5, 0.75, s * 0.13, 0.14, 0.2, 0.12)); const tl = mesh(G.cyl, c, -0.45, 0.3, 0, 0.08, 0.7, 0.08); cat.add(tl); g.add(cat); cats.push([cat, tl]); }
      board(g, ['CAT VILLAGE', 'THEY RUN THIS TOWN'], '#2a2a2e', '#ffd23f', 0, 8.6, 0, 6, 1.6, true);
      return { g, keep: cats.map(c => c[0]), update: t => cats.forEach(([c, tl], k) => { tl.rotation.z = Math.sin(t * 2 + k) * 0.6; c.rotation.y = Math.sin(t * 0.4 + k) * 0.3; }) }; },
    teaEggs: () => { const g = new T.Group(); const pot = mesh(G.cyl, std('#1a1a1e', { metalness: 0.6, roughness: 0.4 }), 0, 0, 0, 6, 3, 6); g.add(pot); const eggs = []; for (let k = 0; k < 12; k++) { const e = mesh(G.sph, std('#7a4a2a', { roughness: 0.5 }), (Math.random() - 0.5) * 4, 3, (Math.random() - 0.5) * 4, 0.6, 0.75, 0.6); g.add(e); eggs.push([e, Math.random() * 6]); }
      board(g, ["GRANNY'S FAMOUS", 'TEA EGGS · SINCE FOREVER'], '#fff4d8', '#8a3a1a', 0, 5.6, -3.2, 7, 1.8);
      return { g, keep: eggs.map(e => e[0]), update: t => eggs.forEach(([e, ph]) => { e.position.y = 2.8 + Math.max(0, Math.sin(t * 1.5 + ph)) * 0.8; e.rotation.x = t + ph; }) }; },
    helmetStation: () => { const g = new T.Group(); const yel = std('#ffd21a', { roughness: 0.3 }); const hm = new T.Mesh(new T.SphereGeometry(3.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), yel); hm.position.y = 2; g.add(hm); g.add(mesh(G.cyl, yel, 0, 1.8, 0, 7, 0.4, 7.6)); g.add(mesh(G.box, std('#7a7670'), 0, 0, 0, 5, 1.8, 5));
      board(g, ['HELMETS: MANDATORY', 'ROCKS: NOT INFORMED'], '#ffd21a', '#111', 0, 8, 0, 7, 1.8);
      const rock = mesh(G.dode, std('#8a8680', { roughness: 0.9 }), 0, 6, 0, 0.9, 0.8, 0.9); g.add(rock);
      return { g, keep: [rock], update: t => { const f = (t * 0.5) % 1; rock.position.y = 5.5 - f * f * 3.2 + (f > 0.9 ? 0 : 0); rock.position.x = Math.sin(t) * 0.3; rock.rotation.x = t * 3; } }; },
    ppalliSign: ({ night }) => { const g = new T.Group(); g.add(mesh(G.box, std('#222'), 0, 0, 0, 12, 7, 1.2)); const words = [SP(['빨리빨리!'], '#111', '#ff3fa4', 512, 192, true), SP(['HURRY HURRY!'], '#111', '#3fe0ff', 512, 192, true), SP(['DELIVERY: 7 MIN'], '#111', '#ffd23f', 512, 192, true)];
      const scr = mesh(G.plane, words[0], 0, 3.8, 0.65, 11, 4.2, 1); scr.castShadow = false; g.add(scr);
      const bikes = []; for (let k = 0; k < 3; k++) { const b = new T.Group(); b.position.set(-4 + k * 4, 0, 3); b.add(mesh(G.box, std('#2a2a2e'), 0, 0.3, 0, 0.5, 0.5, 1.5)); b.add(mesh(G.box, std('#d8202a'), 0, 0.8, -0.5, 0.7, 0.6, 0.6)); b.add(mesh(G.box, std('#f4f4f4'), 0, 1.4, -0.5, 0.65, 0.5, 0.55)); g.add(b); bikes.push(b); }
      return { g, keep: [scr, ...bikes], update: t => { scr.material = words[Math.floor(t * 0.8) % 3]; bikes.forEach((b, k) => b.position.y = Math.abs(Math.sin(t * 10 + k)) * 0.06); } }; },
    jangseungPair: () => { const g = new T.Group(); const eyes = []; for (const s of [-1, 1]) { const tt = new T.Group(); tt.position.x = s * 3; g.add(tt); const wood = std('#8a6a4a', { roughness: 0.9 }); tt.add(mesh(G.cyl, wood, 0, 0, 0, 2.4, 9, 2.4)); tt.add(mesh(G.cyl, std('#1a1a1a'), 0, 9, 0, 3, 1.2, 3));
        for (const e of [-1, 1]) { tt.add(mesh(G.sph, std('#f4f4f4'), e * 0.5, 7.2, 1.05, 0.45, 0.5, 0.2)); const pu = mesh(G.sph, std('#111'), e * 0.5, 7.2, 1.22, 0.22, 0.22, 0.08); tt.add(pu); eyes.push([pu, e * 0.5]); }
        tt.add(mesh(G.box, std('#f4f4f4'), 0, 5.8, 1.1, 1.4, 0.4, 0.2)); for (let k = 0; k < 4; k++) tt.add(mesh(G.box, std('#111'), -0.5 + k * 0.33, 5.8, 1.21, 0.04, 0.4, 0.02)); tt.add(mesh(G.cone, wood, 0, 6.4, 1.15, 0.4, 0.8, 0.4)); }
      board(g, ['GUARDIANS ARE WATCHING', 'DRIVE NICELY'], '#8a2a1a', '#ffe8a0', 0, 3, 0.5, 4, 1.4);
      return { g, keep: eyes.map(e => e[0]), update: t => eyes.forEach(([p, x0]) => { p.position.x = x0 + Math.sin(t * 1.4) * 0.18; p.position.y = 7.2 + Math.cos(t * 0.9) * 0.1; }) }; },
    octopusSign: () => { const g = new T.Group(); g.add(mesh(G.box, std('#2a4a8a'), 0, 0, 0, 10, 6, 3)); const pur = std('#b04a8a', { roughness: 0.5 }); g.add(mesh(G.sph, pur, 0, 8.2, 1, 2.6, 2.4, 2.2)); for (const s of [-1, 1]) g.add(mesh(G.sph, std('#111'), s * 0.9, 8, 3.0, 0.35, 0.4, 0.2));
      const arms = []; for (let k = 0; k < 6; k++) { const a = new T.Group(); a.position.set((k - 2.5) * 0.9, 6.4, 1.5); a.add(mesh(G.cyl, pur, 0, -3, 0, 0.5, 3, 0.5)); g.add(a); arms.push(a); }
      board(g, ['LIVE OCTOPUS', '(VERY LIVE)'], '#1a3a8a', '#ffffff', 0, 2.8, 1.55, 8, 2.2);
      return { g, keep: arms, update: t => arms.forEach((a, k) => { a.rotation.z = Math.sin(t * 2 + k) * 0.5; a.rotation.x = Math.cos(t * 1.6 + k) * 0.3; }) }; },
    giantTangerine: () => { const g = new T.Group(); g.add(mesh(G.box, std('#3a3a3e'), 0, 0, 0, 6, 1.2, 6)); const fr = new T.Group(); fr.position.y = 1.2; g.add(fr); fr.add(mesh(G.sph, std('#ff8a1a', { roughness: 0.6 }), 0, 3.2, 0, 3.4, 3.0, 3.4)); fr.add(mesh(G.cyl, std('#5a3a1a'), 0, 6.1, 0, 0.3, 0.6, 0.3)); fr.add(mesh(G.sph, std('#2a8a2a'), 0.7, 6.3, 0, 1.0, 0.2, 0.5));
      for (const s of [-1, 1]) fr.add(mesh(G.sph, std('#111'), s * 1.0, 3.8, 3.1, 0.3, 0.38, 0.15)); fr.add(mesh(G.box, std('#111'), 0, 2.6, 3.25, 1.4, 0.18, 0.1));
      board(g, ['JEJU TANGERINES', 'TAKE ONE (OR FORTY)'], '#ff8a1a', '#ffffff', 0, 2.4, 4, 6, 1.6);
      return { g, keep: [fr], update: t => { fr.rotation.z = Math.sin(t * 1.2) * 0.12; fr.position.y = 1.2 + Math.abs(Math.sin(t * 1.2)) * 0.3; } }; },
    cableCar: ({ S, i, side, wallD }) => { const g = new T.Group(); const L = 60; for (const x of [-L / 2, L / 2]) { g.add(mesh(G.box, std('#7a7a80', { metalness: 0.6 }), x, 0, 0, 1.2, 22, 1.2)); g.add(mesh(G.box, std('#7a7a80'), x, 21, 0, 4, 1, 1)); }
      const cable = mesh(G.box, std('#222'), 0, 21.5, 0, L, 0.15, 0.15); g.add(cable); const cars = []; for (let k = 0; k < 3; k++) { const c = new T.Group(); c.add(mesh(G.cyl, std('#333'), 0, -2.5, 0, 0.1, 2.5, 0.1)); c.add(mesh(G.box, std(['#d8202a', '#ffd21a', '#2a6ad8'][k], { roughness: 0.4 }), 0, -5.3, 0, 2.6, 2.6, 2)); c.add(mesh(G.box, glowM('#cfe8ff', 1.1), 0, -4.4, 1.01, 2.2, 1.0, 0.02)); c.position.y = 21.5; g.add(c); cars.push(c); }
      return { g, keep: cars, update: t => cars.forEach((c, k) => { const f = ((t * 0.04 + k / 3) % 1); c.position.x = -L / 2 + 2 + f * (L - 4); c.rotation.z = Math.sin(t * 2 + k) * 0.05; }) }; },
    fineBoard: ({ night }) => { const g = new T.Group(); g.add(mesh(G.box, std('#c8102e'), 0, 0, 0, 10, 0.6, 1.4)); const p = board(g, ['SINGAPORE IS A FINE CITY', 'NO GUM $1000 · NO DURIAN $500', 'NO FEEDING PIGEONS $500', 'GO FAST: FREE'], '#ffffff', '#c8102e', 0, 6, 0, 10, 6, night);
      const fine = mesh(G.plane, SP(['FINE!'], '#c8102e', '#ffffff', 256, 128, night), 0, 10.6, 0.2, 3.2, 1.6, 1); g.add(fine); return { g, keep: [fine], update: t => { fine.rotation.y = t * 1.5; } }; },
    otterFamily: () => { const g = new T.Group(); g.add(mesh(G.dode, std('#6a6a64', { roughness: 0.9 }), 0, 0, 0, 4.5, 1.6, 3.5)); const ots = []; for (let k = 0; k < 5; k++) { const o = new T.Group(); const s = k === 2 ? 1.4 : 1; o.position.set((k - 2) * 1.5, 1.4, 0); const f = std('#6a4a32', { roughness: 0.8 }); o.add(mesh(G.sph, f, 0, 0.9 * s, 0, 0.45 * s, 0.9 * s, 0.4 * s)); o.add(mesh(G.sph, f, 0, 1.95 * s, 0, 0.36 * s, 0.34 * s, 0.34 * s)); o.add(mesh(G.sph, std('#c8a888'), 0, 1.88 * s, 0.3 * s, 0.2 * s, 0.16 * s, 0.1 * s)); g.add(o); ots.push(o); }
      board(g, ['OTTERS HAVE RIGHT OF WAY', '(THEY ALWAYS HAVE)'], '#2a6a3a', '#ffffff', 0, 6, -1.5, 7, 1.8);
      return { g, keep: ots, update: t => ots.forEach((o, k) => { o.rotation.y = Math.sin(t * 0.8 + k) * 0.6; o.position.y = 1.4 + Math.max(0, Math.sin(t * 2 + k * 1.3)) * 0.3; }) }; },
    chopeHall: ({ night }) => { const g = new T.Group(); g.add(mesh(G.box, std('#e8e4dc'), 0, 7, 0, 16, 0.4, 10)); for (const x of [-7.5, 7.5]) for (const z of [-4.5, 4.5]) g.add(mesh(G.cyl, std('#2a7a5a'), x, 0, z, 0.5, 7, 0.5));
      for (let k = 0; k < 6; k++) { const x = (k % 3 - 1) * 4.6, z = Math.floor(k / 3) * 4 - 2; g.add(mesh(G.cyl, std('#f4f0e8'), x, 0.75, z, 2.4, 0.08, 2.4)); g.add(mesh(G.cyl, std('#888'), x, 0, z, 0.2, 0.75, 0.2)); g.add(mesh(G.box, std('#f8f8ff'), x + 0.3, 0.83, z, 0.5, 0.12, 0.35)); }
      board(g, ['CHOPE! TISSUE = RESERVED', 'LEGALLY BINDING (ALMOST)'], '#ffd23f', '#c8102e', 0, 9.2, 5.1, 10, 2.2, night);
      return { g }; },
    beachBall: () => { const g = new T.Group(); const ball = new T.Group(); g.add(ball); const cs = ['#ff4a4a', '#ffffff', '#3a9ae8', '#ffffff', '#ffd23f', '#ffffff']; cs.forEach((c, k) => { const s = new T.Mesh(new T.SphereGeometry(2.6, 16, 12, k * Math.PI / 3, Math.PI / 3), std(c, { roughness: 0.4 })); ball.add(s); });
      board(g, ['SUNSCREEN: SPF 100', 'MINIMUM'], '#ffd23f', '#e8302a', 5, 2.6, 0, 4, 1.6);
      return { g, keep: [ball], update: t => { const b = Math.abs(Math.sin(t * 2.2)); ball.position.y = 2.6 + b * 6; ball.rotation.x = t * 2; ball.rotation.z = t; ball.scale.y = 1 - (1 - b) * 0.12 * (b < 0.15 ? 1 : 0); } }; },
    carousel: ({ night }) => { const g = new T.Group(); const R = 6; const belt = new T.Mesh(new T.TorusGeometry(R, 0.9, 6, 40), std('#2a2a2e', { metalness: 0.4 })); belt.rotation.x = -Math.PI / 2; belt.position.y = 0.9; g.add(belt); g.add(mesh(G.cyl, std('#b8bcc4', { metalness: 0.7 }), 0, 0, 0, (R - 1) * 2, 1.2, (R - 1) * 2));
      const bags = []; for (let k = 0; k < 10; k++) { const b = mesh(G.box, std(['#ffd21a', '#3a9ae8', '#e8302a', '#2a2a2e', '#c85ad8'][k % 5], { roughness: 0.3 }), 0, 1.4, 0, 1.4, 0.9, 1.0); g.add(b); bags.push(b); }
      board(g, ['BAGGAGE CLAIM', 'YOURS IS THE LAST ONE'], '#101218', '#ffd23f', 0, 6, -R - 1.5, 8, 2, true);
      return { g, keep: bags, update: t => bags.forEach((b, k) => { const a = t * 0.3 + k / 10 * 6.283; b.position.x = Math.cos(a) * R; b.position.z = Math.sin(a) * R; b.rotation.y = -a; }) }; },
    videokeStage: ({ night }) => { const g = new T.Group(); g.add(mesh(G.box, std('#3a2a4a'), 0, 0, 0, 10, 1, 6)); g.add(mesh(G.box, std('#111'), 0, 1, -2.6, 3, 2.6, 0.8)); g.add(mesh(G.box, glowM('#5ad8ff', 1.4), 0, 1.6, -2.15, 2.4, 1.5, 0.02));
      for (const s of [-1, 1]) { g.add(mesh(G.box, std('#111'), s * 4, 1, -2.4, 1.4, 3.6, 1.2)); }
      const lights = []; for (let k = 0; k < 4; k++) { const l = mesh(G.cone, new T.MeshBasicMaterial({ color: ['#ff3fa4', '#3fe0ff', '#ffd23f', '#7aff6a'][k], transparent: true, opacity: 0.25, depthWrite: false }), (k - 1.5) * 2.6, 1, 0, 1.6, 8, 1.6); l.castShadow = false; l.rotation.x = Math.PI; l.position.y = 9; g.add(l); lights.push(l); }
      board(g, ['VIDEOKE: SCORE 100', 'OR SING AGAIN'], '#e8241a', '#ffffff', 0, 7.6, -3.4, 8, 2, night);
      return { g, update: t => lights.forEach((l, k) => { l.rotation.z = Math.sin(t * 2 + k) * 0.5; l.material.opacity = 0.15 + Math.max(0, Math.sin(t * 6 + k * 1.7)) * 0.25; }) }; },
    xmasCountdown: ({ night }) => { const g = new T.Group(); const p = board(g, ['CHRISTMAS IN', '100 DAYS!', '(SEASON STARTS IN SEPT)'], '#0a3a2a', '#ffd23f', 0, 6, 0, 8, 4.2, true);
      const stars = []; for (let k = 0; k < 5; k++) { const st = new T.Group(); st.position.set((k - 2) * 2.2, 9.6, 0.3); for (let j = 0; j < 5; j++) { const a = j / 5 * Math.PI * 2; const pt = mesh(G.cone, new T.MeshBasicMaterial({ color: new T.Color(['#ff3a3a', '#ffd23f', '#3ae0ff', '#ff7ab0', '#7aff6a'][k]).multiplyScalar(2) }), Math.sin(a) * 0.45, Math.cos(a) * 0.45, 0, 0.35, 0.9, 0.2); pt.rotation.z = -a; st.add(pt); } g.add(st); stars.push(st); }
      return { g, keep: stars, update: t => stars.forEach((s, k) => { s.visible = Math.sin(t * 4 + k * 1.3) > -0.3; s.rotation.z = Math.sin(t + k) * 0.2; }) }; },
    carabaoSpa: () => { const g = new T.Group(); const mud = new T.Mesh(new T.CircleGeometry(5, 28), std('#5a4030', { roughness: 0.2, metalness: 0.1 })); mud.rotation.x = -Math.PI / 2; mud.position.y = 0.12; g.add(mud);
      const cb = new T.Group(); g.add(cb); const hide = std('#4a4a50', { roughness: 0.9 }); cb.add(mesh(G.sph, hide, 0, 0.6, 0, 1.6, 1.0, 2.4)); cb.add(mesh(G.sph, hide, 0, 0.9, 2.3, 0.8, 0.7, 0.9)); for (const s of [-1, 1]) { const h = mesh(G.cone, std('#d8ccb0'), s * 0.9, 1.4, 2.2, 0.25, 1.4, 0.25); h.rotation.z = -s * 1.2; cb.add(h); }
      board(g, ['MUD SPA', 'CARABAO ONLY · FREE'], '#5a3a1a', '#fff4d8', 0, 3.2, -5.5, 6, 1.6);
      return { g, keep: [cb], update: t => { cb.position.y = -0.4 + Math.sin(t * 0.8) * 0.2; cb.rotation.y = Math.sin(t * 0.3) * 0.5; } }; },
    chiliTower: () => { const g = new T.Group(); const chilis = []; for (let k = 0; k < 5; k++) { const c = new T.Group(); c.position.set((k - 2) * 2.8, 0, Math.abs(k - 2) * -1.2); const h = 5 + (2 - Math.abs(k - 2)) * 2.4; c.add(mesh(G.sph, std(k === 2 ? '#2a9a2a' : '#e8241a', { roughness: 0.3 }), 0, h / 2, 0, 1.0, h / 2, 1.0)); c.add(mesh(G.cyl, std('#2a7a2a'), 0, h, 0, 0.3, 0.8, 0.3)); g.add(c); chilis.push(c); }
      board(g, ['BICOL EXPRESS', 'SPICY LEVEL: VOLCANO'], '#e8241a', '#ffffff', 0, 2.2, 2.5, 8, 2);
      return { g, keep: chilis, update: t => chilis.forEach((c, k) => { c.rotation.z = Math.sin(t * 1.5 + k) * 0.08; }) }; },
    tarsierWatch: () => { const g = new T.Group(); g.add(mesh(G.cyl, std('#6a4a2a'), 0, 0, 0, 1.4, 6, 1.4)); const head = new T.Group(); head.position.y = 7.6; g.add(head); const fur = std('#a07a5a', { roughness: 1 });
      g.add(mesh(G.sph, fur, 0, 6.6, 0, 1.3, 1.6, 1.2)); head.add(mesh(G.sph, fur, 0, 0.4, 0, 1.4, 1.3, 1.3)); for (const s of [-1, 1]) { head.add(mesh(G.sph, std('#f8e8a0', { roughness: 0.2 }), s * 0.6, 0.6, 1.0, 0.7, 0.7, 0.45)); head.add(mesh(G.sph, std('#111'), s * 0.6, 0.6, 1.4, 0.42, 0.42, 0.15)); head.add(mesh(G.sph, std('#c8907a'), s * 1.25, 1.4, 0, 0.55, 0.7, 0.15)); }
      board(g, ['TARSIERS: PLEASE WHISPER', 'HE CAN TURN HIS HEAD 180°'], '#2a4a1a', '#ffffff', 0, 2.6, 1.8, 7, 1.8);
      return { g, keep: [head], update: t => { head.rotation.y = Math.sin(t * 0.7) * 1.4; } }; },
  };
})();

// ================================================================ the 25 stages
(function () {
  const W = World;
  // theme: merged into track.theme. hazards: appended to the track's hazards. Times of day vary so no two stages share a sky.
  W.STAGES = {
    // ---------------- JAPAN ----------------
    sakura: { theme: { road: '#55505a', roadPaint: { petals: 1, edge: '#ffd0e0' }, curb: ['#ff8ab0', '#ffffff'], wallType: 'tarp',
        sky: ['#7ab0ff', '#ffd6e8', '#fff2f6'], sun: { c: '#ffe8d8', i: 3.0, el: 0.55, az: 0.6 }, poles: true,
        sig: [['hanamiTarp', 3], ['koinobori', 2], ['omikuji', 1.5], ['sakura', 3]], sigGap: 10,
        gags: [{ type: 'hanamiReserve', t: 0.12, side: -1, d: 16, r: 14 }],
        boards: [['RESERVED SINCE 5 AM', '#2a64d8', '#ffffff'], ['BLOSSOM FORECAST: 98% PINK', '#ffffff', '#ff5a8a'], ['PLEASE DO NOT SHAKE THE TREES', '#ffd0e0', '#8a2a4a'], ['DARUMA: 7 FALLS, 8 GET-UPS', '#d8202a', '#ffffff']],
        roadWords: [{ text: '止まれ', c: '#ffffff' }, { text: 'HANAMI\nZONE', c: '#ffc8dc' }] },
      hazards: [{ type: 'wobblers', kind: 'maneki', t: 0.47, n: 3 }, { type: 'wobblers', kind: 'kokeshi', t: 0.88, n: 4 }] },
    shibuya: { theme: { road: '#1e1e26', roadPaint: { edge: '#ffd23f', style: 'solid', center: '#ffd23f' }, curb: ['#ff3fa4', '#3fe0ff'], wallType: 'neon', facade: ['#2a2a3a', '#3a2a40', '#1a2a3a', '#40302a'],
        sig: [['vendingRow', 3], ['gacha', 2], ['craneGame', 2]], sigGap: 8, zebra: [0.3, 0.31, 0.78],
        gags: [{ type: 'vendingTower', t: 0.6, side: 1, d: 14, r: 12 }],
        boards: [['PLEASE WAIT FOR GREEN', '#111111', '#3fe0ff'], ['VENDING MACHINE #4,000,000', '#d8202a', '#ffffff'], ['KARAOKE 24H · ALL YOU CAN SING', '#ff3fa4', '#ffffff'], ['THE 8:15 IS NEVER LATE', '#ffffff', '#1a1a1a']],
        roadWords: [{ text: '止まれ' }, { text: 'NO\nRUNNING', c: '#ffd23f' }] },
      hazards: [{ type: 'roll', kind: 'crowd', t: 0.305 }, { type: 'wobblers', kind: 'gacha', t: 0.66, n: 6 }, { type: 'wobblers', kind: 'cone', t: 0.15, n: 4 }] },
    fuji: { theme: { road: '#5a564c', roadPaint: { edge: '#f4f4f4', style: 'double', center: '#ffcc00' }, curb: ['#ffffff', '#2a6cd6'], wallType: 'hedge',
        sig: [['teaHedge', 4], ['pine', 1], ['koinobori', 0.6]], sigGap: 11,
        gags: [{ type: 'monkeyOnsen', t: 0.4, side: -1, d: 16, r: 9 }],
        boards: [['FUJI VIEW GUARANTEED*', '#2a6cd6', '#ffffff'], ['*WEATHER PERMITTING', '#ffffff', '#2a6cd6'], ['ONSEN: TOWEL ON HEAD', '#7a2a1a', '#fff4e0'], ['BULLET TRAIN 1 MIN LATE = NEWS', '#f4f6f8', '#1a4ac8']],
        roadWords: [{ text: '富士山\n↑', c: '#ffffff' }] },
      hazards: [{ type: 'wobblers', kind: 'kokeshi', t: 0.52, n: 4 }, { type: 'geyser', t: 0.86, lat: -0.25 }, { type: 'wobblers', kind: 'tanuki', t: 0.08, n: 3 }] },
    kyoto: { theme: { road: '#6a5a4a', roadPaint: { leaves: 1, edge: '#e8d8b0', style: 'none' }, curb: ['#e8501a', '#f4ecd8'], wallType: 'torii',
        sig: [['toriiSmall', 4], ['senbeiStand', 1.5], ['maple', 2], ['stoneLantern', 1]], sigGap: 7, sigDensity: 0.85,
        toriiOver: [0.2, 0.215, 0.23, 0.245, 0.26, 0.275, 0.29, 0.68, 0.695, 0.71, 0.725],
        gags: [{ type: 'deerBow', t: 0.55, side: 1, d: 12, r: 7 }],
        boards: [['DEER WILL BOW. DEER WILL ALSO STEAL.', '#fff4e0', '#8a2a1a'], ['SHIKA SENBEI ¥200', '#e8501a', '#ffffff'], ['10,000 GATES (WE COUNTED)', '#1a1a1a', '#e8501a'], ['PLEASE BOW BACK', '#f4ecd8', '#3a2a1a']],
        roadWords: [{ text: 'DEER\nX-ING', c: '#ffe8a0' }, { text: '徐行' }] },
      hazards: [{ type: 'deer', t: 0.62 }, { type: 'wobblers', kind: 'stoneLantern', t: 0.85, n: 3 }, { type: 'wobblers', kind: 'tanuki', t: 0.4, n: 2 }] },
    osaka: { theme: { road: '#3a2a2e', roadPaint: { edge: '#ff3040', tint: '#ff3040' }, curb: ['#ff3040', '#ffd23f'], wallType: 'neon', facade: ['#8a4a3a', '#a85a3a', '#6a3a3a', '#c8783a'],
        sky: ['#2a3a8a', '#ff8a5a', '#ffd08a'], sun: { c: '#ffb070', i: 2.6, el: 0.16, az: 2.6 },
        sig: [['pufferLantern', 2.5], ['stall', 2], ['paperLantern', 1.5]], sigGap: 9,
        gags: [{ type: 'giantCrab', t: 0.25, side: 1, d: 12, r: 10 }],
        boards: [['EAT UNTIL YOU DROP', '#ffd23f', '#d8202a'], ['TAKOYAKI: LAVA INSIDE', '#d8202a', '#ffffff'], ['NANDEYANEN?! (WHY?!)', '#ffffff', '#1a1a1a'], ['NO QUEUE TOO LONG', '#2a2a2a', '#ffd23f']],
        roadWords: [{ text: 'たこ焼き\n注意', c: '#ffd23f' }] },
      hazards: [{ type: 'wobblers', kind: 'fugu', t: 0.12, n: 5 }, { type: 'roll', kind: 'takoyaki', t: 0.82 }] },
    // ---------------- TAIWAN ----------------
    shilin: { theme: { road: '#2e2426', roadPaint: { edge: '#ffd23f', style: 'dots', center: '#ffd23f' }, curb: ['#ff2a2a', '#ffd23f'], wallType: 'stall', facade: ['#3a2a2a', '#4a2a30', '#2a2a3a'],
        sig: [['stinkyTofu', 2], ['stoolStack', 2], ['bobaCup', 1.5], ['craneGame', 1]], sigGap: 8,
        gags: [{ type: 'stinkCloud', t: 0.45, side: -1, d: 10, r: 7 }],
        boards: [['STINKY TOFU: SMELL = FLAVOUR', '#1a6a2a', '#d8ff70'], ['CHICKEN BIGGER THAN YOUR FACE', '#ff8a2a', '#ffffff'], ['BUY 1 BUBBLE TEA, GET 1 BUBBLE TEA', '#ffd23f', '#5a2a10'], ['SCOOTER PARKING: EVERYWHERE', '#2a2a2a', '#ffffff']],
        roadWords: [{ text: '慢', c: '#ffd23f' }, { text: '夜市', c: '#ff7ab0' }] },
      hazards: [{ type: 'wobblers', kind: 'stool', t: 0.6, n: 6 }, { type: 'wobblers', kind: 'stool', t: 0.9, n: 4 }] },
    taipei: { theme: { road: '#30343a', roadPaint: { edge: '#ffffff', style: 'double', center: '#ffd23f' }, curb: ['#d8b890', '#3a1a08'], wallType: 'rail', facade: ['#5a7a8a', '#3a5a6a', '#8a9aa0', '#4a6a5a'],
        sky: ['#3a4450', '#6a7480', '#9aa4b0'], sun: { c: '#c8d0e0', i: 1.4, el: 0.5, az: 1.2 },
        sig: [['bobaCup', 2], ['streetLamp', 1], ['scooterParked', 2]], sigGap: 10,
        gags: [{ type: 'giantBoba', t: 0.35, side: -1, d: 14, r: 9 }],
        boards: [['100% SUGAR? OK!', '#8a4ad8', '#ffffff'], ['LESS ICE · MORE PEARLS', '#d8b890', '#3a1a08'], ['TYPHOON DAY = DAY OFF', '#3a4450', '#ffffff'], ['CONVENIENCE STORE EVERY 50 M', '#2a8a4a', '#ffffff']],
        roadWords: [{ text: '慢' }, { text: 'BOBA\nAHEAD', c: '#d8b890' }] },
      hazards: [{ type: 'roll', kind: 'pearl', t: 0.55 }, { type: 'wobblers', kind: 'mahjong', t: 0.8, n: 3 }] },
    jiufen: { theme: { road: '#3a3230', roadPaint: { style: 'none', edge: '#c0202a' }, curb: ['#c0202a', '#e8d090'], wallType: 'wood',
        sig: [['lanternString', 3], ['catLoaf', 3], ['teahouse', 1.5]], sigGap: 8,
        gags: [{ type: 'catTower', t: 0.3, side: 1, d: 10, r: 6 }],
        boards: [['CAT CROSSING: THEY WILL NOT HURRY', '#2a2a2e', '#ffd23f'], ['NO, THIS IS NOT A FAMOUS ANIME TOWN', '#c0202a', '#ffffff'], ['TARO BALLS ↑', '#9a6ad8', '#ffffff'], ['RAIN 200 DAYS A YEAR', '#3a4a5a', '#ffffff']],
        roadWords: [{ text: '貓', c: '#ffd23f' }] },
      hazards: [{ type: 'roll', kind: 'cat', t: 0.5 }, { type: 'wobblers', kind: 'lantern', t: 0.75, n: 4 }] },
    sunmoon: { theme: { road: '#4c5058', roadPaint: { edge: '#f4f4f4', style: 'dash', center: '#3ac88a' }, curb: ['#3ac88a', '#ffffff'], wallType: 'hedge', poles: false,
        sky: ['#8ab4e0', '#d8e4ec', '#f4ece0'], sun: { c: '#ffe8c0', i: 2.6, el: 0.26, az: 0.4 },
        sig: [['bikeRack', 2], ['teaEggPot', 1], ['teaBush', 2]], sigGap: 12,
        gags: [{ type: 'teaEggs', t: 0.7, side: 1, d: 12, r: 7 }],
        boards: [["GRANNY'S TEA EGGS · 50 YEARS", '#fff4d8', '#8a3a1a'], ['DUCKS HAVE RIGHT OF WAY', '#ffffff', '#ff8a1a'], ['BIKE 30 KM, EAT 30 EGGS', '#3ac88a', '#ffffff'], ['SUN + MOON = ONE LAKE', '#2a4a8a', '#ffd23f']],
        roadWords: [{ text: 'DUCKS', c: '#ffd23f' }] },
      hazards: [{ type: 'roll', kind: 'duck', t: 0.15 }, { type: 'wobblers', kind: 'mahjong', t: 0.45, n: 2 }] },
    taroko: { theme: { road: '#6a6c70', roadPaint: { edge: '#ffd21a', style: 'double', center: '#ffd21a' }, curb: ['#ffd21a', '#1a1a1a'], wallType: 'marble', poles: false,
        sig: [['helmetStand', 1.5], ['marbleBlock', 2], ['macaque', 2]], sigGap: 12,
        gags: [{ type: 'helmetStation', t: 0.2, side: -1, d: 12, r: 7 }],
        boards: [['FREE HELMETS · ROCKS DO NOT CARE', '#ffd21a', '#111111'], ['MARBLE EVERYWHERE (EVEN THE TOILETS)', '#e8e6e0', '#3a3a3a'], ['MONKEYS: DO NOT SHARE SNACKS', '#8a6a4a', '#ffffff'], ['落石 FALLING ROCKS', '#ffd21a', '#d8202a']],
        roadWords: [{ text: '落石', c: '#ffd21a' }] },
      hazards: [{ type: 'roll', kind: 'monkey', t: 0.42 }, { type: 'rockfall', t: 0.7, t2: 0.78 }] },
    // ---------------- KOREA ----------------
    seoul: { theme: { road: '#22222a', roadPaint: { edge: '#ffffff', style: 'double', center: '#ffd23f' }, curb: ['#2a6ad8', '#ffffff'], wallType: 'neon', facade: ['#2a3040', '#303a4a', '#3a3a3a', '#202a3a'],
        sig: [['deliveryBike', 2], ['cvsTable', 2], ['neonSign', 1]], sigGap: 9,
        gags: [{ type: 'ppalliSign', t: 0.48, side: 1, d: 13, r: 9 }],
        boards: [['빨리빨리 HURRY HURRY!', '#ff3fa4', '#ffffff'], ['FRIED CHICKEN · 2 AM IS DINNER', '#ffd23f', '#5a2a10'], ['PC BANG OPEN 24H', '#111111', '#3fe0ff'], ['DELIVERY IN 7 MIN (OR 8)', '#d8202a', '#ffffff']],
        roadWords: [{ text: '천천히' }, { text: '빨리', c: '#ff7ab0' }] },
      hazards: [{ type: 'roll', kind: 'kimbap', t: 0.7 }, { type: 'wobblers', kind: 'stool', t: 0.22, n: 4 }] },
    gyeongbok: { theme: { road: '#6e6a62', roadPaint: { leaves: 1, edge: '#e8d8b0', style: 'none' }, curb: ['#c8202a', '#1a4ad8'], wallType: 'dancheong', poles: false,
        sky: ['#3a7ad8', '#e8d4a8', '#f4e4c4'], sun: { c: '#ffd8a0', i: 3.0, el: 0.5, az: 2.2 }, fog: '#e4d8c0', fogDensity: 0.0012,
        sig: [['jangseung', 2], ['hanbokRack', 1.5], ['sotdae', 1.5], ['ginkgo', 2]], sigGap: 9,
        gags: [{ type: 'jangseungPair', t: 0.33, side: -1, d: 11, r: 7 }],
        boards: [['HANBOK = FREE PALACE ENTRY', '#ff7ab0', '#ffffff'], ['PLEASE DO NOT RIDE THE HAETAE', '#f4ecd8', '#8a2a1a'], ['KIMCHI FRIDGE MEGA SALE', '#2a7a5a', '#ffffff'], ['GUARDIANS SEE EVERYTHING', '#8a2a1a', '#ffe8a0']],
        roadWords: [{ text: '천천히' }] },
      hazards: [{ type: 'wobblers', kind: 'jangseung', t: 0.58, n: 4 }] },
    busan: { theme: { road: '#3e3e46', roadPaint: { sand: 1, edge: '#ffffff', style: 'dash', center: '#3a9ae8' }, curb: ['#ffffff', '#3a9ae8'], wallType: 'rail',
        sky: ['#2a2a6a', '#ff7a6a', '#ffc88a'], sun: { c: '#ff9a6a', i: 2.4, el: 0.12, az: 3.6 },
        sig: [['beachUmbrella', 2], ['gamcheonHouse', 2], ['fishTank', 1]], sigGap: 11,
        gags: [{ type: 'octopusSign', t: 0.6, side: 1, d: 12, r: 8 }],
        boards: [['HAEUNDAE: 1 UMBRELLA PER PERSON', '#3a9ae8', '#ffffff'], ['LIVE OCTOPUS (VERY LIVE)', '#1a3a8a', '#ffffff'], ['BUSAN DIALECT ZONE', '#ffffff', '#d8202a'], ['PICK YOUR FISH, WE COOK', '#ff7a6a', '#ffffff']],
        roadWords: [{ text: '천천히' }, { text: 'CRAB\nX-ING', c: '#ff7a6a' }] },
      hazards: [{ type: 'roll', kind: 'crab', t: 0.4 }, { type: 'roll', kind: 'crab', t: 0.85 }] },
    jeju: { theme: { road: '#2e2e34', roadPaint: { edge: '#ff8a1a', style: 'dash', center: '#ffffff' }, curb: ['#ff8a1a', '#2a2a2e'], wallType: 'stone', poles: false,
        sig: [['tangerineCrate', 2], ['pony', 1.5], ['tangerine', 2], ['lavaWall', 1]], sigGap: 11,
        gags: [{ type: 'giantTangerine', t: 0.2, side: 1, d: 12, r: 7 }],
        boards: [['TANGERINES: TAKE 1 (OR 40)', '#ff8a1a', '#ffffff'], ['WIND · STONES · TANGERINES', '#2a2a2e', '#ff8a1a'], ['HALLASAN: BRING SNACKS', '#3a7a3a', '#ffffff'], ['THE HAREUBANG SAYS HI', '#4a4a4e', '#ffffff']],
        roadWords: [{ text: 'PONY\nX-ING', c: '#ffd23f' }] },
      hazards: [{ type: 'roll', kind: 'pony', t: 0.55 }, { type: 'wobblers', kind: 'hareubang', t: 0.92, n: 2 }] },
    seorak: { theme: { road: '#5a6068', roadPaint: { snow: 1, edge: '#ffffff', style: 'none' }, curb: ['#d8202a', '#ffffff'], wallType: 'snow', poles: false,
        sky: ['#8a9ab0', '#c8d4e0', '#e8eef4'], sun: { c: '#e8eef8', i: 1.8, el: 0.45, az: 1.4 },
        sig: [['snowman', 2], ['skiRack', 1], ['snowPine', 3]], sigGap: 11,
        gags: [{ type: 'cableCar', t: 0.45, side: -1, d: 20, r: 10 }],
        boards: [['HOT CHOCO = HEALTH', '#6a3a1a', '#ffffff'], ['BEAR COUNTRY · BE POLITE', '#3a2a1a', '#ffd23f'], ['ICE: VERY ICE', '#cfe4f4', '#1a3a6a'], ['CABLE CAR QUEUE: 2 HOURS', '#d8202a', '#ffffff']],
        roadWords: [{ text: '빙판\nICE', c: '#cfe8ff' }] },
      hazards: [{ type: 'wobblers', kind: 'snowman', t: 0.65, n: 5 }] },
    // ---------------- SINGAPORE ----------------
    marina: { theme: { road: '#22222a', roadPaint: { edge: '#ffffff', style: 'dash', center: '#ffffff' }, curb: ['#ef3340', '#ffffff'], wallType: 'tires', facade: ['#1a2a3a', '#2a3a4a', '#1a1a2a'],
        sig: [['fineSign', 2], ['miniMerlion', 1], ['streetLamp', 1]], sigGap: 10,
        gags: [{ type: 'fineBoard', t: 0.15, side: -1, d: 12, r: 7 }],
        boards: [['NO DURIANS ON THE MRT', '#ffffff', '#c8102e'], ['CHEWING GUM: FINE', '#c8102e', '#ffffff'], ['FINE CITY (BOTH MEANINGS)', '#ffffff', '#1a1a1a'], ['CAN OR NOT? CAN!', '#ffd23f', '#c8102e']],
        roadWords: [{ text: 'SLOW' }, { text: 'FINE\n$500', c: '#ff8a8a' }] },
      hazards: [{ type: 'wobblers', kind: 'fineSign', t: 0.4, n: 5 }] },
    gardens: { theme: { road: '#2a302e', roadPaint: { edge: '#ff7ab0', style: 'dots', center: '#7aff9a' }, curb: ['#ff3fa4', '#7aff9a'], wallType: 'hedge',
        sig: [['giantOrchid', 3], ['pitcherPlant', 2], ['orchid', 1]], sigGap: 9,
        gags: [{ type: 'otterFamily', t: 0.55, side: 1, d: 11, r: 6 }],
        boards: [['OTTERS HAVE RIGHT OF WAY', '#2a6a3a', '#ffffff'], ['SUPERTREE: 50 M TALL, 0 APPLES', '#3a2a6a', '#ffd23f'], ["DON'T PICK THE ORCHIDS", '#c85ad8', '#ffffff'], ['CLOUD FOREST: BRING A JACKET', '#1a3a5a', '#ffffff']],
        roadWords: [{ text: 'OTTERS', c: '#ffd8a0' }] },
      hazards: [{ type: 'roll', kind: 'otter', t: 0.3 }, { type: 'roll', kind: 'otter', t: 0.8 }] },
    chinatown: { theme: { road: '#4a4446', roadPaint: { edge: '#ffd23f', style: 'double', center: '#ffd23f' }, curb: ['#ef3340', '#ffd23f'], wallType: 'wood',
        sky: ['#3a6ad0', '#f8c898', '#fbe4c8'], sun: { c: '#ffd0a0', i: 2.6, el: 0.48, az: 2.8 }, exposure: 0.95,
        sig: [['hawkerTable', 3], ['stoolStack', 1], ['paperLantern', 2]], sigGap: 8,
        gags: [{ type: 'chopeHall', t: 0.5, side: -1, d: 11, r: 10 }],
        boards: [['TISSUE ON TABLE = CHOPED', '#ffd23f', '#c8102e'], ['KOPI-O KOSONG GAO', '#6a4a2a', '#ffffff'], ['LONG QUEUE = GOOD FOOD', '#ef3340', '#ffffff'], ['TA PAO OR HAVE HERE?', '#ffffff', '#ef3340']],
        roadWords: [{ text: 'CHOPE!', c: '#ffd23f' }] },
      hazards: [{ type: 'wobblers', kind: 'tissue', t: 0.2, n: 8 }, { type: 'wobblers', kind: 'stool', t: 0.65, n: 4 }] },
    sentosa: { theme: { road: '#4a4c52', roadPaint: { sand: 1, edge: '#ffd23f', style: 'dash', center: '#ffffff' }, curb: ['#ffd23f', '#3ad0e8'], wallType: 'sand', poles: false,
        sky: ['#1a8ae8', '#7ad8ff', '#e8fbff'], sun: { c: '#fff8e8', i: 3.4, el: 1.0, az: 1.0 },
        sig: [['lifeguardTower', 1], ['sandcastle', 1.5], ['beachUmbrella', 2], ['palm', 2]], sigGap: 12,
        gags: [{ type: 'beachBall', t: 0.4, side: 1, d: 12, r: 6 }],
        boards: [['SUNSCREEN: SPF 100 MINIMUM', '#ffd23f', '#e8302a'], ['COCONUTS FALL WITHOUT WARNING', '#3a7a3a', '#ffffff'], ['30°C AT NIGHT. YES, NIGHT.', '#ff8a2a', '#ffffff'], ['THE MERLION SAYS SPLASH', '#3ad0e8', '#ffffff']],
        roadWords: [{ text: 'BEACH\n→', c: '#ffd23f' }] },
      hazards: [{ type: 'roll', kind: 'crab', t: 0.7 }] },
    jewel: { theme: { road: '#34343c', roadPaint: { edge: '#3fe0ff', style: 'solid', center: '#ffd23f' }, curb: ['#3fe0ff', '#ffffff'], wallType: 'rail', facade: ['#8a9aa8', '#a8b8c0', '#6a7a88'],
        sig: [['suitcaseStack', 2], ['departureBoard', 1.5], ['giantOrchid', 1]], sigGap: 10,
        gags: [{ type: 'carousel', t: 0.65, side: -1, d: 13, r: 9 }],
        boards: [['GATE CLOSES IN 2 MIN. RUN!', '#ffd23f', '#111111'], ["WORLD'S TALLEST INDOOR WATERFALL", '#2a6ad8', '#ffffff'], ['LOST: 1 SUITCASE (YELLOW)', '#ffffff', '#1a1a1a'], ['DUTY FREE: BUY 1 GET 40', '#c85ad8', '#ffffff']],
        roadWords: [{ text: 'GATE\nA1 →', c: '#ffd23f' }] },
      hazards: [{ type: 'roll', kind: 'suitcase', t: 0.4 }, { type: 'roll', kind: 'suitcase', t: 0.88 }] },
    // ---------------- PHILIPPINES ----------------
    manila: { theme: { road: '#3a3a40', roadPaint: { edge: '#ffd23f', style: 'double', center: '#ffd23f' }, curb: ['#0038a8', '#ce1126'], wallType: 'jeepney', facade: ['#e8a8a0', '#a8d8e8', '#f0e0a0', '#c8e8b0', '#e8c8e8'],
        sig: [['basketballHoop', 2], ['videoke', 1.5], ['sariSign', 1], ['sarisari', 1.5]], sigGap: 9,
        gags: [{ type: 'videokeStage', t: 0.3, side: 1, d: 12, r: 8 }],
        boards: [['BAWAL TUMAWID · NAKAMAMATAY', '#ffffff', '#ce1126'], ['VIDEOKE: SCORE 100 OR SING AGAIN', '#e8241a', '#ffffff'], ['PANDESAL HOT AT 5 AM', '#c8904a', '#ffffff'], ['EDSA TRAFFIC: BRING SNACKS', '#0038a8', '#ffd23f']],
        roadWords: [{ text: 'BAWAL\nTUMAWID', c: '#ffffff' }] },
      hazards: [{ type: 'wobblers', kind: 'basketball', t: 0.6, n: 5 }] },
    intramuros: { theme: { road: '#3a3634', roadPaint: { style: 'none', edge: '#fcd116' }, curb: ['#ce1126', '#fcd116'], wallType: 'stone',
        sig: [['kalesa', 1.5], ['cannon', 1.5], ['parol', 2], ['colonial', 1]], sigGap: 10,
        gags: [{ type: 'xmasCountdown', t: 0.45, side: -1, d: 11, r: 6 }],
        boards: [['CHRISTMAS SEASON: SEPT TO JAN', '#0a3a2a', '#ffd23f'], ['KALESA RIDES · ₱500', '#c8202a', '#ffffff'], ['WALLS SINCE 1571', '#6a5a4a', '#ffffff'], ['MALIGAYANG PASKO!', '#ce1126', '#fcd116']],
        roadWords: [{ text: 'PASKO!', c: '#fcd116' }] },
      hazards: [{ type: 'roll', kind: 'kalesa', t: 0.65 }] },
    banaue: { theme: { road: '#4a4038', roadPaint: { edge: '#c8a050', style: 'none' }, curb: ['#ce1126', '#f4f0e0'], wallType: 'bamboo2', poles: false,
        sky: ['#6a8aa0', '#b8c8c8', '#e0e8e0'], sun: { c: '#f4ecd8', i: 2.2, el: 0.3, az: 0.6 },
        sig: [['bale', 2], ['scarecrow', 1.5], ['nipaHut', 1]], sigGap: 12,
        gags: [{ type: 'carabaoSpa', t: 0.7, side: 1, d: 12, r: 7 }],
        boards: [['8TH WONDER OF THE WORLD (UNOFFICIAL)', '#3a7a2a', '#ffffff'], ['CARABAO PARKING ONLY', '#4a4a50', '#ffffff'], ['RICE: 2,000 YEARS IN THE MAKING', '#f4f0e0', '#3a5a2a'], ['MUD = FREE SPA', '#5a3a1a', '#fff4d8']],
        roadWords: [{ text: 'MUD!', c: '#d8b070' }] },
      hazards: [{ type: 'puddles', at: [0.2, 0.48, 0.66, 0.9] }, { type: 'roll', kind: 'carabao', t: 0.35 }] },
    mayon: { theme: { road: '#2e2a28', roadPaint: { edge: '#ff6a1a', style: 'dash', center: '#ff6a1a' }, curb: ['#ce1126', '#2a2a2a'], wallType: 'chili', poles: false,
        sky: ['#4a3a4a', '#c87a5a', '#f0b080'], sun: { c: '#ffb080', i: 2.4, el: 0.28, az: 2.0 },
        sig: [['chiliGiant', 3], ['nipaHut', 1], ['palm', 1.5]], sigGap: 10,
        gags: [{ type: 'chiliTower', t: 0.15, side: -1, d: 12, r: 8 }],
        boards: [['BICOL EXPRESS: VERY SPICY', '#e8241a', '#ffffff'], ['PERFECT CONE · PERFECT SELFIE', '#4a3a4a', '#ffd23f'], ['LAVA: DO NOT TOUCH', '#ff6a1a', '#1a1a1a'], ['CHILI ICE CREAM (REAL!)', '#ffffff', '#e8241a']],
        roadWords: [{ text: 'HOT!', c: '#ff8a3a' }] },
      hazards: [{ type: 'train', t: 0.5, kind: 'bicol' }] },
    chocolate: { theme: { road: '#4c4448', roadPaint: { edge: '#fcd116', style: 'dash', center: '#ffffff' }, curb: ['#5a2e18', '#fcd116'], wallType: 'choco', poles: false,
        sky: ['#3a7ae0', '#ffc890', '#ffe0b0'], sun: { c: '#ffb870', i: 2.8, el: 0.22, az: 3.0 },
        sig: [['tarsier', 2], ['chocoBar', 1], ['nipaHut', 1], ['palm', 1]], sigGap: 11,
        gags: [{ type: 'tarsierWatch', t: 0.5, side: 1, d: 11, r: 5 }],
        boards: [['THESE HILLS ARE NOT EDIBLE', '#5a2e18', '#ffffff'], ['TARSIERS: PLEASE WHISPER', '#2a4a1a', '#ffffff'], ['1,776 HILLS (WE COUNTED TWICE)', '#fcd116', '#5a2e18'], ['CHOCOLATE HILLS: 0% CHOCOLATE', '#ffffff', '#5a2e18']],
        roadWords: [{ text: 'SHHH!\nTARSIERS', c: '#ffe8a0' }] },
      hazards: [{ type: 'wobblers', kind: 'tarsierBig', t: 0.7, n: 4 }, { type: 'roll', kind: 'tarsier', t: 0.25 }] },
  };

  // apply to the track list (the Unreal exporter reads tracks.js directly, so this only changes the browser game)
  (window.TRACKS || []).forEach(t => {
    const s = W.STAGES[t.id]; if (!s || t._staged) return; t._staged = true;
    Object.assign(t.theme, s.theme || {});
    if (s.hazards) t.hazards = (t.hazards || []).concat(s.hazards);
  });
})();
