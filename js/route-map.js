// 3D route map. Data is in metres: x = east, y = north. In the scene: x = east, y = up, z = south.
// Loaded by index.html only when the map section is close to the screen.
{
const T = window.THREE, D = window.ROUTE_DATA;
const root = document.getElementById('map'), stage = root.querySelector('.stage'), $ = q => root.querySelector(q);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = { ink: '#0d0b08', ground: '#17130e', road: '#4a4031', rail: '#2b251c', plaza: '#241f17', park: '#2a3018', tree: '#4b5428',
  building: '#6b5f4e', landmark: '#c9822f', lime: '#e9f76b', cream: '#f3ece0', back: '#ff9a3d' };

const mat = (color, o) => new T.MeshLambertMaterial({ color, side: T.DoubleSide, ...o });
const glow = (color, o) => new T.MeshBasicMaterial({ color, side: T.DoubleSide, fog: false, ...o });
const outline = (a, from) => { const p = []; for (let i = from; i < a.length; i += 2) p.push(new T.Vector2(a[i] / 2, a[i + 1] / 2)); return p; };
const addMesh = (scene, pos, m, col) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const o = new T.Mesh(g, m); scene.add(o); return o;
};
const faceUp = m => { m.geometry.attributes.normal.array.forEach((_, i, n) => n[i] = i % 3 === 1 ? 1 : 0); m.receiveShadow = true; return m; };
// a strip of constant width along a line
const strip = (p, w, y, v) => {
  const L = [], R = [];
  p.forEach((c, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
    let x = b.x - a.x, z = b.y - a.y; const l = Math.hypot(x, z) || 1; x /= l; z /= l;
    L.push([c.x - z * w / 2, y, -(c.y + x * w / 2)]); R.push([c.x + z * w / 2, y, -(c.y - x * w / 2)]);
  });
  for (let i = 1; i < p.length; i++) v.push(...L[i - 1], ...R[i - 1], ...R[i], ...L[i - 1], ...R[i], ...L[i]);
};

function buildCity(scene) {
  scene.add(new T.HemisphereLight('#fff3dd', '#3a2f22', .55));
  const sun = new T.DirectionalLight('#ffd9a0', .75); sun.position.set(700, 520, 250);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = 1.5;
  Object.assign(sun.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 10, far: 2400 }); scene.add(sun);

  const ground = new T.Mesh(new T.PlaneGeometry(9000, 9000), mat(C.ground));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const flat = (kind, color, y) => {
    const v = [];
    for (const a of D.green) if (a[0] === kind) { const p = outline(a, 1);
      for (const f of T.ShapeUtils.triangulateShape(p, [])) for (const i of f) v.push(p[i].x, y, -p[i].y); }
    faceUp(addMesh(scene, v, mat(color)));
  };
  flat(2, C.plaza, .25); flat(1, C.park, .4);
  let v = []; for (const a of D.roads) strip(outline(a, 1), a[0], .6, v); faceUp(addMesh(scene, v, mat(C.road)));
  v = []; for (const a of D.rails) strip(outline(a, 0), 1.1, .5, v); faceUp(addMesh(scene, v, mat(C.rail)));

  // buildings, all in one mesh; the college is lime, other landmarks amber
  const tint = [C.building, C.lime, ...Array(5).fill(C.landmark)].map(c => new T.Color(c)), col = []; v = [];
  for (const a of D.buildings) {
    const p = outline(a, 2), h = a[0], c = tint[a[1]]; if (p.length < 3) continue;
    if (T.ShapeUtils.isClockWise(p)) p.reverse();
    const n0 = v.length;
    p.forEach((q, i) => { const s = p[(i + 1) % p.length];
      v.push(q.x, 0, -q.y, s.x, 0, -s.y, s.x, h, -s.y, q.x, 0, -q.y, s.x, h, -s.y, q.x, h, -q.y); });
    for (const f of T.ShapeUtils.triangulateShape(p, [])) for (const i of f) v.push(p[i].x, h, -p[i].y);
    for (let i = n0; i < v.length; i += 3) col.push(c.r, c.g, c.b);
  }
  const city = addMesh(scene, v, mat('#ffffff', { vertexColors: true }), col); city.castShadow = city.receiveShadow = true;

  const M = new T.Matrix4(), crown = new T.InstancedMesh(new T.IcosahedronGeometry(3.6, 1), mat(C.tree), D.trees.length);
  D.trees.forEach(([x, y], i) => crown.setMatrixAt(i, M.makeTranslation(x, 5, -y))); crown.castShadow = true; scene.add(crown);
}

