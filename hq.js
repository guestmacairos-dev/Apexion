// Formula Corsaro: walk around as yourself. Your team's headquarters (lobby with the car on show and the trophy cabinet,
// the meeting room, the simulator, the factory floor, your office) and your house (trophy shelf, sofa and TV, bed,
// garage). WASD or the arrow keys to walk (Shift to jog), drag the mouse to look round, E to use whatever you're
// next to, Esc to leave. The career code decides what each place does (GP.HQ.open's onAct).
(() => {
  const HQ = GP.HQ = {};
  let S = null;
  const U = GP.U, esc = U.esc;
  const keys = {};
  const KEYMAP = { KeyW: "f", ArrowUp: "f", KeyS: "b", ArrowDown: "b", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r", ShiftLeft: "run", ShiftRight: "run" };


  // ---------- small building helpers ----------
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const mobile = (() => { try { return matchMedia("(pointer: coarse)").matches; } catch (e) { return false; } })();
  function canvasTex(w, h, paint) { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  function sign(text, col, ink, w, h) {
    const t = canvasTex(1024, Math.round(1024 * h / w), (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = ink; let fs = H * .62; c.font = `900 italic ${fs}px "Titillium Web",-apple-system,Arial`; while (c.measureText(text).width > W * .9 && fs > 12) { fs -= 4; c.font = `900 italic ${fs}px "Titillium Web",-apple-system,Arial`; } c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, W / 2, H * .54); });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35 }));
  }
  // letters standing proud of a wall (no backing panel): for the team name in the lobby
  function letters(text, ink, w, h) {
    const t = canvasTex(1024, Math.round(1024 * h / w), (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = ink; let fs = H * .78; c.font = `900 italic ${fs}px "Titillium Web",-apple-system,Arial`; while (c.measureText(text).width > W * .94 && fs > 12) { fs -= 4; c.font = `900 italic ${fs}px "Titillium Web",-apple-system,Arial`; } c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, W / 2, H * .54); });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .5, roughness: .3, metalness: .6, emissive: new THREE.Color(ink), emissiveMap: t, emissiveIntensity: .25 }));
  }

  // ---------- surfaces: textures painted in code (no image files) ----------
  // tiling value noise: scales = [[cell px, weight], ...] (cells must divide the size)
  function rng(s) { s = Math.abs(Math.floor(s)) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  function noise(W, H, scales, seed) {
    const r = rng(seed || 7), out = new Float32Array(W * H); let tot = 0;
    for (const [cell, a] of scales) { const gw = Math.max(1, Math.round(W / cell)), gh = Math.max(1, Math.round(H / cell)), g = new Float32Array(gw * gh); for (let i = 0; i < g.length; i++) g[i] = r();
      for (let y = 0; y < H; y++) { const fy = y / H * gh, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % gh, Y0 = (y0 % gh) * gw, Y1 = y1 * gw;
        for (let x = 0; x < W; x++) { const fx = x / W * gw, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % gw, X0 = x0 % gw;
          const a0 = g[Y0 + X0] + (g[Y0 + x1] - g[Y0 + X0]) * sx, a1 = g[Y1 + X0] + (g[Y1 + x1] - g[Y1 + X0]) * sx; out[y * W + x] += (a0 + (a1 - a0) * sy) * a; } }
      tot += a; }
    for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
  }
  const TXC = {};
  function pix(key, W, H, fn, srgb = true) {
    if (TXC[key]) return TXC[key];
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), img = x.createImageData(W, H);
    fn(img.data, W, H, x); x.putImageData(img, 0, 0); if (fn.after) fn.after(x, W, H);
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return TXC[key] = t;
  }
  const put = (d, i, r, g, b) => { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; };
  const TX = {
    // oak planks: per-plank tone, long grain, dark joints
    wood: (tone = 0) => pix("wood" + tone, 1024, 1024, (d, W, H) => {
      const grain = noise(256, 64, [[4, .5], [2, .3], [1, .2]], 3 + tone), knot = noise(256, 256, [[64, .6], [16, .4]], 9), r = rng(11 + tone), PW = 128, PL = 512, base = [[150, 108, 72], [92, 62, 42], [196, 170, 140]][tone];
      const shade = []; for (let i = 0; i < 40; i++) shade.push(.82 + r() * .3);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const col = x / PW | 0, off = (col * 197) % PL, row = ((y + off) / PL) | 0, sh = shade[(col * 5 + row) % 40];
        const g = grain[((y >> 4) % 64) * 256 + ((x * 2 + col * 31) % 256)], k = knot[(y >> 2) * 256 + (x >> 2)], v = sh * (.78 + g * .38 + (k - .5) * .12);
        const jx = x % PW < 2 || (y + off) % PL < 2 ? .45 : 1; put(d, (y * W + x) * 4, base[0] * v * jx, base[1] * v * jx, base[2] * v * jx); } }),
    // large polished stone tiles with thin grout
    tile: (rgb = [214, 210, 204], key = "a") => pix("tile" + key, 1024, 1024, (d, W, H) => {
      const n = noise(1024, 1024, [[256, .4], [64, .3], [16, .2], [4, .1]], 5), sp = noise(256, 256, [[2, 1]], 8);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const gr = x % 512 < 3 || y % 512 < 3, t = ((x / 512 | 0) + (y / 512 | 0) * 2) * .02, v = gr ? .7 : .9 + n[y * W + x] * .16 + t + (sp[(y & 255) * 256 + (x & 255)] > .8 ? -.05 : 0);
        put(d, (y * W + x) * 4, rgb[0] * v, rgb[1] * v, rgb[2] * v); } }),
    // speckled grey: concrete, epoxy, asphalt (grey around 1 so it multiplies the material colour)
    speck: (k = "c", seed = 4, amt = .22) => pix("speck" + k, 512, 512, (d, W, H) => {
      const n = noise(512, 512, [[128, .35], [32, .25], [8, .2], [2, .2]], seed), f = noise(512, 512, [[1, 1]], seed + 1);
      for (let i = 0; i < W * H; i++) { const v = 255 * (1 - amt + n[i] * amt + (f[i] > .93 ? .06 : f[i] < .05 ? -.07 : 0)); put(d, i * 4, v, v, v); } }),
    // soft plaster: barely-there blotches so a wall isn't a flat sheet
    plaster: () => pix("plaster", 512, 512, (d, W, H) => { const n = noise(512, 512, [[128, .5], [32, .3], [4, .2]], 21); for (let i = 0; i < W * H; i++) { const v = 255 * (.93 + n[i] * .07); put(d, i * 4, v, v, v); } }),
    // woven fabric, carpet
    fabric: () => pix("fabric", 256, 256, (d, W, H) => { const n = noise(256, 256, [[64, .4], [4, .3], [1, .3]], 31); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const w = ((x >> 1) + (y >> 1)) & 1 ? .95 : 1.0, v = 255 * w * (.82 + n[y * W + x] * .2); put(d, (y * W + x) * 4, v, v, v); } }),
    carpet: () => pix("carpet", 256, 256, (d, W, H) => { const n = noise(256, 256, [[64, .3], [8, .2], [1, .5]], 41); for (let i = 0; i < W * H; i++) { const v = 255 * (.72 + n[i] * .32); put(d, i * 4, v, v, v); } }),
    // white marble with grey veins
    marble: () => pix("marble", 1024, 1024, (d, W, H) => { const n = noise(1024, 1024, [[256, .45], [128, .3], [32, .15], [8, .1]], 51);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = n[y * W + x], vein = Math.pow(1 - Math.abs(Math.sin((x * .006 + y * .004 + t * 9) * Math.PI)), 14), v = 238 - vein * 95 - t * 14; put(d, (y * W + x) * 4, v, v, v + 3); } }),
    // carbon fibre twill
    carbon: () => pix("carbon", 256, 256, (d, W, H) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((x >> 4) + (y >> 4)) & 1, u = a ? (x & 15) : (y & 15), v = 22 + Math.sin(u / 15 * Math.PI) * 26 + (a ? 6 : 0); put(d, (y * W + x) * 4, v, v, v + 2); } }),
    // grass: mottled greens with blades
    grass: () => pix("grass", 512, 512, (d, W, H) => { const n = noise(512, 512, [[128, .45], [32, .3], [4, .25]], 61), f = noise(512, 512, [[1, 1]], 62);
      for (let i = 0; i < W * H; i++) { const v = .7 + n[i] * .45 + (f[i] - .5) * .25; put(d, i * 4, 62 * v, 108 * v, 44 * v); } }),
    // wooden decking boards
    deck: () => pix("deck", 512, 512, (d, W, H) => { const n = noise(512, 64, [[8, .5], [2, .5]], 71); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = y % 64 < 3 ? .5 : 1, g = n[((y >> 3) % 64) * 512 + x] , v = b * (.8 + g * .35); put(d, (y * W + x) * 4, 140 * v, 104 * v, 74 * v); } }),
    // a smudge map for roughness, so polished floors don't reflect like a perfect mirror
    smudge: () => pix("smudge", 512, 512, (d, W, H) => { const n = noise(512, 512, [[128, .5], [32, .3], [8, .2]], 81); for (let i = 0; i < W * H; i++) { const v = 255 * (.55 + n[i] * .45); put(d, i * 4, v, v, v); } }, false),
  };
  const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y == null ? x : y); c.needsUpdate = true; return c; };

  // a box with rounded edges (furniture, cushions, cabinets): a subdivided box pushed out round an inner core
  const RBC = {};
  function rbGeo(w, h, d, r, m = 3) {
    r = Math.max(.004, Math.min(r, w / 2 - .002, h / 2 - .002, d / 2 - .002)); const key = [w, h, d, r, m].map(v => (+v).toFixed(3)).join("|"); if (RBC[key]) return RBC[key];
    const n = 2 * m + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), P = g.attributes.position, N = g.attributes.normal, A = [w / 2 - r, h / 2 - r, d / 2 - r], v = new THREE.Vector3(), q = new THREE.Vector3(), e = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      const c = [P.getX(i), P.getY(i), P.getZ(i)].map((c, k) => { const t = Math.abs(c) * n, s = Math.sign(c); return s * (t <= .5 + 1e-6 ? t * 2 * A[k] : A[k] + (t - .5) / m * r); });
      v.set(c[0], c[1], c[2]); q.set(U.clamp(v.x, -A[0], A[0]), U.clamp(v.y, -A[1], A[1]), U.clamp(v.z, -A[2], A[2])); e.copy(v).sub(q); const L = e.length();
      if (L > 1e-7) { e.divideScalar(L); v.copy(q).addScaledVector(e, r); N.setXYZ(i, e.x, e.y, e.z); } P.setXYZ(i, v.x, v.y, v.z);
    }
    P.needsUpdate = true; N.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); return RBC[key] = g;
  }

  function world(scene) {
    const W = { scene, rects: [], spots: [], npcs: [], spin: [], lights: [] };
    const shade = m => { m.castShadow = !(m.material && m.material.transparent); m.receiveShadow = true; return m; };
    W.add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
    W.solid = (x, z, w, d, ry = 0, h = 1.2) => { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2; W.rects.push([x - hw, x + hw, z - hd, z + hd, h]); };
    // y is the bottom of the box
    W.box = (w, h, d, x, y, z, mat, solid = true, ry = 0) => {
      const m = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); if (h <= .2) m.castShadow = false; W.add(m, x, y + h / 2, z, ry);
      if (solid) W.solid(x, z, w, d, ry, y + h); return m;
    };
    W.rb = (w, h, d, x, y, z, mat, solid = false, ry = 0, r = .04) => { const m = shade(new THREE.Mesh(rbGeo(w, h, d, r), mat)); W.add(m, x, y + h / 2, z, ry); if (solid) W.solid(x, z, w, d, ry, y + h); return m; };
    W.cyl = (rt, rb, h, x, y, z, mat, seg = 24) => shade(W.add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat), x, y + h / 2, z));
    W.floor = (w, d, x, z, mat, y = 0) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); f.rotation.x = -Math.PI / 2; f.position.set(x, y, z); f.receiveShadow = true; scene.add(f); return f; };
    W.ceil = (w, d, x, z, mat, y) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); f.rotation.x = Math.PI / 2; f.position.set(x, y, z); f.castShadow = true; f.receiveShadow = true; mat.shadowSide = THREE.DoubleSide; scene.add(f); return f; };
    // a glowing panel in the ceiling (picked up by the bloom) — the real light comes from W.lamp
    W.glow = (w, d, x, y, z, col = 0xffffff, k = 1) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), toneMapped: false })); p.rotation.x = Math.PI / 2; p.position.set(x, y, z); scene.add(p); return p; };
    W.lamp = (x, y, z, col = 0xfff1dc, k = 1, dist = 16) => { W.lights.push([x, y, z, col, k, dist]); };
    // A wall from (x1,z1) to (x2,z2) along one axis. gaps: door openings [from, to] along it.
    // wins: windows [from, to, sill, head] — glass between sill and head, with a slim frame and mullions; sill 0 makes a full-height glass wall.
    W.wall = (x1, z1, x2, z2, mat, gaps = [], h = 4, th = .25, wins = [], o = {}) => {
      const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1), a0 = alongX ? Math.min(x1, x2) : Math.min(z1, z2), a1 = alongX ? Math.max(x1, x2) : Math.max(z1, z2), cst = alongX ? z1 : x1;
      let cur = a0; const segs = []; gaps.slice().sort((p, q) => p[0] - q[0]).forEach(([g0, g1]) => { if (g0 > cur) segs.push([cur, g0]); cur = Math.max(cur, g1); }); if (cur < a1) segs.push([cur, a1]);
      const piece = (p, q, y0, y1, m, solid, t = th) => { if (y1 - y0 < .01 || q - p < .01) return null; const L = q - p, mid = (p + q) / 2; return alongX ? W.box(L, y1 - y0, t, mid, y0, cst, m, solid) : W.box(t, y1 - y0, L, cst, y0, mid, m, solid); };
      const frameM = o.frame || W.M.frame, skirt = o.skirt === false ? null : (o.skirtM || W.M.skirt);
      if (o.door) gaps.forEach(([g0, g1]) => piece(Math.max(g0, a0), Math.min(g1, a1), o.door, h, mat, false));
      segs.forEach(([p, q]) => {
        let c = p; wins.filter(w => w[1] > p && w[0] < q).sort((a, b) => a[0] - b[0]).forEach(([w0, w1, sill = .9, head = h - .6]) => {
          w0 = Math.max(w0, p); w1 = Math.min(w1, q); if (w0 > c) { piece(c, w0, 0, h, mat, true); if (skirt) piece(c, w0, 0, .11, skirt, false, th + .03); }
          piece(w0, w1, 0, sill, mat, true); if (sill > .05 && skirt) piece(w0, w1, 0, .11, skirt, false, th + .03); piece(w0, w1, head, h, mat, false);
          piece(w0, w1, sill, head, W.M.glass, false, .03); { const L = w1 - w0, mid = (w0 + w1) / 2; alongX ? W.solid(mid, cst, L, th, 0, h) : W.solid(cst, mid, th, L, 0, h); }
          // frame: sill and head rails, mullions about every 1.6 m
          piece(w0, w1, sill, sill + .06, frameM, false, th * .5); piece(w0, w1, head - .06, head, frameM, false, th * .5);
          const n = Math.max(1, Math.round((w1 - w0) / 1.6)); for (let i = 0; i <= n; i++) { const a = w0 + (w1 - w0) * i / n; piece(a - .03, a + .03, sill, head, frameM, false, th * .5); }
          c = w1; });
        if (c < q) { piece(c, q, 0, h, mat, true); if (skirt) piece(c, q, 0, .11, skirt, false, th + .03); }
      });
    };
    W.spot = (id, x, z, label, r = 2.2) => W.spots.push({ id, x, z, label, r });
    // shared materials
    W.M = {
      glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe0ee, transparent: true, opacity: .14, roughness: .03, metalness: 0, envMapIntensity: 1.6, depthWrite: false }),
      frame: std({ color: 0x2a2d32, roughness: .4, metalness: .7 }),
      skirt: std({ color: 0xe9e6e1, roughness: .5 }),
      chrome: std({ color: 0xd9dde2, roughness: .14, metalness: 1 }),
      steel: std({ color: 0xa7adb5, roughness: .32, metalness: .85 }),
      black: std({ color: 0x141518, roughness: .45 }),
      screen: std({ color: 0x050608, roughness: .12, metalness: .2 }),
      soil: std({ color: 0x3a2a1e, roughness: 1 }),
    };
    return W;
  }
  // ---------- a person ----------
  // A proper figure built for walking about: shaped torso, team polo with a collar and short sleeves, bare forearms,
  // hands, jeans, trainers, and a face (eyes, brows, nose, ears) under real-looking hair. Jointed at the hips, knees,
  // shoulders, elbows, neck, with a walk/jog cycle (arms against legs, hip sway, a little bounce) and breathing at rest.
  const GEO = {};
  function geos() {
    if (GEO.ok) return GEO;
    const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    const cap = (r, l, seg = 14) => { const g = new THREE.CapsuleGeometry(r, l, 6, seg); g.translate(0, -l / 2 - r * .2, 0); return g; };
    // torso from the waist up (flattened front to back)
    GEO.torso = lathe([[.001, -.02], [.135, -.02], [.14, .05], [.135, .16], [.15, .26], [.175, .36], [.185, .44], [.17, .5], [.12, .55], [.055, .57], [.001, .575]]); GEO.torso.scale(1, 1, .68);
    GEO.collar = new THREE.TorusGeometry(.058, .014, 8, 24); GEO.collar.rotateX(Math.PI / 2); GEO.collar.translate(0, .56, .004);
    GEO.pelvis = lathe([[.001, -.12], [.14, -.12], [.155, -.06], [.15, 0], [.135, .04], [.001, .04]]); GEO.pelvis.scale(1, 1, .72);
    GEO.belt = new THREE.CylinderGeometry(.139, .139, .035, 28, 1, true); GEO.belt.scale(1, 1, .7); GEO.belt.translate(0, .02, 0);
    GEO.sleeve = cap(.06, .1); GEO.upper = cap(.047, .21); GEO.fore = cap(.04, .21); GEO.hand = new THREE.SphereGeometry(.048, 12, 10); GEO.hand.scale(.75, 1.25, .5); GEO.hand.translate(0, -.29, 0);
    GEO.thigh = cap(.078, .34); GEO.shin = cap(.06, .36);
    GEO.shoe = new THREE.CapsuleGeometry(.055, .18, 4, 10); GEO.shoe.rotateX(Math.PI / 2); GEO.shoe.scale(1, .75, 1); GEO.shoe.translate(0, -.47, .05);
    GEO.sole = new THREE.BoxGeometry(.11, .025, .3); GEO.sole.translate(0, -.51, .05);
    GEO.neck = new THREE.CylinderGeometry(.045, .052, .1, 14); GEO.neck.translate(0, .05, 0);
    GEO.head = new THREE.SphereGeometry(.1, 28, 22); GEO.head.scale(.95, 1.17, 1.05); GEO.head.translate(0, .15, 0);
    GEO.jaw = new THREE.SphereGeometry(.075, 20, 14); GEO.jaw.scale(1, .8, 1); GEO.jaw.translate(0, .085, .022);
    GEO.nose = new THREE.ConeGeometry(.014, .04, 8); GEO.nose.rotateX(Math.PI / 2); GEO.nose.translate(0, .145, .108);
    GEO.ear = new THREE.SphereGeometry(.022, 10, 8); GEO.ear.scale(.45, 1, .7);
    GEO.eye = new THREE.SphereGeometry(.0125, 10, 8); GEO.iris = new THREE.SphereGeometry(.0075, 8, 6);
    GEO.brow = new THREE.BoxGeometry(.034, .007, .008);
    GEO.mouth = new THREE.BoxGeometry(.032, .005, .006);
    GEO.hair = new THREE.SphereGeometry(.106, 28, 16, 0, Math.PI * 2, 0, Math.PI * .56); GEO.hair.scale(.99, 1.2, 1.1); GEO.hair.translate(0, .16, -.008);
    GEO.hairBack = new THREE.SphereGeometry(.1, 20, 12, Math.PI * .15, Math.PI * .7, Math.PI * .3, Math.PI * .4); GEO.hairBack.scale(1, 1.15, 1.08); GEO.hairBack.rotateY(Math.PI); GEO.hairBack.translate(0, .15, -.012);
    GEO.ok = true; return GEO;
  }
  function person(shirt, trousers, skin, hair, opt = {}) {
    const G = geos(), M = (c, r = .7, x = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, x));
    const shirtM = M(shirt, .78), pantsM = M(trousers, .85), skinM = M(skin, .55), hairM = M(hair, .9), shoeM = M(opt.shoes || "#f4f5f7", .6), soleM = M("#2a2c30", .9), eyeM = M("#f7f7f5", .3), irisM = M(opt.eyes || "#3b2a1e", .2), darkM = M("#1a1b1e", .6), lipM = M("#9e5a4d", .6);
    const add = (g, m, p) => { const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; p.add(x); return x; };
    const root = new THREE.Group(), hips = new THREE.Group(); hips.position.y = .93; root.add(hips);
    add(G.pelvis, pantsM, hips); add(G.belt, darkM, hips);
    const spine = new THREE.Group(); spine.position.y = .04; hips.add(spine); const chest = add(G.torso, shirtM, spine); add(G.collar, shirtM, spine);
    // a little team badge on the chest
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(.05, .035), M(opt.badge || "#ffffff", .5)); badge.position.set(.07, .42, .125); spine.add(badge);
    const neck = new THREE.Group(); neck.position.y = .54; spine.add(neck); add(G.neck, skinM, neck);
    const head = new THREE.Group(); head.position.y = .06; neck.add(head); add(G.head, skinM, head); add(G.jaw, skinM, head); add(G.nose, skinM, head);
    [-1, 1].forEach(sd => { const e = add(G.ear, skinM, head); e.position.set(sd * .093, .145, -.005);
      const ey = add(G.eye, eyeM, head); ey.position.set(sd * .036, .168, .088); const ir = add(G.iris, irisM, head); ir.position.set(sd * .036, .168, .099);
      const br = add(G.brow, hairM, head); br.position.set(sd * .037, .192, .094); br.rotation.z = sd * -.12; });
    const mo = add(G.mouth, lipM, head); mo.position.set(0, .104, .094);
    add(G.hair, hairM, head); add(G.hairBack, hairM, head);
    const arm = sd => { const sh = new THREE.Group(); sh.position.set(sd * .2, .47, 0); spine.add(sh); add(G.sleeve, shirtM, sh); add(G.upper, skinM, sh);
      const el = new THREE.Group(); el.position.y = -.27; sh.add(el); add(G.fore, skinM, el); add(G.hand, skinM, el); return [sh, el]; };
    const leg = sd => { const hp = new THREE.Group(); hp.position.set(sd * .085, -.06, 0); hips.add(hp); add(G.thigh, pantsM, hp);
      const kn = new THREE.Group(); kn.position.y = -.42; hp.add(kn); add(G.shin, pantsM, kn); add(G.shoe, shoeM, kn); add(G.sole, soleM, kn); return [hp, kn]; };
    const [ls, le] = arm(1), [rs, re] = arm(-1), [lh, lk] = leg(1), [rh, rk] = leg(-1);
    const P = { root, hips, spine, neck, head, chest, ls, le, rs, re, lh, lk, rh, rk, ph: Math.random() * 6, t: Math.random() * 9, k: 0 };
    // move: 0 standing, about 1 walking, about 2 jogging
    P.pose = (gait, dt) => {
      P.k += (gait - P.k) * Math.min(1, dt * 6); const k = P.k, w = Math.min(1, k), run = Math.max(0, Math.min(1, k - 1));
      P.ph += dt * (k > .05 ? 6.2 + run * 4.2 : 0); P.t += dt; const s = Math.sin(P.ph), c = Math.cos(P.ph), br = Math.sin(P.t * 1.6) * (1 - w);
      const leg = (.45 + run * .3) * w, armA = (.38 + run * .45) * w;
      lh.rotation.x = -s * leg; rh.rotation.x = s * leg;
      lk.rotation.x = Math.max(0, s) * (.75 + run * .6) * w + .04; rk.rotation.x = Math.max(0, -s) * (.75 + run * .6) * w + .04;
      ls.rotation.x = s * armA; rs.rotation.x = -s * armA; le.rotation.x = -(.18 + run * .9) * w - .08; re.rotation.x = -(.18 + run * .9) * w - .08;
      ls.rotation.z = .1 - .02 * w; rs.rotation.z = -.1 + .02 * w;
      hips.position.y = .93 - Math.abs(c) * (.025 + run * .03) * w + br * .004; hips.rotation.y = s * .07 * w; spine.rotation.y = -s * .12 * w; spine.rotation.x = .04 * w + run * .12;
      hips.rotation.z = c * .03 * w; chest.scale.set(1 + br * .012, 1, 1 + br * .018); head.rotation.y = Math.sin(P.t * .4) * .25 * (1 - w); head.rotation.x = -spine.rotation.x * .6;
    };
    P.pose(0, 1);
    return P;
  }

  // ---------- furniture ----------
  // A group placed at (x, z) turned ry; its front faces local +z. Pieces are given by their bottom (ly).
  function grp(W, x, z, ry = 0, y = 0) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; W.scene.add(g);
    const sh = m => { m.castShadow = !m.material.transparent; m.receiveShadow = true; g.add(m); return m; };
    g.rb = (w, h, d, lx, ly, lz, mat, r = .03) => { const m = sh(new THREE.Mesh(rbGeo(w, h, d, r), mat)); m.position.set(lx, ly + h / 2, lz); return m; };
    g.bx = (w, h, d, lx, ly, lz, mat) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(lx, ly + h / 2, lz); return m; };
    g.cy = (rt, rb, h, lx, ly, lz, mat, seg = 20) => { const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)); m.position.set(lx, ly + h / 2, lz); return m; };
    g.pl = (w, h, lx, ly, lz, mat, rx = 0, rY = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(lx, ly, lz); m.rotation.set(rx, rY, 0); g.add(m); return m; };
    g.solid = (w, d, ox = 0, oz = 0, h = 1.2) => { const c = Math.cos(ry), s = Math.sin(ry); W.solid(x + ox * c + oz * s, z - ox * s + oz * c, w, d, ry, h); };
    return g;
  }
  // an open cabinet: top, bottom, two sides and a back (things can sit inside it)
  function carcass(g, w, h, d, mat, t = .05) { g.bx(w, t, d, 0, 0, 0, mat); g.bx(w, t, d, 0, h - t, 0, mat); [-1, 1].forEach(a => g.bx(t, h, d, a * (w - t) / 2, 0, 0, mat)); g.bx(w, h, t, 0, 0, -(d - t) / 2, mat); }
  const fab = (col, r = .92) => std({ color: col, roughness: r, map: TX.fabric() });
  function sofa(W, x, z, ry, L, cloth, pillow) {
    const g = grp(W, x, z, ry), leg = W.M.black, n = Math.max(1, Math.round((L - .4) / .85)), cw = (L - .4) / n;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.cy(.025, .02, .1, a * (L / 2 - .1), 0, b * .36, leg, 8));
    g.rb(L, .3, .9, 0, .1, 0, cloth, .05); g.rb(L, .52, .22, 0, .1, -.34, cloth, .07);
    [-1, 1].forEach(a => g.rb(.2, .5, .9, a * (L / 2 - .1), .1, 0, cloth, .07));
    for (let i = 0; i < n; i++) { const lx = -L / 2 + .2 + cw * (i + .5); g.rb(cw - .02, .15, .64, lx, .4, .1, cloth, .06); const b = g.rb(cw - .04, .42, .17, lx, .42, -.2, cloth, .07); b.rotation.x = -.14; }
    if (pillow) [-1, 1].forEach(a => { const p = g.rb(.4, .4, .12, a * (L / 2 - .45), .5, -.07, pillow, .05); p.rotation.set(-.2, a * .25, a * .08); });
    g.solid(L, .9); return g;
  }
  function coffee(W, x, z, ry, w, d, top) { const g = grp(W, x, z, ry); g.rb(w, .05, d, 0, .38, 0, top, .02); g.rb(w - .1, .03, d - .1, 0, .12, 0, top, .01); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.cy(.018, .018, .4, a * (w / 2 - .08), 0, b * (d / 2 - .08), W.M.black, 8)); g.solid(w, d); return g; }
  function table(W, x, z, ry, w, d, top, legM, h = .75) { const g = grp(W, x, z, ry); g.rb(w, .05, d, 0, h - .05, 0, top, .02); [-1, 1].forEach(a => { g.rb(.08, h - .05, d * .7, a * (w / 2 - .25), 0, 0, legM, .02); }); g.rb(w - .6, .06, .06, 0, h - .14, 0, legM, .01); g.solid(w, d); return g; }
  function officeChair(W, x, z, ry, cloth, solid = true) {
    const g = grp(W, x, z, ry), M = W.M.black;
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, s = g.bx(.03, .03, .3, Math.sin(a) * .15, .04, Math.cos(a) * .15, M); s.rotation.y = a; const wl = g.cy(.025, .025, .03, Math.sin(a) * .29, 0, Math.cos(a) * .29, M, 8); wl.rotation.z = Math.PI / 2; }
    g.cy(.025, .025, .36, 0, .06, 0, W.M.chrome, 10); g.rb(.5, .09, .48, 0, .42, .02, cloth, .04);
    const b = g.rb(.46, .58, .07, 0, .55, -.23, cloth, .035); b.rotation.x = -.1;
    [-1, 1].forEach(a => { g.bx(.03, .2, .03, a * .24, .5, 0, M); g.rb(.06, .025, .26, a * .24, .7, .02, M, .01); });
    if (solid) W.solid(x, z, .55, .55); return g;
  }
  function dinChair(W, x, z, ry, wood, cloth) { const g = grp(W, x, z, ry); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.cy(.016, .014, .45, a * .19, 0, b * .19, wood, 8)); g.rb(.46, .06, .46, 0, .44, 0, cloth, .025); const b = g.rb(.44, .4, .04, 0, .5, -.21, wood, .015); b.rotation.x = -.08; W.solid(x, z, .5, .5); return g; }
  function bed(W, x, z, ry, frame, duvet, accent) {
    const g = grp(W, x, z, ry);
    g.rb(2.0, .3, 2.25, 0, .06, 0, frame, .04); g.rb(1.9, .26, 2.05, 0, .34, .05, std({ color: 0xf6f4f0, roughness: .9, map: TX.fabric() }), .07);
    g.rb(2.1, 1.1, .12, 0, .06, -1.08, frame, .04); g.rb(1.9, .7, .08, 0, .38, -1.0, accent, .035);
    const dv = g.rb(1.96, .1, 1.55, 0, .56, .3, duvet, .05); g.rb(1.96, .1, .35, 0, .6, 1.02, accent, .05);
    [-1, 1].forEach(a => { const p = g.rb(.62, .17, .4, a * .42, .58, -.72, std({ color: 0xfbfaf8, roughness: .95, map: TX.fabric() }), .08); p.rotation.x = -.35; });
    [-1, 1].forEach(a => { const n = grp(W, 0, 0); g.add(n); n.position.set(a * 1.35, 0, -.85); n.rb(.5, .5, .42, 0, 0, 0, frame, .02); n.bx(.44, .005, .005, 0, .25, .211, W.M.black); n.cy(.06, .08, .03, 0, .5, 0, W.M.chrome, 16); n.cy(.012, .012, .3, 0, .53, 0, W.M.chrome, 8);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(.11, .15, .2, 24, 1, true), std({ color: 0xf3ead8, roughness: .9, emissive: 0xffd9a0, emissiveIntensity: .55, side: THREE.DoubleSide })); sh.position.set(0, .9, 0); n.add(sh); });
    g.solid(2.1, 2.3); [-1, 1].forEach(a => g.solid(.5, .42, a * 1.35, -.85)); return g;
  }
  // books: collected per bookcase and drawn as one instanced mesh
  const BOOKC = [0x8c2f2f, 0x1f3a5f, 0x2f5d3a, 0xd9c7a0, 0x222326, 0x6a4a8c, 0xc9842b, 0xe9e4da, 0x3d6f8c];
  function books(list, w, x0, y, z, depth, seed) {
    const r = rng(seed); let x = x0; while (x < x0 + w - .05) { const bw = .025 + r() * .035, bh = .18 + r() * .1; if (r() < .12) { x += .08; continue; } list.push([x + bw / 2, y + bh / 2, z, bw, bh, depth * (.7 + r() * .25), r() < .08 ? .2 : 0, BOOKC[r() * BOOKC.length | 0]]); x += bw + .003; }
  }
  function bookMesh(g, list) { if (!list.length) return; const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ roughness: .8 }), list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    list.forEach(([x, y, z, w, h, d, rz, col], i) => { e.set(0, 0, rz); q.setFromEuler(e); m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d)); im.setMatrixAt(i, m); im.setColorAt(i, c.set(col)); }); im.castShadow = im.receiveShadow = true; g.add(im); }
  function shelf(W, x, z, ry, w, h, wood, o = {}) {
    const g = grp(W, x, z, ry), BL = [], d = o.d || .36, rows = Math.max(2, Math.round(h / .42));
    g.bx(w, h, .02, 0, 0, -d / 2 + .01, wood); [-1, 1].forEach(a => g.bx(.03, h, d, a * (w / 2 - .015), 0, 0, wood));
    for (let i = 0; i <= rows; i++) { const y = i * (h - .03) / rows; g.bx(w - .06, .03, d, 0, y, 0, wood); if (o.books !== false && i < rows) { const cols = Math.max(1, Math.round(w / 1.2)); for (let c = 0; c < cols; c++) if ((i + c) % 3 !== 1) books(BL, w / cols - .1, -w / 2 + .06 + c * w / cols, y + .03, .02, d, (x * 31 + z * 7 + i * 13 + c) | 0); } }
    bookMesh(g, BL); g.solid(w, d, 0, 0, h); return g;
  }
  const LEAF = { g: null };
  function plant(W, x, z, s = 1, potM) {
    const g = grp(W, x, z, Math.random() * 6), pot = potM || std({ color: 0xe9e6e1, roughness: .55 }), r = rng((x * 97 + z * 13) | 0 || 5);
    const pg = new THREE.LatheGeometry([[.001, 0], [.2, 0], [.25, .05], [.27, .5], [.25, .52], [.001, .52]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 28); const pm = new THREE.Mesh(pg, pot); pm.castShadow = true; g.add(pm);
    g.cy(.24 * s, .24 * s, .01, 0, .48 * s, 0, W.M.soil);
    if (!LEAF.g) { LEAF.g = new THREE.SphereGeometry(.5, 10, 6); LEAF.g.scale(.14, .015, .3); LEAF.g.translate(0, 0, .15); LEAF.m = std({ color: 0x2e6b35, roughness: .6, side: THREE.DoubleSide }); LEAF.m2 = std({ color: 0x3f8a43, roughness: .6, side: THREE.DoubleSide }); }
    const stems = 5; for (let i = 0; i < stems; i++) { const a = i / stems * Math.PI * 2 + r(), H = (.9 + r() * .7) * s, st = g.cy(.008, .012, H, Math.sin(a) * .05, .48 * s, Math.cos(a) * .05, W.M.soil, 5); st.rotation.set(Math.cos(a) * .12, 0, -Math.sin(a) * .12);
      for (let k = 0; k < 5; k++) { const y = .48 * s + H * (.35 + k * .14), lf = new THREE.Mesh(LEAF.g, (i + k) % 2 ? LEAF.m : LEAF.m2); lf.position.set(Math.sin(a) * (.05 + H * .1 * (k / 5)), y, Math.cos(a) * (.05 + H * .1 * (k / 5))); lf.rotation.set(-.5 - r() * .5, a + (r() - .5) * 2.4, 0); lf.scale.setScalar(s * (1.2 - k * .1)); lf.castShadow = true; g.add(lf); } }
    W.solid(x, z, .5 * s, .5 * s); return g;
  }
  function pendant(W, x, y, z, shadeM, drop = .9) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, drop, 4), W.M.black); cord.position.set(x, y - drop / 2, z); W.scene.add(cord);
    const sh = new THREE.Mesh(new THREE.LatheGeometry([[.03, 0], [.05, -.02], [.17, -.2], [.18, -.22]].map(([a, b]) => new THREE.Vector2(a, b)), 28), shadeM); sh.material.side = THREE.DoubleSide; sh.position.set(x, y - drop, z); W.scene.add(sh);
    const b = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b0).multiplyScalar(3), toneMapped: false })); b.position.set(x, y - drop - .15, z); W.scene.add(b);
  }
  // a wall-mounted or standing screen with a picture on it
  function screen(W, x, y, z, ry, w, h, tex) { const g = grp(W, x, 0, ry); g.position.z = z; g.rb(w + .06, h + .06, .05, 0, y - h / 2 - .03, 0, W.M.screen, .015); const s = g.pl(w, h, 0, y, .027, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(.85, .85, .85) })); return g; }
  function deskMonitor(g, lx, ly, lz, rY, tex, w = .6) { const m = grp({ scene: g }, 0, 0); m.position.set(lx, ly, lz); m.rotation.y = rY; m.rb(.2, .015, .16, 0, 0, 0, W0M.black, .005); m.bx(.03, .22, .03, 0, 0, -.04, W0M.black); m.rb(w, w * .58, .03, 0, .12, 0, W0M.screen, .008); m.pl(w - .03, w * .58 - .03, 0, .12 + w * .29, .016, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(.8, .8, .8) })); return m; }
  let W0M = null; // the shared materials of the world being built (for helpers that only get a group)
  function rug(W, x, z, ry, w, d, col, border) { const m = new THREE.Mesh(rbGeo(w, .012, d, .005, 1), std({ color: col, roughness: 1, map: rep(TX.carpet(), w, d) })); m.position.set(x, .006, z); m.rotation.y = ry; m.receiveShadow = true; W.scene.add(m); if (border) { const b = new THREE.Mesh(rbGeo(w + .12, .008, d + .12, .004, 1), std({ color: border, roughness: 1 })); b.position.set(x, .004, z); b.rotation.y = ry; b.receiveShadow = true; W.scene.add(b); } return m; }
  function frame(W, x, y, z, ry, w, h, tex) { const g = grp(W, x, z, ry); g.rb(w, h, .04, 0, y - h / 2, 0, W.M.black, .008); g.pl(w - .1, h - .1, 0, y, .021, std({ map: tex, roughness: .5 })); return g; }
  // the trophies: a turned cup on a stem and a black plinth
  function trophy(gold, big) {
    const g = new THREE.Group(), M = std({ color: gold ? 0xe2b84a : 0xc9cdd3, metalness: 1, roughness: gold ? .18 : .14 }), s = big ? 1.6 : 1;
    const base = new THREE.Mesh(rbGeo(.16 * s, .08 * s, .16 * s, .01), std({ color: 0x15161a, roughness: .25 })); base.position.y = .04 * s; g.add(base);
    const body = new THREE.Mesh(new THREE.LatheGeometry([[.03, 0], [.045, .01], [.02, .03], [.015, .12], [.03, .15], [.035, .16], [.07, .2], [.09, .27], [.095, .33], [.09, .335]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 32), M); body.position.y = .08 * s; g.add(body);
    [-1, 1].forEach(sd => { const h = new THREE.Mesh(new THREE.TorusGeometry(.045 * s, .007 * s, 6, 18, Math.PI), M); h.position.set(sd * .09 * s, .35 * s, 0); h.rotation.z = sd > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(h); });
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material.side = THREE.DoubleSide; } });
    return g;
  }
  function tyre(W, x, y, z, band) { const t = new THREE.Group(); const rub = std({ color: 0x111113, roughness: .75 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(.33, .33, .36, 32), rub); t.add(c); [-1, 1].forEach(a => { const b = new THREE.Mesh(new THREE.TorusGeometry(.27, .012, 4, 32), std({ color: band, roughness: .5 })); b.rotation.x = Math.PI / 2; b.position.y = a * .181; t.add(b); const rim = new THREE.Mesh(new THREE.CircleGeometry(.2, 24), W.M.black); rim.rotation.x = -a * Math.PI / 2; rim.position.y = a * .182; t.add(rim); }); t.position.set(x, y + .18, z); t.traverse(o => o.castShadow = true); W.scene.add(t); return t; }
  function toolChest(W, x, z, ry, col) { const g = grp(W, x, z, ry), body = std({ color: col, roughness: .3, metalness: .5 }); g.rb(1.4, .95, .6, 0, .08, 0, body, .03); [-1, 1].forEach(a => [-1, 1].forEach(b => g.cy(.04, .04, .08, a * .6, 0, b * .22, W.M.black, 10))); for (let i = 0; i < 6; i++) { const y = .16 + i * .14; g.bx(1.32, .006, .01, 0, y, .301, W.M.black); g.rb(.5, .02, .03, 0, y + .06, .31, W.M.chrome, .008); } g.rb(1.42, .04, .62, 0, 1.03, 0, std({ color: 0x2b2d31, roughness: .8 }), .01); g.solid(1.4, .6); return g; }
  function roadCar(W, x, z, ry, col, sup) {
    const g = grp(W, x, z, ry), paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: .3, metalness: .5, clearcoat: 1, clearcoatRoughness: .06 }), glass = std({ color: 0x07090c, roughness: .08, metalness: .3, envMapIntensity: .6 }), tyreM = std({ color: 0x141416, roughness: .8 });
    const L = sup ? 4.6 : 4.5, Wd = sup ? 2.0 : 1.85, H = sup ? .5 : .58;
    g.rb(Wd, H, L, 0, .26, 0, paint, sup ? .22 : .2); g.rb(Wd - .08, .12, L * .7, 0, .26 + H - .08, -.1, paint, .06); g.rb(Wd - (sup ? .36 : .3), sup ? .36 : .44, sup ? 1.8 : 2.2, 0, .26 + H - .04, sup ? -.25 : -.3, glass, sup ? .2 : .2);
    if (sup) { g.rb(1.7, .05, .3, 0, 1.05, -2.0, std({ color: 0x111214, roughness: .4 }), .02); [-1, 1].forEach(a => g.bx(.05, .2, .05, a * .6, .86, -2.0, W.M.black)); }
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b]) => { const w = g.cy(.34, .34, .25, a * (Wd / 2 - .08), .34 - .125, b * (L / 2 - .85), tyreM, 28); w.rotation.z = Math.PI / 2; w.position.y = .34; const rim = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .02, 20), W.M.chrome); rim.rotation.z = Math.PI / 2; rim.position.set(a * (Wd / 2 + .05), .34, b * (L / 2 - .85)); g.add(rim); });
    g.rb(Wd + .02, .16, .2, 0, .24, L / 2 - .05, W.M.black, .05); g.rb(Wd + .02, .16, .2, 0, .24, -L / 2 + .05, W.M.black, .05);
    const lightM = new THREE.MeshBasicMaterial({ color: 0xfff6e0, toneMapped: false }), tailM = new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false });
    [-1, 1].forEach(a => { g.pl(.4, .06, a * (Wd / 2 - .35), .28 + H * .7, L / 2 + .002, lightM); g.pl(.45, .06, a * (Wd / 2 - .35), .28 + H * .75, -L / 2 - .002, tailM, 0, Math.PI); });
    g.solid(Wd + .1, L + .1); return g;
  }
  function tree(W, x, z, s = 1, seed = 1) {
    const g = grp(W, x, z), r = rng(seed * 101 + 7), bark = std({ color: 0x4a3a2c, roughness: .95 }), lt = rep(TX.speck("leaf", 95, .6), 2), leaf = [std({ color: 0x3d7034, roughness: .9, map: lt }), std({ color: 0x4d8238, roughness: .9, map: lt }), std({ color: 0x2f5b2b, roughness: .9, map: lt })];
    g.cy(.12 * s, .2 * s, 2.6 * s, 0, 0, 0, bark, 8);
    for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry((.8 + r() * .7) * s, 2), leaf[i % 3]); m.scale.y = .8; m.position.set((r() - .5) * 2.2 * s, (2.6 + r() * 2) * s, (r() - .5) * 2.2 * s); m.castShadow = true; g.add(m); }
    return g;
  }
  function hedge(W, x, z, w, d, h = 1.1) { const m = new THREE.Mesh(rbGeo(w, h, d, .25, 2), std({ color: 0x2f5a2a, roughness: .95, map: rep(TX.speck("hedge", 90, .5), w / 2, h / 2) })); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; W.scene.add(m); return m; }
  // a house across the street: walls and a pitched roof
  function farHouse(W, x, z, ry, col, seed) { const g = grp(W, x, z, ry), r = rng(seed); const w = 8 + r() * 4, d = 7 + r() * 3, h = 3 + r() * 2.5; g.rb(w, h, d, 0, 0, 0, std({ color: col, roughness: .9 }), .05); const roof = new THREE.Mesh(new THREE.CylinderGeometry(.01, d * .62, w + .6, 4, 1), std({ color: 0x3d3b3a, roughness: .8 })); roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.x = Math.PI / 4; roof.scale.set(1, 1, .55); roof.position.set(0, h + d * .2, 0); g.add(roof); for (let i = 0; i < 3; i++) g.pl(1.1, 1.2, -w / 2 + 1.5 + i * (w - 3) / 2, h * .55, d / 2 + .01, std({ color: 0x1a2430, roughness: .1, metalness: .6 })); return g; }

  // pictures for screens, painted in code
  const pics = {
    sim: () => canvasTex(1024, 384, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#5f95d6"); g.addColorStop(.5, "#c9dcef"); g.addColorStop(.52, "#59705a"); g.addColorStop(1, "#2a2e33"); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = "#3a3d42"; c.beginPath(); c.moveTo(w * .44, h * .52); c.lineTo(w * .56, h * .52); c.lineTo(w * .95, h); c.lineTo(w * .05, h); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.setLineDash([24, 18]); c.beginPath(); c.moveTo(w / 2, h * .53); c.lineTo(w / 2, h); c.stroke(); c.setLineDash([]); for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? "#d22" : "#fff"; c.fillRect(w * (.05 + .39 * i / 12), h - (h * .48) * i / 12 - 10, w * .03, 10); } }),
    data: (col) => canvasTex(512, 300, (c, w, h) => { c.fillStyle = "#0b0e13"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(255,255,255,.08)"; for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(0, i * 30); c.lineTo(w, i * 30); c.stroke(); } [["#33d17a", 1], [col, 2], ["#f6d32d", 3]].forEach(([k, s]) => { c.strokeStyle = k; c.lineWidth = 2; c.beginPath(); for (let x = 0; x < w; x += 4) c.lineTo(x, h * (.25 * s) + Math.sin(x * .03 * s + s) * 22 + Math.sin(x * .11) * 6); c.stroke(); }); c.fillStyle = col; c.fillRect(0, 0, w, 18); }),
    debrief: (col) => canvasTex(1024, 576, (c, w, h) => { c.fillStyle = "#0e1116"; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(0, 0, w, 64); c.fillStyle = "#fff"; c.font = "bold 38px Arial"; c.fillText("RACE DEBRIEF", 32, 45); c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); for (let i = 0; i < 16; i++) c.lineTo(60 + i * 58, 470 - Math.sin(i * .9) * 80 - i * 14); c.stroke(); c.fillStyle = "rgba(255,255,255,.6)"; c.font = "26px Arial"; ["Sector 1", "Sector 2", "Sector 3"].forEach((t, i) => c.fillText(t, 640, 160 + i * 50)); }),
    weekend: (col, name) => canvasTex(1024, 576, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#0b0f16"); g.addColorStop(1, col); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.font = "900 italic 92px Arial"; c.fillText("RACE WEEK", 60, 250); c.font = "600 40px Arial"; c.fillStyle = "rgba(255,255,255,.8)"; c.fillText(String(name || "").toUpperCase().slice(0, 30), 64, 320); c.fillRect(64, 350, 220, 6); }),
    replay: () => canvasTex(1024, 576, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#0b1d3a"); g.addColorStop(1, "#c1121f"); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.font = "900 italic 96px Arial"; c.textAlign = "center"; c.fillText("RACE REPLAY", w / 2, h / 2 + 30); }),
    art: (seed, a, b) => canvasTex(512, 384, (c, w, h) => { const r = rng(seed); c.fillStyle = "#efeae2"; c.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) { c.fillStyle = [a, b, "#1d1f24", "#c9a56b"][i % 4]; c.globalAlpha = .75; c.beginPath(); c.arc(r() * w, r() * h, 30 + r() * 120, 0, Math.PI * 2); c.fill(); } c.globalAlpha = 1; }),
    speed: (col) => canvasTex(768, 512, (c, w, h) => { c.fillStyle = "#101318"; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.strokeStyle = i % 5 ? "rgba(255,255,255,.18)" : col; c.lineWidth = 1 + (i % 3); c.beginPath(); const y = (i * 37) % h; c.moveTo(0, y); c.bezierCurveTo(w * .3, y + 40, w * .6, y - 60, w, y + 10); c.stroke(); } }),
  };

  // the view out of the windows: a sky, a lawn, trees
  function outside(W, o) {
    const grass = std({ color: 0xffffff, roughness: 1, map: rep(TX.grass(), 90) }); W.floor(400, 400, 0, 0, grass, -.04);
  }

  // ---------- the team HQ ----------
  function buildHQ(W, o) {
    W0M = W.M;
    const T = o.team, col = new THREE.Color(T.col), acc = new THREE.Color(T.acc || "#16181d"), hex = "#" + col.getHexString();
    const plaster = TX.plaster(), wallM = std({ color: 0xf1efec, roughness: .85, map: plaster }), darkWall = std({ color: 0x24272c, roughness: .9, map: TX.fabric() });
    const teamM = std({ color: col, roughness: .4 }), accM = std({ color: acc, roughness: .45 }), teamGlow = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.6), toneMapped: false });
    const oak = std({ map: rep(TX.wood(0), 1, 1), roughness: .55 }), walnut = std({ map: TX.wood(1), roughness: .5 }), marble = std({ map: TX.marble(), roughness: .15 });
    const cloth = fab(0x5d6168), clothDk = fab(0x2c2f35), leather = std({ color: 0x1e1f22, roughness: .45, map: TX.fabric() });
    outside(W, o);
    // ---- floors and ceilings
    W.floor(24, 22, 0, 9, std({ map: rep(TX.tile(), 9, 8), roughness: .2, roughnessMap: rep(TX.smudge(), 3), metalness: .02 }));
    W.floor(16, 22, -20, 9, std({ color: 0x3a3d44, roughness: .95, map: rep(TX.carpet(), 16, 22) }));
    W.floor(16, 11, 20, 14.5, std({ color: 0x5b6069, roughness: .95, map: rep(TX.carpet(), 16, 11) }));
    W.floor(16, 11, 20, 3.5, std({ map: rep(TX.wood(0), 4, 3), roughness: .4, roughnessMap: rep(TX.smudge(), 2) }));
    W.floor(56, 18, 0, -11, std({ color: 0x8d939b, roughness: .42, map: rep(TX.speck("epoxy", 12, .16), 8, 3), roughnessMap: rep(TX.smudge(), 4) }));
    W.ceil(56, 22, 0, 9, std({ color: 0xf4f4f2, roughness: .95, map: plaster }), 4); W.ceil(56, 18, 0, -11, std({ color: 0xc9ccd0, roughness: .95, map: plaster }), 4);
    // painted lines on the factory floor: the walkway, and a box round each car
    const yel = std({ color: 0xf2c200, roughness: .6 }); [-7.4, -9.8].forEach(z => W.floor(54, .1, 0, z, yel, .003));
    [-14, 0, 14].forEach(x => { [[x, -12.1, 6, .08], [x, -17, 6, .08]].forEach(([a, b, w, d]) => W.floor(w, d, a, b, yel, .003)); [-3, 3].forEach(k => W.floor(.08, 4.9, x + k, -14.55, yel, .003)); });
    // ---- walls: a glass front onto the car park; windows out of the office; high windows in the factory; a viewing window from the lobby into the factory
    W.wall(-28, 20, 28, 20, wallM, [[-2.2, 2.2]], 4, .25, [[-12, -2.2, 0, 3.4], [2.2, 28, 0, 3.4]], { door: 3.4 });
    W.box(4.4, 3.4, .05, 0, 0, 20, W.M.glass); W.box(.05, 3.4, .1, 0, 0, 20, W.M.frame, false);
    W.wall(-28, -20, 28, -20, wallM); W.wall(-28, -20, -28, 20, wallM, [], 4, .25, [[-19, -3, 2.4, 3.6]]); W.wall(28, -20, 28, 20, wallM, [], 4, .25, [[-19, -3, 2.4, 3.6], [-1, 8, .9, 3.2]]);
    W.wall(-28, -2, 28, -2, wallM, [[-6, -2], [2, 6]], 4, .25, [[-11.5, -7, .9, 2.9], [7, 11.5, .9, 2.9]], { door: 3 });
    W.wall(-12, -2, -12, 20, wallM, [[9, 11.5]], 4, .25, [], { door: 2.6 }); W.wall(12, -2, 12, 9, wallM, [[3, 5.5]], 4, .25, [], { door: 2.6 });
    W.wall(12, 9, 12, 20, wallM, [[12, 14.5]], 4, .15, [[9, 12, 0, 3], [14.5, 20, 0, 3]], { door: 3 }); W.wall(12, 9, 28, 9, wallM, [[18, 20]], 4, .25, [], { door: 2.6 });
    // ---- lobby
    // the team name over the factory doors, on a dark band, with a light line under it
    W.box(14, 1.4, .06, 0, 2.6, -1.84, std({ color: 0x15171b, roughness: .6 }), false);
    const nm = letters(String(T.name || "TEAM").toUpperCase(), (col.r * .3 + col.g * .59 + col.b * .11) > .25 ? hex : "#ffffff", 11, 1.1); nm.position.set(0, 3.3, -1.8); W.scene.add(nm);
    W.box(14, .03, .03, 0, 2.62, -1.8, teamGlow, false);
    // the car on a glossy plinth with a ring of light, lit from above
    W.cyl(3.4, 3.5, .28, 0, 0, 6, std({ color: 0x0d0e10, roughness: .12, metalness: .3 }), 64); W.solid(0, 6, 6.8, 6.8);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.47, .03, 8, 96), teamGlow); ring.rotation.x = Math.PI / 2; ring.position.set(0, .2, 6); W.scene.add(ring);
    try { if (GP.Real && GP.Real.f1Car && o.car) { const car = GP.Real.f1Car(o.car.col, o.car); car.position.set(0, .28, 6); car.traverse(x => { if (x.isMesh) x.castShadow = true; }); W.scene.add(car); W.spin.push(car); } } catch (e) { console.warn("[hq car]", e); }
    W.beams = [[-2.6, 3.9, 3.5, 0, .4, 6], [2.6, 3.9, 8.5, 0, .4, 6], [0, 3.9, 10.5, 0, .4, 6]];
    W.spot("car", 0, 10.2, "The car", 1.8);
    // reception: a white desk with a team light strip, a screen, the receptionist
    { const g = grp(W, 7, 15, 0); g.rb(4.2, 1.05, 1, 0, 0, 0, std({ color: 0xf5f5f3, roughness: .25 }), .06); g.rb(4.4, .05, 1.15, 0, 1.05, -.05, marble, .02); g.bx(4.1, .04, .02, 0, .08, .505, teamGlow); g.solid(4.4, 1.2);
      deskMonitor(g, -.8, 1.1, .15, 0, pics.data(hex), .5); }
    // the trophy cabinet: lit glass shelves
    { const g = grp(W, -7.5, 19.45, Math.PI); carcass(g, 5, 2.7, .7, std({ color: 0x121317, roughness: .35 })); g.pl(4.8, 2.4, 0, 1.4, .36, W.M.glass); g.solid(5, .8, 0, 0, 2.7);
      [.32, 1.07, 1.82].forEach(y => g.bx(4.8, .03, .55, 0, y, 0, new THREE.MeshBasicMaterial({ color: 0xf6f8ff, toneMapped: false }))); }
    const tr = o.teamTrophies || 0; for (let i = 0; i < Math.min(18, tr); i++) { const t = trophy(i % 3 !== 2, false); t.position.set(-9.6 + (i % 6) * .85, .36 + Math.floor(i / 6) * .75, 19.4); W.scene.add(t); }
    W.spot("trophies", -7.5, 18, "Team trophy cabinet", 2);
    // the waiting area: two sofas, a coffee table, a rug
    rug(W, -8, 11.25, 0, 4.4, 3.2, 0x6b6f76, 0x2b2e33); sofa(W, -8, 9.5, 0, 3, cloth, teamM); sofa(W, -8, 13, Math.PI, 3, cloth, teamM); coffee(W, -8, 11.25, 0, 1.4, .7, walnut);
    // a big screen on the wall by the office door
    screen(W, 11.86, 2, .6, -Math.PI / 2, 3.4, 1.9, pics.weekend(hex, T.name));
    frame(W, -11.86, 2, 4.5, Math.PI / 2, 2.2, 1.4, pics.speed(hex)); frame(W, -11.86, 2, 16, Math.PI / 2, 2.2, 1.4, pics.speed("#ffffff"));
    rug(W, 0, 18.9, 0, 4.2, 1.6, 0x26292e);
    // ceiling: long light lines in the lobby
    [-6, 6].forEach(x => W.glow(.18, 18, x, 3.99, 9)); [[0, 1], [0, 16], [-8, 11], [7, 12]].forEach(([x, z]) => W.glow(.6, .6, x, 3.99, z));
    W.lamp(-6, 3.6, 12, 0xfff3e0, 1.1, 18); W.lamp(6, 3.6, 12, 0xfff3e0, 1.1, 18); W.lamp(0, 3.6, 1.5, 0xfff3e0, .8, 14);
    // ---- simulator room: dark, acoustic panels, a curved wall of screens round the rig, the engineers' desk
    { const sx = -20, sz = 11;
      const g = grp(W, sx, sz, Math.PI), alu = std({ color: 0x2b2e33, roughness: .35, metalness: .8 });
      g.rb(2.4, .12, 1.4, 0, 0, 0, alu, .02); [-1, 1].forEach(a => g.rb(.08, .08, 1.4, a * .5, .12, 0, alu, .01));
      g.rb(.62, .14, .7, 0, .25, -.15, teamM, .06); const back = g.rb(.6, .8, .14, 0, .3, -.5, teamM, .07); back.rotation.x = -.35; [-1, 1].forEach(a => g.rb(.12, .3, .6, a * .3, .3, -.15, teamM, .05));
      g.bx(.06, .7, .06, 0, .12, .45, alu); const wh = new THREE.Mesh(new THREE.TorusGeometry(.15, .022, 10, 32), W.M.black); wh.position.set(0, .86, .42); wh.rotation.x = -.3; g.add(wh); g.rb(.16, .1, .04, 0, .81, .45, W.M.black, .01);
      [-1, 0, 1].forEach(a => g.rb(.08, .18, .03, a * .12, .12, .62, W.M.chrome, .01));
      g.solid(2.4, 1.6);
      const sim = pics.sim(); for (let i = -2; i <= 2; i++) { const a = i * .5, R = 2.4, px = sx + Math.sin(a) * R, pz = sz - .6 - Math.cos(a) * R * .8, s = grp(W, px, pz, -a); s.rb(1.3, .78, .06, 0, .76, 0, W.M.screen, .01); const t = sim.clone(); t.needsUpdate = true; t.repeat.set(1 / 5, 1); t.offset.set((i + 2) / 5, 0); s.pl(1.26, .74, 0, 1.15, .031, new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); s.bx(.05, .76, .05, 0, 0, -.05, W.M.black); W.solid(px, pz, 1.3, .3, -a); }
      const d = grp(W, sx, sz + 4.2, Math.PI); d.rb(4.6, .05, .9, 0, .72, 0, walnut, .01); [-1, 1].forEach(a => d.rb(.06, .72, .7, a * 2.2, 0, 0, W.M.black, .01)); d.solid(4.6, .9);
      for (let i = 0; i < 3; i++) { deskMonitor(d, -1.4 + i * 1.4 - .33, .77, .1, Math.PI + .2, pics.data(hex), .55); deskMonitor(d, -1.4 + i * 1.4 + .33, .77, .1, Math.PI - .2, pics.data("#33d17a"), .55); }
      officeChair(W, sx - 1.4, sz + 5.1, Math.PI, clothDk); officeChair(W, sx + 1.4, sz + 5.1, Math.PI, clothDk);
      W.spot("sim", sx, sz + 1.8, "Simulator: practise the next track", 2.2);
      // dark fabric lining on every wall of the room, with slightly lighter acoustic panels on it
      [[-20, -1.86, 16, 0], [-20, 19.86, 16, 0], [-27.86, 9, 22, 1], [-12.14, 3.5, 11, 1], [-12.14, 15.75, 8.5, 1]].forEach(([x, z, L, ax]) => ax ? W.box(.02, 3.98, L, x, 0, z, darkWall, false) : W.box(L, 3.98, .02, x, 0, z, darkWall, false));
      const panM = std({ color: 0x3a3e46, roughness: 1, map: TX.fabric() }); for (let i = 0; i < 6; i++) W.rb(1.2, 1.6, .08, -27.82, 1, 2 + i * 3, panM, false, Math.PI / 2, .03);
      W.box(16, .04, .04, -20, 3.9, -1.8, teamGlow, false); W.box(.04, .04, 22, -27.8, 3.9, 9, teamGlow, false);
      const s2 = sign("SIMULATOR", "#14161a", "#ffffff", 3, .5); s2.position.set(-11.86, 3.3, 10.25); s2.rotation.y = Math.PI / 2; W.scene.add(s2);
      W.lamp(-20, 3.5, 15, 0xdfe8ff, .45, 12); W.glow(.4, .4, -20, 3.99, 15); }
    // ---- meeting room: long walnut table, office chairs, the big screen, pendant lights
    { const mx = 20, mz = 14.5; const t = grp(W, mx, mz); t.rb(5.2, .06, 1.8, 0, .72, 0, walnut, .03); [-1, 1].forEach(a => t.rb(.3, .72, 1, a * 1.8, 0, 0, W.M.black, .02)); t.solid(5.2, 1.8);
      for (let i = 0; i < 4; i++) { officeChair(W, mx - 1.8 + i * 1.2, mz - 1.3, 0, leather); officeChair(W, mx - 1.8 + i * 1.2, mz + 1.3, Math.PI, leather); }
      screen(W, 27.84, 1.8, mz, -Math.PI / 2, 3.4, 1.9, pics.debrief(hex)); W.rb(2.4, .7, .45, 27.5, 0, mz, walnut, true, -Math.PI / 2, .02);
      const shadeM = std({ color: 0x1b1c1f, roughness: .4, metalness: .6 }); [-1.6, 0, 1.6].forEach(k => pendant(W, mx + k, 4, mz, shadeM, 1.6));
      W.spot("meeting", mx - 3, mz, "Meeting room: talk to the team principal", 2.4);
      const s3 = sign("MEETING ROOM", "#14161a", "#ffffff", 3, .5); s3.position.set(11.92, 3.5, 13.25); s3.rotation.y = -Math.PI / 2; W.scene.add(s3);
      W.lamp(mx, 3, mz, 0xffe7c4, .8, 12); plant(W, 26.8, 19, 1.1); plant(W, 13, 9.8, .9); }
    // ---- your office: desk with two screens, a bookcase, a sofa under the window, a rug
    { const ox = 20, oz = 3; rug(W, ox, oz + .6, 0, 4, 3, 0x7c7368, 0x3a342e);
      const d = grp(W, ox, oz, Math.PI); d.rb(2.4, .05, 1.1, 0, .72, 0, walnut, .02); [-1, 1].forEach(a => d.bx(.05, .72, .9, a * 1.1, 0, 0, W.M.black)); d.solid(2.4, 1.1);
      deskMonitor(d, -.35, .77, .25, Math.PI - .12, pics.data(hex), .62); deskMonitor(d, .35, .77, .25, Math.PI + .12, pics.data("#f6d32d"), .62);
      officeChair(W, ox, oz + 1.05, Math.PI, leather);
      shelf(W, ox, -1.68, 0, 4, 2.2, walnut); sofa(W, 27.2, oz + 1, -Math.PI / 2, 2.2, fab(0x8b7d6b), accM); plant(W, 13.2, -1.2, 1);
      frame(W, 12.14, 1.9, 0, Math.PI / 2, 1.8, 1.2, pics.art(3, hex, "#1d3557"));
      W.spot("office", ox, oz + 1.8, o.mode === "team" ? "Your office: the driver market" : "Your office: emails and contracts", 2.2);
      const s4 = sign("OFFICE", "#14161a", "#ffffff", 2, .45); s4.position.set(11.86, 3.3, 4.25); s4.rotation.y = -Math.PI / 2; W.scene.add(s4);
      W.lamp(ox, 3.4, oz, 0xfff0dc, .7, 12); W.glow(1.2, .3, ox, 3.99, oz); }
    // ---- the factory: carbon tubs on stands, tyre racks, tool chests, benches, the wind-tunnel model, hanging lamps
    { const carbon = std({ map: rep(TX.carbon(), 3, 2), roughness: .3, metalness: .2 }), stand = std({ color: col.clone().lerp(new THREE.Color(0x555555), .5), roughness: .4, metalness: .5 });
      const realCar = x => { try { if (!(GP.Real && GP.Real.f1Car && o.car)) return false; const c = GP.Real.f1Car(o.car.col, o.car); c.position.set(x, .32, -14.55); c.rotation.y = Math.PI; c.traverse(m => { if (m.isMesh) m.castShadow = true; }); W.scene.add(c); [-1.6, 1.6].forEach(a => W.rb(.5, .32, .7, x, 0, -14.55 + a, stand, false, 0, .03)); W.solid(x, -14.55, 2.1, 5.4); return true; } catch (e) { return false; } };
      [-14, 0, 14].forEach(x => { if ((!mobile || x === 0) && realCar(x)) return; const g = grp(W, x, -14.4, Math.PI / 2); [-1.4, 1.4].forEach(a => g.rb(.5, .55, 1.1, a, 0, 0, stand, .03)); g.rb(3.4, .5, .85, 0, .55, 0, carbon, .2); g.rb(1.2, .42, .7, -1.1, .9, 0, carbon, .18); const nose = new THREE.Mesh(new THREE.ConeGeometry(.3, 1.6, 4), carbon); nose.rotation.z = Math.PI / 2; nose.position.set(2.2, .8, 0); nose.scale.set(1, 1, .6); nose.castShadow = true; g.add(nose); g.rb(.9, .55, .06, -.3, 1.05, .0, carbon, .02); g.solid(4.4, 1.2); });
      for (let i = 0; i < 6; i++) toolChest(W, -22 + i * 9, -19.35, 0, i % 2 ? hex : "#c8102e");
      W.box(55.5, .5, .02, 0, 1.2, -19.86, teamM, false); W.box(.02, .5, 17.5, -27.86, 1.2, -11, teamM, false); W.box(.02, .5, 17.5, 27.86, 1.2, -11, teamM, false);
      { const bn = sign(String(T.name || "TEAM").toUpperCase(), "#14161a", hex, 14, 1.6); bn.position.set(0, 2.9, -19.85); W.scene.add(bn); }
      [-16, -12, -8].forEach((z, k) => { const g = grp(W, -27.4, z); [-1, 1].forEach(a => [-1, 1].forEach(b => g.bx(.05, 2.4, .05, a * .4, 0, b * 1.37, W.M.steel))); [0, .8, 1.6].forEach(y => g.bx(.9, .04, 2.8, 0, y + .1, 0, W.M.steel)); g.solid(.9, 2.8, 0, 0, 2.4); for (let s = 0; s < 3; s++) for (let n = 0; n < 2; n++) tyre(W, -27.4, .14 + s * .8, z - .7 + n * 1.4, ["#e10600", "#f2c200", "#f4f4f4"][k]); });
      [[-6, -16.6], [6, -16.6]].forEach(([x, z]) => { const g = grp(W, x, z); g.rb(3, .06, .9, 0, .88, 0, std({ color: 0x4a4e55, roughness: .6, metalness: .5 }), .01); [-1, 1].forEach(a => g.bx(.06, .88, .8, a * 1.4, 0, 0, W.M.steel)); g.bx(2.8, .5, .02, 0, 1.0, -.44, std({ color: 0x2c3036, roughness: .7 })); g.solid(3, .9); });
      { const g = grp(W, 21, -14); g.rb(6, 2.6, 4, 0, 0, 0, std({ color: 0x2b2f36, roughness: .5, metalness: .3 }), .1); g.rb(5.4, 1.6, .05, 0, .5, 2.0, W.M.glass, .01); g.solid(6, 4, 0, 0, 2.6); const s5 = sign("WIND TUNNEL", hex, "#fff", 4, .6); s5.position.set(0, 2.25, 2.03); g.add(s5); }
      W.spot("factory", 0, -8.5, o.mode === "team" ? "Factory: upgrades and the car" : "Factory: talk to the engineers", 2.6);
      const s6 = sign("FACTORY", "#14161a", "#ffffff", 3, .5); s6.position.set(0, 3.3, -2.16); s6.rotation.y = Math.PI; W.scene.add(s6);
      const hb = std({ color: 0x2a2d32, roughness: .4, metalness: .7 }); [[-14, -11], [0, -11], [14, -11], [-14, -17], [0, -17], [14, -17]].forEach(([x, z]) => pendant(W, x, 4, z, hb, .7));
      W.lamp(-8, 3.4, -12, 0xf4f7ff, 1, 18); W.lamp(8, 3.4, -12, 0xf4f7ff, 1, 18); }
    // the way out
    W.spot("exit", 0, 18.6, "Leave the HQ", 1.6);
    W.spot("home", 3.4, 18.6, "Go home", 1.4);
    // people: the receptionist, the team principal, engineers
    const npc = (x, z, ry, shirt, pants, walk) => { const p = person(shirt, pants === "#22252a" ? "#2c3440" : pants, U.pick(["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"]), U.pick(["#2b1d14", "#14110f", "#6b4e2e", "#b9975b", "#3a3a3a"])); p.root.position.set(x, 0, z); p.root.rotation.y = ry; W.scene.add(p.root); W.npcs.push({ m: p, walk }); if (!walk) W.rects.push([x - .3, x + .3, z - .3, z + .3]); };
    npc(7, 16.1, Math.PI, T.col, "#1c1f24"); npc(23.2, 14.5, -Math.PI / 2, "#1c1f24", "#1c1f24"); npc(-19.5, 16.1, Math.PI, T.col, "#22252a");
    npc(-10.2, 13.6, Math.PI / 2, T.col, "#22252a"); W.spot("engineer", -9, 13.5, "Your race engineer: briefing for the next race", 1.8);
    [[-26.5, 18.5, 1.1], [26.8, -1.2, 1], [-13, 18.6, 1.2], [11, 18.6, 1.2], [-11, -1.2, 1], [11, 9.8, .9]].forEach(([x, z, s]) => plant(W, x, z, s));
    npc(-14, -9, 0, T.col, "#22252a", { a: [-20, -8.6], b: [18, -8.6] }); npc(14, -11.5, Math.PI, T.col, "#22252a", { a: [16, -11.5], b: [-16, -11.5] });
    // outside: the car park in front of the glass, cars in their bays, flag poles, a hedge, trees, a road
    { const asph = std({ color: 0x55585e, roughness: .9, map: rep(TX.speck("asph", 33, .3), 12, 5) }); W.floor(70, 26, 0, 35, asph, -.02); W.floor(70, 4, 0, 21.8, std({ color: 0xb9b6b0, roughness: .8, map: rep(TX.speck("pave", 44, .15), 30, 2) }), -.01);
      const wl = std({ color: 0xf2f2f2, roughness: .7 }); for (let i = -12; i <= 12; i++) { W.floor(.1, 5, i * 2.6, 28.5, wl, -.015); W.floor(.1, 5, i * 2.6, 39.5, wl, -.015); }
      const pal = ["#e8e8e8", "#1b1c1f", "#6f7783", hex, "#9aa3ad", "#24324a", "#b3121b", "#2f4f3a"]; const r = rng(17); for (let i = -11; i < 12; i++) { if (r() < .45) continue; roadCar(W, i * 2.6 + 1.3, 28.3, r() < .5 ? 0 : Math.PI, pal[r() * pal.length | 0]); if (r() < .5) roadCar(W, i * 2.6 + 1.3, 39.7, Math.PI, pal[r() * pal.length | 0]); }
      [-8, -5, 5, 8].forEach((x, i) => { W.cyl(.05, .06, 9, x, 0, 23.2, W.M.chrome, 10); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1, 8, 1), std({ color: i % 2 ? col : acc, roughness: .8, side: THREE.DoubleSide })); f.position.set(x + .9, 8.3, 23.2); W.scene.add(f); W.flags = (W.flags || []).concat([f]); });
      hedge(W, -15, 21.2, 25, .8, .9); hedge(W, 15, 21.2, 25, .8, .9);
      for (let i = 0; i < 14; i++) tree(W, -36 + i * 5.6, 46 + (i % 2) * 2, 1.1 + (i % 3) * .15, i); [[34, 6], [36, -6], [33, -16], [-34, 4], [-35, -12], [38, 16], [-38, 18]].forEach(([x, z], i) => tree(W, x, z, 1.3, 40 + i));
      W.floor(400, 8, 0, 52, std({ color: 0x45484e, roughness: .9, map: rep(TX.speck("asph", 33, .3), 50, 1) }), -.025); }
    return { spawn: [0, 17.4, Math.PI], sun: { elev: 30, azim: 25 } };
  }

  // ---------- your house ----------
  function buildHome(W, o) {
    W0M = W.M;
    const T = o.team, col = new THREE.Color(T.col), hex = "#" + col.getHexString(), H = new Set(o.house || []);
    const plaster = TX.plaster(), wallM = std({ color: 0xf3eee6, roughness: .9, map: plaster }), oak = std({ map: rep(TX.wood(2), 1), roughness: .5 }), walnut = std({ map: TX.wood(1), roughness: .45 }), marble = std({ map: TX.marble(), roughness: .12 });
    const sofaM = fab(0xb9b2a6), dark = std({ color: 0x2a2d33, roughness: .7 }), white = std({ color: 0xf7f6f3, roughness: .35 }), black = W.M.black;
    outside(W, o);
    // floors: oak through the house, carpet in the bedroom, concrete in the garage
    W.floor(21, 18, -4.5, 0, std({ map: rep(TX.wood(0), 6, 5), roughness: .38, roughnessMap: rep(TX.smudge(), 3) }));
    W.floor(9, 8, -10.5, 5, std({ color: 0xcfc6b8, roughness: 1, map: rep(TX.carpet(), 9, 8) }), .003);
    W.floor(9, 18, 10.5, 0, std({ color: 0x9a9da2, roughness: .55, map: rep(TX.speck("conc", 14, .2), 3, 6), roughnessMap: rep(TX.smudge(), 2) }));
    W.ceil(30, 18, 0, 0, std({ color: 0xfbfaf8, roughness: .95, map: plaster }), 3.2);
    // walls: glass doors onto the garden at the back, windows at the front, the garage door
    W.wall(-15, 9, 15, 9, wallM, [[-1.2, 1.2]], 3.2, .25, [[-14, -7, .9, 2.5], [-4.15, -2.35, 1.15, 2.4], [2, 5.4, .9, 2.5]], { door: 2.3 });
    W.wall(-15, -9, 6, -9, wallM, [], 3.2, .2, [[-15, 6, 0, 2.7]]);
    W.wall(6, -9, 15, -9, wallM, [[7, 14]], 3.2, .25, [], { door: 2.6 }); { const gd = std({ color: 0xe9e9e6, roughness: .5, metalness: .2 }); W.box(7, 2.6, .08, 10.5, 0, -9, gd); for (let i = 1; i < 6; i++) W.box(7, .02, .1, 10.5, i * .52, -9, std({ color: 0xbdbdb9, roughness: .6 }), false); }
    W.wall(-15, -9, -15, 9, wallM, [], 3.2, .25, [[2.5, 7.5, .9, 2.5]]); W.wall(-6, 1, -6, 9, wallM, [], 3.2, .2); W.wall(15, -9, 15, 9, wallM, [], 3.2);
    W.wall(6, -9, 6, 9, wallM, [[-1, 1.2]], 3.2, .25, [], { door: 2.3 }); W.wall(-15, 1, -6, 1, wallM, [[-9, -7]], 3.2, .2, [], { door: 2.3 });
    // living room: a media wall in walnut with the TV, a sofa facing it, a rug, a coffee table, a floor lamp
    { const mw = grp(W, -1, -8.55); mw.rb(5.2, 3.2, .3, 0, 0, 0, walnut, .01); for (let i = 0; i < 26; i++) mw.bx(.12, 3.2, .04, -2.5 + i * .2, 0, .17, walnut); mw.bx(5.2, .02, .02, 0, .45, .2, new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false })); mw.solid(5.2, .4, 0, 0, 3.2);
      W.rb(3.4, .42, .45, -1, 0, -8.1, dark, true, 0, .03);
      const big = H.has("tv"); screen(W, -1, big ? 1.75 : 1.55, -8.17, 0, big ? 4.2 : 2.8, big ? 2.36 : 1.58, pics.replay()); }
    rug(W, -1, -3.6, 0, 5, 3.6, 0xd8d1c4, 0xa69c8c); sofa(W, -1, -1.2, Math.PI, 3.6, sofaM, fab(hex)); coffee(W, -1, -4.3, 0, 1.4, .75, marble);
    { const g = grp(W, 2.4, -1.4); g.cy(.16, .18, .03, 0, 0, 0, black, 20); g.cy(.012, .012, 1.55, 0, .03, 0, black, 8); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.18, .24, .3, 24, 1, true), std({ color: 0xf1e6d0, roughness: .9, emissive: 0xffd9a0, emissiveIntensity: .6, side: THREE.DoubleSide })); sh.position.y = 1.62; g.add(sh); W.solid(2.4, -1.4, .4, .4); W.lamp(2.4, 1.9, -1.4, 0xffd2a0, .35, 7); }
    W.spot("tv", -1, -2.4, "TV: the season so far", 1.8);
    // trophy shelf: your wins in gold, podiums in silver, titles big (lit)
    { const g = grp(W, -9, -8.55); carcass(g, 4.6, 2.4, .5, walnut); g.bx(4.48, 2.28, .02, 0, .06, -.21, std({ color: 0x101114, roughness: .6 })); g.solid(4.6, .55, 0, 0, 2.4);
      [.25, .95, 1.65].forEach(y => { g.bx(4.4, .04, .45, 0, y, .05, oak); g.bx(4.3, .01, .02, 0, y + .66, .2, new THREE.MeshBasicMaterial({ color: 0xffe8c0, toneMapped: false })); }); }
    const tc = o.trophies || {}; let k = 0;
    for (let i = 0; i < Math.min(3, tc.titles || 0); i++, k++) { const t = trophy(true, true); t.position.set(-10.6 + k * 1.1, 1.69, -8.4); W.scene.add(t); }
    for (let i = 0; i < Math.min(10, tc.wins || 0); i++, k++) { const t = trophy(true, false); t.position.set(-10.9 + (k % 9) * .5, k < 9 ? .29 : .99, -8.4); W.scene.add(t); }
    for (let i = 0; i < Math.min(9, (tc.pods || 0) - (tc.wins || 0)); i++, k++) { const t = trophy(false, false); t.position.set(-10.9 + (k % 9) * .5, k < 9 ? .29 : k < 18 ? .99 : 1.69, -8.4); W.scene.add(t); }
    W.spot("shelf", -9, -6.6, "Your trophy shelf", 1.8);
    // your helmet on a stand
    { W.rb(.45, 1.1, .45, -4.5, 0, -8.2, dark, true, 0, .02); const hm = new THREE.Mesh(new THREE.SphereGeometry(.18, 28, 20), new THREE.MeshPhysicalMaterial({ color: o.me.helmet || T.col, roughness: .15, clearcoat: 1, clearcoatRoughness: .05 })); hm.scale.set(1, 1.05, 1.15); hm.position.set(-4.5, 1.3, -8.2); hm.castShadow = true; W.scene.add(hm);
      const vis = new THREE.Mesh(new THREE.SphereGeometry(.183, 24, 12, -.9, 1.8, 1.25, .45), std({ color: 0x0b0d10, roughness: .05, metalness: .8 })); vis.scale.set(1, 1.05, 1.15); vis.position.copy(hm.position); W.scene.add(vis); }
    // bookcase on the bedroom wall, an armchair to read in
    shelf(W, -12.3, .7, Math.PI, 4.6, 2.6, walnut); sofa(W, -7.6, -5.4, Math.PI / 2, 1.1, fab(0x6b4f3a));
    // bedroom: the bed, a wardrobe, a rug
    bed(W, -11.5, 5.5, Math.PI, oak, fab(0x6f7e8c), fab(hex)); rug(W, -11.5, 3.9, 0, 3, 1.6, 0x8c8478);
    { const g = grp(W, -13, 1.42, 0); g.rb(2.6, 2.4, .62, 0, 0, 0, white, .02); g.bx(.005, 2.3, .005, 0, .05, .312, black); [-1, 1].forEach(a => g.rb(.02, .4, .03, a * .06, 1.1, .32, W.M.chrome, .008)); g.solid(2.6, .62, 0, 0, 2.4); }
    W.spot("bed", -11.5, 3.6, "Bed: rest up before the next race", 1.8); W.lamp(-11.5, 2.8, 5, 0xffd9b0, .5, 9);
    // kitchen: units along the front wall under the window, marble tops, upper cupboards, a fridge, an island with stools, pendant lights
    { const kx0 = -4.95, kx1 = -1.6, kz = 8.55, unitM = std({ color: 0x2f3338, roughness: .45 }), n = Math.round((kx1 - kx0) / .6);
      for (let i = 0; i < n; i++) { const x = kx0 + (i + .5) * (kx1 - kx0) / n; W.rb((kx1 - kx0) / n - .01, .86, .6, x, .06, kz, unitM, false, 0, .01); W.rb(.3, .015, .02, x, .78, kz - .31, W.M.chrome, false, 0, .006); }
      W.box(kx1 - kx0, .06, .6, (kx0 + kx1) / 2, 0, kz, black, false); W.rb(kx1 - kx0 + .04, .04, .66, (kx0 + kx1) / 2, .92, kz - .02, marble, false, 0, .01); W.solid((kx0 + kx1) / 2, kz, kx1 - kx0, .7);
      W.rb(.5, .02, .4, -4.3, .955, kz, W.M.steel, false, 0, .01); { const tap = grp(W, -4.3, kz + .2); tap.cy(.015, .015, .3, 0, .96, 0, W.M.chrome, 8); tap.rb(.03, .03, .18, 0, 1.24, -.08, W.M.chrome, .01); }
      W.rb(.6, .01, .5, -3.25, .955, kz, black, false, 0, .005);
      [kx0 + .35, kx1 - .35].forEach(x => W.rb(.7, .7, .35, x, 2.4, 8.7, unitM, false, 0, .01));
      W.rb(.85, 2.2, .7, -5.4, 0, 8.5, W.M.steel, true, 0, .02);
      { const g = grp(W, -3.7, 5.4); g.rb(2.8, .9, 1.1, 0, 0, 0, unitM, .02); g.rb(2.9, .05, 1.2, 0, .9, 0, marble, .015); g.solid(2.9, 1.2); for (let i = -1; i <= 1; i++) { const s = grp(W, -3.7 + i * .85, 4.45); s.cy(.18, .18, .05, 0, .7, 0, walnut, 20); s.cy(.015, .015, .7, 0, 0, 0, W.M.chrome, 8); s.cy(.18, .2, .02, 0, 0, 0, W.M.chrome, 20); } }
      const shadeM = std({ color: 0xc9a56b, roughness: .3, metalness: .9 }); [-1, 0, 1].forEach(i => pendant(W, -3.7 + i * .9, 3.2, 5.4, shadeM, 1.05)); W.lamp(-3.7, 2.4, 5.4, 0xffd9b0, .6, 9); }
    // the laptop on the counter: spend your earnings on the house
    { const lp = grp(W, -2.2, 8.35); lp.rb(.34, .015, .24, 0, .94, 0, W.M.steel, .006); const sc = lp.rb(.34, .22, .01, 0, .955, -.12, W.M.steel, .004); sc.rotation.x = -.25; lp.pl(.31, .19, 0, 1.065, -.09, new THREE.MeshBasicMaterial({ color: 0xdbeafe, toneMapped: false }), -.25 + Math.PI, Math.PI); W.spot("upgrades", -2.2, 6.9, "Laptop: upgrade your house", 1.5); }
    // dining table by the garage door
    { table(W, 3.2, 4.2, 0, 2, 1, oak, black); [[-.5, -.7, 0], [.5, -.7, 0], [-.5, .7, Math.PI], [.5, .7, Math.PI]].forEach(([a, b, r]) => dinChair(W, 3.2 + a, 4.2 + b, r, walnut, fab(0xd9d2c5))); pendant(W, 3.2, 3.2, 4.2, std({ color: 0x15161a, roughness: .4, metalness: .6 }), 1.2); }
    // front door
    { const dr = std({ color: 0x1c1e22, roughness: .4 }); W.rb(.06, 2.3, 2.4, 0, 0, 9.08, dr, false, Math.PI / 2, .01); W.solid(0, 9.08, 2.4, .12); W.rb(.03, .03, .3, .9, 1.05, 8.98, W.M.chrome, false, Math.PI / 2, .01); rug(W, 0, 8.1, 0, 1.6, .9, 0x3a3631); }
    W.spot("door", 0, 8.2, "Front door: go to the HQ", 1.4);
    // the garage: your road car, a tool wall, shelves
    { roadCar(W, 10.5, -2, Math.PI, H.has("supercar") ? "#e10600" : T.col, H.has("supercar"));
      W.spot("drive", 8.6, -2, "Drive to the HQ", 1.6); toolChest(W, 14.4, 3, -Math.PI / 2, hex); shelf(W, 14.6, 6.5, -Math.PI / 2, 3, 2.2, W.M.steel, { books: false, d: .5 });
      for (let i = 0; i < 4; i++) tyre(W, 14.55, .05 + i * .02 + (i > 1 ? .9 : 0), 5.7 + (i % 2) * .8, "#f4f4f4");
      W.glow(.2, 4, 10.5, 3.19, -2, 0xffffff, 1.2); W.lamp(10.5, 2.9, -1, 0xf2f6ff, .7, 12); }
    // upgrades you've bought
    if (H.has("sim")) { const g = grp(W, 3.6, -6.6, Math.PI), alu = std({ color: 0x2b2e33, roughness: .35, metalness: .8 }); g.rb(1.6, .1, 1.1, 0, 0, 0, alu, .02); g.rb(.56, .5, .7, 0, .1, -.1, fab(hex), .08); const b = g.rb(.54, .7, .12, 0, .3, -.45, fab(hex), .06); b.rotation.x = -.35; g.bx(.05, .65, .05, 0, .1, .4, alu); const wh = new THREE.Mesh(new THREE.TorusGeometry(.14, .02, 10, 28), black); wh.position.set(0, .8, .38); wh.rotation.x = -.3; g.add(wh); g.solid(1.6, 1.1);
      screen(W, 3.6, 1.25, -7.75, 0, 1.6, .9, pics.sim()); W.spot("sim", 3.6, -5.2, "Home sim rig: practise the next track", 1.5); }
    if (H.has("gym")) { const g = grp(W, -11.5, -3); g.rb(1.4, .3, .4, 0, .15, 0, fab(0x1c1d20), .05); [-1, 1].forEach(a => g.bx(.05, .15, .3, a * .5, 0, 0, W.M.steel)); [-1, 1].forEach(a => { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .06, 24), black); pl.rotation.z = Math.PI / 2; pl.position.set(a * .8, .95, -.5); g.add(pl); [-1, 1].forEach(b => g.bx(.04, .9, .04, a * .65, 0, -.5 + b * .05, W.M.steel)); }); const bar = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.9, 8), W.M.chrome); bar.rotation.z = Math.PI / 2; bar.position.set(0, .95, -.5); g.add(bar); g.solid(1.9, 1.2, 0, -.2); rug(W, -11.5, -3.2, 0, 2.6, 2, 0x1d1f23);
      W.spot("gym", -11.5, -1.6, "Home gym: train", 1.4); }
    if (H.has("art")) { (o.wins || []).slice(0, 4).forEach((w, i) => frame(W, -14.86, 1.7, -6 + i * 1.5, Math.PI / 2, 1.1, .75, canvasTex(256, 176, (c, W2, H2) => { c.fillStyle = "#111"; c.fillRect(0, 0, W2, H2); c.fillStyle = "#d4af37"; c.fillRect(8, 8, W2 - 16, H2 - 16); c.fillStyle = "#111"; c.fillRect(16, 16, W2 - 32, H2 - 32); c.fillStyle = "#fff"; c.font = "bold 22px Arial"; c.textAlign = "center"; c.fillText("WINNER", W2 / 2, 70); c.font = "16px Arial"; c.fillText(String(w).slice(0, 22), W2 / 2, 105); }))); }
    else frame(W, 5.86, 1.7, -5, -Math.PI / 2, 1.6, 1.1, pics.art(7, hex, "#d4a373"));
    [[-14.3, -8.3, 1.1], [5.3, -8.3, 1.2], [5.3, 8.3, .9], [-14.4, 8.4, .9]].forEach(([x, z, s]) => plant(W, x, z, s));
    // ceiling downlights
    [[-4, -4], [2, -4], [-4, 2], [2, 2], [-9, -4], [-11, 5]].forEach(([x, z]) => W.glow(.18, .18, x, 3.19, z, 0xfff1d8, 1.4));
    W.lamp(-1, 2.9, -4, 0xfff0dc, .8, 12); W.lamp(-9, 2.9, -4.5, 0xfff0dc, .5, 10);
    // the garden: a deck, the lawn, a hedge, trees; the pool if you've bought it; the street and houses out the front
    { W.floor(21, 3.4, -4.5, -10.7, std({ map: rep(TX.deck(), 8, 1.3), roughness: .7 }), -.005);
      if (H.has("pool")) { const pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.4), new THREE.MeshPhysicalMaterial({ color: 0x1e9fd0, roughness: .03, metalness: 0, clearcoat: 1, envMapIntensity: 1.4 })); pool.rotation.x = -Math.PI / 2; pool.position.set(-4, -.06, -15); W.scene.add(pool); W.rb(10.8, .12, 5.2, -4, -.08, -15, std({ color: 0xe8e2d6, roughness: .8 }), false, 0, .03); pool.position.y = .045; }
      hedge(W, -4.5, -24, 34, 1, 1.6); [[-14, -20], [4, -21], [-8, -22.5], [12, -20], [-18, -14]].forEach(([x, z], i) => tree(W, x, z, 1.2, i + 3));
      W.floor(9, 12, 10.5, -15, std({ color: 0x9d9fa3, roughness: .8, map: rep(TX.speck("conc", 14, .2), 3, 4) }), -.012);
      W.floor(2, 6, 0, 12, std({ color: 0xbdb8ae, roughness: .8, map: rep(TX.speck("pave", 44, .15), 1, 3) }), -.012);
      W.floor(400, 8, 0, 20, std({ color: 0x45484e, roughness: .9, map: rep(TX.speck("asph", 33, .3), 50, 1) }), -.02);
      hedge(W, -9, 15.3, 16, .6, .9); hedge(W, 9, 15.3, 14, .6, .9);
      [["#e6ddcc", -24], ["#cfd6dc", -8], ["#e9e4dc", 8], ["#d9cbb8", 24]].forEach(([c, x], i) => farHouse(W, x, 31, Math.PI, c, i + 5));
      [[-20, 13], [20, 13], [-3, 26], [14, 26]].forEach(([x, z], i) => tree(W, x, z, 1.1, i + 20)); }
    return { spawn: [-1, 2, Math.PI], sun: { elev: 28, azim: 200 } };
  }

  // ---------- open / run / close ----------
  HQ.open = (o) => {
    if (!window.THREE || !GP.Real) { GP.toast("The HQ needs 3D graphics"); return; }
    HQ.close(true);
    const md = GP.modal(`<div class="hq-wrap" id="hqw"><canvas id="hqC"></canvas>
      <div class="hq-top"><b>${esc(o.place === "home" ? "Home" : (o.team.name || "Team") + " HQ")}</b><span>${(() => { try { return matchMedia("(pointer: coarse)").matches; } catch (e) { return false; } })() ? "Thumb stick to walk · drag to look · tap the prompt to use" : "WASD walk · Shift jog · drag to look · E use · Esc leave"}</span></div>
      <div class="hq-prompt" id="hqP" hidden></div><div class="hq-dlg" id="hqD" hidden></div>
      <div class="hq-btns"><button class="hq-x" data-a="hq:look">👕 Your look</button><button class="hq-x" data-a="hq:leave">✕ Leave</button></div></div>`, "game");
    md.dataset.lock = "1";
    const cv = document.getElementById("hqC"), R = GP.Real;
    // the game's own renderer: tone mapping, bloom on the lights, a soft grade, ambient occlusion where the graphics allow
    let rr = null; try { rr = R.renderer ? R.renderer(cv, { exposure: .92, bloom: .2, threshold: .92, vignette: .2, sat: 1.04, con: 1.03, ao: true }) : null; } catch (e) { rr = null; }
    let renderer = rr && rr.renderer;
    if (!renderer) { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; renderer.shadowMap.enabled = GP.settings().shadows !== false; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
    const scene = new THREE.Scene();
    const W = world(scene), lay = o.place === "home" ? buildHome(W, o) : buildHQ(W, o);
    // the sky outside the windows, and the sun coming in through them
    let sunDir = new THREE.Vector3(.3, .5, .8).normalize();
    try { const sk = R.sky(scene, renderer, { elev: lay.sun.elev, azim: lay.sun.azim, radius: 220 }); sunDir = sk.sun.clone().normalize(); } catch (e) { scene.background = new THREE.Color(0xbfd8ee); }
    // reflections: a bright room with light panels and a big window on the sunny side (not the open sky, which would look wrong indoors)
    { const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.BoxGeometry(40, 10, 40), new THREE.MeshBasicMaterial({ color: 0x7b828b, side: THREE.BackSide })));
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x4f4b47 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -4.9; es.add(fl);
      [[0, 4.9, 0, 14, 3], [-12, 4.9, 8, 6, 2], [12, 4.9, -8, 6, 2]].forEach(([x, y, z, w, d]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.55) })); p.position.set(x, y, z); p.rotation.x = Math.PI / 2; es.add(p); });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(34, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.3, 1.6), side: THREE.DoubleSide })); win.position.set(sunDir.x * 19.5, 0, sunDir.z * 19.5); win.lookAt(0, 0, 0); es.add(win);
      scene.environment = pm.fromScene(es, .03).texture; pm.dispose(); }
    scene.add(new THREE.HemisphereLight(0xe6edf5, 0x8a8178, .55));
    const sun = new THREE.DirectionalLight(0xfff1df, 2.6); sun.position.copy(sunDir).multiplyScalar(60); sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 140; sun.shadow.bias = -.0003; sun.shadow.normalBias = .02; scene.add(sun); scene.add(sun.target);
    // the room lights (fewer on phones), and spotlights on the show car
    W.lights.slice(0, mobile ? 4 : 12).forEach(([x, y, z, c, k, d]) => { const l = new THREE.PointLight(c, 10 * k, d, 1.6); l.position.set(x, y, z); scene.add(l); });
    (W.beams || []).forEach(([x, y, z, tx, ty, tz]) => { const l = new THREE.SpotLight(0xffffff, 70, 16, .42, .55, 1.4); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); scene.add(l); scene.add(l.target); });
    (W.flags || []).forEach(f => { f.userData.p0 = Float32Array.from(f.geometry.attributes.position.array); });
    // you
    const LK = Object.assign({ skin: "#e0ac69", hair: "#2b1d14", jeans: "#27364f", eyes: "#3b2a1e" }, GP.settings().look || {});
    const me = person(o.me.shirt || o.team.col, LK.jeans, LK.skin, LK.hair, { badge: o.team.acc, eyes: LK.eyes }); scene.add(me.root);
    const camera = new THREE.PerspectiveCamera(58, 1, .1, 600);
    S = { o, renderer, rr, scene, camera, W, me, x: lay.spawn[0], z: lay.spawn[1], yaw: lay.spawn[2], camYaw: lay.spawn[2], camPitch: .32, v: 0, last: performance.now(), raf: 0, near: null, dlg: false };
    const resize = () => { const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight; if (!rr) renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    S.resize = resize; addEventListener("resize", resize); resize();
    // look round: drag with the mouse (or a finger)
    let drag = null;
    cv.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    // touch screens: a thumb stick bottom-left to walk (push it all the way to jog); drag anywhere else to look round
    try { if (matchMedia("(pointer: coarse)").matches) { const j = document.createElement("div"); j.className = "hq-joy"; j.innerHTML = "<i></i>"; document.getElementById("hqw").appendChild(j); const knob = j.firstChild; let id = null, c0 = null;
      j.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; j.setPointerCapture(id); const r = j.getBoundingClientRect(); c0 = [r.left + r.width / 2, r.top + r.height / 2]; });
      j.addEventListener("pointermove", e => { if (e.pointerId !== id || !S) return; let dx = (e.clientX - c0[0]) / 50, dy = (e.clientY - c0[1]) / 50; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } S.joy = { x: dx, y: dy, m: Math.min(1, m) }; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; });
      const up = e => { if (e.pointerId !== id) return; id = null; if (S) S.joy = null; knob.style.transform = ""; }; j.addEventListener("pointerup", up); j.addEventListener("pointercancel", up); } } catch (e) { }
    cv.addEventListener("pointermove", e => { if (!drag || !S) return; S.camYaw -= (e.clientX - drag.x) * .006; S.camPitch = U.clamp(S.camPitch + (e.clientY - drag.y) * .004, .05, .9); drag = { x: e.clientX, y: e.clientY }; });
    cv.addEventListener("pointerup", () => { drag = null; });
    S.kd = e => { if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return; if (e.code === "Escape") { e.preventDefault(); if (S.dlg) HQ.dialog(null); else HQ.close(); return; } if (e.code === "KeyE" || e.code === "Enter") { if (S.near && !S.dlg) { e.preventDefault(); act(S.near.id); } return; } const k = KEYMAP[e.code]; if (k) { keys[k] = true; if (!S.dlg) e.preventDefault(); } };
    S.ku = e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; };
    addEventListener("keydown", S.kd); addEventListener("keyup", S.ku);
    const loop = now => { if (!S) return; const dt = Math.min(.05, (now - S.last) / 1000); S.last = now; step(dt, now); if (rr) rr.render(scene, camera, cv.clientWidth || innerWidth, cv.clientHeight || innerHeight); else renderer.render(scene, camera); S.raf = requestAnimationFrame(loop); };
    S.raf = requestAnimationFrame(loop);
  };
  function act(id) { const o = S && S.o; if (!o) return; if (o.onAct) o.onAct(id); }
  HQ.act = act;
  function collide(x, z) {
    const r = .32;
    for (const [x0, x1, z0, z1] of S.W.rects) {
      const cx = U.clamp(x, x0, x1), cz = U.clamp(z, z0, z1), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d < r) { if (d > 1e-4) { x = cx + dx / d * r; z = cz + dz / d * r; } else { const p = [x - x0, x1 - x, z - z0, z1 - z], m = Math.min(...p); if (m === p[0]) x = x0 - r; else if (m === p[1]) x = x1 + r; else if (m === p[2]) z = z0 - r; else z = z1 + r; } }
    }
    return [x, z];
  }
  function step(dt, now) {
    const s = S, free = !s.dlg;
    // walk: relative to where the camera looks; the arrow keys left/right also turn the camera when nothing else is held
    const J = free && s.joy && s.joy.m > .15 ? s.joy : null;
    const fw = J ? -J.y : free ? (keys.f ? 1 : 0) - (keys.b ? 1 : 0) : 0, sd = J ? J.x : free ? (keys.r ? 1 : 0) - (keys.l ? 1 : 0) : 0;
    let mx = 0, mz = 0;
    if (fw || sd) { const fx = Math.sin(s.camYaw), fz = Math.cos(s.camYaw), rx = -fz, rz = fx; mx = fx * fw + rx * sd; mz = fz * fw + rz * sd; const L = Math.hypot(mx, mz); mx /= L; mz /= L; }
    const want = (fw || sd) ? (keys.run || (J && J.m > .92) ? 4.6 : J ? 2.1 * Math.max(.4, J.m) : 2.1) : 0; s.v += (want - s.v) * Math.min(1, dt * 8);
    if (fw || sd) { const ty = Math.atan2(mx, mz); let d = ty - s.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; s.yaw += d * Math.min(1, dt * 10); s.mdx = mx; s.mdz = mz; }
    if (s.v > .02) { const [nx, nz] = collide(s.x + (s.mdx || 0) * s.v * dt, s.z + (s.mdz || 0) * s.v * dt); s.x = nx; s.z = nz; }
    // the camera drifts round behind you as you walk forward
    if (fw > 0 && !sd) { let d = s.yaw - s.camYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; s.camYaw += d * Math.min(1, dt * 1.2); }
    s.me.root.position.set(s.x, 0, s.z); s.me.root.rotation.y = s.yaw;
    s.me.pose(s.v / 2.1 > 1.3 ? 1 + (s.v - 2.1) / 2.5 : s.v / 2.1, dt);
    // camera: behind and above, pulled in if a wall's in the way
    const dist = 3.1, cy = 1.15 + Math.sin(s.camPitch) * dist * 1.05, back = Math.cos(s.camPitch) * dist, sh = .42; // (over the right shoulder)
    let px = s.x - Math.sin(s.camYaw) * back - Math.cos(s.camYaw) * sh, pz = s.z - Math.cos(s.camYaw) * back + Math.sin(s.camYaw) * sh;
    for (let k = 1; k <= 8; k++) { const t = k / 8, qx = s.x + (px - s.x) * t, qz = s.z + (pz - s.z) * t; if (s.W.rects.some(([x0, x1, z0, z1, rh]) => (rh == null || rh > 1.7) && qx > x0 - .15 && qx < x1 + .15 && qz > z0 - .15 && qz < z1 + .15)) { px = s.x + (px - s.x) * (t - .14); pz = s.z + (pz - s.z) * (t - .14); break; } }
    s.camera.position.set(px, Math.min(3.6, cy), pz); s.camera.lookAt(s.x - Math.cos(s.camYaw) * sh * .8, 1.45, s.z + Math.sin(s.camYaw) * sh * .8);
    s.W.spin.forEach(o => o.rotation.y += dt * .25);
    (s.W.flags || []).forEach((f, i) => { const P = f.geometry.attributes.position, p0 = f.userData.p0; if (!p0) return; const t = now / 1000; for (let k = 0; k < P.count; k++) { const x = p0[k * 3] + .9; P.setZ(k, Math.sin(t * 3.2 - x * 2.4 + i) * .12 * x); } P.needsUpdate = true; });
    s.W.npcs.forEach(n => { if (n.walk) { const w = n.walk, tgt = n.to || (n.to = w.b), dx = tgt[0] - n.m.root.position.x, dz = tgt[1] - n.m.root.position.z, d = Math.hypot(dx, dz); if (d < .3) { n.to = tgt === w.a ? w.b : w.a; n.pause = 2 + Math.random() * 3; } if (n.pause > 0) { n.pause -= dt; n.m.pose(0, dt); } else { n.m.root.position.x += dx / d * 1.3 * dt; n.m.root.position.z += dz / d * 1.3 * dt; n.m.root.rotation.y = Math.atan2(dx, dz); n.m.pose(.62, dt); } } else n.m.pose(0, dt); });
    // the nearest thing you can use
    let near = null, nd = 1e9; s.W.spots.forEach(p => { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < p.r && d < nd) { nd = d; near = p; } });
    if (near !== s.near) { s.near = near; const el = document.getElementById("hqP"); if (el) { el.hidden = !near || s.dlg; if (near) el.innerHTML = `<button data-a="hq:use"><kbd>E</kbd> ${esc(near.label)}</button>`; } }
  }
  // a panel in the middle of the screen (meetings and so on); null closes it
  HQ.dialog = html => { if (!S) return; const el = document.getElementById("hqD"), p = document.getElementById("hqP"); S.dlg = !!html; if (el) { el.hidden = !html; el.innerHTML = html || ""; } if (p) p.hidden = !!html || !S.near; Object.keys(keys).forEach(k => keys[k] = false); };
  HQ.close = (quiet) => {
    if (!S) return; cancelAnimationFrame(S.raf); removeEventListener("keydown", S.kd); removeEventListener("keyup", S.ku); removeEventListener("resize", S.resize);
    try { if (S.rr) S.rr.dispose(); else S.renderer.dispose(); } catch (e) { } const o = S.o; S = null; Object.keys(keys).forEach(k => keys[k] = false);
    if (!quiet) { GP.close(); if (o.onClose) o.onClose(); }
  };
  HQ.isOpen = () => !!S; HQ._s = () => S;
  GP.on("hq:use", () => { if (S && S.near) act(S.near.id); });
  GP.on("hq:leave", () => HQ.close());
  GP.on("hq:dclose", () => HQ.dialog(null));
  // how you look: skin, hair, eyes, jeans (kept in your settings, used everywhere you walk about)
  const LOOKS = { skin: ["#ffdbac", "#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#5c3a21"], hair: ["#14110f", "#2b1d14", "#6b4e2e", "#b9975b", "#e6cf9a", "#a33b1d", "#8a8f96"], eyes: ["#3b2a1e", "#2f6b9a", "#4f7a3a", "#7a6a3b"], jeans: ["#27364f", "#1c1f24", "#4b5a73", "#c9b79c", "#f2f2f2"] };
  const lookHtml = () => { const L = Object.assign({ skin: "#e0ac69", hair: "#2b1d14", jeans: "#27364f", eyes: "#3b2a1e" }, GP.settings().look || {});
    return `<h3>Your look</h3>${Object.entries({ skin: "Skin", hair: "Hair", eyes: "Eyes", jeans: "Trousers" }).map(([k, n]) => `<div class="set-row" style="margin:8px 0"><div class="grow"><b>${n}</b></div><div class="row" style="gap:6px">${LOOKS[k].map(c => `<button data-a="hq:lookset" data-k="${k}" data-c="${c}" title="${c}" style="width:26px;height:26px;border-radius:50%;background:${c};border:2px solid ${L[k] === c ? "#fff" : "rgba(255,255,255,.15)"};cursor:pointer"></button>`).join("")}</div></div>`).join("")}
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn pri" data-a="hq:dclose">Done</button></div>`; };
  GP.on("hq:look", () => HQ.dialog(lookHtml()));
  GP.on("hq:lookset", el => { const st = GP.settings(); st.look = Object.assign({}, st.look || {}, { [el.dataset.k]: el.dataset.c }); try { GP.saveSettings(); } catch (e) { }
    if (!S) return; const o = S.o, pos = [S.x, S.z, S.yaw, S.camYaw]; const old = S.me; const L = Object.assign({ skin: "#e0ac69", hair: "#2b1d14", jeans: "#27364f", eyes: "#3b2a1e" }, st.look);
    const nm = person(o.me.shirt || o.team.col, L.jeans, L.skin, L.hair, { badge: o.team.acc, eyes: L.eyes }); S.scene.remove(old.root); S.scene.add(nm.root); S.me = nm; nm.root.position.set(pos[0], 0, pos[1]); nm.root.rotation.y = pos[2];
    HQ.dialog(lookHtml()); });
})();
