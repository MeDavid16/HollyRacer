// World construction: textures, track meshes, props, landmarks, hazards, kart models
(function () {
  const W = {};
  const T = THREE;
  W.SCALE = 1.5;
  let maxAniso = 4;
  W.setAniso = a => { maxAniso = a; };

  // ---------- RNG ----------
  function rng(seed) { let s = (seed >>> 0) || 7; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  W.rng = rng;

  // ---------- canvas textures ----------
  function ctex(w, h, draw, opts = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new T.CanvasTexture(c);
    t.encoding = opts.linear ? T.LinearEncoding : T.sRGBEncoding;
    t.anisotropy = maxAniso;
    if (opts.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    return t;
  }
  W.ctex = ctex;
  function speckle(g, w, h, n, cols, smin, smax, r) {
    for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; const s = smin + r() * (smax - smin); g.fillRect(r() * w, r() * h, s, s); }
  }
  function shade(hex, f) { const c = new T.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); }

  // realistic asphalt: one shared feature layout rendered into colour, roughness and bump maps
  function roadSet(base, wet, r, jp, paint) {
    paint = paint || {};
    const F = { patches: [], cracks: [], seals: [], stains: [], puddles: [], tone: [] };
    for (let i = 0; i < 14; i++) F.tone.push([r(), r(), 0.1 + r() * 0.25, r() < 0.5 ? -1 : 1]);
    for (let i = 0; i < 7; i++) { const w = 0.15 + r() * 0.45, h = 0.03 + r() * 0.12; F.patches.push([0.05 + r() * (0.9 - w), r(), w, h, r() < 0.5 ? 0.82 : 1.12]); }
    for (let i = 0; i < 22; i++) { const pts = []; let x = r(), y = r(), a = r() < 0.6 ? Math.PI / 2 + (r() - 0.5) * 0.6 : (r() - 0.5) * 0.8; for (let k = 0; k < 14; k++) { pts.push([x, y]); a += (r() - 0.5) * 0.9; x += Math.cos(a) * 0.018; y += Math.sin(a) * 0.009; } F.cracks.push(pts); }
    for (let i = 0; i < 6; i++) { const pts = []; let x = 0.1 + r() * 0.8, y = r(); for (let k = 0; k < 20; k++) { pts.push([x, y]); x += (r() - 0.5) * 0.02; y += 0.006 + r() * 0.004; } F.seals.push(pts); }
    for (let i = 0; i < 10; i++) F.stains.push([0.3 + (r() < 0.5 ? 0 : 0.4) + (r() - 0.5) * 0.08, r(), 0.02 + r() * 0.05]);
    if (wet) for (let i = 0; i < 9; i++) F.puddles.push([0.08 + r() * 0.84, r(), 0.03 + r() * 0.07, 0.01 + r() * 0.03]);
    const W2 = 1024, H2 = 2048;
    const path = (g, pts, w, h) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)); };
    const blobAt = (g, x, y, rx, ry, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rx, 0, 7); g.fill(); g.restore(); };
    const map = ctex(W2, H2, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (const [x, y, rr, s] of F.tone) blobAt(g, x * w, y * h, rr * w, rr * h * 0.6, s > 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)');
      speckle(g, w, h, 90000, wet ? [shade(base, 0.85), shade(base, 1.08), shade(base, 1.15), shade(base, 0.75)] : [shade(base, 0.82), shade(base, 1.12), shade(base, 1.26), shade(base, 0.72), '#7a7a76'], 1, 3, r);
      for (const [x, y, pw, ph, k] of F.patches) { g.fillStyle = shade(base, k); g.fillRect(x * w, y * h, pw * w, ph * h); speckle(g, w, h, 0, [], 1, 1, r); g.strokeStyle = 'rgba(10,10,10,0.5)'; g.lineWidth = 2; g.strokeRect(x * w, y * h, pw * w, ph * h); for (let i = 0; i < 400; i++) { g.fillStyle = shade(base, k * (0.85 + r() * 0.3)); g.fillRect(x * w + r() * pw * w, y * h + r() * ph * h, 2, 2); } }
      // tyre wear lanes + edge grime
      for (const x of [0.3, 0.7]) { const gr = g.createLinearGradient(w * (x - 0.1), 0, w * (x + 0.1), 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
      for (const [a, b] of [[0, 0.07], [1, 0.93]]) { const gr = g.createLinearGradient(w * a, 0, w * b, 0); gr.addColorStop(0, 'rgba(40,32,20,0.45)'); gr.addColorStop(1, 'rgba(40,32,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
      for (const [x, y, rr] of F.stains) blobAt(g, x * w, y * h, rr * w, rr * h * 0.5, 'rgba(8,6,4,0.35)');
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const pts of F.seals) { g.strokeStyle = 'rgba(12,12,14,0.85)'; g.lineWidth = 6; path(g, pts, w, h); g.stroke(); }
      for (const pts of F.cracks) { g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = 1.2; path(g, pts, w, h); g.stroke(); }
      for (const [x, y, rx, ry] of F.puddles) blobAt(g, x * w, y * h, rx * w, ry * h * 3, 'rgba(10,14,20,0.35)');
      // worn paint: edge lines + dashed centre line
      g.fillStyle = paint.edge || '#ecebe2'; g.fillRect(w * 0.03, 0, w * 0.018, h); g.fillRect(w * 0.952, 0, w * 0.018, h);
      g.fillStyle = paint.center || '#ecebe2';
      if (paint.style === 'double') { g.fillRect(w * 0.484, 0, w * 0.01, h); g.fillRect(w * 0.506, 0, w * 0.01, h); }
      else if (paint.style === 'solid') g.fillRect(w * 0.494, 0, w * 0.012, h);
      else if (paint.style === 'dots') { for (let y = 0; y < h; y += h / 16) { g.beginPath(); g.arc(w * 0.5, y, w * 0.012, 0, 7); g.fill(); } }
      else if (paint.style !== 'none') for (let y = 0; y < h; y += h / 4) g.fillRect(w * 0.494, y, w * 0.012, h / 8);
      if (paint.tint) { g.globalAlpha = 0.18; g.fillStyle = paint.tint; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
      if (paint.petals) for (let i = 0; i < 700; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,190,214,0.85)' : 'rgba(255,220,232,0.8)'; g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 4, 2 + r() * 3, r() * 3, 0, 7); g.fill(); }
      if (paint.leaves) for (let i = 0; i < 500; i++) { g.fillStyle = ['rgba(232,72,42,0.85)', 'rgba(240,160,48,0.85)', 'rgba(255,214,64,0.8)'][i % 3]; g.beginPath(); g.ellipse(r() * w, r() * h, 5 + r() * 4, 3 + r() * 2, r() * 3, 0, 7); g.fill(); }
      if (paint.sand) for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(220,200,150,0.35)'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 40, 8 + r() * 20, r() * 3, 0, 7); g.fill(); }
      if (paint.snow) for (let i = 0; i < 220; i++) { g.fillStyle = 'rgba(240,246,255,0.5)'; g.beginPath(); g.ellipse((r() < 0.5 ? r() * 0.2 : 0.8 + r() * 0.2) * w, r() * h, 20 + r() * 50, 8 + r() * 24, r() * 3, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 6000; i++) { const x = [0.039, 0.961, 0.5][i % 3] * w + (r() - 0.5) * w * 0.022; g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.7})`; g.fillRect(x, r() * h, 1 + r() * 3, 1 + r() * 3); }
      g.globalCompositeOperation = 'source-over';
      // paint flakes re-show asphalt underneath
      g.fillStyle = base; g.globalAlpha = 0.35; for (let i = 0; i < 900; i++) { const x = [0.039, 0.961, 0.5][i % 3] * w + (r() - 0.5) * w * 0.02; g.fillRect(x, r() * h, 2 + r() * 4, 2 + r() * 6); } g.globalAlpha = 1;
    }, { repeat: true });
    const rough = ctex(512, 1024, (g, w, h) => {
      g.fillStyle = 'rgb(210,210,210)'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 20000; i++) { const v = 180 + r() * 60 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 1, 1); }
      for (const x of [0.3, 0.7]) { const gr = g.createLinearGradient(w * (x - 0.1), 0, w * (x + 0.1), 0); gr.addColorStop(0, 'rgba(120,120,120,0)'); gr.addColorStop(0.5, 'rgba(120,120,120,0.5)'); gr.addColorStop(1, 'rgba(120,120,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
      g.lineCap = 'round'; for (const pts of F.seals) { g.strokeStyle = 'rgb(70,70,70)'; g.lineWidth = 3; path(g, pts, w, h); g.stroke(); }
      for (const [x, y, rr] of F.stains) blobAt(g, x * w, y * h, rr * w, rr * h * 0.5, 'rgba(60,60,60,0.8)');
      for (const [x, y, rx, ry] of F.puddles) blobAt(g, x * w, y * h, rx * w, ry * h * 3, 'rgba(8,8,8,1)');
      g.fillStyle = 'rgb(150,150,150)'; g.fillRect(w * 0.03, 0, w * 0.018, h); g.fillRect(w * 0.952, 0, w * 0.018, h);
    }, { repeat: true, linear: true });
    const bump = ctex(512, 1024, (g, w, h) => {
      g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26000; i++) { const v = 90 + r() * 110 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 1 + (r() < 0.2 ? 1 : 0), 1); }
      for (const [x, y, pw, ph] of F.patches) { g.strokeStyle = 'rgb(60,60,60)'; g.lineWidth = 2; g.strokeRect(x * w, y * h, pw * w, ph * h); }
      g.lineCap = 'round'; for (const pts of F.cracks) { g.strokeStyle = 'rgb(20,20,20)'; g.lineWidth = 1.5; path(g, pts, w, h); g.stroke(); }
      for (const pts of F.seals) { g.strokeStyle = 'rgb(170,170,170)'; g.lineWidth = 3; path(g, pts, w, h); g.stroke(); }
      for (const [x, y, rx, ry] of F.puddles) blobAt(g, x * w, y * h, rx * w, ry * h * 3, 'rgba(128,128,128,1)');
      g.fillStyle = 'rgb(160,160,160)'; g.fillRect(w * 0.03, 0, w * 0.018, h); g.fillRect(w * 0.952, 0, w * 0.018, h);
    }, { repeat: true, linear: true });
    return { map, rough, bump };
  }
  W.roadSet = roadSet;
  function groundTex(kind, base, r) {
    return ctex(512, 512, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      if (kind === 'grass' || kind === 'moss') {
        speckle(g, w, h, 14000, [shade(base, 0.75), shade(base, 1.15), shade(base, 1.3), shade(base, 0.9)], 1, 4, r);
        for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.05})`; g.beginPath(); g.arc(r() * w, r() * h, 20 + r() * 50, 0, 7); g.fill(); }
        if (kind === 'grass') for (let i = 0; i < 120; i++) { g.fillStyle = r() < 0.5 ? '#fff6c0' : '#ffd0e0'; g.fillRect(r() * w, r() * h, 2, 2); }
      } else if (kind === 'city') {
        const s = 64; for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = shade(base, 0.9 + r() * 0.2); g.fillRect(x + 1, y + 1, s - 2, s - 2); }
        speckle(g, w, h, 5000, [shade(base, 0.8), shade(base, 1.2)], 1, 2, r);
      } else if (kind === 'stone') {
        for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 24; x < w + 48; x += 48) { g.fillStyle = shade(base, 0.8 + r() * 0.45); g.beginPath(); g.roundRect ? g.roundRect(x - 22, y + 2, 44, 28, 7) : g.rect(x - 22, y + 2, 44, 28); g.fill(); }
        speckle(g, w, h, 3000, [shade(base, 0.6), shade(base, 1.3)], 1, 2, r);
      } else if (kind === 'snow') {
        speckle(g, w, h, 9000, ['#ffffff', '#e4eaf2', '#dde4ee', '#f6f8fc'], 1, 4, r);
        for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(160,180,210,0.12)'; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 60, 10 + r() * 20, r() * 3, 0, 7); g.fill(); }
      } else if (kind === 'sand') {
        speckle(g, w, h, 16000, [shade(base, 0.9), shade(base, 1.08), shade(base, 0.82), '#f4ecd8'], 1, 2, r);
        g.strokeStyle = 'rgba(120,100,60,0.12)'; g.lineWidth = 2; for (let y = 0; y < h; y += 14) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 4); g.stroke(); }
      } else if (kind === 'river') {
        speckle(g, w, h, 2500, [shade(base, 0.7), shade(base, 1.2), shade(base, 1.4), '#c8ccc8'], 3, 9, r);
        speckle(g, w, h, 8000, [shade(base, 0.9), shade(base, 1.1)], 1, 2, r);
      } else speckle(g, w, h, 9000, [shade(base, 0.8), shade(base, 1.2)], 1, 3, r);
    }, { repeat: true });
  }
  function stripeTex(a, b) { return ctex(64, 64, (g) => { g.fillStyle = a; g.fillRect(0, 0, 64, 32); g.fillStyle = b; g.fillRect(0, 32, 64, 32); g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(0, 0, 6, 64); }, { repeat: true }); }
  function wallTex(type, col) {
    if (W.SWALL && W.SWALL[type]) return ctex(256, 64, (g, w, h) => W.SWALL[type](g, w, h, col, shade), { repeat: true });
    return ctex(256, 64, (g, w, h) => {
      if (type === 'bamboo') { g.fillStyle = '#c8b070'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? '#a89050' : '#b8a060'; g.fillRect(x, 0, 14, h); g.fillStyle = '#7a6a30'; g.fillRect(x, 20, 14, 2); g.fillRect(x, 44, 14, 2); } g.fillStyle = '#5a3a20'; g.fillRect(0, 10, w, 4); g.fillRect(0, 50, w, 4); }
      else if (type === 'wood') { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = shade(col, 0.7); for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 6, h); g.fillStyle = '#222'; g.fillRect(0, 0, w, 8); g.fillStyle = shade(col, 1.2); g.fillRect(0, 26, w, 6); }
      else if (type === 'stone') { g.fillStyle = col; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 * 16; x < w; x += 32) { g.fillStyle = shade(col, 0.85 + Math.random() * 0.25); g.fillRect(x + 1, y + 1, 30, 14); } }
      else { g.fillStyle = '#d8dce0'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa0a8'; g.fillRect(0, 14, w, 12); g.fillRect(0, 38, w, 12); g.fillStyle = '#e83a3a'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 32, 8); g.fillStyle = '#555'; for (let x = 0; x < w; x += 64) g.fillRect(x + 28, 0, 8, h); }
    }, { repeat: true });
  }
  function facadeTex(r, night, palette) {
    const col = palette[Math.floor(r() * palette.length)];
    const map = ctex(256, 256, (g, w, h) => {
      g.fillStyle = col; g.fillRect(0, 0, w, h);
      for (let y = 8; y < h; y += 32) for (let x = 8; x < w; x += 32) { g.fillStyle = '#1a2230'; g.fillRect(x, y, 20, 22); g.fillStyle = 'rgba(160,200,255,0.25)'; g.fillRect(x, y, 20, 6); }
      g.fillStyle = shade(col, 0.8); for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 3);
    }, { repeat: true });
    const emi = ctex(256, 256, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (let y = 8; y < h; y += 32) for (let x = 8; x < w; x += 32) if (r() < (night ? 0.55 : 0.2)) { g.fillStyle = r() < 0.75 ? '#ffd9a0' : (r() < 0.5 ? '#a0d8ff' : '#ffffff'); g.fillRect(x, y, 20, 22); }
    }, { repeat: true });
    return { map, emi };
  }
  function signTex(text, col, vertical) {
    const w = vertical ? 128 : 512, h = vertical ? 512 : 128;
    return ctex(w, h, (g) => {
      g.fillStyle = '#0a0a12'; g.fillRect(0, 0, w, h);
      g.strokeStyle = col; g.lineWidth = 8; g.shadowColor = col; g.shadowBlur = 18; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffffff'; g.shadowBlur = 24; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (vertical) { const chars = [...text]; const fs = Math.min(100, (h - 60) / chars.length); g.font = `900 ${fs}px "Dela Gothic One", "Hiragino Sans", "Noto Sans CJK JP", "Microsoft JhengHei", sans-serif`; chars.forEach((ch, i) => g.fillText(ch, w / 2, 40 + fs * (i + 0.5))); }
      else { let fs = 84; g.font = `900 ${fs}px "Dela Gothic One", "Hiragino Sans", "Noto Sans CJK JP", "Microsoft JhengHei", sans-serif`; while (g.measureText(text).width > w - 50 && fs > 20) { fs -= 4; g.font = `900 ${fs}px "Dela Gothic One", sans-serif`; } g.fillText(text, w / 2, h / 2 + 4); }
      g.fillStyle = col; g.globalAlpha = 0.25; g.fillRect(0, 0, w, h);
    });
  }
  W.itemBoxTex = () => ctex(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); ['#ff4d6d', '#ffd23f', '#3fe08a', '#3fb8ff', '#b46bff'].forEach((c, i) => gr.addColorStop(i / 4, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#fff'; g.strokeStyle = '#3a1a5a'; g.lineWidth = 8; g.font = '900 96px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeText('?', w / 2, h / 2 + 6); g.fillText('?', w / 2, h / 2 + 6);
  });
  const checkerTex = () => ctex(128, 32, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * 8, y * 8, 8, 8); } });

  // ---------- per-cup local flavour ----------
  W.LOCAL = [
    { slow: ['徐', '行'], manhole: 'jp', holly: 'ホリー', words: [['ホリー', '#ff7ab0'], ['ラーメン', '#ff3a3a'], ['寿司', '#3fe0ff'], ['カラオケ', '#ff3fa4'], ['居酒屋', '#ffd23f'], ['たこ焼き', '#ff8a2a'], ['ゲーム', '#7a6aff']] },
    { slow: ['慢'], manhole: '污水', holly: '荷莉', words: [['珍珠奶茶', '#ffd23f'], ['臭豆腐', '#3aff8a'], ['雞排', '#ff8a2a'], ['小籠包', '#ff3a3a'], ['夜市', '#ff3fa4'], ['芒果冰', '#ffb03a'], ['荷莉', '#ff7ab0'], ['吳記', '#ffd23f']] },
    { slow: ['천천히'], manhole: '오수', holly: '홀리', words: [['홀리', '#ff7ab0'], ['치킨', '#ffd23f'], ['노래방', '#ff3fa4'], ['떡볶이', '#ff3a3a'], ['PC방', '#3fe0ff'], ['비빔밥', '#ff8a2a'], ['호떡', '#ffb03a'], ['카페', '#7a6aff']] },
    { slow: ['SLOW'], manhole: 'PUB', holly: 'HOLLY', words: [['HOLLY', '#ff7ab0'], ['LAKSA', '#ffd23f'], ['SATAY', '#ff8a2a'], ['KOPI', '#c8a070'], ['CRAB', '#ff3a3a'], ['ROTI', '#3fe0ff'], ['CENDOL', '#3aff8a'], ['海南鸡饭', '#ffffff']] },
    { slow: ['SLOW'], manhole: 'MWSS', holly: 'HOLLY', words: [['HOLLY', '#ff7ab0'], ['LECHON', '#ff8a2a'], ['ADOBO', '#ff3a3a'], ['PANCIT', '#ffd23f'], ['HALO', '#b07aff'], ['BALUT', '#3fe0ff'], ['PUTO', '#ffffff'], ['ISAW', '#3aff8a']] },
  ];

  // ---------- track sampling ----------
  W.sampleTrack = function (track) {
    const S = W.SCALE;
    const c = new T.CatmullRomCurve3(track.pts.map(p => new T.Vector3(p[0] * S, 0, p[1] * S)), true, 'centripetal');
    let P = c.getSpacedPoints(Math.round(c.getLength() / 2)).slice(0, -1).map(v => [v.x, v.z]);
    for (let it = 0; it < 80; it++) { const n = P.length, Q = new Array(n); for (let i = 0; i < n; i++) { const a = P[(i - 1 + n) % n], b = P[i], d = P[(i + 1) % n]; Q[i] = [b[0] * 0.5 + (a[0] + d[0]) * 0.25, b[1] * 0.5 + (a[1] + d[1]) * 0.25]; } P = Q; }
    const c2 = new T.CatmullRomCurve3(P.filter((_, i) => i % 4 === 0).map(p => new T.Vector3(p[0], 0, p[1])), true, 'catmullrom', 0.5);
    const total = c2.getLength(), N = Math.round(total / 2), pts = c2.getSpacedPoints(N);
    const px = new Float32Array(N), pz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), curv = new Float32Array(N);
    for (let i = 0; i < N; i++) { px[i] = pts[i].x; pz[i] = pts[i].z; }
    for (let i = 0; i < N; i++) { const a = (i - 1 + N) % N, b = (i + 1) % N; let dx = px[b] - px[a], dz = pz[b] - pz[a]; const l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; }
    for (let i = 0; i < N; i++) { const j = (i + 8) % N; curv[i] = Math.atan2(tx[i] * tz[j] - tz[i] * tx[j], tx[i] * tx[j] + tz[i] * tz[j]); }
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (let i = 0; i < N; i++) { minx = Math.min(minx, px[i]); maxx = Math.max(maxx, px[i]); minz = Math.min(minz, pz[i]); maxz = Math.max(maxz, pz[i]); }
    // spatial grid for distance queries
    const cell = 24, grid = new Map();
    for (let i = 0; i < N; i++) { const k = Math.floor(px[i] / cell) + ',' + Math.floor(pz[i] / cell); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
    function distToRoad(x, z, maxR = 80) {
      let best = 1e9; const r = Math.ceil(maxR / cell), cx = Math.floor(x / cell), cz = Math.floor(z / cell);
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const a = grid.get((cx + i) + ',' + (cz + j)); if (a) for (const k of a) { const d = (px[k] - x) ** 2 + (pz[k] - z) ** 2; if (d < best) best = d; } }
      return Math.sqrt(best);
    }
    return { N, px, pz, tx, tz, curv, total, bbox: { minx, maxx, minz, maxz }, distToRoad, step: total / N };
  };

  // nearest sample search around a hint index
  W.nearest = function (S, x, z, hint, back = 20, fwd = 40) {
    let best = 1e18, bi = hint; const N = S.N;
    for (let o = -back; o <= fwd; o++) { const i = ((hint + o) % N + N) % N; const d = (S.px[i] - x) ** 2 + (S.pz[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
    return bi;
  };
  W.nearestGlobal = function (S, x, z) { let best = 1e18, bi = 0; for (let i = 0; i < S.N; i += 2) { const d = (S.px[i] - x) ** 2 + (S.pz[i] - z) ** 2; if (d < best) { best = d; bi = i; } } return W.nearest(S, x, z, bi, 3, 3); };

  // ---------- shared geometry ----------
  const G = {};
  function geos() {
    if (G.box) return G;
    G.box = new T.BoxGeometry(1, 1, 1); G.box.translate(0, 0.5, 0);
    G.boxC = new T.BoxGeometry(1, 1, 1);
    G.cyl = new T.CylinderGeometry(0.5, 0.5, 1, 12); G.cyl.translate(0, 0.5, 0);
    G.cyl6 = new T.CylinderGeometry(0.5, 0.5, 1, 6); G.cyl6.translate(0, 0.5, 0);
    G.cone = new T.ConeGeometry(0.5, 1, 10); G.cone.translate(0, 0.5, 0);
    G.cone4 = new T.ConeGeometry(0.7071, 1, 4, 1); G.cone4.rotateY(Math.PI / 4); G.cone4.translate(0, 0.5, 0);
    G.ico = new T.IcosahedronGeometry(1, 1);
    G.sph = new T.SphereGeometry(1, 16, 12); G.sphLo = new T.SphereGeometry(1, 9, 7);
    G.dode = new T.DodecahedronGeometry(1, 0);
    G.plane = new T.PlaneGeometry(1, 1);
    G.lantern = new T.CylinderGeometry(0.5, 0.5, 1, 10); // centered
    G.lantern.scale(1, 1, 1);
    // flared roof: wide pyramid with upturned look
    G.roof = new T.CylinderGeometry(0.45, 0.72, 0.35, 4, 1); G.roof.rotateY(Math.PI / 4); G.roof.translate(0, 0.175, 0);
    G.roof8 = new T.CylinderGeometry(0.5, 0.7, 0.3, 8, 1); G.roof8.translate(0, 0.15, 0);
    G.prism = new T.CylinderGeometry(0.0001, 0.75, 1, 3, 1); // gable roof prism
    G.prism.rotateX(Math.PI / 2); G.prism.rotateY(Math.PI / 2); G.prism.translate(0, 0.25, 0);
    return G;
  }

  // ---------- instancer ----------
  class Inst {
    constructor() { this.map = new Map(); }
    add(geo, mat, m, color) {
      const k = geo.uuid + mat.uuid; let e = this.map.get(k);
      if (!e) { e = { geo, mat, ms: [], cs: [] }; this.map.set(k, e); }
      e.ms.push(m.clone()); e.cs.push(color || null);
    }
    build(group, shadows) {
      const col = new T.Color();
      for (const e of this.map.values()) {
        // instanced meshes get their own material clone so programs never flip between instanced / non-instanced
        if (!e.mat.userData.inst) { e.mat.userData.inst = e.mat.clone(); e.mat.userData.inst.noShadow = e.mat.noShadow; e.mat.userData.inst.noReceive = e.mat.noReceive; }
        const mat = e.mat.userData.inst;
        // dense background spheres (bushes, blossoms, bulbs) don't need 350 tris each: use a low-poly sphere past 160 instances
        const geo = (e.geo === G.sph && e.ms.length > 160) ? G.sphLo : e.geo;
        const im = new T.InstancedMesh(geo, mat, e.ms.length);
        e.ms.forEach((m, i) => im.setMatrixAt(i, m));
        e.cs.forEach((c, i) => { col.set(c || '#ffffff').convertSRGBToLinear(); im.setColorAt(i, col); }); im.instanceColor.needsUpdate = true;
        im.castShadow = shadows && !mat.noShadow; im.receiveShadow = !mat.noReceive;
        im.frustumCulled = false; // instances spread across world
        group.add(im);
      }
    }
  }

  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3();
  function mtx(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e); return new T.Matrix4().compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
  }

  // ---------- materials (per build) ----------
  function makeMats(theme) {
    const M = {};
    const std = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: 0.8, metalness: 0 }, o));
    M.white = std({ color: '#ffffff' });
    M.bark = std({ color: '#5a3a26', roughness: 0.95 });
    M.leaf = std({ color: '#ffffff', roughness: 0.85 }); // tinted per instance
    M.stone = std({ color: '#a8a49c', roughness: 0.95 });
    M.red = std({ color: '#c8202a', roughness: 0.5 });
    M.black = std({ color: '#1c1c20', roughness: 0.6 });
    M.roofTile = std({ color: '#2e3238', roughness: 0.6, metalness: 0.2 });
    M.wood = std({ color: '#8a5a34', roughness: 0.8 });
    M.plaster = std({ color: '#f0ebe0', roughness: 0.9 });
    M.gold = std({ color: '#e0b040', roughness: 0.3, metalness: 0.9 });
    M.metal = std({ color: '#b8bcc4', roughness: 0.35, metalness: 0.8 });
    M.glass = std({ color: '#5a8aa0', roughness: 0.15, metalness: 0.6 });
    M.glow = new T.MeshBasicMaterial({ color: '#ffffff' }); M.glow.noShadow = true; M.glow.noReceive = true;
    M.glowWarm = new T.MeshBasicMaterial({ color: new T.Color('#ffb060').multiplyScalar(theme.night ? 2.2 : 1.4) }); M.glowWarm.noShadow = true;
    M.lanternRed = new T.MeshBasicMaterial({ color: new T.Color('#ff3a20').multiplyScalar(theme.night ? 2.0 : 1.1) }); M.lanternRed.noShadow = true;
    M.marble = std({ color: '#ffffff', roughness: 0.75, map: ctex(256, 256, (g, w, h) => { g.fillStyle = '#e6e2da'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,90,96,${0.15 + Math.random() * 0.3})`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); let x = Math.random() * w; g.moveTo(x, 0); for (let y = 0; y < h; y += 16) { x += (Math.random() - 0.5) * 14; g.lineTo(x, y); } g.stroke(); } }, { repeat: true }) });
    M.water = new T.MeshStandardMaterial({ color: theme.night ? '#0a1830' : '#2a6a8a', roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.92 });
    return M;
  }

  // ---------- prop catalog ----------
  // each returns list of [geo, mat, localMatrix, color]
  function propParts(type, r, M, ctx) {
    const P = []; const add = (g, m, mm, c) => P.push([g, m, mm, c]);
    switch (type) {
      case 'sakura': {
        const h = 4 + r() * 2.5; add(G.cyl, M.bark, mtx(0, 0, 0, 0, 0.9, h, 0.9), null);
        const pinks = ['#ffb7d0', '#ffc8dc', '#f7a3c2', '#ffd6e6'];
        for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = r() * 2.2; const s = 2.2 + r() * 1.6; add(G.ico, M.leaf, mtx(Math.cos(a) * d, h + 1 + r() * 2, Math.sin(a) * d, r() * 3, s, s * 0.8, s), pinks[Math.floor(r() * 4)]); }
        return { P, rad: 5 };
      }
      case 'maple': {
        const h = 3.5 + r() * 2; add(G.cyl, M.bark, mtx(0, 0, 0, 0, 0.8, h, 0.8), null);
        const cs = ['#e0482a', '#f07a2a', '#c8282a', '#f0a030'];
        for (let i = 0; i < 4; i++) { const a = r() * 6.28, d = r() * 1.8; const s = 2 + r() * 1.4; add(G.ico, M.leaf, mtx(Math.cos(a) * d, h + 1 + r() * 1.8, Math.sin(a) * d, r() * 3, s, s * 0.85, s), cs[Math.floor(r() * 4)]); }
        return { P, rad: 4.5 };
      }
      case 'pine': {
        const h = 2 + r(); const s = 1 + r() * 0.8; add(G.cyl, M.bark, mtx(0, 0, 0, 0, 0.7 * s, h * s, 0.7 * s), null);
        const gc = ['#2d5a32', '#356a3a', '#284e2c'][Math.floor(r() * 3)];
        for (let i = 0; i < 3; i++) add(G.cone, M.leaf, mtx(0, (h + i * 2.4) * s, 0, r() * 3, (5.5 - i * 1.4) * s, 4.2 * s, (5.5 - i * 1.4) * s), gc);
        return { P, rad: 3.5 * s };
      }
      case 'bamboo': {
        for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = r() * 2.5, h = 18 + r() * 10; const lean = (r() - 0.5) * 0.12; add(G.cyl6, M.leaf, mtx(Math.cos(a) * d, 0, Math.sin(a) * d, 0, 0.45, h, 0.45, lean, lean), ['#6a9a3a', '#7aac44', '#5a8a30'][i % 3]); add(G.ico, M.leaf, mtx(Math.cos(a) * d, h, Math.sin(a) * d, r() * 3, 2.2, 3.5, 2.2), '#4a7a2a'); }
        return { P, rad: 3.5 };
      }
      case 'stoneLantern': {
        add(G.box, M.stone, mtx(0, 0, 0, 0, 1.4, 0.4, 1.4)); add(G.cyl6, M.stone, mtx(0, 0.4, 0, 0, 0.6, 1.6, 0.6)); add(G.box, M.stone, mtx(0, 2.0, 0, 0, 1.3, 0.3, 1.3));
        add(G.box, ctx.night || ctx.dusk ? M.glowWarm : M.stone, mtx(0, 2.3, 0, 0, 0.9, 0.8, 0.9)); add(G.cone4, M.stone, mtx(0, 3.1, 0, 0, 2.0, 0.8, 2.0));
        return { P, rad: 1.5 };
      }
      case 'paperLantern': {
        const h = 4 + r() * 1.5; add(G.cyl, M.black, mtx(0, 0, 0, 0, 0.2, h + 1, 0.2)); add(G.box, M.black, mtx(0.8, h + 0.8, 0, 0, 1.8, 0.15, 0.15));
        add(G.lantern, r() < 0.8 ? M.lanternRed : M.glowWarm, mtx(1.5, h - 0.2, 0, 0, 1.1, 1.4, 1.1));
        return { P, rad: 1.5 };
      }
      case 'house': {
        const w = 6 + r() * 4, d = 5 + r() * 3, h = 3.5 + r() * 1.5;
        add(G.box, M.plaster, mtx(0, 0, 0, 0, w, h, d), ['#f0ebe0', '#e8dcc8', '#d8c8b0'][Math.floor(r() * 3)]);
        add(G.box, M.wood, mtx(0, 0, d / 2 + 0.01, 0, w, 0.5, 0.1));
        add(G.prism, M.roofTile, mtx(0, h, 0, 0, w * 1.2, (d * 0.55), d * 1.25), null);
        return { P, rad: Math.max(w, d) * 0.7 };
      }
      case 'teahouse': {
        const w = 8 + r() * 4, d = 7, h = 5 + r() * 3;
        add(G.box, M.wood, mtx(0, 0, 0, 0, w, h, d), ['#6a3a22', '#7a4a2a', '#5a2a1a'][Math.floor(r() * 3)]);
        add(G.box, M.glowWarm, mtx(0, 1, d / 2 + 0.02, 0, w * 0.8, 1.6, 0.05));
        add(G.box, M.glowWarm, mtx(0, h * 0.62, d / 2 + 0.02, 0, w * 0.7, 1.0, 0.05));
        add(G.prism, M.roofTile, mtx(0, h, 0, 0, w * 1.25, d * 0.5, d * 1.3));
        for (let i = 0; i < 3; i++) add(G.lantern, M.lanternRed, mtx(-w * 0.35 + i * w * 0.35, h - 0.6, d / 2 + 1.2, 0, 0.9, 1.2, 0.9));
        return { P, rad: Math.max(w, d) * 0.75 };
      }
      case 'rock': { const s = 1.5 + r() * 3; add(G.dode, M.stone, mtx(0, s * 0.4, 0, r() * 6, s, s * 0.7, s * (0.8 + r() * 0.4)), ['#9a968e', '#8a8680', '#a8a49a'][Math.floor(r() * 3)]); return { P, rad: s }; }
      case 'bush': { for (let i = 0; i < 3; i++) { const s = 1.2 + r() * 1.2; add(G.ico, M.leaf, mtx((r() - 0.5) * 2, s * 0.6, (r() - 0.5) * 2, r() * 3, s, s * 0.8, s), ['#3e7a32', '#4a8a3a', '#356a2a'][i]); } return { P, rad: 2.5 }; }
      case 'teaBush': { const L = 12 + r() * 8; for (let i = 0; i < 3; i++) add(G.box, M.leaf, mtx(0, 0, i * 3.2 - 3.2, 0, L, 1.4, 2.2), '#3a8a3a'); for (let i = 0; i < 3; i++) add(G.cyl, M.leaf, mtx(0, 1.4, i * 3.2 - 3.2, 0, 2.2, L, 2.2, 0, Math.PI / 2), '#48a048'); return { P, rad: L * 0.6 }; }
      case 'palm': {
        const h = 9 + r() * 6; add(G.cyl6, M.bark, mtx(0, 0, 0, 0, 0.45, h, 0.45, (r() - 0.5) * 0.1, (r() - 0.5) * 0.1), '#8a7a5a');
        for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; add(G.cone, M.leaf, mtx(Math.cos(a) * 1.5, h - 0.3, Math.sin(a) * 1.5, -a + Math.PI / 2, 0.9, 4.5, 0.3, 0, Math.PI / 2 + 0.35), '#3f8a3a'); }
        return { P, rad: 2.5 };
      }
      case 'building': {
        const b = ctx.bmats[Math.floor(r() * ctx.bmats.length)];
        const wv = 12 + Math.floor(r() * 3) * 4, h = [24, 36, 52, 70][Math.floor(r() * (ctx.tall ? 4 : 3))];
        add(ctx.bgeo(wv, h), b, mtx(0, 0, 0, Math.floor(r() * 4) * Math.PI / 2, 1, 1, 1));
        add(G.box, M.black, mtx(0, h, 0, 0, wv * 0.4, 2.5, wv * 0.4));
        if (r() < 0.4 && ctx.night) add(G.box, M.glow, mtx(0, h + 2.5, 0, 0, 0.4, 3, 0.4), '#ff2a2a');
        return { P, rad: wv * 0.72 + 2 };
      }
      case 'neonSign': {
        const sm = ctx.signs[Math.floor(r() * ctx.signs.length)]; const h = 8 + r() * 10;
        add(G.box, M.black, mtx(0, 0, 0, 0, 0.5, h, 0.5));
        add(G.plane, sm, mtx(0, h + 4, 0.35, 0, 3.2, 12, 1));
        add(G.plane, sm, mtx(0, h + 4, -0.35, Math.PI, 3.2, 12, 1));
        add(G.box, M.black, mtx(0, h - 2.1, 0, 0, 3.4, 12.4, 0.6));
        return { P, rad: 2.5 };
      }
      case 'vending': {
        const c = ['#e83a3a', '#2a7ae8', '#f0f0f0', '#2aa85a'][Math.floor(r() * 4)];
        add(G.box, M.white, mtx(0, 0, 0, 0, 1.2, 2.2, 0.9), c); add(G.box, M.glow, mtx(0, 0.9, 0.46, 0, 1.0, 1.1, 0.02), '#d8f0ff');
        add(G.box, M.white, mtx(1.3, 0, 0, 0, 1.2, 2.2, 0.9), ['#ffd23f', '#e83a3a'][Math.floor(r() * 2)]); add(G.box, M.glow, mtx(1.3, 0.9, 0.46, 0, 1.0, 1.1, 0.02), '#fff4d0');
        return { P, rad: 2 };
      }
      case 'streetLamp': {
        add(G.cyl, M.black, mtx(0, 0, 0, 0, 0.3, 9, 0.3)); add(G.box, M.black, mtx(1, 9, 0, 0, 2.4, 0.25, 0.25)); add(G.box, M.glowWarm, mtx(2, 8.6, 0, 0, 0.9, 0.3, 0.6));
        return { P, rad: 1 };
      }
      case 'stall': {
        const w = 6 + r() * 2, c = ['#e83a3a', '#ffd23f', '#3a9ae8', '#3ac87a', '#ff7a2a'][Math.floor(r() * 5)];
        add(G.box, M.wood, mtx(0, 0, 0, 0, w, 1.2, 3), '#7a5030');
        add(G.box, M.glowWarm, mtx(0, 1.2, 0, 0, w * 0.9, 0.2, 2.6));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(G.box, M.metal, mtx(sx * w * 0.46, 0, sz * 1.4, 0, 0.15, 3.6, 0.15));
        add(G.box, M.white, mtx(0, 3.6, 0.5, 0, w * 1.1, 0.25, 4.2, -0.18), c);
        const sm = ctx.signs[Math.floor(r() * ctx.signs.length)]; add(G.plane, sm, mtx(0, 4.6, 1.6, 0, w * 0.9, 1.6, 1));
        for (let i = 0; i < 3; i++) add(G.lantern, M.lanternRed, mtx(-w * 0.35 + i * w * 0.35, 3.0, 2.2, 0, 0.6, 0.8, 0.6));
        return { P, rad: w * 0.65 };
      }
      case 'scooterParked': {
        for (let i = 0; i < 4; i++) { const c = ['#e83a3a', '#f0f0f0', '#3a7ae8', '#2a2a2a', '#ffd23f'][Math.floor(r() * 5)]; add(G.box, M.white, mtx(i * 1.1, 0.35, 0, 0, 0.6, 0.7, 1.8), c); add(G.box, M.black, mtx(i * 1.1, 1.05, -0.3, 0, 0.5, 0.2, 0.9)); add(G.cyl, M.metal, mtx(i * 1.1, 0.7, 0.75, 0, 0.12, 1, 0.12, -0.3)); }
        return { P, rad: 3 };
      }
      case 'hanok': {
        const w = 8 + r() * 4, d = 6, h = 3.2;
        add(G.box, M.stone, mtx(0, 0, 0, 0, w + 0.6, 0.8, d + 0.6), '#9a9488');
        add(G.box, M.white, mtx(0, 0.8, 0, 0, w, h, d), '#f2ebdc');
        for (let i = -2; i <= 2; i++) add(G.box, M.wood, mtx(i * w / 4.6, 0.8, d / 2 + 0.02, 0, 0.3, h, 0.1), '#6a3a1e');
        add(G.box, M.wood, mtx(0, 0.8 + h * 0.55, d / 2 + 0.03, 0, w, 0.25, 0.1), '#6a3a1e');
        add(G.box, M.white, mtx(0, 0.8 + h, 0, 0, w * 1.05, 0.35, d * 1.05), '#2a8a6a');
        add(G.prism, M.roofTile, mtx(0, 1.15 + h, 0, 0, w * 1.3, d * 0.45, d * 1.45), '#3a3e44');
        for (const sx of [-1, 1]) add(G.cone, M.roofTile, mtx(sx * w * 0.66, 1.4 + h, 0, 0, 0.5, 1.1, 0.5, 0, sx * 0.9), '#3a3e44');
        return { P, rad: Math.max(w, d) * 0.8 };
      }
      case 'ginkgo': {
        const h = 5 + r() * 3; add(G.cyl, M.bark, mtx(0, 0, 0, 0, 0.8, h, 0.8), null);
        const cs = ['#f8c820', '#f0b010', '#ffd84a', '#e8a818'];
        for (let i = 0; i < 4; i++) { const s2 = 2.2 + r() * 1.4; add(G.ico, M.leaf, mtx((r() - 0.5) * 2, h + 0.5 + i * 1.3, (r() - 0.5) * 2, r() * 3, s2 * (1 - i * 0.15), s2 * 0.9, s2 * (1 - i * 0.15)), cs[i]); }
        return { P, rad: 4 };
      }
      case 'tangerine': {
        add(G.cyl, M.bark, mtx(0, 0, 0, 0, 0.5, 1.6, 0.5), null);
        add(G.ico, M.leaf, mtx(0, 2.8, 0, r() * 3, 2.4, 2.1, 2.4), '#2a6a2a');
        for (let i = 0; i < 9; i++) { const a = r() * 6.28, b = 0.4 + r() * 1.2; add(G.sph, M.white, mtx(Math.cos(a) * 2.1 * Math.sin(b), 2.8 + Math.cos(b) * 1.8, Math.sin(a) * 2.1 * Math.sin(b), 0, 0.32, 0.3, 0.32), '#ff8a1a'); }
        return { P, rad: 2.6 };
      }
      case 'lavaWall': {
        const L = 8 + r() * 6; for (let i = 0; i < Math.floor(L / 1.2); i++) for (let j = 0; j < 2; j++) add(G.dode, M.stone, mtx(-L / 2 + i * 1.2 + (j ? 0.6 : 0), 0.45 + j * 0.8, (r() - 0.5) * 0.2, r() * 6, 0.65, 0.5, 0.55), '#26262a');
        return { P, rad: L * 0.55 };
      }
      case 'snowPine': {
        const s2 = 1 + r() * 0.8; add(G.cyl, M.bark, mtx(0, 0, 0, 0, 0.7 * s2, 2.4 * s2, 0.7 * s2), null);
        for (let i = 0; i < 3; i++) { add(G.cone, M.leaf, mtx(0, (2.4 + i * 2.4) * s2, 0, r() * 3, (5.5 - i * 1.4) * s2, 4.2 * s2, (5.5 - i * 1.4) * s2), '#244a30'); add(G.cone, M.white, mtx(0, (3.6 + i * 2.4) * s2, 0, 0, (3.4 - i * 0.9) * s2, 3.0 * s2, (3.4 - i * 0.9) * s2), '#ffffff'); }
        return { P, rad: 3.5 * s2 };
      }
      case 'orchid': {
        add(G.ico, M.leaf, mtx(0, 0.6, 0, r() * 3, 1.6, 0.9, 1.6), '#2a7a3a');
        const cs = ['#d83aa8', '#b04ad8', '#ff7ab0', '#ffffff']; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; add(G.sph, M.white, mtx(Math.cos(a) * 1.1, 1.3 + r() * 0.8, Math.sin(a) * 1.1, 0, 0.35, 0.22, 0.35), cs[i % 4]); }
        return { P, rad: 1.8 };
      }
      case 'shophouse': {
        const pal = ['#f4c8d8', '#a8e0d0', '#fff0a8', '#c8d8ff', '#ffd0a8', '#d8f0b0'], w = 6, d = 10, h = 9 + r() * 3, c = pal[Math.floor(r() * pal.length)];
        add(G.box, M.white, mtx(0, 0, 0, 0, w, h, d), c);
        add(G.box, M.white, mtx(0, 3.6, d / 2 + 0.6, 0, w, 0.3, 1.4), '#ffffff');
        for (const sx of [-1, 1]) add(G.box, M.white, mtx(sx * w / 2.2, 0, d / 2 + 1.1, 0, 0.4, 3.6, 0.4), '#ffffff');
        for (const sx of [-1, 0, 1]) { add(G.box, M.wood, mtx(sx * 1.7, 4.6, d / 2 + 0.03, 0, 1.1, 2.6, 0.12), '#2a7a6a'); add(G.box, M.white, mtx(sx * 1.7, 7.4, d / 2 + 0.03, 0, 1.1, 0.25, 0.12), '#ffffff'); }
        add(G.box, M.white, mtx(0, h, 0, 0, w + 0.3, 0.6, d + 0.3), '#ffffff');
        add(G.prism, M.roofTile, mtx(0, h + 0.6, 0, Math.PI / 2, d * 1.1, 1.6, w * 1.15), '#b8502a');
        add(G.lantern, M.lanternRed, mtx(0, 3.1, d / 2 + 1.0, 0, 0.6, 0.8, 0.6));
        return { P, rad: 6.5 };
      }
      case 'beachHut': {
        add(G.box, M.wood, mtx(0, 0, 0, 0, 4, 2.6, 4), '#c89a60');
        add(G.cone4, M.white, mtx(0, 2.6, 0, 0, 6.6, 2.4, 6.6), '#d8b878');
        add(G.cyl, M.white, mtx(4, 0, 2, 0, 0.1, 3.2, 0.1), '#ffffff'); add(G.cone, M.white, mtx(4, 2.6, 2, 0, 3.4, 1.2, 3.4), ['#ff5a5a', '#3a9ae8', '#ffd23f'][Math.floor(r() * 3)]);
        return { P, rad: 5 };
      }
      case 'sarisari': {
        const c = ['#3a9ae8', '#ffd23f', '#e83a3a', '#3ac87a'][Math.floor(r() * 4)];
        add(G.box, M.white, mtx(0, 0, 0, 0, 5, 3.4, 4), '#e8dcc8');
        add(G.box, M.white, mtx(0, 0.9, 2.05, 0, 3.4, 1.4, 0.1), '#1a1a1a');
        add(G.box, M.white, mtx(0, 3.4, 0.6, 0, 6, 0.2, 5.6, -0.15), c);
        const sm = ctx.signs[Math.floor(r() * ctx.signs.length)]; add(G.plane, sm, mtx(0, 4.5, 2.4, 0, 4.4, 1.3, 1));
        for (let i = 0; i < 6; i++) add(G.box, M.white, mtx(-1.4 + i * 0.55, 2.4, 2.2, 0, 0.35, 0.45, 0.08), ['#ff5a5a', '#ffd23f', '#3a9ae8', '#3ac87a'][i % 4]);
        return { P, rad: 4 };
      }
      case 'jeepneyParked': {
        const c = ['#e83a3a', '#3a9ae8', '#ffd23f', '#3ac87a', '#ff7ab0'][Math.floor(r() * 5)];
        add(G.box, M.metal, mtx(0, 0.7, 0, 0, 2.4, 1.8, 6), '#c8ccd4'); add(G.box, M.white, mtx(0, 1.2, 0, 0, 2.45, 0.5, 6.05), c);
        add(G.box, M.metal, mtx(0, 2.5, -0.5, 0, 2.5, 0.2, 5.2), '#d8dce4'); add(G.box, M.metal, mtx(0, 0.7, 3.4, 0, 2.2, 1.1, 1.4), '#d8dce4');
        add(G.box, M.glass, mtx(0, 2.0, 2.2, 0, 2.2, 0.8, 0.1)); for (const sx of [-1, 1]) add(G.cyl, M.metal, mtx(sx * 0.9, 2.7, 3.2, 0, 0.1, 0.8, 0.1), '#ffffff');
        add(G.box, M.white, mtx(0, 2.8, 3.5, 0, 1.0, 0.5, 0.2), '#ffd23f');
        return { P, rad: 3.4 };
      }
      case 'parol': {
        const h = 5 + r() * 1.5; add(G.cyl, M.bark, mtx(0, 0, 0, 0, 0.22, h, 0.22), '#5a3a1e');
        const c = ['#ff3a3a', '#ffd23f', '#3ae0ff', '#ff7ab0', '#7aff6a'][Math.floor(r() * 5)];
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(G.cone, M.glow, mtx(Math.sin(a) * 0.55, h + 1.2 + Math.cos(a) * 0.55, 0, 0, 0.45, 1.3, 0.25, 0, -a), c); }
        add(G.sph, M.glow, mtx(0, h + 1.2, 0, 0, 0.6, 0.6, 0.3), '#fff4c0');
        for (let i = 0; i < 2; i++) add(G.box, M.glow, mtx((i - 0.5) * 0.5, h - 0.3, 0, 0, 0.12, 1.6, 0.05), c);
        return { P, rad: 1.5 };
      }
      case 'colonial': {
        const w = 9, d = 7, c = ['#e8dcc0', '#d8c8a8', '#f0e4c8'][Math.floor(r() * 3)];
        add(G.box, M.stone, mtx(0, 0, 0, 0, w, 3.2, d), '#8a7a68');
        add(G.box, M.wood, mtx(0, 3.2, 0.4, 0, w + 0.4, 3.2, d + 0.8), '#6a3a1e');
        for (let i = -3; i <= 3; i++) add(G.box, M.white, mtx(i * 1.2, 3.8, d / 2 + 0.82, 0, 0.9, 1.8, 0.08), c);
        add(G.prism, M.roofTile, mtx(0, 6.4, 0.4, 0, w * 1.2, d * 0.5, d * 1.4), '#7a3a2a');
        for (let i = -1; i <= 1; i++) add(G.box, M.white, mtx(i * 3, 0, d / 2 + 0.02, 0, 1.4, 2.4, 0.08), '#3a2a1a');
        return { P, rad: 6.5 };
      }
      case 'nipaHut': {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(G.cyl, M.bark, mtx(sx * 1.8, 0, sz * 1.8, 0, 0.25, 1.8, 0.25), '#6a4a2a');
        add(G.box, M.wood, mtx(0, 1.8, 0, 0, 4.4, 2.4, 4.4), '#c8a060');
        add(G.box, M.white, mtx(0, 2.6, 2.22, 0, 1.2, 1.0, 0.05), '#3a2a1a');
        add(G.cone4, M.white, mtx(0, 4.2, 0, 0, 7.2, 3.2, 7.2), '#a8884a');
        add(G.box, M.wood, mtx(0, 0.9, 3.0, 0.3, 1.0, 0.1, 2.0), '#8a6a3a');
        return { P, rad: 4.5 };
      }
      case 'cliff': {
        const h = 40 + r() * 60, w = 16 + r() * 14;
        add(G.dode, M.marble, mtx(0, h * 0.35, 0, r() * 6, w, h * 0.75, w * 0.8, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2), ['#c2beb4', '#aaa69c', '#cfccc4', '#9a968c'][Math.floor(r() * 4)]);
        add(G.dode, M.marble, mtx((r() - 0.5) * w, h * 0.15, (r() - 0.5) * w, r() * 6, w * 0.6, h * 0.35, w * 0.5), '#b0aca2');
        add(G.ico, M.leaf, mtx(0, h * 0.9, 0, r() * 3, w * 0.5, 4, w * 0.45), '#3a6a32');
        return { P, rad: w * 0.85 };
      }
      default: if (W.SPROP && W.SPROP[type]) return { P, rad: W.SPROP[type](r, M, ctx, add) };
    }
    return { P, rad: 1 };
  }

  // ---------- building geometry with world-scaled UVs ----------
  function makeBGeo(cache) {
    return (w, h) => {
      const k = w + 'x' + h; if (cache[k]) return cache[k];
      const g = new T.BoxGeometry(w, h, w); g.translate(0, h / 2, 0);
      const uv = g.attributes.uv; const ny = g.attributes.normal;
      for (let i = 0; i < uv.count; i++) { const isTop = Math.abs(ny.getY(i)) > 0.5; uv.setXY(i, uv.getX(i) * (isTop ? 0.01 : w / 8), uv.getY(i) * (isTop ? 0.01 : h / 8)); }
      cache[k] = g; return g;
    };
  }

  // ---------- landmarks ----------
  function pagoda(M, taiwan) {
    const g = new T.Group(); const tiers = taiwan ? 7 : 5;
    const body = taiwan ? new T.MeshStandardMaterial({ color: '#e8d8b8', roughness: 0.8 }) : M.red;
    const roofM = taiwan ? new T.MeshStandardMaterial({ color: '#c88a3a', roughness: 0.5, metalness: 0.3 }) : M.roofTile;
    g.add(mesh(G.box, M.stone, 0, 0, 0, 16, 2, 16));
    let y = 2;
    for (let i = 0; i < tiers; i++) {
      const s = 10 - i * (taiwan ? 0.9 : 1.2), h = 5.5 - i * 0.25;
      g.add(mesh(taiwan ? G.cyl6 : G.box, body, 0, y, 0, s, h, s));
      g.add(mesh(taiwan ? G.roof8 : G.roof, roofM, 0, y + h, 0, s * 2.1, 3.2, s * 2.1));
      y += h + 1.0;
    }
    g.add(mesh(G.cyl, M.gold, 0, y, 0, 0.6, 14, 0.6));
    for (let i = 0; i < 7; i++) g.add(mesh(G.cyl, M.gold, 0, y + 2 + i * 1.4, 0, 1.6, 0.3, 1.6));
    return g;
  }
  function castle(M) {
    const g = new T.Group();
    const base = new T.CylinderGeometry(22, 30, 14, 4, 1); base.rotateY(Math.PI / 4); base.translate(0, 7, 0);
    g.add(new T.Mesh(base, M.stone));
    const roofG = new T.MeshStandardMaterial({ color: '#4a8a7a', roughness: 0.5, metalness: 0.2 });
    let y = 14; for (let i = 0; i < 5; i++) { const s = 30 - i * 5, h = 6; g.add(mesh(G.box, M.plaster, 0, y, 0, s, h, s * 0.8)); g.add(mesh(G.roof, roofG, 0, y + h, 0, s * 1.9, 3.5, s * 1.55)); y += h + 1.8; }
    g.add(mesh(G.cone, M.gold, -6, y - 1, 0, 1, 3, 1)); g.add(mesh(G.cone, M.gold, 6, y - 1, 0, 1, 3, 1));
    return g;
  }
  function tower101(M, glowy) {
    const g = new T.Group();
    const glass = new T.MeshStandardMaterial({ color: '#5a8a8a', roughness: 0.12, metalness: 0.8, emissive: '#3a6a5a', emissiveIntensity: glowy ? 0.4 : 0.05 });
    g.add(mesh(G.box, glass, 0, 0, 0, 30, 50, 30));
    let y = 50; for (let i = 0; i < 8; i++) { const seg = new T.CylinderGeometry(15.5, 11.5, 24, 4); seg.rotateY(Math.PI / 4); seg.translate(0, 12, 0); const m = new T.Mesh(seg, glass); m.position.y = y; g.add(m); g.add(mesh(G.box, new T.MeshBasicMaterial({ color: new T.Color(glowy ? '#9affd0' : '#d8f0e8').multiplyScalar(glowy ? 1.8 : 1) }), 0, y + 23, 0, 22.5, 0.8, 22.5)); y += 24; }
    g.add(mesh(G.box, glass, 0, y, 0, 14, 16, 14)); y += 16;
    g.add(mesh(G.cyl, M.metal, 0, y, 0, 2, 50, 2));
    const led = ctex(1024, 64, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff7ab0'; c.font = '900 46px "Dela Gothic One", sans-serif'; c.textBaseline = 'middle'; for (let x = 0; x < w; x += 340) c.fillText('HOLLY WU ♥', x + 10, h / 2 + 2); }, { repeat: true });
    const lm = new T.MeshBasicMaterial({ map: led, color: new T.Color(2, 2, 2), side: T.DoubleSide }); led.repeat.set(2, 1);
    const band = new T.Mesh(new T.CylinderGeometry(16.2, 16.2, 5, 4, 1, true), lm); band.rotation.y = Math.PI / 4; band.position.y = 40; g.add(band); g.userData.led = led;
    g.scale.setScalar(1.15);
    return g;
  }
  // ---------- new country landmarks ----------
  const SM = o => new T.MeshStandardMaterial(Object.assign({ roughness: 0.6 }, o));
  function seoulTower(M, night) {
    const g = new T.Group(); const white = SM({ color: '#f0f0f0', roughness: 0.4, metalness: 0.3 });
    g.add(mesh(G.cyl, M.stone, 0, 0, 0, 40, 6, 40)); g.add(mesh(G.cone, M.leaf, 0, 6, 0, 46, 20, 46)); // Namsan hill
    g.children[1].material = SM({ color: '#3a5a32', roughness: 0.9 });
    g.add(mesh(G.cyl, white, 0, 22, 0, 4.5, 70, 4.5));
    g.add(mesh(G.cyl, white, 0, 88, 0, 13, 4, 13)); g.add(mesh(G.cyl, new T.MeshBasicMaterial({ color: new T.Color(night ? '#80c0ff' : '#a8c8d8').multiplyScalar(night ? 2 : 1) }), 0, 92, 0, 12.5, 6, 12.5));
    g.add(mesh(G.cyl, white, 0, 98, 0, 11, 3, 11)); g.add(mesh(G.cyl, M.metal, 0, 101, 0, 1.6, 40, 1.6));
    for (let i = 0; i < 4; i++) g.add(mesh(G.cyl, new T.MeshBasicMaterial({ color: new T.Color(['#ff3a6a', '#3ae0ff', '#ffd23f', '#7aff6a'][i]).multiplyScalar(2) }), 0, 104 + i * 8, 0, 2.2, 1.2, 2.2));
    return g;
  }
  function gwanghwamun(M) {
    const g = new T.Group(); const stone = SM({ color: '#b8b0a0', roughness: 0.9 }), red = SM({ color: '#a8282a', roughness: 0.6 }), dan = SM({ color: '#2a8a6a', roughness: 0.6 }), roof = SM({ color: '#3a3e44', roughness: 0.6, metalness: 0.2 });
    g.add(mesh(G.box, stone, 0, 0, 0, 60, 12, 16));
    for (const x of [-16, 0, 16]) g.add(mesh(G.box, new T.MeshBasicMaterial({ color: '#141414' }), x, 0, 8.05, 8, 8, 0.2));
    for (const [y, s2] of [[12, 1], [22, 0.82]]) {
      g.add(mesh(G.box, red, 0, y, 0, 40 * s2, 7, 12 * s2)); for (let i = -4; i <= 4; i++) g.add(mesh(G.cyl, red, i * 4.4 * s2, y, 6.2 * s2, 0.8, 7, 0.8));
      g.add(mesh(G.box, dan, 0, y + 6.2, 0, 42 * s2, 1.4, 14 * s2)); g.add(mesh(G.prism, roof, 0, y + 7.6, 0, 50 * s2, 4.5 * s2, 18 * s2));
      for (const sx of [-1, 1]) { const tip = mesh(G.cone, roof, sx * 25 * s2, y + 8.6, 0, 1.2, 4, 1.2); tip.rotation.z = -sx * 1.1; g.add(tip); }
    }
    const pl = new T.MeshBasicMaterial({ map: ctex(256, 96, (c) => { c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, 256, 96); c.fillStyle = '#e8c040'; c.font = '900 56px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('光化門', 128, 52); }) });
    g.add(mesh(G.plane, pl, 0, 16, 6.1, 9, 3.4, 1));
    return g;
  }
  function krTemple(M) {
    const g = new T.Group(); const red = SM({ color: '#9a2a22', roughness: 0.6 }), dan = SM({ color: '#2a9a7a', roughness: 0.5 }), roof = SM({ color: '#3a3e44', roughness: 0.6 }), gold = SM({ color: '#e8b830', metalness: 0.8, roughness: 0.3 });
    g.add(mesh(G.box, M.stone, 0, 0, 0, 30, 2.5, 20));
    g.add(mesh(G.box, red, 0, 2.5, 0, 24, 8, 14)); for (let i = -3; i <= 3; i++) g.add(mesh(G.cyl, red, i * 3.8, 2.5, 7.4, 0.7, 8, 0.7));
    for (let i = 0; i < 10; i++) g.add(mesh(G.box, i % 2 ? dan : new T.MeshStandardMaterial({ color: '#ff9a3a' }), -11 + i * 2.45, 10.2, 7.2, 2.3, 1.2, 0.4));
    g.add(mesh(G.prism, roof, 0, 11, 0, 34, 6, 24)); for (const sx of [-1, 1]) { const t = mesh(G.cone, roof, sx * 17, 12.4, 0, 1.2, 4, 1.2); t.rotation.z = -sx * 1.1; g.add(t); }
    // stone pagoda + lanterns
    for (let i = 0; i < 5; i++) g.add(mesh(G.box, M.stone, 20, i * 2.4, 4, 5 - i * 0.7, 1.6, 5 - i * 0.7)), g.add(mesh(G.box, M.stone, 20, i * 2.4 + 1.6, 4, 6 - i * 0.8, 0.5, 6 - i * 0.8));
    for (let i = -3; i <= 3; i++) g.add(mesh(G.lantern, new T.MeshBasicMaterial({ color: new T.Color(['#ff5a5a', '#ffd23f', '#5aff8a', '#5ab8ff', '#ff7ab0'][(i + 3) % 5]).multiplyScalar(1.6) }), i * 3.5, 9, 10, 0.9, 1.1, 0.9));
    g.add(mesh(G.cyl, gold, 0, 13.5, 0, 0.5, 2, 0.5));
    return g;
  }
  function mbs(M, night) {
    const g = new T.Group(); const glass = SM({ color: '#8aa8b8', roughness: 0.12, metalness: 0.8, emissive: '#3a4a5a', emissiveIntensity: night ? 0.6 : 0.05 });
    const lit = new T.MeshBasicMaterial({ color: new T.Color('#ffe0b0').multiplyScalar(night ? 1.5 : 0.7) });
    for (const x of [-40, 0, 40]) { for (const s2 of [-1, 1]) { const leg = mesh(G.box, glass, x + s2 * 6, 0, 0, 10, 120, 18); leg.rotation.z = s2 * 0.08; g.add(leg); } for (let y = 10; y < 115; y += 12) g.add(mesh(G.box, lit, x, y, 9.1, 20, 1.2, 0.2)); }
    const deck = mesh(G.box, SM({ color: '#e8eef0', roughness: 0.4, metalness: 0.3 }), 10, 120, 0, 130, 6, 26); g.add(deck);
    g.add(mesh(G.box, SM({ color: '#3a8a4a' }), 0, 126, 0, 110, 1.5, 22));
    g.add(mesh(G.box, new T.MeshBasicMaterial({ color: new T.Color('#3ae0ff').multiplyScalar(night ? 1.6 : 0.6) }), 0, 125, 13.1, 100, 0.8, 0.2));
    return g;
  }
  function flyer(M, night) {
    const g = new T.Group(); const steel = SM({ color: '#e0e4ea', metalness: 0.8, roughness: 0.25 });
    const ring = new T.Mesh(new T.TorusGeometry(70, 1.2, 8, 96), steel); ring.position.y = 85; g.add(ring);
    const inner = new T.Mesh(new T.TorusGeometry(66, 0.6, 6, 96), steel); inner.position.y = 85; g.add(inner);
    const spokes = new T.Group(); spokes.position.y = 85; g.add(spokes);
    for (let i = 0; i < 28; i++) { const sp = mesh(G.cyl, steel, 0, 0, 0, 0.25, 68, 0.25); sp.rotation.z = i / 28 * Math.PI * 2; spokes.add(sp); }
    const pod = new T.MeshPhysicalMaterial({ color: '#c8e8ff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.7, emissive: night ? '#4a8ab0' : '#000000' });
    const pods = new T.Group(); pods.position.y = 85; g.add(pods);
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; const p = mesh(G.sph, pod, Math.cos(a) * 72, Math.sin(a) * 72, 0, 3.5, 2.2, 2.2); p.rotation.z = Math.PI / 2; pods.add(p); }
    for (const s2 of [-1, 1]) { const leg = mesh(G.cyl, steel, s2 * 14, 0, 0, 2, 92, 2); leg.rotation.z = s2 * -0.16; g.add(leg); }
    g.add(mesh(G.box, SM({ color: '#d8d8d8' }), 0, 0, 0, 60, 10, 30));
    g.userData.spin = (t) => { ring.rotation.z = t * 0.02; spokes.rotation.z = t * 0.02; pods.rotation.z = t * 0.02; pods.children.forEach(p => p.rotation.z = -t * 0.02 + Math.PI / 2); };
    return g;
  }
  function merlion(M, big) {
    const g = new T.Group(); const w = SM({ color: '#f4f2ec', roughness: 0.5 }); const s = big ? 2.2 : 1;
    g.add(mesh(G.cyl, M.stone, 0, 0, 0, 10 * s, 3 * s, 10 * s));
    const body = new T.Group(); body.scale.setScalar(s); g.add(body);
    body.add(mesh(G.cyl, w, 0, 3, 0, 4, 10, 4));
    for (let i = 0; i < 5; i++) body.add(mesh(G.sph, w, 0, 4 + i * 1.6, -2 - i * 0.5, 2.4 - i * 0.3, 1.2, 1.6)); // fish scales tail
    const tail = mesh(G.cone, w, 0, 4, -5.5, 2.2, 5, 1); tail.rotation.x = -2.4; body.add(tail);
    body.add(mesh(G.sph, w, 0, 15, 0.5, 3.4, 3.6, 3.4));
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; body.add(mesh(G.cone, w, Math.cos(a) * 3.2, 15 + Math.sin(a) * 2.8, -0.6, 1.0, 2.4, 1.0)); }
    body.add(mesh(G.sph, w, 0, 14, 3.4, 1.8, 1.4, 1.4)); for (const sx of [-1, 1]) body.add(mesh(G.sph, SM({ color: '#2a2a2a' }), sx * 1.2, 16, 3.0, 0.4, 0.4, 0.3));
    // water jet
    const jm = new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.8, 2.0), transparent: true, opacity: 0.55, depthWrite: false });
    const jet = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[0, 14.2, 4.6], [0, 15.5, 10], [0, 11, 18], [0, 3, 24]].map(p => new T.Vector3(p[0] * s, p[1] * s, p[2] * s))), 30, 0.9 * s, 10, false), jm); g.add(jet);
    return g;
  }
  function supertrees(M, night) {
    const g = new T.Group(); const trunk = SM({ color: '#6a5a8a', roughness: 0.7 }); const vine = SM({ color: '#3a6a3a', roughness: 0.9 });
    const cols = ['#ff3a9a', '#7a3aff', '#3ae0ff', '#ff8a3a'];
    const glow = cols.map(c => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(night ? 1.8 : 0.9), side: T.DoubleSide }));
    const pos = [[0, 0, 50], [-22, 14, 38], [22, 10, 42], [-10, -24, 30], [18, -20, 34], [40, 22, 26], [-40, -6, 28]];
    pos.forEach(([x, z, h], i) => {
      const t = new T.Group(); t.position.set(x, 0, z); g.add(t);
      t.add(mesh(G.cone, trunk, 0, 0, 0, 3.4, h, 3.4)); t.children[0].rotation.x = Math.PI; t.children[0].position.y = h;
      t.add(mesh(G.cyl, vine, 0, 0, 0, 2.2, h * 0.9, 2.2));
      const cup = new T.Mesh(new T.CylinderGeometry(h * 0.28, 1.5, h * 0.18, 18, 1, true), glow[i % 4]); cup.position.y = h; t.add(cup);
      for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; const r2 = mesh(G.cyl, glow[(i + 1) % 4], Math.cos(a) * h * 0.14, h - h * 0.02, Math.sin(a) * h * 0.14, 0.15, h * 0.3, 0.15); r2.rotation.set(Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0); t.add(r2); }
    });
    // skyway
    const sw = mesh(G.box, SM({ color: '#d8d8e0', metalness: 0.6, roughness: 0.3 }), -11, 26, 26, 48, 0.6, 3); sw.rotation.y = 0.55; g.add(sw);
    return g;
  }
  function domes(M) {
    const g = new T.Group(); const gl = new T.MeshPhysicalMaterial({ color: '#d8f0ff', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false });
    const frame = SM({ color: '#e0e4e8', metalness: 0.6, roughness: 0.3 });
    for (const [x, s2] of [[-30, 1], [30, 0.85]]) {
      const d = new T.Mesh(new T.SphereGeometry(28 * s2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), gl); d.scale.set(1, 0.55, 1.4); d.position.x = x; g.add(d);
      for (let i = 0; i < 10; i++) { const rib = new T.Mesh(new T.TorusGeometry(28 * s2, 0.25, 4, 40, Math.PI), frame); rib.position.x = x; rib.scale.set(1, 0.55, 1); rib.rotation.y = i / 10 * Math.PI; g.add(rib); }
      for (let i = 0; i < 14; i++) g.add(mesh(G.ico, SM({ color: ['#ff7ab0', '#3a9a3a', '#ffd23f', '#2a6a2a'][i % 4] }), x + (Math.random() - 0.5) * 30 * s2, 2, (Math.random() - 0.5) * 40 * s2, 3, 3, 3));
    }
    return g;
  }
  function vortex(M, night) {
    const g = new T.Group(); const gl = new T.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false });
    const dome = new T.Mesh(new T.SphereGeometry(70, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), gl); dome.scale.set(1, 0.6, 0.8); g.add(dome);
    const frame = SM({ color: '#d0d8e0', metalness: 0.7, roughness: 0.25 });
    for (let i = 0; i < 16; i++) { const rib = new T.Mesh(new T.TorusGeometry(70, 0.35, 4, 48, Math.PI), frame); rib.scale.set(1, 0.6, 0.8); rib.rotation.y = i / 16 * Math.PI; g.add(rib); }
    const oculus = new T.Mesh(new T.TorusGeometry(6, 1.2, 8, 32), frame); oculus.rotation.x = Math.PI / 2; oculus.position.y = 40; g.add(oculus);
    const wm = new T.MeshBasicMaterial({ color: new T.Color(1.5, 1.9, 2.3), transparent: true, opacity: 0.78, depthWrite: false, side: T.DoubleSide, map: ctex(64, 256, (c) => { c.fillStyle = '#9ac'; c.fillRect(0, 0, 64, 256); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(255,255,255,${Math.random()})`; c.fillRect(Math.random() * 64, Math.random() * 256, 1 + Math.random() * 2, 10 + Math.random() * 30); } }, { repeat: true }) });
    const fall = new T.Mesh(new T.CylinderGeometry(7, 4, 40, 28, 1, true), wm); fall.position.y = 20; g.add(fall);
    const pool = new T.Mesh(new T.CircleGeometry(10, 32), SM({ color: '#3a8ab0', roughness: 0.05, metalness: 0.4 })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.3; g.add(pool);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, rr = 18 + k * 10; g.add(mesh(G.ico, SM({ color: ['#2a7a3a', '#3a9a4a', '#1e6a2e'][i % 3], roughness: 0.9 }), Math.cos(a) * rr, 2 + k * 5, Math.sin(a) * rr * 0.8, 4, 3, 4)); }
    if (night) { const ring = new T.Mesh(new T.TorusGeometry(6, 0.4, 6, 32), new T.MeshBasicMaterial({ color: new T.Color(2, 1, 2.4) })); ring.rotation.x = Math.PI / 2; ring.position.y = 39; g.add(ring); }
    g.userData.fall = fall;
    return g;
  }
  function church(M, night) {
    const g = new T.Group(); const stone = SM({ color: '#c8b898', roughness: 0.9 }), dark = SM({ color: '#4a3a2a' }), gold = SM({ color: '#e8b830', metalness: 0.8, roughness: 0.3 });
    g.add(mesh(G.box, stone, 0, 0, -6, 26, 16, 34)); g.add(mesh(G.prism, SM({ color: '#8a5a3a' }), 0, 16, -6, 27, 8, 36));
    g.add(mesh(G.box, stone, 0, 0, 11, 30, 20, 3)); g.add(mesh(G.cone4, stone, 0, 20, 11, 22, 7, 3.5));
    for (const sx of [-1, 1]) { g.add(mesh(G.box, stone, sx * 13, 0, 11, 7, 30, 7)); g.add(mesh(G.box, stone, sx * 13, 30, 11, 5.5, 6, 5.5)); g.add(mesh(G.cone4, dark, sx * 13, 36, 11, 6, 5, 6)); g.add(mesh(G.cyl, gold, sx * 13, 41, 11, 0.3, 3, 0.3)); g.add(mesh(G.box, gold, sx * 13, 42.5, 11, 1.6, 0.3, 0.3)); }
    g.add(mesh(G.box, dark, 0, 0, 12.6, 6, 9, 0.3)); g.add(mesh(G.cyl, dark, 0, 9, 12.6, 3, 0.3, 3)).rotation.x = Math.PI / 2;
    const rose = mesh(G.cyl, new T.MeshBasicMaterial({ color: new T.Color(night ? '#ffb060' : '#a06a3a').multiplyScalar(night ? 1.6 : 1) }), 0, 14, 12.6, 2.6, 0.2, 2.6); rose.rotation.x = Math.PI / 2; g.add(rose);
    return g;
  }
  function terraces(M, Hf, x, z) {
    const g = new T.Group(); const lv = SM({ color: '#5aa83a', roughness: 0.85 }), wall = SM({ color: '#6a5a3a', roughness: 1 }), water = SM({ color: '#7ab8c8', roughness: 0.1, metalness: 0.4 });
    for (let i = 0; i < 9; i++) { const r = 60 - i * 6, y = i * 3.2; const c = new T.Mesh(new T.CylinderGeometry(r, r + 0.6, 3.2, 40), wall); c.position.y = y; g.add(c); const top = new T.Mesh(new T.CylinderGeometry(r - 0.8, r - 0.8, 0.2, 40), i % 3 === 1 ? water : lv); top.position.y = y + 1.65; g.add(top); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }
  function temple(M) {
    const g = new T.Group();
    const red = new T.MeshStandardMaterial({ color: '#b8202a', roughness: 0.55 });
    const roofO = new T.MeshStandardMaterial({ color: '#d87a2a', roughness: 0.45, metalness: 0.2 });
    g.add(mesh(G.box, M.stone, 0, 0, 0, 34, 2, 22)); g.add(mesh(G.box, red, 0, 2, 0, 28, 9, 16));
    for (let i = -3; i <= 3; i++) g.add(mesh(G.cyl, red, i * 4.4, 2, 9, 1.2, 9, 1.2));
    for (const [y, s] of [[11, 1], [16, 0.7]]) {
      g.add(mesh(G.prism, roofO, 0, y, 0, 36 * s, 5 * s, 24 * s));
      for (const sx of [-1, 1]) { const tip = mesh(G.cone, M.gold, sx * 18 * s, y + 2.4 * s, 0, 1.2, 4, 1.2); tip.rotation.z = -sx * 1.0; g.add(tip); }
      g.add(mesh(G.box, M.gold, 0, y + 3.6 * s, 0, 30 * s, 0.8, 0.8));
    }
    for (let i = -2; i <= 2; i++) g.add(mesh(G.lantern, M.lanternRed, i * 6, 8.5, 10, 1.4, 1.8, 1.4));
    return g;
  }
  function screens(M, r) {
    const g = new T.Group();
    g.add(mesh(G.box, new T.MeshStandardMaterial({ color: '#2a2a34', roughness: 0.4, metalness: 0.5 }), 0, 0, 0, 34, 60, 26));
    const tex = ctex(512, 256, (c, w, h) => {
      const cols = ['#ff3fa4', '#3fe0ff', '#ffd23f', '#7a3fff', '#3fff8a'];
      for (let i = 0; i < 12; i++) { c.fillStyle = cols[i % 5]; c.fillRect(i * 43, 0, 43, h); }
      c.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
      c.font = '900 70px "Dela Gothic One", sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('ラーメン  RAMEN', w / 2, h / 2 + 24);
    }, { repeat: true });
    const mat = new T.MeshBasicMaterial({ map: tex, color: new T.Color(1.6, 1.6, 1.6) }); mat.toneMapped = false;
    const p = mesh(G.plane, mat, 0, 38, 13.05, 30, 15, 1); g.add(p);
    const tex2 = ctex(512, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff3fa4'); gr.addColorStop(1, '#7a3fff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 64px "Dela Gothic One", sans-serif'; c.fillText('HOLLY WU', w / 2, h / 2 - 4); c.font = '700 30px sans-serif'; c.fillText('WORLD TOUR  ★  TONIGHT', w / 2, h / 2 + 50); });
    const mat2 = new T.MeshBasicMaterial({ map: tex2, color: new T.Color(1.5, 1.5, 1.5) });
    const p2 = mesh(G.plane, mat2, -17.05, 30, 0, 22, 12, 1); p2.rotation.y = -Math.PI / 2; g.add(p2);
    g.userData.tex = tex;
    return g;
  }
  function mesh(geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; return m; }
  W.mesh = mesh;
  W._h = () => ({ G: geos(), mtx, mesh, ctex, signTex, shade, speckle });

  // ---------- sky ----------
  function makeSky(theme) {
    const sunDir = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - theme.sun.el, theme.sun.az);
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color(theme.sky[0]) }, hor: { value: new T.Color(theme.sky[1]) }, bot: { value: new T.Color(theme.sky[2]) }, sun: { value: sunDir }, sunC: { value: new T.Color(theme.sun.c) }, night: { value: theme.night ? 1 : 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 top, hor, bot, sun, sunC; uniform float night; varying vec3 vP;
        void main(){ float h = vP.y; vec3 c = h>0.0 ? mix(hor, top, pow(clamp(h*1.6,0.0,1.0),0.7)) : mix(hor, bot, clamp(-h*4.0,0.0,1.0));
          float d = max(dot(normalize(vP), normalize(sun)), 0.0);
          c += sunC * (pow(d, 600.0)*(night>0.5?1.2:6.0) + pow(d, 12.0)*0.25*(1.0-night*0.7));
          gl_FragColor = vec4(c,1.0); }`
    });
    // sky colours are given in sRGB; convert to linear for HDR pipeline
    ['top', 'hor', 'bot', 'sunC'].forEach(k => mat.uniforms[k].value.convertSRGBToLinear());
    const m = new T.Mesh(new T.SphereGeometry(4000, 32, 16), mat); m.renderOrder = -10; m.frustumCulled = false;
    return { mesh: m, sunDir };
  }

  // ---------- kart model ----------
  const kartGeoCache = {};
  function kartGeos() {
    if (kartGeoCache.body) return kartGeoCache;
    const K = kartGeoCache;
    const s = new T.Shape();
    s.moveTo(-1.55, 0.28); s.lineTo(1.75, 0.28); s.quadraticCurveTo(2.05, 0.3, 2.0, 0.55); s.lineTo(1.1, 0.78);
    s.quadraticCurveTo(0.7, 0.98, 0.45, 0.92); s.lineTo(0.25, 0.62); s.lineTo(-0.75, 0.6); s.quadraticCurveTo(-1.0, 0.62, -1.05, 1.05);
    s.lineTo(-1.35, 1.05); s.quadraticCurveTo(-1.6, 0.9, -1.55, 0.28);
    const g = new T.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.14, bevelSegments: 4, curveSegments: 10 });
    g.translate(0, 0, -0.75); g.rotateY(-Math.PI / 2); g.computeVertexNormals();
    K.body = g;
    K.pod = T.CapsuleGeometry ? new T.CapsuleGeometry(0.3, 1.6, 4, 8) : new T.CylinderGeometry(0.32, 0.32, 2.2, 10);
    K.pod.rotateX(Math.PI / 2);
    K.tireF = new T.CylinderGeometry(0.42, 0.42, 0.36, 20); K.tireF.rotateZ(Math.PI / 2);
    K.tireR = new T.CylinderGeometry(0.5, 0.5, 0.52, 20); K.tireR.rotateZ(Math.PI / 2);
    K.rim = new T.CylinderGeometry(0.25, 0.25, 0.4, 12); K.rim.rotateZ(Math.PI / 2);
    K.rimR = new T.CylinderGeometry(0.3, 0.3, 0.56, 12); K.rimR.rotateZ(Math.PI / 2);
    K.pipe = new T.CylinderGeometry(0.13, 0.16, 0.7, 10); K.pipe.rotateX(Math.PI / 2);
    K.wheel = new T.TorusGeometry(0.28, 0.05, 6, 16);
    K.flame = new T.ConeGeometry(0.22, 1.4, 10); K.flame.rotateX(-Math.PI / 2); K.flame.translate(0, 0, -0.7);
    K.sph = new T.SphereGeometry(1, 20, 14);
    K.ear = new T.ConeGeometry(0.22, 0.45, 4);
    K.dish = new T.CylinderGeometry(0.32, 0.28, 0.08, 16);
    K.beak = new T.ConeGeometry(0.16, 0.35, 8); K.beak.rotateX(Math.PI / 2);
    K.box = new T.BoxGeometry(1, 1, 1);
    K.cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10);
    return K;
  }
  function mergeStatic(group, into, skip) {
    if (!T.BufferGeometryUtils) return;
    group.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(group.matrixWorld).invert();
    const byMat = new Map(), victims = [];
    group.traverse(o => {
      if (skip) { let p = o; while (p && p !== group) { if (skip.has(p)) return; p = p.parent; } }
      if (!o.isMesh || o.material.transparent) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!byMat.has(o.material)) byMat.set(o.material, []);
      byMat.get(o.material).push(g); victims.push(o);
    });
    victims.forEach(o => o.parent.remove(o));
    // drop now-empty groups (except the target and skipped ones)
    const empties = []; group.traverse(o => { if (o !== group && o.isGroup && !(skip && skip.has(o)) && o.children.length === 0) empties.push(o); });
    empties.forEach(o => o.parent && o.parent.remove(o));
    for (const [mat, gs] of byMat) { const mg = T.BufferGeometryUtils.mergeBufferGeometries(gs); gs.forEach(g => g.dispose()); const m = new T.Mesh(mg, mat); m.castShadow = true; into.add(m); }
  }
  W._merge = mergeStatic;
  W.makeKart = function (racer, num, envMap) {
    const K = kartGeos();
    const root = new T.Group(); const body = new T.Group(); root.add(body);
    const paint = new T.MeshPhysicalMaterial({ color: racer.color, metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.1, envMap, envMapIntensity: 0.75 });
    const dark = new T.MeshStandardMaterial({ color: '#1a1a1e', roughness: 0.55, metalness: 0.3, envMap });
    const chrome = new T.MeshStandardMaterial({ color: '#e8e8ee', roughness: 0.12, metalness: 1, envMap, envMapIntensity: 1.4 });
    const rubber = new T.MeshStandardMaterial({ color: '#141416', roughness: 0.92 });
    const gold = new T.MeshStandardMaterial({ color: '#f0c040', roughness: 0.25, metalness: 1, envMap });
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent = body) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = false; parent.add(m); return m; };
    add(K.body, paint, 0, 0, 0);
    add(K.pod, dark, 0.98, 0.45, -0.1); add(K.pod, dark, -0.98, 0.45, -0.1);
    add(K.box, dark, 0, 0.32, 2.12, 2.1, 0.22, 0.3); // front bumper
    add(K.box, paint, 0, 1.45, -1.55, 2.3, 0.1, 0.6); // wing
    add(K.box, dark, 0.7, 1.15, -1.45, 0.08, 0.5, 0.3); add(K.box, dark, -0.7, 1.15, -1.45, 0.08, 0.5, 0.3);
    add(K.pipe, chrome, 0.38, 0.62, -1.85); add(K.pipe, chrome, -0.38, 0.62, -1.85);
    const tail = new T.MeshBasicMaterial({ color: new T.Color('#ff2020').multiplyScalar(2.2) });
    add(K.box, tail, 0.78, 0.82, -1.72, 0.32, 0.12, 0.06); add(K.box, tail, -0.78, 0.82, -1.72, 0.32, 0.12, 0.06);
    const sw = add(K.wheel, dark, 0, 1.05, 0.55); sw.rotation.x = -0.9;
    // number decal
    const decal = W.ctex(128, 128, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '900 78px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 64, 70); });
    const dm = new T.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.4 });
    const dp = new T.Mesh(new T.PlaneGeometry(0.7, 0.7), dm); dp.position.set(0, 0.82, 1.62); dp.rotation.x = -1.15; body.add(dp);
    // wheels
    const wheels = [], fronts = [];
    for (const [x, z, f] of [[1.05, 1.35, 1], [-1.05, 1.35, 1], [1.08, -1.15, 0], [-1.08, -1.15, 0]]) {
      const piv = new T.Group(); piv.position.set(x, f ? 0.42 : 0.5, z); root.add(piv);
      const w = new T.Group(); piv.add(w);
      const t = new T.Mesh(f ? K.tireF : K.tireR, rubber); t.castShadow = true; w.add(t);
      const rm = new T.Mesh(f ? K.rim : K.rimR, chrome); w.add(rm);
      const spoke = new T.Mesh(K.box, gold); spoke.scale.set(f ? 0.42 : 0.58, 0.08, 0.36); w.add(spoke);
      wheels.push(w); if (f) fronts.push(piv);
    }
    // driver
    const drv = new T.Group(); drv.position.set(0, 0.6, -0.45); body.add(drv);
    const suit = new T.MeshStandardMaterial({ color: racer.color, roughness: 0.6, envMap });
    const fur = new T.MeshStandardMaterial({ color: racer.fur, roughness: 0.85 });
    const fur2 = new T.MeshStandardMaterial({ color: racer.fur2, roughness: 0.85 });
    const white = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
    const blk = new T.MeshStandardMaterial({ color: '#111', roughness: 0.2 });
    add(K.sph, suit, 0, 0.55, 0, 0.55, 0.6, 0.48, drv);
    const arms = [add(K.cyl, suit, 0.4, 0.62, 0.45, 0.2, 0.75, 0.2, drv), add(K.cyl, suit, -0.4, 0.62, 0.45, 0.2, 0.75, 0.2, drv)];
    arms.forEach(a => { a.rotation.x = 1.2; });
    const head = new T.Group(); head.position.set(0, 1.45, 0.05); drv.add(head);
    const hs = racer.octo ? 0.62 : 0.52;
    add(K.sph, fur, 0, racer.octo ? 0.12 : 0, 0, hs, hs * (racer.octo ? 1.15 : 0.95), hs, head);
    if (!racer.octo && racer.ears !== 'dish') add(K.sph, fur2, 0, -0.12, 0.38, 0.26, 0.2, 0.2, head);
    if (racer.ears === 'dish') { add(K.dish, new T.MeshStandardMaterial({ color: '#e8f4ff', roughness: 0.3 }), 0, 0.5, 0, 1, 1, 1, head); add(K.beak, new T.MeshStandardMaterial({ color: '#f0c020' }), 0, -0.08, 0.55, 1, 1, 1, head); }
    else if (!racer.octo) add(K.sph, blk, 0, -0.04, 0.58, 0.07, 0.06, 0.05, head);
    for (const sx of [-1, 1]) {
      add(K.sph, white, sx * 0.19, 0.12, 0.42, 0.13, 0.15, 0.08, head);
      add(K.sph, blk, sx * 0.19, 0.11, 0.49, 0.07, 0.09, 0.04, head);
      add(K.sph, white, sx * 0.17, 0.15, 0.52, 0.02, 0.025, 0.01, head);
      if (racer.mask) add(K.sph, new T.MeshStandardMaterial({ color: '#2a1a14' }), sx * 0.22, 0.08, 0.36, 0.2, 0.15, 0.1, head);
      if (racer.ears === 'pointy' || racer.ears === 'cat') { const e = add(K.ear, racer.ears === 'cat' && racer.bell ? fur : fur, sx * 0.3, 0.48, 0, 1, 1, 0.6, head); e.rotation.z = -sx * 0.35; add(K.ear, fur2, sx * 0.29, 0.45, 0.04, 0.55, 0.6, 0.3, head).rotation.z = -sx * 0.35; }
      if (racer.ears === 'round') add(K.sph, racer.mask ? fur : blk, sx * 0.36, 0.4, 0, 0.16, 0.16, 0.1, head);
      if (racer.ears === 'long') { const e = add(K.sph, fur, sx * 0.17, 0.75, -0.05, 0.12, 0.45, 0.09, head); e.rotation.z = -sx * 0.15; add(K.sph, fur2, sx * 0.17, 0.75, -0.01, 0.07, 0.36, 0.05, head).rotation.z = -sx * 0.15; }
      if (racer.octo) add(K.sph, new T.MeshStandardMaterial({ color: '#ff9a8a' }), sx * 0.35, -0.05, 0.4, 0.1, 0.06, 0.05, head);
    }
    if (racer.bell) add(K.sph, gold, 0, 1.0, 0.36, 0.11, 0.11, 0.11, drv);
    if (racer.vmark) add(K.box, fur2, 0, 0.72, 0.42, 0.4, 0.12, 0.05, drv).rotation.z = 0;
    if (racer.spots) for (let i = 0; i < 6; i++) add(K.sph, new T.MeshStandardMaterial({ color: '#5a3a1a' }), (i % 3 - 1) * 0.2, 0.32 + Math.floor(i / 3) * 0.12, -0.25 - (i % 2) * 0.1, 0.06, 0.05, 0.04, head);
    if (racer.octo) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(K.sph, fur, Math.cos(a) * 0.45, -0.55, Math.sin(a) * 0.45, 0.13, 0.13, 0.13, head); }
    // scarf
    add(K.box, new T.MeshStandardMaterial({ color: racer.fur2 === '#ffffff' ? '#ff3a3a' : '#ffffff', roughness: 0.7 }), 0, 0.98, 0, 0.75, 0.14, 0.62, drv);
    // flames
    const flameMat = new T.MeshBasicMaterial({ color: new T.Color('#ff8a2a').multiplyScalar(3), transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
    const flames = [new T.Mesh(K.flame, flameMat), new T.Mesh(K.flame, flameMat)];
    flames[0].position.set(0.38, 0.62, -2.2); flames[1].position.set(-0.38, 0.62, -2.2); flames.forEach(f => { f.visible = false; body.add(f); });
    // shield bubble
    const shMat = new T.MeshBasicMaterial({ color: new T.Color('#ff5a3a').multiplyScalar(1.5), transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false });
    const shield = new T.Mesh(K.sph, shMat); shield.scale.setScalar(2.6); shield.position.y = 1.1; shield.visible = false; root.add(shield);
    // daruma that orbits when shielded
    const dar = new T.Group(); const dRed = new T.MeshStandardMaterial({ color: '#d8202a', roughness: 0.35, metalness: 0.1 });
    const db = new T.Mesh(K.sph, dRed); db.scale.set(0.55, 0.62, 0.55); dar.add(db);
    const face = new T.Mesh(K.sph, white); face.scale.set(0.34, 0.3, 0.2); face.position.set(0, 0.1, 0.42); dar.add(face);
    for (const sx of [-1, 1]) { const e = new T.Mesh(K.sph, blk); e.scale.set(0.07, 0.07, 0.03); e.position.set(sx * 0.12, 0.16, 0.6); dar.add(e); }
    dar.visible = false; root.add(dar);
    const glowMat = new T.MeshBasicMaterial({ color: new T.Color('#ffd23f').multiplyScalar(2), transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false });
    const glow = new T.Mesh(K.sph, glowMat); glow.scale.set(2.2, 1.5, 3); glow.position.y = 0.9; glow.visible = false; root.add(glow);
    // merge static parts by material to cut draw calls (head stays separate so it can turn)
    mergeStatic(head, head, null);
    mergeStatic(body, body, new Set([head, ...flames]));
    root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    [flames[0], flames[1], shield, glow].forEach(o => o.castShadow = false);
    return { root, body, wheels, fronts, head, drv, arms: [], flames, shield, daruma: dar, glow, paint };
  };

  // ---------- particles ----------
  W.Particles = class {
    constructor(max, additive) {
      this.max = max; this.n = 0;
      const g = new T.BufferGeometry();
      this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.sz = new Float32Array(max); this.al = new Float32Array(max);
      g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
      g.setAttribute('color', new T.BufferAttribute(this.col, 3).setUsage(T.DynamicDrawUsage));
      g.setAttribute('size', new T.BufferAttribute(this.sz, 1).setUsage(T.DynamicDrawUsage));
      g.setAttribute('alpha', new T.BufferAttribute(this.al, 1).setUsage(T.DynamicDrawUsage));
      this.geo = g;
      this.mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
        uniforms: { scale: { value: 600 } },
        vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scale; void main(){ vC=color; vA=alpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size*scale/max(-mv.z,0.5); gl_Position = projectionMatrix*mv; }',
        fragmentShader: 'varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord-0.5; float r = length(d); if(r>0.5) discard; float a = smoothstep(0.5,0.0,r); gl_FragColor = vec4(vC, vA*a); }'
      });
      this.points = new T.Points(g, this.mat); this.points.frustumCulled = false;
      this.p = []; for (let i = 0; i < max; i++) this.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s0: 1, s1: 1, r: 1, g: 1, b: 1, grav: 0, drag: 0, a0: 1 });
      this.head = 0;
    }
    emit(x, y, z, vx, vy, vz, life, s0, s1, color, grav = 0, drag = 0, a0 = 1) {
      const p = this.p[this.head]; this.head = (this.head + 1) % this.max;
      p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.max = life; p.s0 = s0; p.s1 = s1; p.grav = grav; p.drag = drag; p.a0 = a0;
      p.r = color.r; p.g = color.g; p.b = color.b;
    }
    update(dt) {
      let n = 0;
      for (const p of this.p) {
        if (p.life <= 0) continue;
        p.life -= dt; if (p.life <= 0) continue;
        const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr - p.grav * dt; p.vz *= dr;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const t = 1 - p.life / p.max;
        const i3 = n * 3; this.pos[i3] = p.x; this.pos[i3 + 1] = p.y; this.pos[i3 + 2] = p.z;
        this.col[i3] = p.r; this.col[i3 + 1] = p.g; this.col[i3 + 2] = p.b;
        this.sz[n] = p.s0 + (p.s1 - p.s0) * t; this.al[n] = p.a0 * (t < 0.1 ? t * 10 : 1 - (t - 0.1) / 0.9);
        n++;
      }
      this.geo.setDrawRange(0, n);
      for (const k of ['position', 'color', 'size', 'alpha']) { const a = this.geo.attributes[k]; a.updateRange.count = n * a.itemSize; a.needsUpdate = true; }
    }
    clear() { for (const p of this.p) p.life = 0; }
  };

  // ---------- full world build ----------
  W.build = function (track, renderer, opts) {
    geos();
    const th = track.theme, r = rng(track.music.seed * 7 + 3);
    const S = W.sampleTrack(track), N = S.N;
    const halfW = track.width / 2, wallD = halfW + 11;
    const root = new T.Group();
    const M = makeMats(th);
    const disposables = [];
    const shadows = opts.shadows;
    const ctx = { trackId: track.id, night: !!th.night, dusk: th.sun.el < 0.35 || track.id === 'taipei', tall: th.props.some(p => p[0] === 'building' || p[0] === 'shophouse') };
    // ---- coastline (ocean to the horizon) + cloud shadows ----
    const COAST = { busan: 1.2, marina: -1.7, sentosa: 0.5, manila: 3.0, chinatown: -2.2 };
    const bbx = S.bbox, trR = Math.max(bbx.maxx - bbx.minx, bbx.maxz - bbx.minz) * 0.5;
    ctx.coast = COAST[track.id] != null ? { ang: COAST[track.id], half: 1.05, r0: trR + 220, r1: trR + 420 } : null;
    ctx.inSea = (x, z) => { const c = ctx.coast; if (!c) return 0; const dx = x - (bbx.minx + bbx.maxx) / 2, dz = z - (bbx.minz + bbx.maxz) / 2; let da = Math.atan2(dz, dx) - c.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); const ak = 1 - Math.min(1, Math.max(0, (Math.abs(da) - c.half * 0.75) / (c.half * 0.25))); const d = Math.hypot(dx, dz); return ak * Math.min(1, Math.max(0, (d - c.r0) / (c.r1 - c.r0))); };
    const cloudSh = { value: th.night ? 0 : (th.wet || (W.WX[track.id] || {}).rain ? 0.16 : 0.45) }, cloudT = { value: 0 };
    const cloudTex = W.ctex(256, 256, (g, w, h) => { const img = g.createImageData(w, h); const R = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }; const vn = (x, y, f) => { x *= f; y *= f; const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const m = (a) => ((a % f) + f) % f; const a = R(m(xi), m(yi)), b = R(m(xi + 1), m(yi)), c = R(m(xi), m(yi + 1)), d = R(m(xi + 1), m(yi + 1)); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = vn(x / w, y / h, 4) * 0.55 + vn(x / w, y / h, 8) * 0.28 + vn(x / w, y / h, 16) * 0.17; const k = (y * w + x) * 4, c = Math.max(0, Math.min(255, (n - 0.2) * 255 * 1.6)); img.data[k] = img.data[k + 1] = img.data[k + 2] = c; img.data[k + 3] = 255; } g.putImageData(img, 0, 0); }, { repeat: true, linear: true });
    disposables.push(cloudTex);
    W.cloudShadow = function (mat) {
      if (!cloudSh.value) return mat; const prev = mat.onBeforeCompile;
      mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uCloudT = cloudT; sh.uniforms.uCloudS = cloudSh; sh.uniforms.tCloud = { value: cloudTex };
        sh.vertexShader = 'varying vec3 vCloudW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCloudW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'uniform float uCloudT; uniform float uCloudS; uniform sampler2D tCloud; varying vec3 vCloudW;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float cn = texture2D(tCloud, vCloudW.xz * 0.0011 + vec2(uCloudT * 0.006, uCloudT * 0.0035)).r; float csh = smoothstep(0.42, 0.68, cn) * uCloudS; reflectedLight.directDiffuse *= 1.0 - csh * 1.6; reflectedLight.directSpecular *= 1.0 - csh * 1.6; }'); };
      mat.customProgramCacheKey = () => 'cloudsh'; return mat;
    };

    // ---- lights ----
    const hemi = new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2] * (th.night ? 0.7 : 0.5)); root.add(hemi);
    const wx = W.WX[track.id] || { cloud: 0.4 }; ctx.wx = wx;
    const sky = W.makeSky2(th, wx); root.add(sky.mesh);
    const sun = new T.DirectionalLight(th.sun.c, th.sun.i * (th.night ? 0.6 : 0.58));
    sun.position.copy(sky.sunDir).multiplyScalar(200);
    if (shadows) {
      sun.castShadow = true; sun.shadow.mapSize.set(opts.shadowSize, opts.shadowSize);
      const sc = sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 10; sc.far = 500; sc.updateProjectionMatrix();
      sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.25;
    }
    root.add(sun); root.add(sun.target);
    W.rim.value.set(th.night ? '#7a8aff' : th.sun.c).convertSRGBToLinear().multiplyScalar(th.night ? 0.4 : 0.22);
    const amb = new T.AmbientLight(th.night ? '#6a5a9a' : '#ffffff', th.night ? 0.3 : 0.05); root.add(amb);

    // ---- env map from sky ----
    const pm = new T.PMREMGenerator(renderer);
    const envTex = ctex(512, 256, (g, w, h) => {
      const L = (c) => c; const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.47, th.sky[1]); gr.addColorStop(0.5, th.sky[2]); gr.addColorStop(0.53, th.groundC); gr.addColorStop(1, shade(th.groundC, 0.5));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const sx = ((th.sun.az / (Math.PI * 2)) % 1) * w, sy = h * (0.5 - th.sun.el / Math.PI);
      const sg = g.createRadialGradient(sx, sy, 2, sx, sy, th.night ? 30 : 60); sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.3, th.sun.c); sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg; g.fillRect(0, 0, w, h);
      if (th.night) { ['#ff3fa4', '#3fe0ff', '#ffd23f', '#ff6a3a'].forEach((c, i) => { g.fillStyle = c; g.globalAlpha = 0.45; g.fillRect(i * w / 4 + 20, h * 0.36, w / 4 - 60, h * 0.12); }); g.globalAlpha = 1; }
      const cov = (W.WX[ctx.trackId] || {}).cloud || 0.4; for (let i = 0; i < 40 * cov; i++) { const x = Math.random() * w, y = h * (0.12 + Math.random() * 0.3); const gr2 = g.createRadialGradient(x, y, 2, x, y, 40); gr2.addColorStop(0, th.night ? 'rgba(90,90,110,0.5)' : 'rgba(255,255,255,0.7)'); gr2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr2; g.fillRect(x - 40, y - 40, 80, 80); }
    });
    envTex.mapping = T.EquirectangularReflectionMapping;
    const envRT = pm.fromEquirectangular(envTex), env = envRT.texture; disposables.push(envRT); pm.dispose(); envTex.dispose();
    disposables.push(env);

    // ---- ground (terrain built after water is known) ----
    const bb = S.bbox, cx = (bb.minx + bb.maxx) / 2, cz = (bb.minz + bb.maxz) / 2, ext = Math.max(bb.maxx - bb.minx, bb.maxz - bb.minz) + 2000;

    // ---- ribbons ----
    function ribbon(off0, off1, y0, y1, vScale, mat, vertical) {
      const pos = [], uv = [], idx = [];
      let d = 0;
      for (let i = 0; i <= N; i++) {
        const k = i % N, x = S.px[k], z = S.pz[k], rx = -S.tz[k], rz = S.tx[k];
        if (i > 0) d += S.step;
        if (vertical) { pos.push(x + rx * off0, y0, z + rz * off0, x + rx * off0, y1, z + rz * off0); }
        else pos.push(x + rx * off0, y0, z + rz * off0, x + rx * off1, y1, z + rz * off1);
        uv.push(0, d / vScale, 1, d / vScale);
        if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, mat); m.receiveShadow = true; return m;
    }
    const rs = roadSet(th.road, th.wet || (W.WX[track.id] || {}).rain, r, track.cup === 0, th.roadPaint);
    const roadM = new T.MeshStandardMaterial({ map: rs.map, roughnessMap: rs.rough, bumpMap: rs.bump, bumpScale: 0.035, roughness: th.wet ? 0.55 : 1.0, metalness: th.wet ? 0.08 : 0, envMap: env, envMapIntensity: th.wet ? 0.6 : 0.35 });
    W.cloudShadow(roadM);
    const road = ribbon(-halfW, halfW, 0.03, 0.03, track.width * 2.0, roadM); road.frustumCulled = false; root.add(road);
    // ---- road decals: skid marks, manholes, painted markings ----
    {
      const decalM = (tex, op) => new T.MeshStandardMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const streak = ctex(64, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let x = 4; x < w - 4; x += 3) { const a = 0.3 + Math.random() * 0.7; g.fillStyle = `rgba(0,0,0,${a})`; let y = 0; while (y < h) { const L = 10 + Math.random() * 60; g.fillRect(x, y, 2, L); y += L + Math.random() * 30; } } }, { repeat: true });
      const pos = [], uv = [], idx = [];
      for (let i = 0; i < N; i++) {
        if (i < 20 || i > N - 20) continue;
        const c = S.curv[i]; if (Math.abs(c) < 0.24) continue;
        const j = (i + 1) % N, lat0 = Math.sign(c) * halfW * 0.28;
        for (const off of [-0.95, 0.95]) for (const w2 of [0, 1.9]) {
          const lat = lat0 + off + (w2 ? 3.4 : 0) * Math.sign(c) * 0.0;
          const b = pos.length / 3, L = lat - 0.22, R = lat + 0.22;
          for (const k of [i, j]) { const rx = -S.tz[k], rz = S.tx[k]; pos.push(S.px[k] + rx * L, 0.045, S.pz[k] + rz * L, S.px[k] + rx * R, 0.045, S.pz[k] + rz * R); }
          const v0 = i * S.step / 8, v1 = v0 + S.step / 8; uv.push(0, v0, 1, v0, 0, v1, 1, v1);
          idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          if (w2) break;
        }
      }
      if (pos.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, decalM(streak, th.wet ? 0.22 : 0.4)); m.renderOrder = 1; m.receiveShadow = true; m.frustumCulled = false; root.add(m); }
      // manhole covers (Japanese ones are famously decorative)
      const jp = track.cup === 0;
      const mh = ctex(256, 256, (g) => {
        g.fillStyle = '#4a4844'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
        g.fillStyle = '#6a6660'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill();
        g.strokeStyle = '#3a3834'; g.lineWidth = 4;
        const LOC = W.LOCAL[track.cup] || W.LOCAL[0];
        if (LOC.manhole === 'jp') { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; g.save(); g.translate(128 + Math.cos(a) * 46, 128 + Math.sin(a) * 46); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 40, 22, 0, 0, 7); g.stroke(); g.restore(); } g.beginPath(); g.arc(128, 128, 20, 0, 7); g.stroke(); }
        else { for (let r2 = 30; r2 < 110; r2 += 16) { g.beginPath(); g.arc(128, 128, r2, 0, 7); g.stroke(); } g.fillStyle = '#3a3834'; g.font = `900 ${LOC.manhole.length > 3 ? 34 : 40}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(LOC.manhole, 128, 128); }
        for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '140,110,70'},0.25)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
      });
      const mhGeo = []; const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3(1, 1, 1);
      for (let n = 0; n < 6; n++) { const i = Math.floor((0.08 + n * 0.15 + r() * 0.05) * N) % N, lat = (r() - 0.5) * halfW * 1.2; const g = new T.CircleGeometry(1.0, 32); g.rotateX(-Math.PI / 2); g.translate(S.px[i] - S.tz[i] * lat, 0.05, S.pz[i] + S.tx[i] * lat); mhGeo.push(g); }
      if (T.BufferGeometryUtils) { const mm = new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries(mhGeo), new T.MeshStandardMaterial({ map: mh, roughness: 0.45, metalness: 0.6, envMap: env, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); mm.receiveShadow = true; mm.frustumCulled = false; root.add(mm); }
      // painted slow markings before the tightest corners
      const LOC2 = W.LOCAL[track.cup] || W.LOCAL[0], lines = LOC2.slow;
      const paint = ctex(256, 384, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f4f2e8'; g.textAlign = 'center'; g.textBaseline = 'middle'; const fs = lines.length > 1 ? 150 : lines[0].length > 2 ? Math.min(150, 560 / lines[0].length) : 260; g.font = `900 ${fs}px "Hiragino Sans","Noto Sans CJK JP","Malgun Gothic","Microsoft JhengHei",sans-serif`; if (lines.length > 1) { g.fillText(lines[0], w / 2, h * 0.3); g.fillText(lines[1], w / 2, h * 0.72); } else { g.save(); if (lines[0].length > 2) { g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillText(lines[0], 0, 0); } else g.fillText(lines[0], w / 2, h / 2); g.restore(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); } });
      const pg = []; let lastI = -999;
      for (let i = 30; i < N - 30 && pg.length < 4; i++) { if (Math.abs(S.curv[i]) > 0.35 && i - lastI > 120) { lastI = i; const k = (i - 22 + N) % N; const g = new T.PlaneGeometry(5, 7.5); g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(S.tx[k], S.tz[k]) + Math.PI); g.translate(S.px[k], 0.05, S.pz[k]); pg.push(g); } }
      { const hk = Math.floor(N * 0.5), hl = (r() < 0.5 ? -1 : 1) * halfW * 0.45; const hg = new T.PlaneGeometry(4.2, 9); hg.rotateX(-Math.PI / 2); hg.rotateY(Math.atan2(S.tx[hk], S.tz[hk]) + Math.PI); hg.translate(S.px[hk] - S.tz[hk] * hl, 0.05, S.pz[hk] + S.tx[hk] * hl);
        const ht = ctex(192, 384, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffd8e8'; g.font = '900 64px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOLLY', w / 2, h * 0.3); g.fillText('WU', w / 2, h * 0.55); g.font = '900 60px sans-serif'; g.fillText('♥', w / 2, h * 0.8); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); } });
        const hm = new T.Mesh(hg, decalM(ht, 0.8)); hm.renderOrder = 1; hm.receiveShadow = true; root.add(hm); }
      if (pg.length && T.BufferGeometryUtils) { const pm = new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries(pg), decalM(paint, 0.85)); pm.renderOrder = 1; pm.receiveShadow = true; pm.frustumCulled = false; root.add(pm); }
    }
    // painted road jokes (stages.js): e.g. 止まれ, DEER CROSSING, NO DURIANS, plus zebra crossings
    if (th.roadWords || th.zebra) {
      const dm = (tex, op) => new T.MeshStandardMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      (th.roadWords || []).forEach((wd, wi) => {
        const lines = String(wd.text || wd).split('\n'), col = wd.c || '#f4f2e8';
        const tex = ctex(256, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
          const fs = Math.min(150, 230 / Math.max(...lines.map(l => l.length)) * 1.9); g.font = `900 ${fs}px "Dela Gothic One", "Hiragino Sans", "Malgun Gothic", "Microsoft JhengHei", sans-serif`;
          lines.forEach((l, k) => { g.save(); g.translate(w / 2, h * (k + 0.5) / lines.length); g.scale(1, 1.6); g.fillText(l, 0, 0); g.restore(); }); });
        const t0 = wd.t != null ? wd.t : (0.18 + wi * 0.29) % 1;
        let i = Math.floor(t0 * N) % N; for (let k = 0; k < 40 && Math.abs(S.curv[i]) > 0.2; k++) i = (i + 3) % N;
        const lat = (wi % 2 ? 1 : -1) * halfW * 0.42, g = new T.PlaneGeometry(5.5, 11); g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(S.tx[i], S.tz[i]) + Math.PI);
        g.translate(S.px[i] - S.tz[i] * lat, 0.055, S.pz[i] + S.tx[i] * lat);
        const m = new T.Mesh(g, dm(tex, 0.85)); m.renderOrder = 1; m.receiveShadow = true; root.add(m);
      });
      (th.zebra || []).forEach(t => {
        const i = Math.floor(t * N) % N, tex = ctex(512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f4f2ea'; for (let x = 8; x < w; x += 46) g.fillRect(x, 0, 26, h); });
        const g = new T.PlaneGeometry(track.width, 5); g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(S.tx[i], S.tz[i])); g.translate(S.px[i], 0.056, S.pz[i]);
        const m = new T.Mesh(g, dm(tex, 0.9)); m.renderOrder = 1; m.receiveShadow = true; root.add(m);
      });
    }
    // fix road normals to up (avoid shading seams)
    const curbM = new T.MeshStandardMaterial({ map: stripeTex(th.curb[0], th.curb[1]), roughness: 0.6 });
    const c1 = ribbon(-halfW - 2.2, -halfW, 0.1, 0.1, 6, curbM), c2 = ribbon(halfW, halfW + 2.2, 0.1, 0.1, 6, curbM);
    c1.frustumCulled = c2.frustumCulled = false; root.add(c1, c2);
    const wallM = new T.MeshStandardMaterial({ map: wallTex(th.wallType, th.wall), roughness: 0.7, side: T.DoubleSide, envMap: env, envMapIntensity: 0.4 });
    const w1 = ribbon(-wallD, -wallD, 0, 1.8, 14, wallM, true), w2 = ribbon(wallD, wallD, 0, 1.8, 14, wallM, true);
    [w1, w2].forEach(w => { w.castShadow = true; w.frustumCulled = false; root.add(w); });
    // run-off shoulder strip
    const shM = new T.MeshStandardMaterial({ color: new T.Color(th.groundC).multiplyScalar(0.85), roughness: 1 });
    const sh1 = ribbon(-wallD, -halfW - 2.2, 0.015, 0.015, 10, shM), sh2 = ribbon(halfW + 2.2, wallD, 0.015, 0.015, 10, shM);
    sh1.frustumCulled = sh2.frustumCulled = false; root.add(sh1, sh2);

    // start line + gantry
    const sl = new T.Mesh(new T.PlaneGeometry(track.width, 3), new T.MeshStandardMaterial({ map: checkerTex(), roughness: 0.7 }));
    sl.rotation.x = -Math.PI / 2; sl.rotation.z = Math.atan2(S.tx[0], S.tz[0]); sl.position.set(S.px[0], 0.06, S.pz[0]); sl.receiveShadow = true; root.add(sl);

    const colliders = []; // {x,z,r}
    const overRoad = (t, builder) => { const i = Math.floor(t * N) % N; const g = builder(); g.position.set(S.px[i], 0, S.pz[i]); g.rotation.y = Math.atan2(S.tx[i], S.tz[i]); root.add(g); const rx = -S.tz[i], rz = S.tx[i]; for (const s of [-1, 1]) colliders.push({ x: S.px[i] + rx * s * (halfW + 3), z: S.pz[i] + rz * s * (halfW + 3), r: 1.3 }); return g; };
    // start gantry
    overRoad(0, () => {
      const g = new T.Group(); const span = halfW + 3;
      for (const s of [-1, 1]) g.add(mesh(G.cyl, M.black, s * span, 0, 0, 1.1, 11, 1.1));
      g.add(mesh(G.box, M.black, 0, 10, 0, span * 2 + 2, 2.6, 1.2));
      const bt = ctex(1024, 128, (c, w, h) => { c.fillStyle = '#12121a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.font = '900 70px "Dela Gothic One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HOLLY WU RACE GAME', w / 2, h / 2 + 4); });
      const bm = new T.MeshBasicMaterial({ map: bt, color: new T.Color(1.3, 1.3, 1.3) });
      const bt2 = ctex(1024, 128, (c, w, h) => { c.fillStyle = '#12121a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff7ab0'; c.font = '900 72px "Dela Gothic One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HOLLY WU INVITATIONAL', w / 2, h / 2 + 4); }); const bm2 = new T.MeshBasicMaterial({ map: bt2, color: new T.Color(1.3, 1.3, 1.3) });
      for (const s of [-1, 1]) { const p = mesh(G.plane, s < 0 ? bm2 : bm, 0, 11.3, s * 0.62, span * 2, 2.3, 1); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
      return g;
    });
    (th.toriiOver || []).forEach((t, ti) => overRoad(t, () => {
      const g = new T.Group(); const span = halfW + 3;
      if (ti === 0) { const pl = new T.MeshBasicMaterial({ map: signTex('ホリー神社', '#ffd23f', true), color: new T.Color(1.2, 1.2, 1.2) }); for (const s2 of [-1, 1]) { const p = mesh(G.plane, pl, 0, 10.6, s2 * 0.56, 1.4, 3.4, 1); if (s2 < 0) p.rotation.y = Math.PI; g.add(p); } }
      for (const s of [-1, 1]) { g.add(mesh(G.cyl, M.red, s * span, 0, 0, 1.3, 12, 1.3)); g.add(mesh(G.cyl, M.black, s * span, 0, 0, 1.6, 1.2, 1.6)); }
      g.add(mesh(G.box, M.red, 0, 9.5, 0, span * 2 + 2, 1, 1));
      g.add(mesh(G.box, M.black, 0, 12, 0, span * 2 + 7, 1.2, 1.8));
      g.add(mesh(G.box, M.red, 0, 11.2, 0, span * 2 + 5, 0.9, 1.4));
      return g;
    }));
    (th.archOver || []).forEach(t => overRoad(t, () => {
      const g = new T.Group(); const span = halfW + 3;
      const arch = new T.Mesh(new T.TorusGeometry(span, 0.8, 8, 32, Math.PI), new T.MeshStandardMaterial({ color: '#d02a2a', roughness: 0.4, metalness: 0.4 })); arch.castShadow = true; g.add(arch);
      for (let i = 1; i < 8; i++) { const a = i / 8 * Math.PI; g.add(mesh(G.cyl, M.red, Math.cos(a) * span, 0, 0, 0.3, Math.sin(a) * span, 0.3)); }
      return g;
    }));
    (th.gateOver || []).forEach(o => overRoad(o.t, () => {
      const g = new T.Group(); const span = halfW + 3;
      for (const s of [-1, 1]) g.add(mesh(G.cyl, M.black, s * span, 0, 0, 1, 13, 1));
      const tex = signTex(o.text, o.c, false); const sm = new T.MeshBasicMaterial({ map: tex, color: new T.Color(1.6, 1.6, 1.6) });
      g.add(mesh(G.box, M.black, 0, 10.5, 0, span * 2 + 1, 4.6, 0.8));
      for (const s of [-1, 1]) { const p = mesh(G.plane, sm, 0, 12.8, s * 0.42, span * 1.6, 4.2, 1); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
      return g;
    }));

    // ---- water ----
    const waters = []; const waterM = W.waterMaterial(th, env);
    (th.water || []).forEach(wd => {
      let x, z, rad;
      if (wd.center) { x = cx; z = cz; rad = S.distToRoad(cx, cz, 400) - wallD - 6; }
      else { const i = Math.floor(wd.t * N); x = S.px[i] - S.tz[i] * wd.side * wd.d; z = S.pz[i] + S.tx[i] * wd.side * wd.d; rad = Math.min(wd.r, S.distToRoad(x, z, 200) - wallD - 4); }
      if (rad < 10) return;
      const wm = new T.Mesh(new T.CircleGeometry(rad, 64), waterM); wm.rotation.x = -Math.PI / 2; wm.position.set(x, 0.05, z); root.add(wm);
      const rim = new T.Mesh(new T.RingGeometry(rad, rad + 2.5, 48), M.stone); rim.rotation.x = -Math.PI / 2; rim.position.set(x, 0.08, z); rim.receiveShadow = true; root.add(rim);
      waters.push({ x, z, r: rad });
    });
    const inWater = (x, z, pad) => waters.some(w => Math.hypot(x - w.x, z - w.z) < w.r + pad) || ctx.inSea(x, z) > 0.02;
    const Hf = W.makeHeight(S, wallD, th, waters, track.music.seed);
    const reserved = [];
    // reserve space for landmarks before scattering props
    (th.landmarks || []).forEach(L => {
      if (L.far || L.t == null) return;
      const i = Math.floor(L.t * N) % N; let x = S.px[i] - S.tz[i] * L.side * L.d, z = S.pz[i] + S.tx[i] * L.side * L.d;
      const need = { tower101: 60, castle: 55, screens: 35, seoulTower: 60, gwanghwamun: 45, mbs: 110, flyer: 80, merlion: 40, supertrees: 70, domes: 70, vortex: 80, church: 40, terraces: 70, krTemple: 30 }[L.type] || 30;
      let tries = 0; while (S.distToRoad(x, z, 220) < wallD + need && tries++ < 40) { x -= S.tz[i] * L.side * 5; z += S.tx[i] * L.side * 5; }
      L._x = x; L._z = z; const rr =  { mbs: 90, flyer: 45, supertrees: 60, domes: 60, vortex: 75, terraces: 64, seoulTower: 48, gwanghwamun: 34, krTemple: 26, church: 28, castle: 32, tower101: 30, temple: 22, merlion: 22 }[L.type] || 18; reserved.push([x, z, rr]); if (L.type !== 'terraces') Hf.pads.push([x, z, rr + 6]);
    });
    // comedy set-pieces (stages.js): placed beside the road, space reserved so props don't overlap them
    const gagUpdates = [];
    (th.gags || []).forEach(gd => {
      const fn = W.GAGS && W.GAGS[gd.type]; if (!fn) return;
      const i = Math.floor(gd.t * N) % N, side = gd.side || 1; let d = wallD + (gd.d || 14);
      let x = S.px[i] - S.tz[i] * side * d, z = S.pz[i] + S.tx[i] * side * d;
      let tries = 0; while (S.distToRoad(x, z, 120) < wallD + (gd.r || 8) * 0.7 && tries++ < 20) { d += 3; x = S.px[i] - S.tz[i] * side * d; z = S.pz[i] + S.tx[i] * side * d; }
      const o = fn({ r, M, env, night: !!th.night, th, track, S, i, side, wallD, halfW }); if (!o) return;
      if (W._merge) W._merge(o.g, o.g, new Set(o.keep || [])); // one draw call per material for the static parts
      o.g.position.set(x, 0, z); o.g.rotation.y = Math.atan2(S.px[i] - x, S.pz[i] - z); root.add(o.g);
      reserved.push([x, z, gd.r || 8]); if (o.update) gagUpdates.push(o.update);
    });
    const gtex = groundTex(th.ground, th.groundC, r); gtex.repeat.set(ext / 14, ext / 14);
    if (ctx.coast) { const H0c = Hf.H; Hf.H = (x, z) => { const k = ctx.inSea(x, z); return k <= 0 ? H0c(x, z) : H0c(x, z) * (1 - k) - 9 * k * k; }; }
    { const terr = W.makeTerrain(cx, cz, ext, Hf, th, gtex, env, !!ctx.coast); W.cloudShadow(terr.material); root.add(terr); }
    if (ctx.coast) {
      const c = ctx.coast, far = 8000, sg = new T.RingGeometry(c.r0 + 40, far, 96, 8, -(c.ang + c.half), c.half * 2); sg.rotateX(-Math.PI / 2);
      const seaM = W.waterMaterial(th, env); seaM.normalMap.repeat.set(160, 160); seaM.opacity = 1; seaM.transparent = false; seaM.color.set(th.night ? '#08182c' : '#1d6684');
      const sea = new T.Mesh(sg, seaM); sea.position.set(cx, -1.4, cz); sea.receiveShadow = true; sea.frustumCulled = false; root.add(sea); ctx.sea = seaM;
      // foam line along the shore
      const fg = new T.RingGeometry(c.r0 + 40, c.r0 + 46, 96, 1, -(c.ang + c.half * 0.8), c.half * 1.6); fg.rotateX(-Math.PI / 2);
      const foam = new T.Mesh(fg, new T.MeshBasicMaterial({ color: new T.Color(1.4, 1.5, 1.55), transparent: true, opacity: 0.35, depthWrite: false })); foam.position.set(cx, -1.3, cz); root.add(foam);
      // distant ships
      const hullM = new T.MeshStandardMaterial({ color: '#3a3e48', roughness: 0.6 }), deckM = new T.MeshStandardMaterial({ color: '#e8e8e8', roughness: 0.5 }), litM = new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.9, 1.2) });
      for (let k = 0; k < 6; k++) { const a = c.ang + (k / 5 - 0.5) * c.half * 1.4, d = c.r0 + 500 + k * 230 + (k * 97 % 300); const sh = new T.Group(); sh.position.set(cx + Math.cos(a) * d, -1.4, cz + Math.sin(a) * d); sh.rotation.y = k * 1.7; const L = 40 + (k % 3) * 30;
        sh.add(mesh(G.box, hullM, 0, 0, 0, L, 6, L * 0.18)); sh.add(mesh(G.box, deckM, -L * 0.3, 6, 0, L * 0.18, 8, L * 0.15)); if (k % 2) for (let q = 0; q < 4; q++) sh.add(mesh(G.box, [hullM, deckM][q % 2], (q - 1.5) * L * 0.15, 6, 0, L * 0.12, 6, L * 0.14));
        if (th.night) sh.add(mesh(G.box, litM, -L * 0.3, 11, 0, L * 0.19, 1, L * 0.16)); root.add(sh); }
    }
    ctx.H = Hf.H; ctx.stalls = [];

    // ---- props ----
    const inst = new Inst();
    // building/sign mats
    const pal = th.facade || (th.night ? ['#3a3a4a', '#4a3a4a', '#2a3a4a', '#4a4a4a'] : ['#c8c0b0', '#a8b0b8', '#d8d0c0', '#8a9098', '#e0d8c8']);
    ctx.bmats = [0, 1, 2].map(() => { const f = facadeTex(r, ctx.night || ctx.dusk, pal); return new T.MeshStandardMaterial({ color: wx.storm ? '#8a8a90' : '#ffffff', map: f.map, emissiveMap: f.emi, emissive: new T.Color('#ffffff'), emissiveIntensity: ctx.night ? 1.4 : ctx.dusk ? 0.6 : 0.0, roughness: 0.55, metalness: 0.2, envMap: env, envMapIntensity: 0.6 }); });
    ctx.bgeo = makeBGeo({});
    const words = (W.LOCAL[track.cup] || W.LOCAL[0]).words;
    ctx.signs = words.map(([t, c]) => { const m = new T.MeshBasicMaterial({ map: signTex(t, c, true), color: new T.Color(ctx.night ? 1.7 : 1.2, ctx.night ? 1.7 : 1.2, ctx.night ? 1.7 : 1.2), side: T.DoubleSide }); m.noShadow = true; return m; });
    const types = th.props, totalW = types.reduce((a, b) => a + b[1], 0);
    const pick = () => { let x = r() * totalW; for (const [t, w] of types) { if ((x -= w) <= 0) return t; } return types[0][0]; };
    let placed = 0; const occupied = reserved.slice();
    const free = (x, z, rad) => { for (const o of occupied) if ((o[0] - x) ** 2 + (o[1] - z) ** 2 < (o[2] + rad) ** 2) return false; return true; };
    function place(type, x, z, ry, minRoad) {
      const pr = propParts(type, r, M, ctx);
      const dr = S.distToRoad(x, z, 120);
      if (dr < Math.max(minRoad, wallD + pr.rad + 1)) return false;
      if (inWater(x, z, pr.rad)) return false;
      if (!free(x, z, pr.rad * 0.8)) return false;
      const base = mtx(x, Hf.H(x, z) - 0.2, z, ry, 1, 1, 1); if (type === 'stall') ctx.stalls.push([x, z]);
      for (const [g, m, lm, c] of pr.P) inst.add(g, m, base.clone().multiply(lm), c);
      occupied.push([x, z, pr.rad * 0.8]); placed++; return true;
    }
    // near-track layer
    const stepN = Math.max(2, Math.round(5 / S.step));
    for (let i = 0; i < N; i += stepN) {
      for (const side of [-1, 1]) {
        if (r() > 0.62) continue;
        const t = pick(); const d = wallD + 4 + r() * 22;
        const x = S.px[i] - S.tz[i] * side * d, z = S.pz[i] + S.tx[i] * side * d;
        const face = Math.atan2(S.px[i] - x, S.pz[i] - z);
        place(t, x, z, (['building', 'stall', 'house', 'teahouse', 'vending', 'neonSign', 'streetLamp', 'hanok', 'shophouse', 'sarisari', 'colonial', 'nipaHut', 'beachHut', 'jeepneyParked', 'lavaWall'].includes(t) || (W.SPROP_FACE && W.SPROP_FACE.has(t))) ? face : r() * 6.28, 0);
      }
    }
    // signature layer: each stage's own props, dense and close to the road so every track reads differently
    if (th.sig && th.sig.length) {
      const sw = th.sig.reduce((a, b) => a + b[1], 0);
      const spick = () => { let x = r() * sw; for (const [t, w] of th.sig) { if ((x -= w) <= 0) return t; } return th.sig[0][0]; };
      const sstep = Math.max(2, Math.round((th.sigGap || 9) / S.step));
      for (let i = 0; i < N; i += sstep) for (const side of [-1, 1]) {
        if (r() > (th.sigDensity || 0.7)) continue;
        const t = spick(), d = wallD + 3 + r() * 12, x = S.px[i] - S.tz[i] * side * d, z = S.pz[i] + S.tx[i] * side * d;
        place(t, x, z, (W.SPROP_FACE && W.SPROP_FACE.has(t)) ? Math.atan2(S.px[i] - x, S.pz[i] - z) : r() * 6.28, 0);
      }
    }
    // outer fill layer
    const pad = 220;
    const fillStep = ctx.tall ? 34 : 26;
    for (let x = bb.minx - pad; x < bb.maxx + pad; x += fillStep) for (let z = bb.minz - pad; z < bb.maxz + pad; z += fillStep) {
      if (r() > 0.55) continue;
      const jx = x + (r() - 0.5) * fillStep * 0.8, jz = z + (r() - 0.5) * fillStep * 0.8;
      const d = S.distToRoad(jx, jz, 240); if (d > 230) continue;
      place(pick(), jx, jz, r() * 6.28, wallD + 30);
    }
    inst.build(root, shadows);
    const animated = [];
    animated.push(t => { cloudT.value = t; });
    gagUpdates.forEach(u => animated.push(u));
    // ---- richer environment: forests on the hills, utility poles + wires, sponsor boards, birds, Holly blimp ----
    {
      const m4 = new T.Matrix4(), q = new T.Quaternion(), v3 = new T.Vector3(), sc = new T.Vector3(), col = new T.Color();
      // forests
      if (Hf.amp > 0) {
        const pine = ['fuji', 'taroko', 'sunmoon', 'seorak'].includes(track.id), pink = track.id === 'sakura', maple = track.id === 'kyoto';
        const n = th.ground === 'stone' ? 900 : 2200;
        const trunkG = new T.CylinderGeometry(0.35, 0.5, 1, 6); trunkG.translate(0, 0.5, 0);
        const crownG = pine ? (() => { const g = new T.ConeGeometry(1, 1, 7); g.translate(0, 0.5, 0); return g; })() : new T.IcosahedronGeometry(1, 0);
        const trunkI = new T.InstancedMesh(trunkG, new T.MeshStandardMaterial({ color: '#5a3a26', roughness: 1 }), n), crownI = new T.InstancedMesh(crownG, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }), n);
        let c = 0;
        for (let tries = 0; tries < n * 5 && c < n; tries++) {
          const x = bb.minx - 650 + r() * (bb.maxx - bb.minx + 1300), z = bb.minz - 650 + r() * (bb.maxz - bb.minz + 1300);
          const d = Hf.dist(x, z); if (d < wallD + 55 || inWater(x, z, 8)) continue; const y = Hf.H(x, z); if (y < -0.5) continue;
          const s2 = 0.8 + r() * 0.9, h = (pine ? 9 : 6) * s2;
          m4.compose(v3.set(x, y - 0.3, z), q.setFromAxisAngle(v3.clone().set(0, 1, 0), r() * 6.3), sc.set(s2, h * 0.45, s2)); trunkI.setMatrixAt(c, m4);
          if (pine) m4.compose(v3.set(x, y + h * 0.3, z), q, sc.set(3.2 * s2, h, 3.2 * s2)); else m4.compose(v3.set(x, y + h * 0.65, z), q, sc.set(3.6 * s2, 3.0 * s2, 3.6 * s2)); crownI.setMatrixAt(c, m4);
          if (pink && r() < 0.55) col.setHSL(0.94, 0.55, 0.78 + r() * 0.08); else if (maple && r() < 0.45) col.setHSL(0.02 + r() * 0.07, 0.75, 0.5); else col.setHSL(pine ? 0.36 : 0.28 + r() * 0.08, 0.45, pine ? 0.22 + r() * 0.06 : 0.3 + r() * 0.1);
          crownI.setColorAt(c, col.convertSRGBToLinear()); c++;
        }
        trunkI.count = crownI.count = c; [trunkI, crownI].forEach(im => { im.frustumCulled = false; im.receiveShadow = true; root.add(im); });
      }
      // utility poles and sagging wires (a very Japanese / Taiwanese street detail)
      if (track.id !== 'taroko' && th.poles !== false) {
        const poles = [], side = track.cup % 2 === 0 ? 1 : -1, step = Math.round(34 / S.step);
        for (let i = 0; i < N; i += step) { const lat = side * (wallD + 2.6), x = S.px[i] - S.tz[i] * lat, z = S.pz[i] + S.tx[i] * lat; if (S.distToRoad(x, z, 40) < wallD + 1.5) continue; poles.push([x, z, Math.atan2(S.tx[i], S.tz[i])]); }
        const poleI = new T.InstancedMesh(G.cyl, new T.MeshStandardMaterial({ color: '#7a7670', roughness: 0.8 }), poles.length * 2), armI = new T.InstancedMesh(G.box, new T.MeshStandardMaterial({ color: '#3a3a3a', roughness: 0.7 }), poles.length * 2);
        poles.forEach(([x, z, h], k) => { m4.compose(v3.set(x, 0, z), q.setFromAxisAngle(sc.set(0, 1, 0), h), sc.set(0.45, 11, 0.45)); poleI.setMatrixAt(k * 2, m4); m4.compose(v3.set(x, 0, z), q, sc.set(0.55, 0.6, 0.55)); poleI.setMatrixAt(k * 2 + 1, m4);
          m4.compose(v3.set(x, 9.6, z), q, sc.set(3.2, 0.18, 0.18)); armI.setMatrixAt(k * 2, m4); m4.compose(v3.set(x, 8.0, z), q, sc.set(k % 3 ? 2.0 : 0.9, k % 3 ? 0.14 : 1.2, k % 3 ? 0.14 : 0.9)); armI.setMatrixAt(k * 2 + 1, m4); });
        [poleI, armI].forEach(im => { im.castShadow = shadows; im.receiveShadow = true; im.frustumCulled = false; root.add(im); });
        const wp = [];
        for (let k = 0; k < poles.length; k++) { const a = poles[k], b = poles[(k + 1) % poles.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 90) continue;
          for (const off of [-1.4, 0, 1.4]) { const ax = a[0] + Math.cos(a[2]) * off, az = a[1] - Math.sin(a[2]) * off, bx = b[0] + Math.cos(b[2]) * off, bz = b[1] - Math.sin(b[2]) * off;
            for (let j = 0; j < 8; j++) { const t0 = j / 8, t1 = (j + 1) / 8, sag = t => 9.7 - Math.sin(t * Math.PI) * 1.4; wp.push(ax + (bx - ax) * t0, sag(t0), az + (bz - az) * t0, ax + (bx - ax) * t1, sag(t1), az + (bz - az) * t1); } } }
        const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3));
        const wl = new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#1a1a1a' })); wl.frustumCulled = false; root.add(wl);
      }
      // sponsor boards behind the walls
      const boards = th.boards ? th.boards.concat([['HOLLY WU', '#ff3a6a', '#ffffff']]) : [['HOLLY WU', '#ff3a6a', '#ffffff'], ['TEAM HOLLY', '#1a1a2a', '#ffd23f'], ["HOLLY'S BOBA", '#8a4ad8', '#ffffff'], ['WU RACING', '#d8182a', '#ffffff'], [(W.LOCAL[track.cup] || W.LOCAL[0]).holly, '#ffffff', '#d8182a'], ['HOLLY ♥ GO!', '#1f6fd6', '#ffffff']];
      const bmats = boards.map(([txt, bg, fg]) => new T.MeshStandardMaterial({ roughness: 0.5, emissive: '#ffffff', emissiveIntensity: th.night ? 0.55 : 0.0, map: ctex(512, 128, (g2, w, h) => { g2.fillStyle = bg; g2.fillRect(0, 0, w, h); g2.fillStyle = fg; g2.textAlign = 'center'; g2.textBaseline = 'middle'; const ff = '"Dela Gothic One", "Hiragino Sans", "Malgun Gothic", "Microsoft JhengHei", sans-serif';
        let fs = 74; g2.font = `900 ${fs}px ${ff}`; const tw = g2.measureText(txt).width;
        if (tw <= w * 0.92) g2.fillText(txt, w / 2, h / 2 + 4);
        else { const wd = txt.split(' '); let best = 1, bd = 1e9; for (let k = 1; k < wd.length; k++) { const a = wd.slice(0, k).join(' '), b = wd.slice(k).join(' '); const dd = Math.abs(a.length - b.length); if (dd < bd) { bd = dd; best = k; } }
          const L = wd.length > 1 ? [wd.slice(0, best).join(' '), wd.slice(best).join(' ')] : [txt]; fs = 52; g2.font = `900 ${fs}px ${ff}`; const mw = Math.max(...L.map(l => g2.measureText(l).width)); if (mw > w * 0.94) { fs = Math.floor(fs * w * 0.94 / mw); g2.font = `900 ${fs}px ${ff}`; }
          if (L.length === 1) g2.fillText(L[0], w / 2, h / 2 + 4); else { g2.fillText(L[0], w / 2, h * 0.3 + 3); g2.fillText(L[1], w / 2, h * 0.72 + 3); } } }) })); bmats.forEach(m => disposables.push(m.map, m));
      bmats.forEach(m => { m.emissiveMap = m.map; });
      const bpos = boards.map(() => []);
      const bstep = Math.round(46 / S.step);
      for (let i = 10, k = 0; i < N - 10; i += bstep, k++) { const side2 = k % 2 ? 1 : -1, lat = side2 * (wallD + 0.35), x = S.px[i] - S.tz[i] * lat, z = S.pz[i] + S.tx[i] * lat; if (S.distToRoad(x, z, 30) < wallD - 0.5) continue; bpos[k % boards.length].push([x, z, Math.atan2(S.tx[i], S.tz[i]) + (side2 > 0 ? -Math.PI / 2 : Math.PI / 2)]); }
      bpos.forEach((list, bi) => { if (!list.length) return; const im = new T.InstancedMesh(G.box, bmats[bi], list.length); list.forEach(([x, z, h], k) => { m4.compose(v3.set(x, 1.9, z), q.setFromAxisAngle(sc.set(0, 1, 0), h), sc.set(7.5, 1.9, 0.12)); im.setMatrixAt(k, m4); }); im.castShadow = shadows; im.frustumCulled = false; root.add(im); });
      // the Holly Wu blimp
      {
        const bl = new T.Group(); const env2 = env;
        const hull = new T.Mesh(new T.SphereGeometry(1, 40, 24), new T.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.35, metalness: 0.1, envMap: env2 })); hull.scale.set(9, 9, 26); hull.castShadow = true; bl.add(hull);
        const txt = ctex(1024, 256, (g2, w, h) => { g2.fillStyle = '#d8182a'; g2.fillRect(0, 0, w, h); g2.fillStyle = '#ffffff'; g2.font = '900 104px "Dela Gothic One", sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('HOLLY WU', w / 2, h * 0.42); g2.font = '900 46px "Dela Gothic One", sans-serif'; g2.fillStyle = '#ffd23f'; g2.fillText('RACE GAME', w / 2, h * 0.8); });
        const tm = new T.MeshBasicMaterial({ map: txt, color: new T.Color(th.night ? 1.4 : 1, th.night ? 1.4 : 1, th.night ? 1.4 : 1), side: T.DoubleSide });
        for (const s2 of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(30, 7.5), tm); p.position.set(s2 * 9.05, 0.5, 0); p.rotation.y = s2 * Math.PI / 2; bl.add(p); }
        for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0]]) { const f = new T.Mesh(new T.BoxGeometry(0.4, 9, 6), new T.MeshStandardMaterial({ color: '#d8182a', roughness: 0.4 })); f.position.set(0, 0, -23); f.rotation.z = rx; bl.add(f); }
        const gond = new T.Mesh(new T.BoxGeometry(3.4, 2.2, 8), new T.MeshStandardMaterial({ color: '#2a2a32', roughness: 0.4, metalness: 0.4 })); gond.position.set(0, -9.6, 2); bl.add(gond);
        root.add(bl);
        const R = Math.max(bb.maxx - bb.minx, bb.maxz - bb.minz) * 0.45, cy = 85;
        animated.push(t => { const a = t * 0.035; bl.position.set(cx + Math.cos(a) * R, cy + Math.sin(t * 0.3) * 3, cz + Math.sin(a) * R); bl.rotation.y = -a; });
      }
      // a few birds wheeling overhead on day tracks
      if (!th.night && !wx.rain) {
        const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.3, -1.2, 0.3, -0.2, 0, 0, -0.3, 0, 0, 0.3, 1.2, 0.3, -0.2, 0, 0, -0.3], 3)); bg.computeVertexNormals();
        const nb = 26, birds = new T.InstancedMesh(bg, new T.MeshBasicMaterial({ color: '#2a2a30', side: T.DoubleSide }), nb); birds.frustumCulled = false; root.add(birds);
        const seeds = Array.from({ length: nb }, () => [r() * 6.28, 40 + r() * 30, 50 + r() * 30, r() * 6]);
        animated.push(t => { seeds.forEach(([a0, rad, h, ph], k) => { const a = a0 + t * 0.12; const flap = 0.6 + Math.abs(Math.sin(t * 7 + ph)) * 0.8; m4.compose(v3.set(cx + Math.cos(a) * rad * 2.5 + Math.sin(t * 0.4 + ph) * 8, h + Math.sin(t + ph) * 2, cz + Math.sin(a) * rad * 2.5), q.setFromAxisAngle(sc.set(0, 1, 0), -a), sc.set(1.4, flap * 1.4, 1.4)); birds.setMatrixAt(k, m4); }); birds.instanceMatrix.needsUpdate = true; });
      }
    }
    let grass = null;
    if (['grass', 'moss', 'river', 'stone'].includes(th.ground)) { grass = W.makeGrass(S, halfW, wallD, Hf, th, r, waters, th.ground === 'stone' ? 2500 : th.ground === 'river' ? 3500 : 7000); root.add(grass.mesh); }

    // ---- landmarks ----
    (th.landmarks || []).forEach(L => {
      if (L.type === 'hallasan' || L.type === 'mayon') {
        const dist = 1500, x = cx + Math.cos(L.ang) * dist, z = cz + Math.sin(L.ang) * dist, hz2 = new T.Color(th.sky[1]);
        const mayon = L.type === 'mayon', h = mayon ? 720 : 420, rad = mayon ? 820 : 1100;
        const col = new T.Color(mayon ? '#5a5048' : L.snow ? '#7a8aa0' : '#4a6a42').lerp(hz2, 0.4);
        const f = new T.Mesh(new T.CylinderGeometry(rad * (mayon ? 0.04 : 0.18), rad, h, 64, 1, true), new T.MeshBasicMaterial({ color: col, fog: false })); f.position.set(x, h / 2 - 10, z); root.add(f);
        if (L.snow || !mayon) { const cap = new T.Mesh(new T.CylinderGeometry(rad * (mayon ? 0.04 : 0.18), rad * 0.4, h * 0.22, 64), new T.MeshBasicMaterial({ color: new T.Color(L.snow ? '#ffffff' : '#5a7a4a').lerp(hz2, 0.25), fog: false })); cap.position.set(x, h - h * 0.11 - 9, z); root.add(cap); }
        if (mayon) { // smoke plume
          const pm = new T.MeshBasicMaterial({ color: new T.Color('#c8c0b8').lerp(hz2, 0.3), transparent: true, opacity: 0.55, fog: false, depthWrite: false });
          const puffs = []; for (let i = 0; i < 14; i++) { const p = new T.Mesh(G.sph, pm); p.scale.setScalar(40 + i * 8); root.add(p); puffs.push(p); }
          animated.push(t => puffs.forEach((p, i) => { const k = ((t * 0.02 + i / 14) % 1); p.position.set(x + k * 420, h + 20 + k * 260, z + k * 120); p.scale.setScalar(40 + k * 160); p.material.opacity = 0.55; }));
          const glowM = new T.Mesh(G.sph, new T.MeshBasicMaterial({ color: new T.Color(3, 1, 0.3), fog: false })); glowM.scale.setScalar(26); glowM.position.set(x, h - 8, z); root.add(glowM);
        }
        return;
      }
      if (L.type === 'gwangan') {
        const ang = 1.2, dist = 820, bx = cx + Math.cos(ang) * dist, bz = cz + Math.sin(ang) * dist;
        const g = new T.Group(); g.position.set(bx, 0, bz); g.rotation.y = ang + Math.PI / 2; root.add(g);
        if (!ctx.coast) { const sea = new T.Mesh(new T.PlaneGeometry(3000, 760), waterM); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 3.5, 0); g.add(sea); }
        const steel = new T.MeshStandardMaterial({ color: '#dfe4ea', metalness: 0.6, roughness: 0.3 });
        g.add(mesh(G.box, steel, 0, 22, 0, 1800, 4, 18));
        const lm = new T.MeshBasicMaterial({ color: new T.Color(1.2, 0.5, 2.2) });
        for (const tx of [-260, 260]) { g.add(mesh(G.box, steel, tx, 0, -8, 6, 110, 4)); g.add(mesh(G.box, steel, tx, 0, 8, 6, 110, 4)); g.add(mesh(G.box, steel, tx, 90, 0, 6, 4, 20)); }
        const cables = []; for (let side of [-8, 8]) for (let i = 0; i <= 60; i++) { const x0 = -900 + i * 30; const sag = x => { const a = Math.abs(x) <= 260 ? 108 - (1 - Math.pow(x / 260, 2)) * 70 : 108 - (Math.abs(x) - 260) / 640 * 84; return Math.max(24, a); }; cables.push(x0, sag(x0), side, x0 + 30, sag(x0 + 30), side); if (i % 2 === 0) cables.push(x0, sag(x0), side, x0, 24, side); }
        const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(cables, 3)); g.add(new T.LineSegments(cg, new T.LineBasicMaterial({ color: new T.Color(1.6, 0.7, 2.4) })));
        g.add(mesh(G.box, lm, 0, 24.2, 9.1, 1800, 0.5, 0.3));
        return;
      }
      if (L.type === 'chocHills') {
        const n = 220, im = new T.InstancedMesh(new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: false }), n);
        const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), col = new T.Color(); let c = 0;
        for (let tries = 0; tries < 4000 && c < n; tries++) { const x = bb.minx - 600 + r() * (bb.maxx - bb.minx + 1200), z = bb.minz - 600 + r() * (bb.maxz - bb.minz + 1200); const d = Hf.dist(x, z); if (d < wallD + 30 || inWater(x, z, 20)) continue; const rad = 14 + r() * 14; if (d < wallD + rad + 8) continue;
          m4.compose(v.set(x, Hf.H(x, z) - 2, z), q, sc.set(rad, rad * (0.8 + r() * 0.4), rad)); im.setMatrixAt(c, m4); col.setHSL(0.07 + r() * 0.03, 0.45 + r() * 0.2, 0.3 + r() * 0.08).convertSRGBToLinear(); im.setColorAt(c, col); occupied.push([x, z, rad]); c++; }
        im.count = c; im.castShadow = shadows; im.receiveShadow = true; im.frustumCulled = false; root.add(im);
        return;
      }
      if (L.type === 'fuji') {
        const dist = L.big ? 1500 : 2000, x = cx + Math.cos(L.ang) * dist, z = cz + Math.sin(L.ang) * dist;
        const hz = new T.Color(th.sky[1]);
        const mcol = new T.Color('#5a6a8a').lerp(hz, 0.45);
        const fm = new T.MeshBasicMaterial({ color: mcol, fog: false }), sm = new T.MeshBasicMaterial({ color: new T.Color('#ffffff').lerp(hz, 0.15), fog: false });
        const h = L.big ? 620 : 480, rad = L.big ? 900 : 700;
        const f = new T.Mesh(new T.CylinderGeometry(rad * 0.08, rad, h, 48, 1, true), fm); f.position.set(x, h / 2 - 10, z); root.add(f);
        const cap = new T.Mesh(new T.CylinderGeometry(rad * 0.08, rad * 0.32, h * 0.25, 48, 1, false), sm); cap.position.set(x, h - h * 0.125 - 10 + 1, z); root.add(cap);
        // snow streaks
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const st = new T.Mesh(new T.ConeGeometry(rad * 0.05, h * 0.22, 4), sm); st.position.set(x + Math.cos(a) * rad * 0.36, h * 0.62, z + Math.sin(a) * rad * 0.36); st.rotation.set(Math.PI, 0, 0); st.lookAt(x, h * 2, z); root.add(st); }
        return;
      }
      if (L.type === 'skyLanterns') {
        const n = 160, im = new T.InstancedMesh(G.lantern, new T.MeshBasicMaterial({ color: new T.Color('#ffa040').multiplyScalar(2.2) }), n);
        const data = []; for (let i = 0; i < n; i++) data.push({ x: bb.minx - 150 + r() * (bb.maxx - bb.minx + 300), z: bb.minz - 150 + r() * (bb.maxz - bb.minz + 300), y: 20 + r() * 220, s: 0.8 + r() * 0.8, v: 2 + r() * 2, ph: r() * 6 });
        im.userData.data = data; im.frustumCulled = false; root.add(im);
        animated.push((t, dt) => { const m = new T.Matrix4(); data.forEach((d, i) => { d.y += d.v * dt; if (d.y > 260) d.y = 15; m.compose(_v.set(d.x + Math.sin(t * 0.3 + d.ph) * 3, d.y, d.z), _q.identity(), _s.set(1.4 * d.s, 1.8 * d.s, 1.4 * d.s)); im.setMatrixAt(i, m); }); im.instanceMatrix.needsUpdate = true; });
        return;
      }
      const i = Math.floor(L.t * N) % N;
      let x = L._x ?? S.px[i] - S.tz[i] * L.side * L.d, z = L._z ?? S.pz[i] + S.tx[i] * L.side * L.d;
      // push away until clear of road
      let tries = 0; const need = { tower101: 60, castle: 55, screens: 35, seoulTower: 60, gwanghwamun: 45, mbs: 110, flyer: 80, merlion: 40, supertrees: 70, domes: 70, vortex: 80, church: 40, terraces: 70, krTemple: 30 }[L.type] || 30;
      while (S.distToRoad(x, z, 200) < wallD + need && tries++ < 40) { x -= S.tz[i] * L.side * 5; z += S.tx[i] * L.side * 5; }
      let g;
      if (L.type === 'pagoda') g = pagoda(M, L.taiwan);
      else if (L.type === 'castle') g = castle(M);
      else if (L.type === 'tower101') { g = tower101(M, ctx.night || ctx.dusk); const led = g.userData.led; animated.push(t => { led.offset.x = -t * 0.05; }); }
      else if (L.type === 'temple') g = temple(M);
      else if (L.type === 'seoulTower') g = seoulTower(M, ctx.night);
      else if (L.type === 'gwanghwamun') g = gwanghwamun(M);
      else if (L.type === 'krTemple') g = krTemple(M);
      else if (L.type === 'mbs') g = mbs(M, ctx.night);
      else if (L.type === 'flyer') { g = flyer(M, ctx.night); const sp = g.userData.spin; animated.push(t => sp(t)); }
      else if (L.type === 'merlion') g = merlion(M, L.big);
      else if (L.type === 'supertrees') g = supertrees(M, ctx.night);
      else if (L.type === 'domes') g = domes(M);
      else if (L.type === 'vortex') { g = vortex(M, ctx.night); const f = g.userData.fall; animated.push(t => { f.rotation.y = t * 0.4; f.material.map.offset.y = t * 1.2; f.scale.x = f.scale.z = 1 + Math.sin(t * 7) * 0.03; }); }
      else if (L.type === 'church') g = church(M, ctx.night);
      else if (L.type === 'terraces') g = terraces(M, Hf, x, z);
      else if (L.type === 'screens') { g = screens(M, r); const tex = g.userData.tex; animated.push((t) => { tex.offset.x = t * 0.08; }); }
      if (g) { g.position.set(x, L.type === 'terraces' ? Hf.H(x, z) - 1 : 0, z); g.rotation.y = Math.atan2(S.px[i] - x, S.pz[i] - z); root.add(g); occupied.push([x, z, { mbs: 90, flyer: 40, supertrees: 55, domes: 55, vortex: 70, terraces: 62, seoulTower: 46 }[L.type] || 20]); }
    });

    // ---- distant scenery ring ----
    const hz = new T.Color(th.sky[1]);
    if (ctx.tall) {
      const skyl = new T.MeshBasicMaterial({ color: new T.Color(th.night ? '#1a1630' : '#6a6a7a').lerp(hz, th.night ? 0.2 : 0.5), fog: false });
      const lit = new T.MeshBasicMaterial({ color: new T.Color('#ffd9a0').multiplyScalar(ctx.night ? 1.3 : 0.6), fog: false });
      const im = new T.InstancedMesh(G.box, skyl, 140), im2 = new T.InstancedMesh(G.box, lit, 140);
      const bl = []; for (let k = 0; k < 140; k++) { const a = k / 140 * Math.PI * 2 + r() * 0.03, d = 900 + r() * 400, w = 30 + r() * 40; let h = 60 + r() * 220; const inS = ctx.inSea(cx + Math.cos(a) * d, cz + Math.sin(a) * d) > 0.2; const lh = h * (0.3 + r() * 0.5); if (inS) h = 0; bl.push([a, d, h, w]); im.setMatrixAt(k, mtx(cx + Math.cos(a) * d, inS ? -50 : 0, cz + Math.sin(a) * d, a, inS ? 0.001 : w, inS ? 0.001 : h, inS ? 0.001 : w)); im2.setMatrixAt(k, mtx(cx + Math.cos(a) * (d - w / 2 - 0.5), inS ? -50 : lh, cz + Math.sin(a) * (d - w / 2 - 0.5), a, inS ? 0.001 : w * 0.8, inS ? 0.001 : 3, inS ? 0.001 : 1)); }
      const im3 = new T.InstancedMesh(G.box, skyl, 140), avP = [];
      for (let k = 0; k < 140; k++) { const [a, d, h0, w0] = bl[k], w = w0 * (0.5 + (k % 3) * 0.12), h1 = 12 + (k % 4) * 12; if (h0 < 1) { im3.setMatrixAt(k, mtx(cx, -50, cz, 0, 0.001, 0.001, 0.001)); continue; } im3.setMatrixAt(k, mtx(cx + Math.cos(a) * d, h0, cz + Math.sin(a) * d, a, w, h1, w)); if (h0 > 150 || k % 4 === 0) avP.push(cx + Math.cos(a) * d, h0 + h1 + 3, cz + Math.sin(a) * d); }
      const avG = new T.BufferGeometry(); avG.setAttribute('position', new T.Float32BufferAttribute(avP, 3));
      const avM = new T.PointsMaterial({ color: new T.Color(4, 0.25, 0.2), size: 9, sizeAttenuation: true, fog: false, transparent: true, depthWrite: false });
      const av = new T.Points(avG, avM); av.frustumCulled = false; animated.push(t => { avM.opacity = (Math.sin(t * 3.1) > 0.2) ? 1 : 0.08; });
      im.frustumCulled = im2.frustumCulled = im3.frustumCulled = false; root.add(im, im2, im3, av);
    } else {
      // layered procedural ridgelines with aerial perspective (replaces cone mountains)
      const baseC = new T.Color(th.ground === 'snow' ? '#c8d2dc' : th.ground === 'river' ? '#7a8480' : th.ground === 'sand' ? '#8a7a5a' : '#2f4e3e');
      const snowC = new T.Color(th.night ? '#9aa4c0' : '#f4f6fa'), seedA = r() * 100;
      const nz = (x) => { let v = 0, amp = 1, f = 1; for (let o = 0; o < 5; o++) { v += Math.sin(x * f * 1.7 + seedA * (o + 1)) * Math.cos(x * f * 0.63 + o * 2.1) * amp; amp *= 0.5; f *= 2.13; } return v; };
      [[880, 0.38, 140, 0.9], [1200, 0.6, 230, 1.6], [1600, 0.8, 330, 2.4]].forEach(([d, haze, hmax, ph]) => {
        const SEG = 320, pos = [], colr = [], idx = [];
        const c0 = baseC.clone().lerp(hz, haze), cTop = c0.clone().multiplyScalar(th.night ? 0.8 : 0.92), cBot = c0.clone().lerp(hz, 0.55);
        for (let i = 0; i <= SEG; i++) {
          const an = i / SEG * Math.PI * 2, n = nz(an * 6 + ph), h = Math.max(20, hmax * (0.45 + 0.35 * n + 0.25 * Math.abs(nz(an * 19 + ph * 3))));
          const x = cx + Math.cos(an) * d, z = cz + Math.sin(an) * d; const sk = ctx.inSea(x, z), hh = sk > 0.3 ? -30 : h;
          pos.push(x, -15, z, x, hh, z);
          const top = (h > hmax * 0.82 && (th.ground === 'snow' || hmax > 200)) ? cTop.clone().lerp(snowC.clone().lerp(hz, haze * 0.7), 0.7) : cTop;
          colr.push(cBot.r, cBot.g, cBot.b, top.r, top.g, top.b);
          if (i < SEG) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); g.setIndex(idx);
        const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = -2 + haze; root.add(m);
      });
    }
    // ---- item boxes ----
    const boxTs = [0.16, 0.4, 0.62, 0.86], boxes = [];
    const boxMat = new T.MeshStandardMaterial({ map: W.itemBoxTex(), emissiveMap: null, emissive: '#ffffff', emissiveIntensity: 0.0, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.88, envMap: env });
    boxMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = diffuseColor.rgb * 0.9;'); };
    const boxGeo = new T.BoxGeometry(2.4, 2.4, 2.4);
    for (const t of boxTs) { const i = Math.floor(t * N); for (let k = -2; k <= 2; k++) { const lat = k * halfW * 0.33; boxes.push({ x: S.px[i] - S.tz[i] * lat, z: S.pz[i] + S.tx[i] * lat, respawn: 0, idx: i }); } }
    const boxIM = new T.InstancedMesh(boxGeo, boxMat, boxes.length); boxIM.castShadow = shadows; boxIM.frustumCulled = false; root.add(boxIM);
    const innerIM = new T.InstancedMesh(new T.IcosahedronGeometry(0.7, 0), new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.9, 0.6) }), boxes.length); innerIM.frustumCulled = false; root.add(innerIM);

    // ---- hidden holly berries (3 per track, on the shoulders) ----
    const berries = [];
    if (W.hollyLeaf) {
      const leafM = new T.MeshPhysicalMaterial({ color: '#1a6a2a', roughness: 0.25, clearcoat: 1, envMap: env });
      const berM = new T.MeshPhysicalMaterial({ color: '#e8102a', roughness: 0.12, clearcoat: 1, envMap: env, emissive: '#5a0010' });
      const glowM = new T.MeshBasicMaterial({ color: new T.Color(2.4, 0.7, 0.8), transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false });
      [0.245, 0.535, 0.785].forEach((t, k) => {
        const i = Math.floor(t * N) % N, side = (k + track.music.seed) % 2 ? 1 : -1, lat = side * (halfW + 5.2);
        const x = S.px[i] - S.tz[i] * lat, z = S.pz[i] + S.tx[i] * lat;
        const g = new T.Group(); g.position.set(x, 1.6, z); root.add(g);
        for (let j = 0; j < 3; j++) { const l = new T.Mesh(W.hollyLeaf(), leafM); l.scale.setScalar(0.85); l.rotation.set(Math.PI / 2 - 0.4, 0, j / 3 * Math.PI * 2); l.position.set(Math.cos(j / 3 * 6.283) * 0.55, -0.1, Math.sin(j / 3 * 6.283) * 0.55); l.castShadow = true; g.add(l); }
        for (let j = 0; j < 3; j++) { const b = new T.Mesh(G.sph, berM); b.scale.setScalar(0.3); b.position.set(Math.cos(j * 2.1) * 0.22, 0.15 + (j % 2) * 0.12, Math.sin(j * 2.1) * 0.22); b.castShadow = true; g.add(b); }
        if (W._merge) W._merge(g, g, null);
        const gl = new T.Mesh(G.sph, glowM); gl.scale.setScalar(1.4); g.add(gl);
        berries.push({ id: track.id + ':' + k, g, x, z, found: false });
      });
    }

    // ---- hazards ----
    const hazards = [];
    (track.hazards || []).forEach((hz, hi) => {
      if (hz.type === 'train') {
        const i = Math.floor(hz.t * N) % N, ox = S.px[i], oz = S.pz[i], rx = -S.tz[i], rz = S.tx[i];
        const bullet = hz.kind === 'bullet';
        const g = new T.Group(); root.add(g);
        // rails across
        const railLen = 700;
        const railM = M.metal, sleeperM = M.wood;
        const rails = new T.Group(); rails.position.set(ox, 0, oz); rails.rotation.y = Math.atan2(rx, rz); root.add(rails);
        for (const s of [-1.6, 1.6]) rails.add(mesh(G.boxC, railM, s, 0.15, 0, 0.25, 0.25, railLen));
        const sl = new T.InstancedMesh(G.box, sleeperM, 120); for (let k = 0; k < 120; k++) sl.setMatrixAt(k, mtx(0, 0, -railLen / 2 + k * (railLen / 120), 0, 4.4, 0.12, 0.8)); sl.receiveShadow = true; rails.add(sl);
        // crossing signals both sides of road
        const lights = [];
        for (const s of [-1, 1]) {
          const px = ox + S.tx[i] * s * 5 + rx * (halfW + 4), pz = oz + S.tz[i] * s * 5 + rz * (halfW + 4);
          const px2 = ox - S.tx[i] * s * 5 - rx * (halfW + 4), pz2 = oz - S.tz[i] * s * 5 - rz * (halfW + 4);
          for (const [qx, qz] of [[px, pz], [px2, pz2]]) {
            const post = new T.Group(); post.position.set(qx, 0, qz); post.rotation.y = Math.atan2(S.tx[i], S.tz[i]); root.add(post);
            post.add(mesh(G.cyl, M.black, 0, 0, 0, 0.35, 6, 0.35));
            const xs = mesh(G.box, new T.MeshStandardMaterial({ color: '#ffd23f' }), 0, 5.2, 0, 2.6, 0.35, 0.1); xs.rotation.z = 0.6; post.add(xs);
            const xs2 = mesh(G.box, xs.material, 0, 5.2, 0, 2.6, 0.35, 0.1); xs2.rotation.z = -0.6; post.add(xs2);
            for (const lx of [-0.5, 0.5]) { const lm = new T.MeshBasicMaterial({ color: '#400' }); const l = mesh(G.sph, lm, lx, 4.1, 0.3, 0.28, 0.28, 0.15); post.add(l); lights.push(l); }
            colliders.push({ x: qx, z: qz, r: 0.8 });
          }
        }
        // train
        const cars = bullet ? 5 : 4, carL = 22;
        const train = new T.Group(); g.add(train);
        const TK = { subway: ['#d8dce2', '#2aa84a'], mrt: ['#f4f4f4', '#e8202a'], skytrain: ['#f0f4f8', '#2a6ad8'], lrt: ['#e8e8ec', '#7a3ab8'], bicol: ['#e8241a', '#2a9a2a'] }[hz.kind];
        const body = new T.MeshPhysicalMaterial({ color: TK ? TK[0] : bullet ? '#f4f6f8' : '#c8ccd4', metalness: 0.6, roughness: 0.25, clearcoat: 1, envMap: env });
        const stripe = new T.MeshStandardMaterial({ color: TK ? TK[1] : bullet ? '#1a4ac8' : hz.kind === 'rush' ? '#e8582a' : '#2aa84a' });
        const win = new T.MeshBasicMaterial({ color: new T.Color('#ffe0b0').multiplyScalar(ctx.night ? 1.6 : 0.9) });
        for (let c = 0; c < cars; c++) {
          const z = -c * (carL + 1);
          train.add(mesh(G.box, body, 0, 0.6, z - carL / 2, 3.6, 4.2, carL));
          train.add(mesh(G.box, stripe, 0, 1.6, z - carL / 2, 3.66, 0.5, carL));
          train.add(mesh(G.box, win, 0, 2.8, z - carL / 2, 3.68, 1.0, carL * 0.88));
          if (c === 0 && bullet) { const nose = new T.Mesh(new T.SphereGeometry(1, 20, 12), body); nose.scale.set(1.8, 2.1, 9); nose.position.set(0, 2.5, z); nose.castShadow = true; train.add(nose); }
        }
        if (hz.kind === 'bicol') { const lt = ctex(512, 64, (c2, w, h) => { c2.fillStyle = '#2a9a2a'; c2.fillRect(0, 0, w, h); c2.fillStyle = '#fff4c0'; c2.font = '900 40px "Dela Gothic One", sans-serif'; c2.textAlign = 'center'; c2.fillText('BICOL EXPRESS · EXTRA SPICY', w / 2, 46); }); const lm = new T.MeshBasicMaterial({ map: lt, color: new T.Color(1.3, 1.3, 1.3) }); for (const s of [-1, 1]) { const p = mesh(G.plane, lm, s * 1.85, 4.1, -carL / 2, carL * 0.9, 1.1, 1); p.rotation.y = s * Math.PI / 2; train.add(p); } }
        if (hz.kind === 'rush') { const lt = ctex(512, 64, (c2, w, h) => { c2.fillStyle = '#111'; c2.fillRect(0, 0, w, h); c2.fillStyle = '#ff8a3a'; c2.font = '900 44px "Dela Gothic One", sans-serif'; c2.textAlign = 'center'; c2.fillText('RUSH HOUR EXPRESS 8:15', w / 2, 46); }); const lm = new T.MeshBasicMaterial({ map: lt, color: new T.Color(1.5, 1.5, 1.5) }); for (const s of [-1, 1]) { const p = mesh(G.plane, lm, s * 1.85, 4.1, -carL / 2, carL * 0.9, 1.1, 1); p.rotation.y = s * Math.PI / 2; train.add(p); } }
        const speed = bullet ? 150 : 85, totalLen = cars * (carL + 1) + (bullet ? 9 : 0);
        const period = bullet ? 13 : 15, warn = 3.2;
        hazards.push({ type: 'train', kind: hz.kind, i, ox, oz, rx, rz, train, lights, speed, totalLen, period, warn, phase: hi * 4.3, half: railLen / 2, bullet, active: false, front: -1e9 });
        train.visible = false;
      }
      if (hz.type === 'scooters' || hz.type === 'deer') {
        const i = Math.floor(hz.t * N) % N; const deer = hz.type === 'deer';
        const n = deer ? 4 : 10; const units = [];
        const bodyMs = ['#e83a3a', '#f0f0f0', '#3a7ae8', '#ffd23f', '#2a2a2a', '#ff7ab0'].map(c => new T.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.3, envMap: env }));
        const deerM = new T.MeshStandardMaterial({ color: '#a8743a', roughness: 0.85 }), deerW = new T.MeshStandardMaterial({ color: '#f0e0c0', roughness: 0.85 });
        const helm = ['#ffffff', '#ff3a3a', '#ffd23f', '#3a3aff'].map(c => new T.MeshStandardMaterial({ color: c, roughness: 0.3 }));
        for (let k = 0; k < n; k++) {
          const g = new T.Group();
          if (deer) {
            g.add(mesh(G.sph, deerM, 0, 1.6, 0, 0.6, 0.55, 1.1));
            for (const [x, z] of [[0.35, 0.7], [-0.35, 0.7], [0.35, -0.7], [-0.35, -0.7]]) g.add(mesh(G.cyl, deerM, x, 0, z, 0.18, 1.4, 0.18));
            const neck = new T.Group(); neck.position.set(0, 1.9, 0.9); g.add(neck); g.userData.neck = neck;
            neck.add(mesh(G.cyl, deerM, 0, 0, 0, 0.3, 0.9, 0.3)); neck.add(mesh(G.sph, deerM, 0, 0.95, 0.2, 0.3, 0.3, 0.45)); neck.add(mesh(G.sph, deerW, 0, 0.9, 0.55, 0.15, 0.12, 0.15));
            for (const s of [-1, 1]) neck.add(mesh(G.sph, deerM, s * 0.3, 1.15, 0.1, 0.2, 0.08, 0.12));
            for (let sp = 0; sp < 6; sp++) g.add(mesh(G.sph, deerW, (sp % 2 ? 0.45 : -0.45), 1.75, -0.6 + sp * 0.22, 0.07, 0.07, 0.07));
          } else {
            const bm = bodyMs[k % bodyMs.length];
            if (hz.kind === 'tricycle') { // Filipino tricycle: motorbike + covered sidecar
              g.add(mesh(G.box, bm, 1.3, 0.4, 0, 1.6, 1.4, 2.4)); g.add(mesh(G.box, M.metal, 1.3, 1.8, 0, 1.8, 0.15, 2.6)); g.add(mesh(G.box, new T.MeshStandardMaterial({ color: '#2a2a2a' }), 1.3, 1.0, 1.21, 1.4, 0.7, 0.05));
              const sw = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.25, 12), M.black); sw.rotation.z = Math.PI / 2; sw.position.set(2.0, 0.35, 0); g.add(sw);
              const tx = ctex(128, 48, c2 => { c2.fillStyle = '#fff'; c2.fillRect(0, 0, 128, 48); c2.fillStyle = '#c81e2a'; c2.font = '900 26px sans-serif'; c2.textAlign = 'center'; c2.fillText(['HOLLY', 'TODA', 'WU 01'][k % 3], 64, 34); }); g.add(mesh(G.plane, new T.MeshBasicMaterial({ map: tx, side: T.DoubleSide }), 2.11, 1.0, 0, 1.8, 0.6, 1)).children; g.children[g.children.length - 1].rotation.y = Math.PI / 2;
            }
            g.add(mesh(G.box, bm, 0, 0.35, 0, 0.7, 0.8, 2.0)); g.add(mesh(G.box, M.black, 0, 1.15, -0.35, 0.6, 0.2, 1.0));
            g.add(mesh(G.cyl, M.metal, 0, 0.6, 0.85, 0.15, 1.2, 0.15)); g.add(mesh(G.box, M.black, 0, 1.75, 0.95, 1.2, 0.12, 0.12));
            for (const z of [0.85, -0.85]) { const wl = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.25, 12), M.black); wl.rotation.z = Math.PI / 2; wl.position.set(0, 0.35, z); g.add(wl); }
            // rider: a simple helmeted figure (no faces)
            g.add(mesh(G.cyl, bodyMs[(k + 2) % bodyMs.length], 0, 1.2, -0.1, 0.55, 1.0, 0.45));
            g.add(mesh(G.sph, helm[k % helm.length], 0, 2.5, -0.05, 0.32, 0.32, 0.34));
            const lamp = mesh(G.sph, new T.MeshBasicMaterial({ color: new T.Color(2.5, 2.4, 2) }), 0, 1.2, 1.05, 0.15, 0.15, 0.06); g.add(lamp);
          }
          g.visible = false; root.add(g);
          if (hz.kind === 'tricycle' && k >= 5) { g.visible = false; continue; }
          units.push({ g, off: deer ? (k - 1.5) * 4 : hz.kind === 'tricycle' ? (k - 2) * 4.5 : (k % 5 - 2) * 3.2 + (r() - 0.5), lag: deer ? k * 2.2 : Math.floor(k / 5) * 3.5 + r() * 1.5 + k * 0.4 });
        }
        hazards.push({ type: hz.type, cross: true, rad: deer ? 2.3 : hz.kind === 'tricycle' ? 2.8 : 2.1, i, units, speed: deer ? 7 : hz.kind === 'tricycle' ? 18 : 26, span: wallD + 14, period: deer ? 18 : 11, phase: hi * 3.1 + r() * 3, cycleT: 0, honked: false });
      }
      if (hz.type === 'truck') {
        const g = new T.Group();
        const yel = new T.MeshPhysicalMaterial({ color: '#f2c21a', roughness: 0.35, metalness: 0.3, clearcoat: 0.6, envMap: env });
        const wht = new T.MeshStandardMaterial({ color: '#e8e8e8', roughness: 0.5 });
        g.add(mesh(G.box, yel, 0, 0.8, 2.4, 3.2, 3.0, 2.4)); g.add(mesh(G.box, new T.MeshStandardMaterial({ color: '#2a3a4a', roughness: 0.1, metalness: 0.6 }), 0, 2.4, 3.61, 2.8, 1.1, 0.05));
        g.add(mesh(G.box, wht, 0, 0.8, -1.6, 3.4, 3.8, 5.6)); g.add(mesh(G.box, yel, 0, 2.6, -1.6, 3.46, 0.6, 5.66));
        const lampM = new T.MeshBasicMaterial({ color: new T.Color('#ffa020').multiplyScalar(3) }); const lamp = mesh(G.sph, lampM, 0, 4.8, 2.4, 0.3, 0.3, 0.3); g.add(lamp);
        const tt = ctex(256, 64, (c, w, h) => { c.fillStyle = '#e8e8e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a6a3a'; c.font = '900 34px "Dela Gothic One", sans-serif'; c.textAlign = 'center'; c.fillText('♪ 垃圾車 ♪', w / 2, 44); });
        const tm = new T.MeshStandardMaterial({ map: tt }); for (const s of [-1, 1]) { const p = mesh(G.plane, tm, s * 1.72, 2.0, -1.6, 5, 1.25, 1); p.rotation.y = s * Math.PI / 2; g.add(p); }
        for (const [x, z] of [[1.6, 2.4], [-1.6, 2.4], [1.6, -2.8], [-1.6, -2.8]]) { const wl = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 0.5, 16), M.black); wl.rotation.z = Math.PI / 2; wl.position.set(x, 0.7, z); wl.castShadow = true; g.add(wl); }
        g.children.forEach(c => { c.position.y += 0.4; });
        root.add(g);
        hazards.push({ type: 'truck', g, lamp, idx: Math.floor(N * 0.5), frac: 0, lane: halfW * 0.45, laneT: 0, speed: 22, x: 0, z: 0, h: 0 });
      }
    });

    // ---- extra obstacles (Asian-themed) ----
    const obstacles = [];
    const latPos = (i, lat) => [S.px[i] - S.tz[i] * lat, S.pz[i] + S.tx[i] * lat];
    const O = {
      daruma: () => { const g = new T.Group(); const red = new T.MeshPhysicalMaterial({ color: '#d0182a', roughness: 0.28, clearcoat: 1, envMap: env }); const gold = new T.MeshStandardMaterial({ color: '#e8b830', roughness: 0.3, metalness: 0.8, envMap: env });
        const b = mesh(G.sph, red, 0, 1.7, 0, 1.6, 1.8, 1.5); g.add(b); g.add(mesh(G.sph, M.plaster, 0, 2.1, 1.05, 0.95, 0.85, 0.55));
        for (const s2 of [-1, 1]) { g.add(mesh(G.sph, M.white, s2 * 0.35, 2.25, 1.5, 0.26, 0.26, 0.1)); if (s2 < 0) g.add(mesh(G.sph, M.black, s2 * 0.35, 2.25, 1.58, 0.13, 0.13, 0.06)); g.add(mesh(G.box, M.black, s2 * 0.35, 2.62, 1.48, 0.38, 0.08, 0.06)); }
        g.add(mesh(G.box, gold, 0, 1.0, 1.35, 1.0, 0.45, 0.1)); g.add(mesh(G.box, M.black, 0, 1.65, 1.58, 0.35, 0.05, 0.05)); return { g, r: 1.7, kind: 'daruma' }; },
      stoneLantern: () => { const g = new T.Group(); g.add(mesh(G.box, M.stone, 0, 0, 0, 1.8, 0.5, 1.8)); g.add(mesh(G.cyl6, M.stone, 0, 0.5, 0, 0.8, 2.2, 0.8)); g.add(mesh(G.box, M.stone, 0, 2.7, 0, 1.6, 0.35, 1.6)); g.add(mesh(G.box, M.glowWarm, 0, 3.05, 0, 1.1, 1.0, 1.1)); g.add(mesh(G.cone4, M.stone, 0, 4.05, 0, 2.5, 1.0, 2.5)); return { g, r: 1.3, kind: 'stone' }; },
      cone: () => { const g = new T.Group(); const o = new T.MeshStandardMaterial({ color: '#ff6a1a', roughness: 0.5 }); g.add(mesh(G.box, M.black, 0, 0, 0, 0.9, 0.1, 0.9)); g.add(mesh(G.cone, o, 0, 0.1, 0, 0.75, 1.4, 0.75)); g.add(mesh(G.cyl, M.white, 0, 0.75, 0, 0.42, 0.18, 0.42)); return { g, r: 0.6, kind: 'cone', scatter: true }; },
      lantern: () => { const g = new T.Group(); g.add(mesh(G.lantern, M.lanternRed, 0, 0.65, 0, 1.1, 1.3, 1.1)); g.add(mesh(G.cyl, M.black, 0, 1.3, 0, 0.6, 0.12, 0.6)); g.add(mesh(G.cyl, M.black, 0, -0.02, 0, 0.6, 0.12, 0.6)); return { g, r: 0.7, kind: 'lantern', scatter: true }; },
      onggi: () => { const g = new T.Group(); const clay = new T.MeshPhysicalMaterial({ color: '#5a2a18', roughness: 0.35, clearcoat: 0.8, envMap: env }); const p = new T.LatheGeometry([0.0, 0.7, 1.1, 1.3, 1.25, 1.0, 0.75, 0.8, 0].map((rr, k) => new T.Vector2(rr, k * 0.3)), 20); g.add(new T.Mesh(p, clay)); g.add(mesh(G.cyl, clay, 0, 2.4, 0, 1.6, 0.25, 1.6)); g.add(mesh(G.sph, clay, 0, 2.65, 0, 0.3, 0.2, 0.3)); g.children.forEach(c => c.castShadow = true); return { g, r: 1.3, kind: 'onggi', scatter: true }; },
      hareubang: () => { const g = new T.Group(); const lava = new T.MeshStandardMaterial({ color: '#3a3a3e', roughness: 1, map: ctex(128, 128, c2 => { c2.fillStyle = '#4a4a4e'; c2.fillRect(0, 0, 128, 128); for (let k = 0; k < 400; k++) { c2.fillStyle = '#1a1a1e'; c2.beginPath(); c2.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 0, 7); c2.fill(); } }) });
        g.add(mesh(G.cyl, lava, 0, 0, 0, 1.6, 3.2, 1.4)); g.add(mesh(G.sph, lava, 0, 4.0, 0, 1.3, 1.5, 1.2)); g.add(mesh(G.cyl, lava, 0, 5.2, 0, 1.25, 0.9, 1.25)); g.add(mesh(G.cyl, lava, 0, 5.2, 0, 1.6, 0.2, 1.6));
        for (const s2 of [-1, 1]) { g.add(mesh(G.sph, lava, s2 * 0.5, 4.3, 1.0, 0.32, 0.35, 0.28)); g.add(mesh(G.box, lava, s2 * 0.9, 2.2, 1.1, 0.6, 1.4, 0.4)); } g.add(mesh(G.sph, lava, 0, 3.8, 1.2, 0.35, 0.5, 0.4)); return { g, r: 1.6, kind: 'hareubang' }; },
      durian: () => { const g = new T.Group(); const sk = new T.MeshStandardMaterial({ color: '#8a9a3a', roughness: 0.8 }); g.add(mesh(G.sph, sk, 0, 1.6, 0, 1.5, 1.7, 1.5)); for (let k = 0; k < 70; k++) { const a = Math.random() * 6.28, b = Math.acos(Math.random() * 2 - 1); const sp = mesh(G.cone, sk, Math.sin(b) * Math.cos(a) * 1.5, 1.6 + Math.cos(b) * 1.7, Math.sin(b) * Math.sin(a) * 1.5, 0.22, 0.6, 0.22); sp.lookAt(sp.position.x * 3, (sp.position.y - 1.6) * 3 + 1.6, sp.position.z * 3); sp.rotateX(Math.PI / 2); g.add(sp); } g.add(mesh(G.cyl, new T.MeshStandardMaterial({ color: '#5a4a2a' }), 0, 3.2, 0, 0.18, 0.7, 0.18)); return { g, r: 1.7, kind: 'durian' }; },
      parol: () => { const g = new T.Group(); const c = ['#ff3a3a', '#ffd23f', '#3ae0ff', '#ff7ab0', '#7aff6a'][Math.floor(Math.random() * 5)]; const gm = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(2) }); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; const pt = mesh(G.cone, gm, Math.sin(a) * 0.7, 1.4 + Math.cos(a) * 0.7, 0, 0.5, 1.5, 0.3); pt.rotation.z = -a; g.add(pt); } g.add(mesh(G.sph, new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.4, 1.6) }), 0, 1.4, 0, 0.7, 0.7, 0.35)); for (let k = 0; k < 2; k++) g.add(mesh(G.box, gm, (k - 0.5) * 0.6, 0.0, 0, 0.12, 1.6, 0.05)); return { g, r: 1.0, kind: 'parol', scatter: true }; },
      mahjong: () => { const g = new T.Group(); const ivory = new T.MeshPhysicalMaterial({ color: '#f4f0e2', roughness: 0.25, clearcoat: 1, envMap: env }); const back = new T.MeshStandardMaterial({ color: '#1a8a4a', roughness: 0.35 });
        const face = new T.MeshBasicMaterial({ map: ctex(128, 160, (c2) => { c2.fillStyle = '#f4f0e2'; c2.fillRect(0, 0, 128, 160); const ch = ['中', '發', '東', '荷'][Math.floor(r() * 4)]; c2.fillStyle = ch === '發' ? '#1a7a3a' : ch === '荷' ? '#d8207a' : '#c8202a'; c2.font = '900 100px "Microsoft JhengHei","Noto Sans CJK JP",sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(ch, 64, 84); }) });
        g.add(mesh(G.box, ivory, 0, 0, 0, 2.4, 3.2, 1.0)); g.add(mesh(G.box, back, 0, 0, -0.55, 2.4, 3.2, 0.3)); const f = mesh(G.plane, face, 0, 1.6, 0.51, 2.0, 2.7, 1); g.add(f); return { g, r: 1.5, kind: 'mahjong' }; },
    };
    (track.hazards || []).forEach((hz, hi) => {
      if (hz.type === 'wobblers') {
        const i0 = Math.floor(hz.t * N);
        for (let k = 0; k < hz.n; k++) {
          const i = (i0 + Math.round(k * 7 / S.step * 2)) % N, side = k % 2 ? 1 : -1, lat = side * halfW * (0.22 + r() * 0.3);
          const o = (O[hz.kind] || (W.SOBS && W.SOBS[hz.kind] && (() => W.SOBS[hz.kind]({ env, M, r }))) || O.cone)(); if (W._merge) W._merge(o.g, o.g, null); const [x, z] = latPos(i, lat);
          o.g.position.set(x, 0, z); o.g.rotation.y = Math.atan2(S.tx[i], S.tz[i]) + Math.PI + (r() - 0.5) * 0.6; root.add(o.g);
          obstacles.push({ type: 'wob', kind: o.kind, scatter: !!o.scatter, g: o.g, x, z, x0: x, z0: z, r: o.r, alive: true, vx: 0, vy: 0, vz: 0, y: 0, respawn: 0, wob: 0, ph: r() * 6 });
        }
      } else if (hz.type === 'geyser') {
        const i = Math.floor(hz.t * N), [x, z] = latPos(i, (hz.lat || 0) * halfW);
        const ring = new T.Mesh(new T.TorusGeometry(2.2, 0.45, 8, 24), M.stone); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.15, z); root.add(ring);
        const lava = hz.kind === 'lava';
        const pool = new T.Mesh(new T.CircleGeometry(2.0, 24), lava ? new T.MeshBasicMaterial({ color: new T.Color(3, 0.9, 0.2) }) : new T.MeshStandardMaterial({ color: '#7ac8d8', roughness: 0.1, metalness: 0.3, envMap: env })); pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.12, z); root.add(pool);
        const col = new T.Mesh(new T.CylinderGeometry(1.2, 2.0, 18, 16, 1, true), new T.MeshBasicMaterial({ color: lava ? new T.Color(3.2, 0.9, 0.15) : new T.Color(1.4, 1.5, 1.6), transparent: true, opacity: 0.35, depthWrite: false })); col.position.set(x, 9, z); col.visible = false; root.add(col);
        const sign = new T.Group(); const [sx, sz] = latPos(i, (hz.lat >= 0 ? -1 : 1) * (halfW + 4)); sign.position.set(sx, 0, sz); sign.rotation.y = Math.atan2(S.tx[i], S.tz[i]) + Math.PI; root.add(sign);
        sign.add(mesh(G.cyl, M.metal, 0, 0, 0, 0.15, 3, 0.15)); sign.add(mesh(G.plane, new T.MeshBasicMaterial({ map: ctex(128, 128, (c2) => { c2.fillStyle = '#ffd23f'; c2.beginPath(); c2.moveTo(64, 6); c2.lineTo(122, 118); c2.lineTo(6, 118); c2.fill(); c2.fillStyle = '#111'; c2.font = '900 44px sans-serif'; c2.textAlign = 'center'; c2.fillText('♨', 64, 100); }), transparent: true, side: T.DoubleSide }), 0, 3.4, 0, 1.6, 1.6, 1));
        obstacles.push({ type: 'geyser', lava, x, z, r: 3.2, col, period: 6.5, phase: hi * 2.3, alive: true, state: 0 });
      } else if (hz.type === 'puddles') {
        const ice = hz.kind === 'ice'; const pm = new T.MeshStandardMaterial({ color: ice ? '#cfe4f4' : '#0a0e14', roughness: 0.02, metalness: ice ? 0.2 : 0.6, envMap: env, envMapIntensity: 1.6, transparent: true, opacity: ice ? 0.75 : 0.85, polygonOffset: true, polygonOffsetFactor: -3 });
        for (const t of hz.at) { const i = Math.floor(t * N), lat = (r() - 0.5) * halfW * 0.9, [x, z] = latPos(i, lat); const g = new T.CircleGeometry(1, 28); const p = g.attributes.position; for (let k = 1; k < p.count; k++) { const a = Math.atan2(p.getY(k), p.getX(k)); const rr = 1 + Math.sin(a * 3 + t * 9) * 0.18 + Math.sin(a * 5) * 0.1; p.setXY(k, p.getX(k) * rr, p.getY(k) * rr); }
          const m = new T.Mesh(g, pm); m.rotation.x = -Math.PI / 2; m.scale.set(3.4, 2.2, 1); m.rotation.z = r() * 3; m.position.set(x, 0.06, z); m.renderOrder = 1; if (ice) m.scale.set(5.2, 3.4, 1); root.add(m); obstacles.push({ type: 'puddle', ice, x, z, r: ice ? 4.2 : 2.8, alive: true }); }
      } else if (hz.type === 'rockfall') {
        const i0 = Math.floor(hz.t * N), i1 = Math.floor(hz.t2 * N);
        const rock = mesh(G.dode, new T.MeshStandardMaterial({ color: '#8a8680', roughness: 0.9 }), 0, 0, 0, 2.4, 2.0, 2.2); rock.visible = false; root.add(rock);
        const warn = new T.Mesh(new T.RingGeometry(1.8, 2.6, 32), new T.MeshBasicMaterial({ color: new T.Color(2.5, 0.3, 0.2), transparent: true, opacity: 0.8, depthWrite: false })); warn.rotation.x = -Math.PI / 2; warn.visible = false; root.add(warn);
        const sh = new T.Mesh(new T.CircleGeometry(2.4, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.4, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.visible = false; root.add(sh);
        for (const ii of [i0, i1]) { const sign = new T.Group(); const [sx, sz] = latPos(ii, halfW + 4); sign.position.set(sx, 0, sz); sign.rotation.y = Math.atan2(S.tx[ii], S.tz[ii]) + Math.PI; root.add(sign); sign.add(mesh(G.cyl, M.metal, 0, 0, 0, 0.15, 3, 0.15)); sign.add(mesh(G.plane, new T.MeshBasicMaterial({ map: ctex(128, 128, (c2) => { c2.fillStyle = '#ffd23f'; c2.save(); c2.translate(64, 64); c2.rotate(Math.PI / 4); c2.fillRect(-42, -42, 84, 84); c2.restore(); c2.fillStyle = '#111'; c2.font = '900 34px "Microsoft JhengHei",sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('落石', 64, 66); }), transparent: true, side: T.DoubleSide }), 0, 3.4, 0, 1.8, 1.8, 1)); }
        obstacles.push({ type: 'rock', i0, i1, rock, warn, sh, t: 0, state: 0, x: 1e9, z: 1e9, r: 2.6, alive: true, period: 5 + hi });
      } else if (hz.type === 'roll' ) {
        const i = Math.floor(hz.t * N) % N; const units = []; const SR = W.SROLL && W.SROLL[hz.kind]; const n = SR ? SR.n : { duck: 5, cart: 2, jeepney: 2, carabao: 2, coconut: 4, tangerine: 3, snowball: 2, durian: 3 }[hz.kind] || 3;
        const brown = new T.MeshStandardMaterial({ color: '#b8702a', roughness: 0.7 }), sauce = new T.MeshPhysicalMaterial({ color: '#4a1e0a', roughness: 0.15, clearcoat: 1, envMap: env }), mayo = new T.MeshStandardMaterial({ color: '#fff8e0', roughness: 0.4 });
        for (let k = 0; k < n; k++) {
          const g = new T.Group(); const spin = new T.Group(); g.add(spin);
          if (SR) { SR.build(spin, { env, M, k, r }); }
          else if (hz.kind === 'takoyaki') { spin.add(mesh(G.sph, brown, 0, 0, 0, 2.4, 2.4, 2.4)); const cap = new T.Mesh(new T.SphereGeometry(2.45, 24, 10, 0, Math.PI * 2, 0, 1.1), sauce); spin.add(cap); for (let j = 0; j < 5; j++) spin.add(mesh(G.box, mayo, (j - 2) * 0.7, 2.25, 0, 0.18, 0.2, 2.8)); spin.position.y = 2.4; }
          else if (hz.kind === 'duck') { const wht = new T.MeshStandardMaterial({ color: '#f8f4ea', roughness: 0.8 }), org = new T.MeshStandardMaterial({ color: '#ff9a20', roughness: 0.5 }); spin.add(mesh(G.sph, wht, 0, 0.6, 0, 0.55, 0.45, 0.75)); spin.add(mesh(G.sph, wht, 0, 1.15, 0.5, 0.3, 0.32, 0.3)); spin.add(mesh(G.cone, org, 0, 1.1, 0.95, 0.12, 0.3, 0.12)); for (const s2 of [-1, 1]) spin.add(mesh(G.sph, M.black, s2 * 0.2, 1.25, 0.72, 0.05, 0.05, 0.05)); spin.children[2].rotation.x = Math.PI / 2; }
          else if (hz.kind === 'jeepney') { const c = ['#e83a3a', '#3a9ae8', '#ffd23f'][k % 3]; const chrome = new T.MeshStandardMaterial({ color: '#dfe4ea', metalness: 1, roughness: 0.15, envMap: env }), paint = new T.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 1, envMap: env });
            spin.add(mesh(G.box, chrome, 0, 0.9, 0, 3.0, 2.6, 8.0)); spin.add(mesh(G.box, paint, 0, 1.4, 0, 3.05, 0.6, 8.05)); spin.add(mesh(G.box, chrome, 0, 3.5, -0.6, 3.1, 0.25, 7.0)); spin.add(mesh(G.box, chrome, 0, 0.9, 4.5, 2.6, 1.6, 1.8));
            spin.add(mesh(G.box, new T.MeshStandardMaterial({ color: '#1a2a3a', roughness: 0.1, metalness: 0.5 }), 0, 2.7, 3.55, 2.6, 1.0, 0.1)); for (const s2 of [-1, 1]) { spin.add(mesh(G.sph, new T.MeshBasicMaterial({ color: new T.Color(2.5, 2.4, 2) }), s2 * 0.9, 1.4, 5.42, 0.25, 0.25, 0.1)); spin.add(mesh(G.cyl, chrome, s2 * 1.2, 3.6, 4.4, 0.1, 1.2, 0.1)); }
            const hx = ctex(256, 64, c2 => { c2.fillStyle = '#111'; c2.fillRect(0, 0, 256, 64); c2.fillStyle = '#ffd23f'; c2.font = '900 34px "Dela Gothic One", sans-serif'; c2.textAlign = 'center'; c2.fillText(['HOLLY WU', 'QUIAPO', 'BACLARAN'][k % 3], 128, 46); }); const hm = new T.MeshBasicMaterial({ map: hx }); for (const s2 of [-1, 1]) { const pl = mesh(G.plane, hm, s2 * 1.54, 2.6, -0.5, 5.6, 0.9, 1); pl.rotation.y = s2 * Math.PI / 2; spin.add(pl); }
            spin.add(mesh(G.cone, chrome, 0, 4.4, 4.2, 0.35, 1.2, 0.35)); for (const z2 of [-2.6, 3.4]) for (const s2 of [-1, 1]) { const wl = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 0.5, 14), M.black); wl.rotation.z = Math.PI / 2; wl.position.set(s2 * 1.4, 0.7, z2); spin.add(wl); } }
          else if (hz.kind === 'carabao') { const hide = new T.MeshStandardMaterial({ color: '#4a4a50', roughness: 0.9 }), horn = new T.MeshStandardMaterial({ color: '#d8ccb0', roughness: 0.5 });
            spin.add(mesh(G.sph, hide, 0, 2.0, 0, 1.4, 1.2, 2.4)); for (const [x2, z2] of [[0.8, 1.4], [-0.8, 1.4], [0.8, -1.4], [-0.8, -1.4]]) spin.add(mesh(G.cyl, hide, x2, 0, z2, 0.35, 1.6, 0.35));
            spin.add(mesh(G.sph, hide, 0, 2.3, 2.5, 0.7, 0.7, 0.9)); for (const s2 of [-1, 1]) { const h2 = mesh(G.cone, horn, s2 * 0.9, 2.9, 2.3, 0.2, 1.6, 0.2); h2.rotation.z = -s2 * 1.9; h2.rotation.x = 0.4; spin.add(h2); }
            spin.add(mesh(G.box, new T.MeshStandardMaterial({ color: '#8a6a3a' }), 0, 3.2, -0.3, 1.0, 0.15, 1.6)); }
          else if (hz.kind === 'coconut' || hz.kind === 'tangerine' || hz.kind === 'snowball' || hz.kind === 'durian') {
            const R2 = { coconut: 1.6, tangerine: 2.0, snowball: 2.6, durian: 2.0 }[hz.kind];
            const mm = { coconut: new T.MeshStandardMaterial({ color: '#6a4a2a', roughness: 0.95, map: ctex(128, 128, c2 => { c2.fillStyle = '#6a4a2a'; c2.fillRect(0, 0, 128, 128); c2.strokeStyle = '#3a2a14'; for (let q = 0; q < 160; q++) { c2.beginPath(); const x2 = Math.random() * 128, y2 = Math.random() * 128; c2.moveTo(x2, y2); c2.lineTo(x2 + Math.random() * 10 - 5, y2 + 8); c2.stroke(); } }) }), tangerine: new T.MeshPhysicalMaterial({ color: '#ff8a10', roughness: 0.45, clearcoat: 0.4 }), snowball: new T.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.8 }), durian: new T.MeshStandardMaterial({ color: '#8a9a3a', roughness: 0.8 }) }[hz.kind];
            spin.add(mesh(G.sph, mm, 0, 0, 0, R2, R2 * (hz.kind === 'tangerine' ? 0.88 : 1), R2));
            if (hz.kind === 'tangerine') spin.add(mesh(G.ico, new T.MeshStandardMaterial({ color: '#2a7a2a' }), 0, R2 * 0.9, 0, 0.5, 0.15, 0.3));
            if (hz.kind === 'durian') for (let q = 0; q < 40; q++) { const a = Math.random() * 6.28, b = Math.acos(Math.random() * 2 - 1); const sp = mesh(G.cone, mm, Math.sin(b) * Math.cos(a) * R2, Math.cos(b) * R2, Math.sin(b) * Math.sin(a) * R2, 0.25, 0.7, 0.25); sp.lookAt(sp.position.clone().multiplyScalar(3)); sp.rotateX(Math.PI / 2); spin.add(sp); }
            spin.position.y = R2; }
          else { const wood = new T.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.7 }); spin.add(mesh(G.box, wood, 0, 0.7, 0, 2.2, 1.6, 3.2)); spin.add(mesh(G.box, M.glowWarm, 0, 1.4, 0, 2.0, 0.2, 3.0)); spin.add(mesh(G.box, new T.MeshStandardMaterial({ color: '#e83a3a' }), 0, 3.2, 0, 2.6, 0.2, 3.6)); for (const s2 of [-1, 1]) spin.add(mesh(G.cyl, M.metal, s2 * 1.1, 1.5, 0, 0.1, 1.8, 0.1)); for (const z2 of [-1, 1]) spin.add(mesh(G.lantern, M.lanternRed, 0, 2.7, z2 * 1.4, 0.5, 0.7, 0.5)); }
          if (W._merge) W._merge(spin, spin, null);
          g.visible = false; root.add(g);
          units.push({ g, spin, off: SR ? (k - (n - 1) / 2) * SR.gap : hz.kind === 'duck' ? (k - 2) * 0.2 : hz.kind === 'coconut' ? (k - 1.5) * 4 : (k - 1) * 5, lag: SR ? k * SR.lag : hz.kind === 'duck' ? k * 0.55 : hz.kind === 'jeepney' ? k * 4.5 : hz.kind === 'coconut' ? k * 1.2 : k * 2.6 });
        }
        hazards.push({ type: 'roll', cross: true, kind: hz.kind, anim: SR && SR.anim, i, units, speed: SR ? SR.speed : { duck: 4, cart: 6, jeepney: 15, carabao: 4, coconut: 16, tangerine: 13, snowball: 12, durian: 12 }[hz.kind] || 14, span: wallD + 14, period: SR ? SR.period : hz.kind === 'duck' ? 22 : 15, phase: hi * 2.7, rad: SR ? SR.rad : { takoyaki: 3.4, cart: 2.8, jeepney: 4.4, carabao: 2.6, coconut: 2.4, tangerine: 2.8, snowball: 3.4, durian: 2.8, duck: 1.2 }[hz.kind] || 1.2, hitKind: hz.kind });
      }
    });

    const flyover = W.makeFlyover ? W.makeFlyover(track, env, ctx.night) : null; if (flyover) root.add(flyover.root);
    // ---- weather ----
    const WXo = W.makeWeather(root, wx, th, ctx);
    const weather = (t, dt, cam) => WXo.update(t, dt, cam);
    animated.push((t) => { sky.uni.time.value = t; sky.uni.flash.value = WXo.lightning.flash; waterM.userData.anim(t); if (ctx.sea) ctx.sea.userData.anim(t * 0.6); if (grass) grass.uTime.value = t; hemi.intensity = hemiBase + WXo.lightning.flash * 2.5; });
    const hemiBase = hemi.intensity;

    if (shadows) { obstacles.forEach(o => { if (o.g) o.g.traverse(c => { if (c.isMesh && !c.material.transparent) c.castShadow = true; }); }); hazards.forEach(h => { const gs = [h.train, h.g, ...(h.units || []).map(u => u.g)]; gs.forEach(g => g && g.traverse(c => { if (c.isMesh && !c.material.transparent) c.castShadow = true; })); }); }
    root.traverse(o => { if (o.isInstancedMesh && !o.instanceColor) { const c = new T.Color(1, 1, 1); for (let i = 0; i < o.count; i++) o.setColorAt(i, c); } });
    const fog = new T.FogExp2(new T.Color(th.fog).convertSRGBToLinear(), th.fogDensity);
    // (fog colour must match the linear HDR pipeline)

    return {
      S, N, halfW, wallD, root, sun, hemi, env, fog, boxes, boxIM, innerIM, hazards, colliders, animated, weather, waters, wx, flyover, lightning: WXo.lightning, H: Hf.H, obstacles, sunDir: sky.sunDir, sunDirN: sky.sunDir.clone().normalize(), berries,
      theme: th, track, coast: ctx.coast,
      dispose() {
        root.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) o.shadow.dispose(); if (o.geometry && !o.geometry.userData.keep && !Object.values(G).includes(o.geometry) && !Object.values(kartGeoCache).includes(o.geometry)) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (m.userData.keep) return; for (const k in m) { const v = m[k]; if (v && v.isTexture && !(v.userData && v.userData.keep)) v.dispose(); } m.dispose(); }); } });
        disposables.forEach(d => d.dispose && d.dispose());
      }
    };
  };

  // convert sRGB-authored material colours to linear (keeps HDR multipliers)
  const done = new WeakSet();
  function lin(c) { if (!c) return; const m = Math.max(c.r, c.g, c.b); if (m > 1) { c.multiplyScalar(1 / m).convertSRGBToLinear().multiplyScalar(m); } else c.convertSRGBToLinear(); }
  W.linearize = function (root) {
    root.traverse(o => { if (!o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (done.has(m) || m.isShaderMaterial) return; done.add(m); if (!m.userData.linDone) lin(m.color); if (m.emissive) lin(m.emissive); }); });
  };
  W.linColor = (hex, k = 1) => new T.Color(hex).convertSRGBToLinear().multiplyScalar(k);
  window.World = W;
})();