function makePath() {
  const R = D.route.map(([x, y]) => new T.Vector2(x, y)), cum = [0];
  for (let i = 1; i < R.length; i++) cum.push(cum[i - 1] + R[i].distanceTo(R[i - 1]));
  const total = cum[cum.length - 1];
  const at = s => { s = Math.max(0, Math.min(total, s)); let i = 1; while (i < R.length - 1 && cum[i] < s) i++;
    const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = R[i - 1], b = R[i];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  const part = (s0, s1) => { const o = [at(s0)]; cum.forEach((c, i) => { if (c > s0 + .5 && c < s1 - .5) o.push(R[i]); }); o.push(at(s1)); return o; };
  return { total, at, part };
}

function buildRoute(scene, { total, at, part }) {
  const line = (s0, s1, color) => {
    const v = []; strip(part(s0, s1), 10, 1.6, v);
    const m = addMesh(scene, v, glow(color)); m.renderOrder = 2;
    // faint copy that shows through buildings
    const g = new T.Mesh(m.geometry, glow(color, { transparent: true, opacity: .4, depthTest: false })); g.renderOrder = 3; scene.add(g);
  };
  line(D.turn, total, C.back); line(0, D.turn, C.lime);
  const v = [];
  for (let s = 35; s < total - 20; s += 55) { const p = at(s), c = Math.cos(p.a), n = Math.sin(p.a);
    const q = (f, l) => [p.x + c * f - n * l, 2.1, -(p.y + n * f + c * l)];
    v.push(...q(4.5, 0), ...q(-3, 2.6), ...q(-1, 0), ...q(4.5, 0), ...q(-1, 0), ...q(-3, -2.6)); }
  addMesh(scene, v, glow(C.ink)).renderOrder = 3;

  const box = (w, h, d, c, x, y, z, to) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; to.add(m); };
  // start arch
  const p = at(6), arch = new T.Group(); arch.position.set(p.x, 0, -p.y); arch.rotation.y = p.a; scene.add(arch);
  box(2, 20, 2, C.cream, 0, 10, -8, arch); box(2, 20, 2, C.cream, 0, 10, 17, arch);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) box(2.2, 3, 3, (i + r) % 2 ? C.cream : C.ink, 0, 18 + r * 3, -7.5 + i * 3, arch);
  // flags at Kurla Carshed and Al Barkat School
  for (const i of [4, 5]) { const q = at(D.stops[i].s), g = new T.Group(); g.position.set(q.x, 0, -q.y); scene.add(g);
    box(1.6, 46, 1.6, C.cream, 0, 23, 0, g);
    const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute([0, 46, 0, 0, 29, 0, -25, 37.5, 0], 3));
    g.add(new T.Mesh(f, glow(C.lime))); }
  // Holy Cross
  const h = at(D.stops[1].s); box(3, 30, 3, C.cream, h.x - 14, 15, -h.y - 14, scene); box(16, 3, 3, C.cream, h.x - 14, 22, -h.y - 14, scene);
}

function buildRunners(scene, at) {
  const N = 22, M = new T.Matrix4(), cols = [C.cream, C.lime, '#ffffff', C.back].map(c => new T.Color(c));
  const body = new T.InstancedMesh(new T.CylinderGeometry(1.9, 1, 7, 8), glow('#fff'), N), head = new T.InstancedMesh(new T.SphereGeometry(1.5, 10, 8), glow('#b87750'), N);
  for (let i = 0; i < N; i++) body.setColorAt(i, cols[i % 4]);
  body.frustumCulled = head.frustumCulled = false; scene.add(body, head);
  return (s, moving) => {
    for (let i = 0; i < N; i++) { const p = at(s - Math.floor(i / 2) * 5 - (i * 7 % 5) * .5), l = i % 2 ? 2 : -2, b = moving ? Math.abs(Math.sin(s * .16 + i * 1.7)) * 1.3 : 0;
      const x = p.x - Math.sin(p.a) * l, z = -(p.y + Math.cos(p.a) * l);
      body.setMatrixAt(i, M.makeTranslation(x, 5.5 + b, z)); head.setMatrixAt(i, M.makeTranslation(x, 10.5 + b, z)); }
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
  };
}

