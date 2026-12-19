/* পাতাবাহার — Three.js দিয়ে বানানো 3D পাঠাগার
   রোদ-পড়া দেয়াল, কাঠের তাক, বই, ঝুলন্ত লতাগাছ, টবের গাছ আর ভাসমান ধুলো।
   init() সফল হলে true ফেরত দেয়; WebGL না থাকলে false — তখন পাতার সাধারণ তাক দেখা যায়। */
window.Lib3D = (function () {
  'use strict';

  function supported() {
    if (!window.THREE) return false;
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  async function init(opt) {
    const T = window.THREE, host = opt.host, books = opt.books, reduce = opt.reduce;
    let renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { return false; }
    if (!renderer.getContext()) return false;
    try { await Promise.race([opt.fontsReady, new Promise(r => setTimeout(r, 3000))]); } catch (e) {}

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .96;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    host.insertBefore(renderer.domElement, host.firstChild);
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 60);

    /* ---------- helpers ---------- */
    const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11);
    function ctex(w, h, draw, srgb = true) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); draw(g, w, h);
      const t = new T.CanvasTexture(c);
      if (srgb) t.encoding = T.sRGBEncoding;
      t.anisotropy = maxAniso;
      return t;
    }
    function grain(g, w, h, n, a) {
      for (let i = 0; i < n; i++) {
        g.fillStyle = rnd() < .5 ? `rgba(255,255,255,${a * rnd()})` : `rgba(0,0,0,${a * rnd()})`;
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
    }
    function fitFont(g, text, family, size, max) {
      let s = size; g.font = `${s}px ${family}`;
      while (g.measureText(text).width > max && s > 10) { s -= 2; g.font = `${s}px ${family}`; }
      return s;
    }
    const GOLD = '#e7c88a';

    /* ---------- wall ---------- */
    const wallTex = ctex(1024, 1024, (g, w, h) => {
      g.fillStyle = '#efe5d0'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 90;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const d = rnd() < .5;
        gr.addColorStop(0, d ? 'rgba(160,130,90,.05)' : 'rgba(255,255,255,.06)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      grain(g, w, h, 26000, .05);
    });
    wallTex.wrapS = wallTex.wrapT = T.RepeatWrapping; wallTex.repeat.set(3, 2);
    const wall = new T.Mesh(new T.PlaneGeometry(12, 7), new T.MeshStandardMaterial({ map: wallTex, roughness: 1, metalness: 0 }));
    wall.position.set(0, 1.4, 0); wall.receiveShadow = true; scene.add(wall);

    /* ---------- shelf ---------- */
    const woodTex = ctex(1024, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a87449'); gr.addColorStop(1, '#8a5a36');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        g.strokeStyle = `rgba(70,40,18,${.05 + rnd() * .12})`; g.lineWidth = .6 + rnd() * 1.6;
        const y0 = rnd() * h, amp = 2 + rnd() * 6, f = .004 + rnd() * .01, ph = rnd() * 6;
        g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x * f + ph) * amp); g.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const x = 120 + rnd() * (w - 240), y = 20 + rnd() * (h - 40);
        g.strokeStyle = 'rgba(70,40,18,.22)';
        for (let k = 1; k < 6; k++) { g.beginPath(); g.ellipse(x, y, k * 7, k * 2.4, 0, 0, 6.28); g.stroke(); }
      }
      grain(g, w, h, 5000, .06);
    });
    const SH = { w: 1.16, d: .34, t: .046, y: 1.0 };
    const woodMat = new T.MeshStandardMaterial({ map: woodTex, roughness: .72 });
    const board = new T.Mesh(new T.BoxGeometry(SH.w, SH.t, SH.d), woodMat);
    board.position.set(0, SH.y, SH.d / 2); board.castShadow = board.receiveShadow = true; scene.add(board);
    const lip = new T.Mesh(new T.BoxGeometry(SH.w, .012, .006), new T.MeshStandardMaterial({ color: 0x6d4528, roughness: .6 }));
    lip.position.set(0, SH.y - SH.t / 2 + .006, SH.d + .003); scene.add(lip);
    const top = SH.y + SH.t / 2;

    /* ---------- books ---------- */
    const pagesTex = ctex(64, 256, (g, w, h) => {
      g.fillStyle = '#f2e8cf'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(150,120,80,${.05 + rnd() * .1})`; g.fillRect(0, y, w, 1); }
    });
    const pagesTexV = ctex(256, 64, (g, w, h) => {
      g.fillStyle = '#f2e8cf'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(150,120,80,${.05 + rnd() * .1})`; g.fillRect(x, 0, 1, h); }
    });
    function shade(c, k) { const n = parseInt(c.slice(1), 16); const r = Math.min(255, Math.max(0, ((n >> 16) & 255) * k)), gg = Math.min(255, Math.max(0, ((n >> 8) & 255) * k)), b = Math.min(255, Math.max(0, (n & 255) * k)); return `rgb(${r | 0},${gg | 0},${b | 0})`; }
    function spineTex(b, Tk, H) {
      const w = Math.round(1024 * Tk / H), h = 1024;
      return ctex(w, h, (g) => {
        g.fillStyle = b.c; g.fillRect(0, 0, w, h);
        grain(g, w, h, 5000, .07);
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, 'rgba(0,0,0,.38)'); gr.addColorStop(.28, 'rgba(255,255,255,.12)'); gr.addColorStop(.55, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.4)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.strokeStyle = GOLD; g.lineWidth = 3;
        for (const y of [34, 54, h - 150, h - 130]) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); }
        g.save(); g.translate(w / 2, 96); g.rotate(Math.PI / 2);
        g.fillStyle = '#f2deac'; g.textBaseline = 'middle';
        fitFont(g, b.t, '"Tiro Bangla", serif', Math.min(78, w * .62), h - 96 - 330);
        g.fillText(b.t, 0, 4); g.restore();
        g.save(); g.translate(w / 2, h - 330); g.rotate(Math.PI / 2);
        g.fillStyle = 'rgba(242,222,172,.78)'; g.textBaseline = 'middle';
        fitFont(g, b.sa, '"Hind Siliguri", sans-serif', Math.min(40, w * .34), 170);
        g.fillText(b.sa, 0, 2); g.restore();
        g.save(); g.translate(w / 2, h - 72); g.rotate(Math.PI / 4); g.strokeStyle = GOLD; g.lineWidth = 3; g.strokeRect(-13, -13, 26, 26); g.restore();
      });
    }
    function coverTex(b, D, H) {
      const w = 512, h = Math.round(512 * H / D);
      return ctex(w, h, (g) => {
        g.fillStyle = b.c; g.fillRect(0, 0, w, h);
        grain(g, w, h, 16000, .06);
        const gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, 'rgba(0,0,0,.3)'); gr.addColorStop(.06, 'rgba(255,255,255,.07)'); gr.addColorStop(.13, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.16)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.strokeStyle = GOLD; g.lineWidth = 3; g.strokeRect(38, 38, w - 76, h - 76);
        g.lineWidth = 1.5; g.strokeRect(50, 50, w - 100, h - 100);
        g.fillStyle = '#f2deac'; g.textAlign = 'center'; g.textBaseline = 'middle';
        fitFont(g, b.t, '"Tiro Bangla", serif', 64, w - 150); g.fillText(b.t, w / 2, h * .46);
        g.font = '30px "Hind Siliguri", sans-serif'; g.fillStyle = 'rgba(242,222,172,.85)'; g.fillText(b.a, w / 2, h * .46 + 70);
        g.strokeStyle = GOLD; g.lineWidth = 2;
        for (const y of [h * .46 - 80, h * .46 + 130]) { g.beginPath(); g.moveTo(w / 2 - 60, y); g.lineTo(w / 2 + 60, y); g.stroke(); g.save(); g.translate(w / 2, y); g.rotate(Math.PI / 4); g.strokeRect(-6, -6, 12, 12); g.restore(); }
      });
    }
    const S = 0.00162; /* page px -> metres */
    const holders = [], meshes = [];
    let x = -SH.w / 2 + .07;
    books.forEach((b, i) => {
      const Tk = b.w * S, H = b.h * S, D = .25;
      const side = new T.MeshStandardMaterial({ color: new T.Color(b.c).convertSRGBToLinear(), roughness: .8 });
      const mats = [
        new T.MeshStandardMaterial({ map: coverTex(b, D, H), roughness: .78 }),
        side,
        new T.MeshStandardMaterial({ map: pagesTexV, roughness: .95 }),
        side,
        new T.MeshStandardMaterial({ map: spineTex(b, Tk, H), roughness: .75 }),
        new T.MeshStandardMaterial({ map: pagesTex, roughness: .95 })
      ];
      const m = new T.Mesh(new T.BoxGeometry(Tk, H, D), mats);
      m.castShadow = m.receiveShadow = true;
      m.position.set(Tk / 2, H / 2, 0);
      m.userData = { id: b.id, i };
      const hold = new T.Group();
      const lean = b.lean ? .11 : 0;
      hold.position.set(x, top, SH.d - D / 2 - .018);
      hold.rotation.z = -lean;
      hold.add(m); scene.add(hold);
      hold.userData = { base: hold.position.clone(), hover: 0, mesh: m };
      holders.push(hold); meshes.push(m);
      x += Tk * Math.cos(lean) + H * Math.sin(lean) + .0035;
    });

    /* decor: a little stack and a potted plant */
    const stackCols = ['#5b4a36', '#7a3b2e', '#3c4a3a'];
    let sy = top;
    stackCols.forEach((c, i) => {
      const w = .22 - i * .016, hh = .036;
      const st = new T.Mesh(new T.BoxGeometry(w, hh, .17), [
        new T.MeshStandardMaterial({ map: pagesTex, roughness: .95 }), new T.MeshStandardMaterial({ map: pagesTex, roughness: .95 }),
        new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: .8 }), new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: .8 }),
        new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: .8 }), new T.MeshStandardMaterial({ map: pagesTexV, roughness: .95 })
      ]);
      st.position.set(x + .13, sy + hh / 2, SH.d - .12); st.rotation.y = (i - 1) * .06;
      st.castShadow = st.receiveShadow = true; scene.add(st); sy += hh;
    });
    const potX = SH.w / 2 - .12;
    const potPts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; potPts.push(new T.Vector2(.045 + t * .022, t * .105)); }
    potPts.push(new T.Vector2(.07, .105), new T.Vector2(.074, .12), new T.Vector2(.062, .12));
    const potMat = new T.MeshStandardMaterial({ color: new T.Color('#b4643c').convertSRGBToLinear(), roughness: .85 });
    const pot = new T.Mesh(new T.LatheGeometry(potPts, 40), potMat); pot.position.set(potX, top, SH.d - .14); pot.scale.setScalar(1.35);
    pot.castShadow = pot.receiveShadow = true; scene.add(pot);
    const soil = new T.Mesh(new T.CircleGeometry(.062, 24), new T.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 1 }));
    soil.rotation.x = -Math.PI / 2; soil.position.set(potX, top + .151, SH.d - .14); soil.scale.setScalar(1.35); scene.add(soil);

    const leafShape = new T.Shape();
    leafShape.moveTo(0, 0); leafShape.bezierCurveTo(.5, .25, .45, .8, 0, 1); leafShape.bezierCurveTo(-.45, .8, -.5, .25, 0, 0);
    const leafGeo = new T.ShapeGeometry(leafShape, 10);
    const leafMats = ['#3f5e3c', '#4f7244', '#6d8a5a', '#5b7d4a'].map(c => new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: .6, side: T.DoubleSide }));
    const plant = new T.Group(); plant.position.set(potX, top + .15, SH.d - .14); plant.scale.setScalar(1.45); scene.add(plant);
    for (let i = 0; i < 11; i++) {
      const l = new T.Mesh(leafGeo, leafMats[i % 4]);
      const a = i / 11 * Math.PI * 2 + rnd() * .4, len = .1 + rnd() * .07;
      l.scale.set(len * .55, len, len);
      l.rotation.set(0, a, 0); l.rotateX(-(.25 + rnd() * .6));
      l.castShadow = true; plant.add(l);
    }

    /* hanging pothos vines */
    const vines = [];
    const stemMat = new T.MeshStandardMaterial({ color: new T.Color('#5a6e45').convertSRGBToLinear(), roughness: .7 });
    const heart = new T.Shape();
    heart.moveTo(0, 0); heart.bezierCurveTo(.55, .15, .6, .75, .12, .95); heart.quadraticCurveTo(0, 1.02, 0, .9); heart.quadraticCurveTo(0, 1.02, -.12, .95); heart.bezierCurveTo(-.6, .75, -.55, .15, 0, 0);
    const heartGeo = new T.ShapeGeometry(heart, 10);
    function vine(x0, z0, len, seed) {
      const g = new T.Group(); g.position.set(x0, 3.2, z0);
      const pts = []; const n = 9;
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new T.Vector3(Math.sin(t * 3 + seed) * .06 * t, -t * len, Math.cos(t * 2.3 + seed) * .03 * t)); }
      const curve = new T.CatmullRomCurve3(pts);
      const stem = new T.Mesh(new T.TubeGeometry(curve, 60, .0035, 6), stemMat); stem.castShadow = true; g.add(stem);
      const count = Math.round(len * 19);
      for (let i = 2; i < count; i++) {
        const t = i / count, p = curve.getPoint(t);
        const l = new T.Mesh(heartGeo, leafMats[(i + seed) % 4]);
        const s = .035 + rnd() * .025 + t * .015;
        l.scale.set(s, s, s); l.position.copy(p);
        l.rotation.set(Math.PI + (rnd() - .5) * .8, (rnd() - .5) * 2.2, (i % 2 ? 1 : -1) * (.5 + rnd() * .6));
        l.castShadow = true; g.add(l);
      }
      scene.add(g); vines.push({ g, ph: seed });
      return g;
    }

    /* ---------- light: sun through a window, changes with the time of day ---------- */
    const hemi = new T.HemisphereLight(0xfff3df, 0xa88c66, .62); scene.add(hemi);
    const sun = new T.DirectionalLight(0xffe2b8, 1.85);
    const target = new T.Object3D(); target.position.set(.05, 1.15, 0); scene.add(target);
    sun.target = target;
    const sunDir = new T.Vector3(-1.05, .95, 1.25).normalize();
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: .5, far: 14 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .015;
    scene.add(sun);
    /* window frame that only throws shadow: light comes through four panes */
    const fr = new T.Shape(); fr.moveTo(-4, -4); fr.lineTo(4, -4); fr.lineTo(4, 4); fr.lineTo(-4, 4); fr.lineTo(-4, -4);
    const pw = .62, ph2 = .78, mul = .045, ox = .05, oy = -.05;
    for (const [px, py] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const hx = ox + px * (pw / 2 + mul / 2), hy = oy + py * (ph2 / 2 + mul / 2);
      const h = new T.Path(); h.moveTo(hx - pw / 2, hy - ph2 / 2); h.lineTo(hx - pw / 2, hy + ph2 / 2); h.lineTo(hx + pw / 2, hy + ph2 / 2); h.lineTo(hx + pw / 2, hy - ph2 / 2); h.lineTo(hx - pw / 2, hy - ph2 / 2);
      fr.holes.push(h);
    }
    const frame = new T.Mesh(new T.ShapeGeometry(fr), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }));
    frame.castShadow = true; scene.add(frame);
    function placeSun() {
      sun.position.copy(target.position).addScaledVector(sunDir, 7);
      frame.position.copy(target.position).addScaledVector(sunDir, 3.1);
      frame.lookAt(target.position);
    }
    placeSun();
    const warm = new T.PointLight(0xffd9a8, .35, 4, 2); warm.position.set(.6, 1.6, 1.2); scene.add(warm);

    /* a hanging pendant lamp — glows at dusk and at night */
    const lampX = -.2, lampY = 1.71, lampZ = .32;
    const brass = new T.MeshStandardMaterial({ color: new T.Color('#b08a4a').convertSRGBToLinear(), metalness: .85, roughness: .32 });
    const cord = new T.Mesh(new T.CylinderGeometry(.0028, .0028, 1.6, 6), new T.MeshStandardMaterial({ color: 0x2b241c, roughness: .8 }));
    cord.position.set(lampX, lampY + .86, lampZ); cord.castShadow = true; scene.add(cord);
    const shadeG = new T.LatheGeometry([new T.Vector2(.012, .07), new T.Vector2(.018, .062), new T.Vector2(.05, .035), new T.Vector2(.085, 0), new T.Vector2(.083, -.003)], 36);
    const shadeM = new T.Mesh(shadeG, new T.MeshStandardMaterial({ color: new T.Color('#3f5e3c').convertSRGBToLinear(), roughness: .45, metalness: .1, side: T.DoubleSide }));
    shadeM.position.set(lampX, lampY, lampZ); shadeM.castShadow = true; scene.add(shadeM);
    const cap = new T.Mesh(new T.CylinderGeometry(.014, .014, .02, 16), brass); cap.position.set(lampX, lampY + .075, lampZ); scene.add(cap);
    const bulbMat = new T.MeshStandardMaterial({ color: 0xfff2d8, emissive: new T.Color('#ffb863'), emissiveIntensity: 0, roughness: .2 });
    const bulb = new T.Mesh(new T.SphereGeometry(.024, 20, 14), bulbMat); bulb.position.set(lampX, lampY - .012, lampZ); scene.add(bulb);
    const lamp = new T.PointLight(0xffb36b, 0, 3.2, 1.6); lamp.position.set(lampX, lampY - .03, lampZ); scene.add(lamp);
    const glowTex = ctex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,.95)'); gr.addColorStop(.25, 'rgba(255,190,110,.45)'); gr.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
    const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    glow.scale.set(.42, .42, 1); glow.position.set(lampX, lampY - .03, lampZ + .01); scene.add(glow);
    const pool = new T.Mesh(new T.PlaneGeometry(1.4, 1.1), new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    pool.position.set(lampX, lampY - .22, .004); scene.add(pool);

    /* moods */
    const C = c => new T.Color(c);
    const MOODS = {
      morning: { dir: [-1.05, .95, 1.25], sun: '#ffe2b8', si: 1.85, sky: '#fff3df', gnd: '#a88c66', hi: .62, lamp: 0, exp: .96 },
      noon: { dir: [-.55, 1.55, 1.05], sun: '#fff3e0', si: 2.05, sky: '#fffaf0', gnd: '#b39a76', hi: .7, lamp: 0, exp: .95 },
      dusk: { dir: [-1.5, .42, 1.0], sun: '#ff9f57', si: 1.75, sky: '#ffd6ad', gnd: '#8a6a4a', hi: .48, lamp: .9, exp: .97 },
      night: { dir: [1.1, .95, 1.3], sun: '#9db2ff', si: .16, sky: '#bfc8ec', gnd: '#55452f', hi: .3, lamp: 2.5, exp: 1.06 }
    };
    const mood = { dir: sunDir.clone(), sun: C(MOODS.morning.sun), si: 1.85, sky: C(MOODS.morning.sky), gnd: C(MOODS.morning.gnd), hi: .62, lamp: 0, exp: .96 };
    function applyMood() {
      sunDir.copy(mood.dir).normalize(); placeSun();
      sun.color.copy(mood.sun); sun.intensity = mood.si;
      hemi.color.copy(mood.sky); hemi.groundColor.copy(mood.gnd); hemi.intensity = mood.hi;
      lamp.intensity = mood.lamp; bulbMat.emissiveIntensity = Math.min(3, mood.lamp * 1.6);
      glow.material.opacity = Math.min(1, mood.lamp / 2.5) * .9; pool.material.opacity = Math.min(1, mood.lamp / 2.5) * .34;
      renderer.toneMappingExposure = mood.exp;
    }
    let moodAnim = 0;
    function setMood(name, instant) {
      const m = MOODS[name]; if (!m) return;
      const from = { dir: mood.dir.clone(), sun: mood.sun.clone(), si: mood.si, sky: mood.sky.clone(), gnd: mood.gnd.clone(), hi: mood.hi, lamp: mood.lamp, exp: mood.exp };
      const to = { dir: new T.Vector3(...m.dir).normalize(), sun: C(m.sun), si: m.si, sky: C(m.sky), gnd: C(m.gnd), hi: m.hi, lamp: m.lamp, exp: m.exp };
      const id = ++moodAnim, t0 = performance.now(), dur = (instant || reduce) ? 0 : 1400;
      (function f(now) {
        if (id !== moodAnim) return;
        const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        mood.dir.lerpVectors(from.dir, to.dir, e); mood.sun.copy(from.sun).lerp(to.sun, e); mood.si = from.si + (to.si - from.si) * e;
        mood.sky.copy(from.sky).lerp(to.sky, e); mood.gnd.copy(from.gnd).lerp(to.gnd, e); mood.hi = from.hi + (to.hi - from.hi) * e;
        mood.lamp = from.lamp + (to.lamp - from.lamp) * e; mood.exp = from.exp + (to.exp - from.exp) * e;
        applyMood(); needs = true;
        if (k < 1) requestAnimationFrame(f);
      })(performance.now());
    }

    vine(-.5, .12, 1.66, 1); vine(-.41, .06, 1.46, 3); vine(.27, .08, 1.6, 5);

    /* floating dust in the sunbeam */
    const dustTex = ctex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(.4, 'rgba(255,245,220,.5)'); gr.addColorStop(1, 'rgba(255,245,220,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    const N = 340, dpos = new Float32Array(N * 3), dsp = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const t = rnd() * 3; const p = target.position.clone().addScaledVector(sunDir, t);
      dpos[i * 3] = p.x + (rnd() - .5) * 1.1; dpos[i * 3 + 1] = p.y + (rnd() - .5) * 1.1; dpos[i * 3 + 2] = p.z + (rnd() - .5) * .9; dsp[i] = .5 + rnd();
    }
    const dgeo = new T.BufferGeometry(); dgeo.setAttribute('position', new T.BufferAttribute(dpos, 3));
    const dust = new T.Points(dgeo, new T.PointsMaterial({ map: dustTex, size: .011, transparent: true, opacity: .75, depthWrite: false, sizeAttenuation: true }));
    scene.add(dust);

    /* ---------- camera framing ---------- */
    const camState = { px: 0, py: 0, tx: 0, ty: 0 };
    let baseCam = new T.Vector3(), lookAt = new T.Vector3(), wide = true;
    function frameCam() {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      const tf = Math.tan(cam.fov * Math.PI / 360);
      const safe = Math.max(0, Math.min(w * .6, (opt.safeLeft && opt.safeLeft()) || 0));
      const fx0 = safe / w, fx1 = safe ? 1 - Math.min(.05, 40 / w) : 1;
      const span = fx1 - fx0;
      wide = safe > 0;
      const shelfC = new T.Vector3(0, 1.24, .14);
      const S = wide ? 1.42 : 1.3, V = wide ? 1.12 : .95;
      const d = Math.max(V / (2 * tf), S / (span * 2 * tf * cam.aspect));
      const vis = 2 * d * tf * cam.aspect, fc = (fx0 + fx1) / 2;
      lookAt.set(shelfC.x - (fc - .5) * vis, shelfC.y - (wide ? 0 : .1), shelfC.z);
      baseCam.set(lookAt.x - (wide ? .22 : .16), lookAt.y + .1, d);
      cam.updateProjectionMatrix();
    }
    frameCam();
    const ro = new ResizeObserver(() => { frameCam(); needs = true; }); ro.observe(host);
    window.addEventListener('resize', () => { frameCam(); needs = true; });

    /* ---------- interaction ---------- */
    const ray = new T.Raycaster(), ptr = new T.Vector2(-9, -9);
    let hovered = null, down = null, busy = false, needs = true;
    const tip = opt.tip;
    function pick(e) {
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, cam);
      const hit = ray.intersectObjects(meshes, false)[0];
      return hit ? hit.object : null;
    }
    function setHover(m, e) {
      if (hovered === m) { if (m && e) placeTip(e); return; }
      hovered = m; needs = true;
      renderer.domElement.style.cursor = m ? 'pointer' : '';
      if (m && e) {
        const b = books[m.userData.i];
        tip.innerHTML = '';
        const t1 = document.createElement('b'); t1.textContent = b.t;
        const t2 = document.createElement('span'); t2.textContent = b.a + ' · খুলতে ক্লিক করুন';
        tip.append(t1, t2); tip.classList.add('on'); placeTip(e);
        opt.onHover && opt.onHover();
      } else tip.classList.remove('on');
    }
    function placeTip(e) {
      const r = host.getBoundingClientRect();
      tip.style.transform = `translate(${Math.min(e.clientX - r.left + 16, r.width - 230)}px,${e.clientY - r.top + 18}px)`;
    }
    const cv = renderer.domElement;
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      camState.tx = ((e.clientX - r.left) / r.width - .5); camState.ty = ((e.clientY - r.top) / r.height - .5);
      if (busy) return;
      setHover(e.pointerType === 'mouse' ? pick(e) : null, e); needs = true;
    });
    cv.addEventListener('pointerleave', () => { camState.tx = camState.ty = 0; setHover(null); });
    cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointerup', e => {
      if (!down || busy) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
      if (moved > 8) return; const m = pick(e); if (m) pull(m.userData.id);
    });

    /* pull a book off the shelf, turn its cover to the reader, then hand over to the page reader */
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    function tween(ms, step) { return new Promise(res => { if (reduce) { step(1); return res(); } const t0 = performance.now(); (function f(now) { const k = Math.min(1, (now - t0) / ms); step(ease(k)); needs = true; if (k < 1) requestAnimationFrame(f); else res(); })(performance.now()); }); }
    function screenRect(m) {
      const box = new T.Box3().setFromObject(m), r = cv.getBoundingClientRect();
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < 8; i++) {
        const v = new T.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam);
        const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
    }
    async function pull(id) {
      if (busy) return; const i = books.findIndex(b => b.id === id); if (i < 0) return;
      busy = true; setHover(null);
      opt.onPull && opt.onPull();
      const hold = holders[i], m = hold.userData.mesh;
      hold.userData.lock = true; hold.userData.hover = 0; hold.position.y = hold.userData.base.y;
      await tween(260, k => { hold.position.z = hold.userData.base.z + .09 * k; });
      scene.attach(m);
      const p0 = m.position.clone(), q0 = m.quaternion.clone();
      const dir = new T.Vector3(); cam.getWorldDirection(dir);
      const p1 = cam.position.clone().addScaledVector(dir, 1.05);
      const q1 = cam.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -Math.PI / 2));
      await tween(820, k => { m.position.lerpVectors(p0, p1, k); m.position.y += Math.sin(k * Math.PI) * .06; m.quaternion.slerpQuaternions(q0, q1, k); });
      renderer.render(scene, cam);
      const rect = screenRect(m);
      m.visible = false; needs = true;
      opt.onOpen(id, rect, async () => {
        m.visible = true; needs = true;
        await tween(760, k => { m.position.lerpVectors(p1, p0, k); m.quaternion.slerpQuaternions(q1, q0, k); });
        hold.attach(m);
        await tween(240, k => { hold.position.z = hold.userData.base.z + .09 * (1 - k); });
        hold.userData.lock = false; busy = false;
      });
    }

    /* ---------- loop ---------- */
    let visible = true, t0 = performance.now(), lastSc = 0;
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(host);
    const camPos = baseCam.clone();
    function loop(now) {
      requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      const t = (now - t0) / 1000;
      const moving = !reduce;
      camState.px += (camState.tx - camState.px) * .05; camState.py += (camState.ty - camState.py) * .05;
      const k = reduce ? 0 : 1;
      const hr = host.getBoundingClientRect(), sc = reduce ? 0 : Math.max(-1, Math.min(1, -hr.top / Math.max(1, hr.height)));
      camPos.set(baseCam.x + camState.px * .16 * k, baseCam.y - camState.py * .08 * k + sc * .16, baseCam.z - sc * .22);
      cam.position.copy(camPos); cam.lookAt(lookAt);
      holders.forEach(h => {
        const want = (h.userData.mesh === hovered) ? 1 : 0;
        h.userData.hover += (want - h.userData.hover) * (reduce ? 1 : .16);
        if (!h.userData.lock) {
          h.position.z = h.userData.base.z + h.userData.hover * .07;
          h.position.y = h.userData.base.y + h.userData.hover * .018;
        }
      });
      if (moving) {
        vines.forEach(v => { v.g.rotation.z = Math.sin(t * .5 + v.ph) * .018; v.g.rotation.x = Math.sin(t * .37 + v.ph) * .01; });
        plant.rotation.y = Math.sin(t * .3) * .03;
        const a = dgeo.attributes.position.array;
        for (let i = 0; i < N; i++) {
          a[i * 3 + 1] += .00035 * dsp[i]; a[i * 3] += Math.sin(t * .6 + i) * .00012;
          if (a[i * 3 + 1] > 2.1) a[i * 3 + 1] = .4;
        }
        dgeo.attributes.position.needsUpdate = true;
      }
      if (reduce && Math.abs(sc - lastSc) > .001) needs = true; lastSc = sc;
      if (moving || needs) { renderer.render(scene, cam); needs = false; }
    }
    requestAnimationFrame(loop);
    renderer.render(scene, cam);
    setMood(opt.mood || 'morning', true);
    return { pull, ready: true, setMood, rects: () => meshes.map(m => (m.parent && m.visible) ? screenRect(m) : null), reframe: () => { frameCam(); needs = true; } };
  }

  return { supported, init };
})();
