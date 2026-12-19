/* PLCForge — 3D istasyon vitrini (plcforge.net)
   three@0.147.0 UMD + OrbitControls + RoomEnvironment + RoundedBoxGeometry gerekir.
   Kullanım: PLCStation.init({ view, ui:{start,stop,estop,main,door,views:{genel,pano,motor}}, chips:{motor,speed,count}, run }) */
(function () {
  function init(o) {
    var view = o.view;
    var coarse = matchMedia('(pointer: coarse)').matches;
    var small = Math.min(innerWidth, innerHeight) < 700;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    var S = { main: true, estop: false, run: true, door: false, count: 0 };
    var seed = 11;
    var rnd = function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

    var R = new THREE.WebGLRenderer({ antialias: true });
    R.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.domElement.setAttribute('aria-label', '3D conveyor station');
    view.prepend(R.domElement);

    var scene = new THREE.Scene();
    var pm = new THREE.PMREMGenerator(R);
    scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
    var bg = new THREE.Color(0x0f151d); scene.background = bg; scene.fog = new THREE.Fog(bg, 9, 30);
    var cam = new THREE.PerspectiveCamera(40, 1, 0.02, 80);
    var ctl = new THREE.OrbitControls(cam, R.domElement);
    ctl.enableDamping = true; ctl.enableZoom = false; ctl.enablePan = false;
    ctl.minPolarAngle = .35; ctl.maxPolarAngle = 1.45; ctl.rotateSpeed = .55;
    R.domElement.style.touchAction = 'pan-y';

    scene.add(new THREE.HemisphereLight(0x9fb4d0, 0x2a2e33, 0.22));
    var key = new THREE.DirectionalLight(0xcfdcf0, 0.55);
    key.position.set(3, 10, 6); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);

    var mat = function (c, r, m) { return new THREE.MeshStandardMaterial({ color: c, roughness: r === undefined ? .6 : r, metalness: m || 0 }); };
    function box(w, h, d, mt, x, y, z, p) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); b.position.set(x || 0, y || 0, z || 0); b.castShadow = b.receiveShadow = true; (p || scene).add(b); return b; }
    function rbox(w, h, d, r, mt, x, y, z, p) { var b = new THREE.Mesh(new THREE.RoundedBoxGeometry(w, h, d, 3, r), mt); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; p.add(b); return b; }
    function cyl(r, h, mt, x, y, z, p, ax, seg) { var c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 32), mt); if (ax === 'z') c.rotation.x = Math.PI / 2; if (ax === 'x') c.rotation.z = Math.PI / 2; c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; (p || scene).add(c); return c; }
    function ctex(w, h, draw, rep) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = R.capabilities.getMaxAnisotropy(); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
    function plane(w, h, tex, p, x, y, z, opaque) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .55, transparent: !opaque })); m.position.set(x, y, z); p.add(m); return m; }
    function label(txt, w, h, p, x, y, z, bgc, fg) {
      var t = ctex(512, Math.round(512 * h / w), function (g, cw, ch) { g.fillStyle = bgc || '#f1f1ef'; g.fillRect(0, 0, cw, ch); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 4; g.strokeRect(2, 2, cw - 4, ch - 4); var fs = ch * .56; g.font = '600 ' + fs + 'px Arial'; while (g.measureText(txt).width > cw * .88) { fs *= .92; g.font = '600 ' + fs + 'px Arial'; } g.fillStyle = fg || '#16191b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, cw / 2, ch / 2 + 2); });
      return plane(w, h, t, p, x, y, z, true);
    }
    var hazard = function (rep) { return ctex(128, 128, function (g, cw, ch) { g.fillStyle = '#f2c200'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#16191b'; for (var i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 160, ch); g.lineTo(i * 64 + 128, ch); g.closePath(); g.fill(); } }, rep); };
    var alu = mat(0xc8ccd0, .35, .7), steel = mat(0x6d747a, .5, .6), galv = mat(0xb7bcbf, .45, .8), chrome = mat(0xdfe2e5, .18, 1);
    var black = mat(0x1d1f21, .55), yel = mat(0xf2c200, .5), motorM = mat(0x3d6f8f, .42, .35);
    var grey = mat(0xd6d8d3, .42, .25), white = mat(0xf0f0ec, .5), card = mat(0xa87a45, .88), palM = mat(0xa58256, .85);

    /* ---------- hol (gece vardiyası) ---------- */
    var conc = ctex(1024, 1024, function (g, w, h) {
      g.fillStyle = '#5f6466'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 24; i++) { var x = rnd() * w, y = rnd() * h, r = 40 + rnd() * 160, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(30,28,25,' + (.1 + rnd() * .12) + ')'); gr.addColorStop(1, 'rgba(30,28,25,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      for (i = 0; i < 22000; i++) { var v = 80 + rnd() * 70 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 4) + ',' + rnd() * .2 + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
      g.strokeStyle = 'rgba(20,20,20,.45)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    }, [6, 6]);
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.MeshStandardMaterial({ map: conc, roughness: .7, metalness: .08 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    var flat = function (w, d, m, x, z, y) { var f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); f.rotation.x = -Math.PI / 2; f.position.set(x, y || .003, z); f.receiveShadow = true; scene.add(f); return f; };
    flat(20, 1.3, mat(0x2f6447, .7), .5, 3.2);
    flat(20, .07, white, .5, 2.52, .004); flat(20, .07, white, .5, 3.88, .004);
    flat(10.2, .1, yel, -.3, -1.75); flat(10.2, .1, yel, -.3, 2.1); flat(.1, 3.85, yel, -5.4, .175); flat(.1, 3.85, yel, 4.8, .175);
    flat(1.3, .9, new THREE.MeshStandardMaterial({ map: hazard([3, 2]), roughness: .7 }), -3.65, 1.25, .004);
    var wallM = mat(0x3b434b, .9), dado = mat(0x252b31, .8);
    box(22, 9, .3, wallM, .5, 4.5, -6.4); box(22, 1.6, .04, dado, .5, .8, -6.24);
    box(.3, 9, 18, wallM, -10.2, 4.5, -.5); box(.3, 9, 18, wallM, 11.2, 4.5, -.5);
    var winM = new THREE.MeshBasicMaterial({ color: 0x1c2b44 });
    for (var i = 0; i < 6; i++) box(2.6, 1.1, .05, winM, -8.2 + i * 3.4, 6.6, -6.22);
    var rollT = ctex(256, 256, function (g, w, h) { g.fillStyle = '#7d858b'; g.fillRect(0, 0, w, h); for (var y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 3, w, 2); } });
    box(.06, 4.2, 3.8, new THREE.MeshStandardMaterial({ map: rollT, roughness: .5, metalness: .5 }), 11.02, 2.1, -1.2);
    var hzM = new THREE.MeshStandardMaterial({ map: hazard([1, 6]), roughness: .6 });
    box(.12, 4.4, .2, hzM, 11.0, 2.2, -3.2); box(.12, 4.4, .2, hzM, 11.0, 2.2, .8);
    var roof = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), mat(0x23292f, .9)); roof.rotation.x = Math.PI / 2; roof.position.set(.5, 9, -.5); scene.add(roof);
    for (var x = -9; x <= 10; x += 3.2) box(.22, .5, 18, steel, x, 8.2, -.5);
    var colM = mat(0x4f575e, .55, .35), hz2 = new THREE.MeshStandardMaterial({ map: hazard([1, 3]), roughness: .6 });
    [-7, -.5, 6].forEach(function (cx) { box(.4, 9, .4, colM, cx, 4.5, -6.0); box(.42, 1.2, .42, hz2, cx, .6, -6.0); });
    var shade = mat(0x50585e, .4, .6), glow = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
    [[-6, 0], [-2.5, 0], [1, 0], [4.5, 0], [8, 0], [-6, -4], [-2.5, -4], [1, -4], [4.5, -4], [8, -4], [-2.5, 3.6], [4.5, 3.6]].forEach(function (p) {
      cyl(.008, 1.6, black, p[0], 8.0, p[1], scene, 'y', 6);
      var sh = new THREE.Mesh(new THREE.CylinderGeometry(.12, .34, .32, 24, 1, true), shade); sh.position.set(p[0], 7.05, p[1]); scene.add(sh);
      var d = new THREE.Mesh(new THREE.CircleGeometry(.31, 24), glow); d.rotation.x = Math.PI / 2; d.position.set(p[0], 6.9, p[1]); scene.add(d);
    });
    [[-2.5, 0, 1.6], [1, 0, 1.3], [4.5, 0, 1.3], [-6, 0, 1.0], [-2.5, -4, .8], [4.5, -4, .8]].forEach(function (p) { var s = new THREE.SpotLight(0xffd9a0, p[2], 15, .75, .7, 1.2); s.position.set(p[0], 6.85, p[1]); s.target.position.set(p[0], 0, p[1]); scene.add(s, s.target); });
    var upM = mat(0x2b5ea8, .5, .3), beamR = mat(0xe2701c, .45, .3), wrapM = new THREE.MeshStandardMaterial({ color: 0xe6eaec, roughness: .25, transparent: true, opacity: .92 });
    for (i = 0; i <= 6; i++) { var rx = -8.4 + i * 2.5; box(.09, 4.6, .09, upM, rx, 2.3, -5.0); box(.09, 4.6, .09, upM, rx, 2.3, -5.9); }
    for (i = 0; i < 6; i++) {
      var bx = -8.4 + i * 2.5 + 1.25;
      [1.45, 2.95, 4.45].forEach(function (y) { box(2.42, .12, .06, beamR, bx, y, -5.0); box(2.42, .12, .06, beamR, bx, y, -5.9); });
      [0, 1.51, 3.01, 4.51].forEach(function (y) { [-.6, .6].forEach(function (dx) {
        if (rnd() < .22) return;
        box(1.0, .14, .8, palM, bx + dx, y + .07, -5.45);
        var h = .5 + rnd() * .7;
        if (rnd() < .5) box(.95, h, .78, wrapM, bx + dx, y + .14 + h / 2, -5.45);
        else for (var k = 0; k < 4; k++) box(.44, h / 2 - .01, .37, card, bx + dx + (k % 2 ? .23 : -.23), y + .14 + (k < 2 ? h / 4 : 3 * h / 4), -5.45);
      }); });
    }
    var meshT = ctex(128, 128, function (g, w, h) { g.strokeStyle = 'rgba(30,32,34,.95)'; g.lineWidth = 3; for (var q = 0; q <= w; q += 16) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q, h); g.stroke(); g.beginPath(); g.moveTo(0, q); g.lineTo(w, q); g.stroke(); } }, [6, 9]);
    var fenceM = new THREE.MeshStandardMaterial({ map: meshT, transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .5, metalness: .4 });
    var fx0 = 6.0, fx1 = 9.8, fz0 = -4.0, fz1 = -1.0;
    for (x = fx0; x <= fx1 + .01; x += 1.27) { box(.06, 2.1, .06, yel, x, 1.05, fz0); box(.06, 2.1, .06, yel, x, 1.05, fz1); }
    for (var z = fz0; z <= fz1 + .01; z += 1.5) { box(.06, 2.1, .06, yel, fx0, 1.05, z); box(.06, 2.1, .06, yel, fx1, 1.05, z); }
    var fp = function (w, px, pz, ry) { var f = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.8), fenceM); f.position.set(px, 1.1, pz); f.rotation.y = ry; scene.add(f); };
    fp(fx1 - fx0, (fx0 + fx1) / 2, fz1, 0); fp(fx1 - fx0, (fx0 + fx1) / 2, fz0, 0); fp(fz1 - fz0, fx0, (fz0 + fz1) / 2, Math.PI / 2); fp(fz1 - fz0, fx1, (fz0 + fz1) / 2, Math.PI / 2);
    var robM = mat(0xe8731c, .4, .2);
    cyl(.3, .3, mat(0x3a3e42, .5, .4), 7.4, .15, -2.4); cyl(.24, .3, robM, 7.4, .45, -2.4);
    box(.22, 1.1, .24, robM, 7.58, 1.05, -2.4).rotation.z = -.35; box(1.0, .18, .2, robM, 8.15, 1.6, -2.4).rotation.z = -.25;
    box(1.6, 1.5, 1.2, mat(0xd8dbd7, .45, .2), 9.0, .75, -3.2);
    for (var k = 0; k < 5; k++) box(1.0, .14, .8, palM, 5.2, .07 + k * .15, 2.0);

    /* ---------- konveyör ---------- */
    var X0 = -3, X1 = 3, TOP = .91, DR = .09;
    [-.44, .44].forEach(function (z) { box(6.24, .12, .05, alu, 0, .86, z); });
    [-2.7, 0, 2.7].forEach(function (x) { [-.4, .4].forEach(function (z) { box(.06, .8, .06, alu, x, .4, z); box(.14, .02, .14, steel, x, .01, z); }); box(.05, .05, .8, alu, x, .25, 0); });
    box(5.4, .05, .05, alu, 0, .25, -.4); box(5.4, .05, .05, alu, 0, .25, .4);
    var beltT = ctex(128, 64, function (g, w, h) { g.fillStyle = '#2b2e30'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1c1e'; g.lineWidth = 6; for (var q = -64; q < w + 64; q += 32) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q + 18, h / 2); g.lineTo(q, h); g.stroke(); } }, [24, 3]);
    var rubber = mat(0x26292b, .8);
    box(6, .02, .8, new THREE.MeshStandardMaterial({ map: beltT, roughness: .8 }), 0, TOP - .01, 0);
    box(6, .01, .8, rubber, 0, .735, 0);
    cyl(DR, .8, rubber, X0, .82, 0, scene, 'z'); cyl(DR, .8, rubber, X1, .82, 0, scene, 'z');
    var hub = cyl(.05, .03, steel, X1, .82, -.48, scene, 'z'); box(.045, .004, .012, yel, .022, -.017, 0, hub);
    box(.3, .32, .22, motorM, X1, .82, -.62);
    cyl(.15, .45, motorM, X1, .82, -.96, scene, 'z');
    for (i = 0; i < 18; i++) { var a = i / 18 * Math.PI * 2; if (Math.sin(a) < -.75) continue; box(.035, .012, .42, motorM, X1 + Math.cos(a) * .16, .82 + Math.sin(a) * .16, -.96).rotation.z = a; }
    cyl(.158, .12, mat(0x2f5670, .5, .3), X1, .82, -1.245, scene, 'z'); cyl(.13, .006, black, X1, .82, -1.306, scene, 'z');
    box(.14, .07, .16, motorM, X1, 1.0, -.92);
    label('3~ 0,75 kW · 1400 rpm · IP55', .14, .045, scene, X1 + .0705, 1.0, -.92, '#d8dcdf').rotation.y = Math.PI / 2;
    box(.3, .05, .3, motorM, X1, .645, -.96); box(.34, .62, .42, steel, X1, .31, -.96);
    var SX = 2.3;
    box(.04, .07, .035, mat(0x2c2f33, .5), SX, .97, -.4825);
    var senLed = new THREE.MeshStandardMaterial({ color: 0x5a3a10, emissive: 0xff9a1a, emissiveIntensity: 0 });
    box(.012, .006, .012, senLed, SX, 1.007, -.4825);
    box(.03, .05, .01, mat(0xb01818, .3, .2), SX, .965, .472);
    var beamM = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: .5 });
    var beam = cyl(.0025, .93, beamM, SX, .965, 0, scene, 'z', 8); beam.castShadow = false; beam.raycast = function () {};
    var binM = mat(0x2f6fb3, .55);
    box(.95, .12, .95, palM, 3.5, .06, 0); box(.9, .03, .9, binM, 3.5, .135, 0);
    box(.03, .48, .9, binM, 3.065, .36, 0); box(.03, .48, .9, binM, 3.935, .36, 0);
    box(.9, .48, .03, binM, 3.5, .36, .435); box(.9, .48, .03, binM, 3.5, .36, -.435);

    /* ---------- pano ---------- */
    var cab = new THREE.Group(); cab.position.set(-3.0, 0, 1.25); cab.rotation.y = -1.3; scene.add(cab);
    var W = 1, H = 1.6, D = .4, B = .1;
    box(W, B, D, mat(0x3a3d40, .7), 0, B / 2, 0, cab);
    box(W, H, .02, grey, 0, B + H / 2, -D / 2 + .01, cab);
    box(.02, H, D, grey, -W / 2 + .01, B + H / 2, 0, cab); box(.02, H, D, grey, W / 2 - .01, B + H / 2, 0, cab);
    box(W, .02, D, grey, 0, B + H - .01, 0, cab); box(W, .02, D, grey, 0, B + .01, 0, cab);
    box(W - .08, H - .1, .01, galv, 0, B + H / 2, -D / 2 + .03, cab);
    var cabLight = new THREE.PointLight(0xfff6e8, 0, 1.8); cabLight.position.set(0, 1.62, .08); cab.add(cabLight);
    var pz = function (d) { return -.165 + d / 2; }, front = function (d) { return -.165 + d; };
    var ductT = ctex(256, 64, function (g, w, h) { g.fillStyle = '#9aa1a6'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; for (var q = 4; q < w; q += 12) { g.fillRect(q, 0, 5, 14); g.fillRect(q, h - 14, 5, 14); } }, [3.4, 1]);
    var ductM = new THREE.MeshStandardMaterial({ map: ductT, roughness: .7 }), rail = mat(0xd0d3d5, .3, .9);
    [1.58, 1.18, .86, .5].forEach(function (y) { box(.86, .06, .07, ductM, 0, y, pz(.07), cab); });
    [1.36, 1.02, .68].forEach(function (y) { box(.8, .035, .008, rail, 0, y, pz(.008), cab); });
    var mcbT = ctex(64, 120, function (g, w) { g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, 120); g.fillStyle = '#16191b'; g.font = '700 15px Arial'; g.textAlign = 'center'; g.fillText('C16', w / 2, 30); g.fillStyle = '#cfd2d4'; g.fillRect(8, 44, w - 16, 34); });
    for (i = 0; i < 3; i++) { var mx = -.34 + i * .018; rbox(.017, .085, .065, .002, white, mx, 1.36, pz(.065), cab); plane(.017, .085, mcbT, cab, mx, 1.36, front(.065) + .0003, true); box(.006, .016, .012, black, mx, 1.365, front(.065) + .006, cab); }
    rbox(.045, .09, .06, .003, mat(0x9aa0a4, .5, .4), -.25, 1.36, pz(.06), cab);
    rbox(.16, .1, .075, .004, mat(0xe4e5e2, .5), .06, 1.36, pz(.075), cab);
    var plcT = ctex(480, 300, function (g, w) { g.fillStyle = '#e4e5e2'; g.fillRect(0, 0, w, 300); g.fillStyle = '#2a2d30'; g.fillRect(10, 150, w - 20, 120); g.fillStyle = '#16191b'; g.font = '700 30px Arial'; g.fillText('CPU', 20, 40); g.font = '600 16px Arial'; for (var q = 0; q < 6; q++) { g.fillText('I0.' + q, 22 + q * 66, 75); g.fillText('Q0.' + q, 22 + q * 66, 128); } });
    plane(.16, .1, plcT, cab, .06, 1.36, front(.075) + .0003, true);
    var plcLed = [];
    for (i = 0; i < 12; i++) { var lm = new THREE.MeshStandardMaterial({ color: 0x1d3a22, emissive: 0x31ff6a, emissiveIntensity: 0 }); box(.007, .005, .002, lm, -.0055 + (i % 6) * .022, i < 6 ? 1.389 : 1.372, front(.075) + .001, cab); plcLed.push(lm); }
    for (i = 0; i < 16; i++) box(.0058, .05, .045, i > 12 ? mat(0x2a9d3f, .5) : i > 9 ? mat(0x2c64b8, .5) : mat(0x9aa1a6, .55), -.2 + i * .0066, .68, pz(.045), cab);

    /* kontaktör K1 + termik F1 */
    var kBody = mat(0x3b3f43, .5, .1), kFront = mat(0x4b5055, .45, .1), screwM = mat(0xcfd3d6, .25, 1);
    var kBaseT = ctex(360, 680, function (g, w, h) { g.fillStyle = '#e9ebec'; g.textAlign = 'center'; g.font = '700 26px Arial'; ['1/L1', '3/L2', '5/L3'].forEach(function (t, q) { g.fillText(t, 68 + q * 112, 30); g.fillText(['2/T1', '4/T2', '6/T3'][q], 68 + q * 112, h - 12); }); g.font = '700 22px Arial'; g.fillText('A1', 26, 100); g.fillText('A2', w - 26, h - 70); g.fillStyle = '#121416'; [62, h - 62].forEach(function (y) { for (var q = 0; q < 3; q++) g.fillRect(34 + q * 112, y - 34, 68, 68); }); });
    var kCovT = ctex(328, 368, function (g, w, h) { g.fillStyle = '#4b5055'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3f3f0'; g.fillRect(24, 22, w - 48, 150); g.fillStyle = '#16191b'; g.font = '800 64px Arial'; g.fillText('K1', 40, 90); g.font = '700 24px Arial'; g.fillText('AC-3  9 A', 150, 64); g.fillText('4 kW / 400 V', 150, 98); g.font = '600 20px Arial'; g.fillText('Uc 230 V AC', 40, 150); g.fillStyle = '#16191b'; g.fillRect(104, 220, 120, 86); });
    function screw(p, sx, sy, sz) { cyl(.0032, .002, screwM, sx, sy, sz, p, 'z', 16); box(.0048, .0008, .0006, black, sx, sy, sz + .0012, p); box(.0008, .0048, .0006, black, sx, sy, sz + .0012, p); }
    var KPOS = V(-.1, 1.02, -.157);
    var K = new THREE.Group(); K.position.copy(KPOS); cab.add(K);
    rbox(.045, .085, .06, .003, kBody, 0, 0, .03, K);
    plane(.045, .085, kBaseT, K, 0, 0, .0602);
    for (i = 0; i < 3; i++) { screw(K, -.0139 + i * .0139, .0334, .0612); screw(K, -.0139 + i * .0139, -.0334, .0612); }
    var kCover = new THREE.Group(); kCover.position.z = .06; K.add(kCover);
    rbox(.041, .046, .024, .003, kFront, 0, .0035, .012, kCover);
    plane(.041, .046, kCovT, kCover, 0, .0035, .0241, true);
    var indMat = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: .4 });
    var ind = box(.0095, .0065, .004, indMat, 0, -.0045, .022, kCover);
    var OL = V(KPOS.x, KPOS.y - .0665, KPOS.z);
    var olT = ctex(360, 360, function (g) { g.fillStyle = '#5b6066'; g.fillRect(0, 0, 360, 360); g.fillStyle = '#f3f3f0'; g.fillRect(20, 18, 130, 70); g.fillStyle = '#16191b'; g.font = '800 46px Arial'; g.fillText('F1', 38, 70); g.fillStyle = '#e9ebec'; g.font = '700 24px Arial'; g.fillText('95  96', 200, 50); g.fillText('97  98', 200, 84); g.beginPath(); g.arc(250, 190, 56, 0, 7); g.fillStyle = '#d9dcdf'; g.fill(); });
    rbox(.045, .046, .068, .003, mat(0x5b6066, .5, .1), OL.x, OL.y, OL.z + .034, cab);
    plane(.045, .046, olT, cab, OL.x, OL.y, OL.z + .0682, true);
    cyl(.0055, .006, mat(0x1e5fb4, .4), OL.x - .012, OL.y - .002, OL.z + .071, cab, 'z', 16);
    [0x6b3d1e, 0x1d1f21, 0x8a8d90].forEach(function (c, q) { cyl(.0019, .088, mat(c, .5), KPOS.x - .0139 + q * .0139, 1.106, KPOS.z + .045, cab, 'y', 8); });

    /* kapak */
    var hinge = new THREE.Group(); hinge.position.set(-W / 2, B + H / 2, D / 2); cab.add(hinge);
    var door = box(W - .005, H - .005, .025, grey, W / 2, 0, .0125, hinge);
    var DZ = .0125;
    var handle = box(.025, .14, .03, black, .43, 0, DZ + .015, door); handle.userData.act = 'door';
    label('PLCForge · Station 1', .36, .05, door, 0, .68, DZ + .001, '#2b3034', '#f1f1ef');
    function lamp(lx, ly, col, txt) {
      cyl(.03, .016, chrome, lx, ly, DZ + .008, door, 'z');
      var m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0, roughness: .25 });
      var d = new THREE.Mesh(new THREE.SphereGeometry(.022, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); d.rotation.x = Math.PI / 2; d.position.set(lx, ly, DZ + .016); door.add(d);
      label(txt, .14, .032, door, lx, ly - .06, DZ + .001); return { m: m, col: new THREE.Color(col) };
    }
    var L = { pwr: lamp(-.22, .5, 0xfff3d6, 'POWER'), run: lamp(0, .5, 0x2bd66a, 'RUNNING'), flt: lamp(.22, .5, 0xff2a20, 'E-STOP') };
    function pbtn(bx2, by, col, act, txt) { cyl(.03, .016, chrome, bx2, by, DZ + .008, door, 'z'); var c = cyl(.023, .02, mat(col, .35), bx2, by, DZ + .022, door, 'z'); c.userData = { act: act, z0: c.position.z, t: 0 }; label(txt, .14, .032, door, bx2, by - .065, DZ + .001); return c; }
    var bStart = pbtn(-.22, .26, 0x1f9d55, 'start', 'START'), bStop = pbtn(0, .26, 0xd7261e, 'stop', 'STOP');
    cyl(.065, .004, yel, .22, .26, DZ + .002, door, 'z');
    var eg = new THREE.Group(); eg.position.set(.22, .26, DZ + .004); door.add(eg); eg.userData.act = 'estop';
    cyl(.012, .03, black, 0, 0, .015, eg, 'z'); var redM = mat(0xc8161d, .35); cyl(.04, .008, redM, 0, 0, .032, eg, 'z');
    var mush = new THREE.Mesh(new THREE.SphereGeometry(.04, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), redM); mush.rotation.x = Math.PI / 2; mush.scale.set(1, .55, 1); mush.position.z = .036; eg.add(mush);
    var msTex = ctex(256, 256, function (g, w, h) { g.fillStyle = '#f2c200'; g.fillRect(0, 0, w, h); g.fillStyle = '#16191b'; g.font = '700 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0', 52, h / 2); g.fillText('I', w / 2, 46); });
    var ms = new THREE.Mesh(new THREE.BoxGeometry(.13, .13, .006), new THREE.MeshStandardMaterial({ map: msTex, roughness: .5 })); ms.position.set(.3, -.05, DZ + .003); door.add(ms); ms.userData.act = 'main';
    var msH = new THREE.Group(); msH.position.set(.3, -.05, DZ + .006); door.add(msH); msH.userData.act = 'main';
    cyl(.03, .02, mat(0xb8161d, .4), 0, 0, .01, msH, 'z'); box(.022, .1, .025, mat(0xc8161d, .4), 0, 0, .025, msH);
    label('MAIN SWITCH', .14, .032, door, .3, -.15, DZ + .001);

    /* kablo tavası + motor kablosu */
    cab.updateMatrixWorld(true);
    var top = cab.localToWorld(V(.25, 1.7, 0)), TY = 2.7, TZ = -1.05;
    box(.3, .07, Math.abs(top.z - TZ) + .3, galv, top.x, TY, (top.z + TZ) / 2);
    box(X1 + .25 - top.x, .07, .3, galv, (X1 + .25 + top.x) / 2, TY, TZ);
    var cable = new THREE.CatmullRomCurve3([V(X1 + .07, 1.02, -.92), V(X1 + .15, 1.3, -1.0), V(X1 + .12, TY - .05, TZ), V(0, TY + .02, TZ), V(top.x, TY + .02, TZ + .05), V(top.x, TY + .02, top.z - .05), V(top.x, 2.2, top.z), top]);
    var cm = new THREE.Mesh(new THREE.TubeGeometry(cable, 160, .014, 8), black); cm.castShadow = true; scene.add(cm);

    /* kutular */
    var tapeM = mat(0xd8c49a, .45), stickM = mat(0xf4f4f0, .6), boxes = [];
    function spawn(sx) {
      var w = .34 + rnd() * .12, h = .2 + rnd() * .1, d = .28 + rnd() * .12, g = new THREE.Group();
      box(w, h, d, card, 0, 0, 0, g); box(w + .002, .003, .06, tapeM, 0, h / 2 + .001, 0, g); box(.1, .065, .002, stickM, -w / 4, 0, d / 2 + .001, g);
      g.position.set(sx, TOP + h / 2, (rnd() - .5) * .14); g.rotation.y = (rnd() - .5) * .08; scene.add(g);
      boxes.push({ g: g, w: w, vx: 0, vy: 0, fall: false });
    }
    [-2.6, -1.45, -.3, .85, 2.0].forEach(spawn);
    scene.traverse(function (m) { if (m.material && m.material.isMeshStandardMaterial) m.material.envMapIntensity = .35; });

    /* ---------- kamera görünümleri ---------- */
    var CL = function (x, y, z) { return cab.localToWorld(V(x, y, z)); };
    var views = {
      genel: function () { return cam.aspect < 1 ? [V(-7.4, 2.3, .5), V(-1.6, 1.0, .7)] : [V(-7.0, 2.4, .1), V(-.6, .9, .45)]; },
      pano: function () { return S.door ? [CL(.05, 1.15, .55), CL(-.05, 1.12, -.1)] : [CL(.25, 1.25, 1.55), CL(.02, 1.02, .2)]; },
      motor: function () { return [V(4.6, 1.5, -2.4), V(3.0, .8, -.6)]; }
    };
    var tw = null;
    function go(n) {
      var v = views[n]();
      if (reduce) { cam.position.copy(v[0]); ctl.target.copy(v[1]); tw = null; return; }
      tw = { k: 0, p0: cam.position.clone(), t0: ctl.target.clone(), p1: v[0], t1: v[1] };
      wake();
    }
    ctl.addEventListener('start', function () { tw = null; });
    ctl.addEventListener('change', wake);

    /* ---------- mantık ---------- */
    function act(a) {
      if (a === 'start') { bStart.userData.t = .2; if (S.main && !S.estop) S.run = true; }
      if (a === 'stop') { bStop.userData.t = .2; S.run = false; }
      if (a === 'estop') { S.estop = !S.estop; if (S.estop) S.run = false; }
      if (a === 'main') { S.main = !S.main; if (!S.main) S.run = false; }
      if (a === 'door') { S.door = !S.door; if (S.door) go('pano'); }
      ui(); wake();
    }
    function ui() {
      if (o.ui.estop) o.ui.estop.setAttribute('aria-pressed', String(S.estop));
      if (o.ui.main) o.ui.main.setAttribute('aria-pressed', String(S.main));
      if (o.ui.door) o.ui.door.setAttribute('aria-pressed', String(S.door));
    }
    function bind(el, a) { if (el) el.addEventListener('click', function () { act(a); }); }
    bind(o.ui.start, 'start'); bind(o.ui.stop, 'stop'); bind(o.ui.estop, 'estop'); bind(o.ui.main, 'main'); bind(o.ui.door, 'door');
    Object.keys(o.ui.views || {}).forEach(function (n) { o.ui.views[n].addEventListener('click', function () { go(n); }); });

    var ray = new THREE.Raycaster(), pt = new THREE.Vector2(), down = null;
    function pick(e) {
      var r = R.domElement.getBoundingClientRect();
      pt.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pt, cam);
      var h = ray.intersectObjects(scene.children, true)[0], ob = h && h.object;
      while (ob && !ob.userData.act) ob = ob.parent;
      return ob ? ob.userData.act : null;
    }
    R.domElement.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; });
    R.domElement.addEventListener('pointerup', function (e) { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) { var a = pick(e); if (a) act(a); } down = null; });
    if (!coarse) { var hq = false; R.domElement.addEventListener('pointermove', function (e) { if (hq || down) return; hq = true; requestAnimationFrame(function () { hq = false; R.domElement.style.cursor = pick(e) ? 'pointer' : 'grab'; }); }); }

    function fit() { var w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = cam.aspect < 1 ? 52 : 40; cam.updateProjectionMatrix(); wake(); }
    var ro = new ResizeObserver(fit); ro.observe(view);

    /* ---------- döngü: yalnız görünürken ---------- */
    var clock = new THREE.Clock(), spd = 1, acc = 0, ang = 0, doorA = 0, blocked = false, T = 0, visible = false, running = false, last = {};
    function setLamp(l, on) { l.m.emissiveIntensity = on ? 2.4 : 0; l.m.color.copy(l.col).multiplyScalar(on ? 1 : .35); }
    function txt(el, v) { if (el && last[el.id] !== v) { last[el.id] = v; el.textContent = v; } }
    function tick() {
      var dt = Math.min(clock.getDelta(), .05); T += dt;
      var coil = S.main && S.run && !S.estop;
      spd += ((coil ? 1 : 0) - spd) * Math.min(1, dt * (coil ? 3 : 1.8)); if (spd < .002) spd = 0;
      var v = spd * .45;
      beltT.offset.x -= v * dt / .25; ang += v / DR * dt; hub.rotation.y = -ang;
      boxes.forEach(function (b) { var p = b.g.position; if (!b.fall) { p.x += v * dt; if (p.x > X1 + .08) { b.fall = true; b.vx = Math.max(v, .25); } } else { b.vy -= 9.8 * dt; p.x += b.vx * dt; p.y += b.vy * dt; b.g.rotation.z -= 2.2 * dt; } });
      for (var q = boxes.length - 1; q >= 0; q--) if (boxes[q].g.position.y < .28) { scene.remove(boxes[q].g); boxes.splice(q, 1); }
      acc += v * dt; if (acc > 1.15) { acc = 0; spawn(X0 + .25); }
      var nb = boxes.some(function (b) { return !b.fall && Math.abs(b.g.position.x - SX) < b.w / 2; });
      if (nb && !blocked) S.count++; blocked = nb;
      senLed.emissiveIntensity = blocked ? 2.5 : 0; beamM.opacity = blocked ? .15 : .5;
      [bStart, bStop].forEach(function (c) { c.userData.t = Math.max(0, c.userData.t - dt); c.position.z = c.userData.z0 - (c.userData.t > 0 ? .008 : 0); });
      eg.position.z += ((S.estop ? DZ - .006 : DZ + .004) - eg.position.z) * Math.min(1, dt * 14);
      msH.rotation.z += ((S.main ? 0 : Math.PI / 2) - msH.rotation.z) * Math.min(1, dt * 10);
      doorA += ((S.door ? -1.9 : 0) - doorA) * (reduce ? 1 : Math.min(1, dt * 2.6)); hinge.rotation.y = doorA;
      cabLight.intensity = Math.min(1, -doorA / 1.2) * 1.2;
      ind.position.z = coil ? .0175 : .022; indMat.color.set(coil ? 0x2a2d30 : 0xeeeeea);
      setLamp(L.pwr, S.main); setLamp(L.run, coil); setLamp(L.flt, S.main && S.estop && (reduce || T % .8 < .45));
      var io = [bStart.userData.t > 0, bStop.userData.t <= 0, !S.estop, blocked, false, false, coil, coil, S.estop, false, false, false];
      plcLed.forEach(function (m, n) { m.emissiveIntensity = S.main && io[n] ? 2 : 0; });
      if (tw) { tw.k = Math.min(1, tw.k + dt / 1.4); var e = tw.k < .5 ? 4 * Math.pow(tw.k, 3) : 1 - Math.pow(-2 * tw.k + 2, 3) / 2; cam.position.lerpVectors(tw.p0, tw.p1, e); ctl.target.lerpVectors(tw.t0, tw.t1, e); if (tw.k >= 1) tw = null; }
      ctl.update();
      var tr = document.documentElement.getAttribute('data-lang') === 'tr';
      var st = !S.main ? (tr ? 'ENERJİ YOK' : 'NO POWER') : S.estop ? (tr ? 'ACİL STOP' : 'E-STOP') : coil ? (spd > .98 ? (tr ? 'ÇALIŞIYOR' : 'RUNNING') : (tr ? 'HIZLANIYOR' : 'STARTING')) : (tr ? 'DURUYOR' : 'STOPPED');
      txt(o.chips.motor, st);
      txt(o.chips.speed, (tr ? v.toFixed(2).replace('.', ',') : v.toFixed(2)) + ' m/s');
      txt(o.chips.count, String(S.count));
      if (o.run) { o.run.classList.toggle('off', !coil); txt(o.run, coil ? 'RUN' : 'STOP'); }
      R.render(scene, cam);
    }
    function wake() { if (visible && !running) { running = true; clock.getDelta(); R.setAnimationLoop(tick); } }
    function sleep() { running = false; R.setAnimationLoop(null); }
    var inView = false;
    function vis() { visible = inView && !document.hidden; if (visible) wake(); else sleep(); }
    var io2 = new IntersectionObserver(function (en) { inView = en[0].isIntersecting; vis(); }, { threshold: .05 });
    io2.observe(view);
    document.addEventListener('visibilitychange', vis);

    ui(); fit();
    var v0 = views.genel(); cam.position.copy(v0[0]); ctl.target.copy(v0[1]); ctl.update(); R.render(scene, cam);
    return { act: act, go: go };
  }
  window.PLCStation = { init: init };
})();