// labels sit in the page above the canvas and dodge each other
function makeLabels(at) {
  const st = i => at(D.stops[i].s), P = (p, h, t, k) => ({ x: p.x, y: p.y, h, t, k });
  const lab = [P(st(0), 30, 'Start & finish: DBCL', 1), P(st(4), 54, 'Kurla Carshed', 1), P(st(5), 54, 'Al Barkat School', 1), P(st(1), 36, 'Holy Cross Church', 1),
    P({ x: -92, y: -198 }, 30, 'City Care Hospital'), P({ x: -37, y: -250 }, 20, 'Kohinoor School')];
  const els = lab.map(l => { const b = document.createElement('b'); b.textContent = l.t; if (l.k) b.className = 'k'; $('.labels').append(b); return b; });
  const V = new T.Vector3(); let sizes = [];
  return {
    measure: () => { sizes = els.map(e => [e.offsetWidth, e.offsetHeight]); },
    place: (cam, W, H) => { const used = [];
      lab.forEach((l, i) => { V.set(l.x, l.h, -l.y).project(cam); const [w, h] = sizes[i];
        let x = (V.x + 1) / 2 * W - w / 2, y = (1 - V.y) / 2 * H - h - 4; const cx = x + w / 2;
        let ok = V.z < 1 && cx > -20 && cx < W + 20 && y > -h && y < H;
        x = Math.max(6, Math.min(W - w - 6, x));
        for (let n = 0; ok && n < 4; n++) { const u = used.find(u => x < u[0] + u[2] + 4 && x + w + 4 > u[0] && y < u[1] + u[3] + 3 && y + h + 3 > u[1]); if (!u) break; if (n === 3) ok = false; y = u[1] - h - 4; }
        els[i].style.visibility = ok ? 'visible' : 'hidden';
        if (ok) { used.push([x, y, w, h]); els[i].style.transform = `translate(${x | 0}px,${y | 0}px)`; } }); }
  };
}

function start() {
  T.ColorManagement.legacyMode = false; // hex colours are sRGB
  const gl = new T.WebGLRenderer({ antialias: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.outputEncoding = T.sRGBEncoding;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
  stage.prepend(gl.domElement);
  const scene = new T.Scene(); scene.background = new T.Color(C.ink); scene.fog = new T.Fog(C.ink, 1300, 2900);
  const cam = new T.PerspectiveCamera(38, 1, 5, 6000), ctl = new T.OrbitControls(cam, gl.domElement);
  ctl.enableDamping = !calm; ctl.maxPolarAngle = 1.45; ctl.minDistance = 70; ctl.maxDistance = 2600; ctl.screenSpacePanning = false;
  // never trap page scrolling: a vertical swipe or plain wheel scrolls the page; pinch or ctrl + wheel zooms
  gl.domElement.style.touchAction = 'pan-y';
  stage.addEventListener('wheel', e => { if (!e.ctrlKey) e.stopPropagation(); }, { capture: true, passive: true });

  const path = makePath(), { total, at } = path;
  buildCity(scene); buildRoute(scene, path);
  const run = buildRunners(scene, at), labels = makeLabels(at);
  // a dot that keeps its size on screen, so the pack is easy to spot from far away
  const dot = new T.Group(), ball = (r, c, o) => { const m = new T.Mesh(new T.SphereGeometry(r, 24, 16), glow(c, { depthTest: false, transparent: true })); m.renderOrder = o; dot.add(m); };
  ball(1.35, C.ink, 5); ball(1, '#ffffff', 6); scene.add(dot);

  let W, H, fly = null, mode = 'whole', s = 0, playing = false, last = 0, dirty = true, raf = 0, heading = null;
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const go = (pos, tgt, ms = 900) => {
    if (calm || !ms) { cam.position.copy(pos); ctl.target.copy(tgt); ctl.update(); fly = null; }
    else fly = { a: cam.position.clone(), b: pos, c: ctl.target.clone(), d: tgt, t: 0, ms };
    dirty = true; wake(); };
  const tabs = [...root.querySelectorAll('[data-view]')];
  const setMode = m => { mode = m; tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.view === m)); };
  const fit = (w, h) => { const t = Math.tan(cam.fov * Math.PI / 360); return Math.max(h / 2 / t, w / 2 / t / cam.aspect); };
  const chase = () => { const p = at(s), q = at(Math.min(total, s + 45)), b = at(Math.max(0, s - 45)), k = W / H < 1 ? 1.25 : 1;
    const a = Math.atan2(q.y - b.y, q.x - b.x); if (heading === null || calm) heading = a;
    const d = a - heading; heading += Math.atan2(Math.sin(d), Math.cos(d)) * .04;
    const c = Math.cos(heading), n = Math.sin(heading);
    return [new T.Vector3(p.x - c * 130 * k, 88 * k, -(p.y - n * 130 * k)), new T.Vector3(p.x + c * 35, 4, -(p.y + n * 35))]; };
  const view = (m, ms) => { setMode(m);
    if (m === 'whole') { const d = fit(850, 1200); go(new T.Vector3(75, d * .76, 15 - d * .65), new T.Vector3(75, 0, 15), ms); }
    if (m === 'top') { const d = fit(780, 1560); go(new T.Vector3(75, d, 69), new T.Vector3(75, 0, 70), ms); }
    if (m === 'follow') { heading = null; go(...chase(), ms); } };
  tabs.forEach(b => b.onclick = () => view(b.dataset.view));
  ctl.addEventListener('start', () => { fly = null; setMode(''); });
  ctl.addEventListener('change', () => { dirty = true; wake(); });

  const pos = $('.pos'), play = $('.play'), stops = [...document.querySelectorAll('.stops button')];
  pos.max = Math.round(total);
  pos.style.setProperty('--turn', D.turn / total * 100 + '%');
  const show = () => { run(s, playing); pos.value = s; pos.setAttribute('aria-valuetext', Math.round(s / total * 100) + '% of the route');
    let c = 0; stops.forEach((b, i) => { if (s >= +b.dataset.s - 2) c = i; });
    stops.forEach((b, i) => b.classList.toggle('on', i === c)); dirty = true; wake(); };
  const setPlay = p => { playing = p; play.textContent = p ? 'Pause' : 'Play'; last = 0; show(); };
  play.onclick = () => { if (!playing && s >= total - 1) s = 0; setPlay(!playing); };
  pos.oninput = () => { s = +pos.value; show(); if (mode === 'follow') go(...chase(), 0); };
  const visit = b => { setPlay(false); s = Math.min(total, +b.dataset.s); show(); setMode('');
    const p = at(s), k = W / H < 1 ? 1.35 : 1; go(new T.Vector3(p.x + 40 * k, 230 * k, -p.y - 270 * k), new T.Vector3(p.x, 8, -p.y));
    root.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); };
  stops.forEach(b => b.onclick = () => visit(b));

  // draws only when something changes, so an idle map costs nothing
  function tick(now) { raf = 0; const dt = last ? Math.min(60, now - last) : 16; last = now;
    if (playing) { s += dt / 1000 * total / 60; if (s >= total) { s = total; setPlay(false); } show(); }
    if (fly) { fly.t = Math.min(1, fly.t + dt / fly.ms); const e = fly.t < .5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      cam.position.lerpVectors(fly.a, fly.b, e); ctl.target.lerpVectors(fly.c, fly.d, e); if (fly.t === 1) fly = null; dirty = true; wake(); }
    else if (mode === 'follow' && playing) { const [p, t] = chase(); cam.position.copy(p); ctl.target.copy(t); }
    ctl.update();
    if (dirty) { dirty = false; const p = at(s); dot.position.set(p.x, 12, -p.y);
      const far = cam.position.distanceTo(dot.position); dot.visible = far > 420; dot.scale.setScalar(far / 130); gl.render(scene, cam); labels.place(cam, W, H); }
    if (playing) wake(); else if (!raf) last = 0; }
  let first = true;
  const size = () => { W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    gl.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); labels.measure();
    if (first || mode === 'whole' || mode === 'top') view(mode || 'whole', 0); first = false; dirty = true; wake(); };
  new ResizeObserver(size).observe(stage); document.fonts?.ready.then(size);
  gl.shadowMap.needsUpdate = true; size(); show(); $('.msg').remove();

  // runs once by itself when first seen, and pauses off screen
  let auto = !calm;
  new IntersectionObserver(([e]) => { if (e.isIntersecting && auto) { auto = false; if (s === 0) setPlay(true); } else if (!e.isIntersecting && playing) setPlay(false); }, { threshold: .5 }).observe(stage);
}
try { start(); } catch { $('.msg').textContent = 'The 3D map needs a newer browser. The stops are listed above.'; root.querySelector('.bar').remove(); }
}
