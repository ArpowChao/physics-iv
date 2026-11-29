/*
 * scene-ring.js —— 帶電圓環軸上的簡諧運動（three.js 3D，與必歐－沙伐同一套版面）
 * 半徑 R、總電量 +Q 的均勻帶電細圓環，軸上一點電荷 −q（質量 m）。
 * 軸上電場 E = kQx/(R² + x²)^{3/2}（背離圓心），−q 受力 F = −kQqx/(R² + x²)^{3/2}，指向圓心。
 * |x| ≪ R 時 F ≈ −(kQq/R³)x：簡諧運動，ω = √(kQq/(mR³))，T = 2π√(mR³/(kQq))。
 * 圓環在 y–z 平面、軸沿 x。
 */
(() => {
  const {loadThree, v: {add, mul}, vec, layout, stage} = EM.s3d;
  const {clamp, num} = EM.sceneKit;
  const KC = 8.988e9, TAU = Math.PI * 2, S = .2, SHOW = 2.6;    // S：1 cm 的畫面長度；SHOW：畫面上一個週期的秒數
  const sliders = [["R", "圓環半徑 R", 5, 20, .5, 10, "cm"], ["Q", "圓環電量 +Q", .5, 5, .1, 2, "μC"], ["q", "點電荷電量 −q（大小）", .5, 5, .1, 1, "μC"],
    ["m", "點電荷質量 m", 1, 50, 1, 10, "g"], ["A", "振幅 A（離圓心）", .5, 30, .5, 2, "cm"]];
  // SI：k Q q（N·m²）、m（kg）、R（m）
  const si = st => ({kQq: KC * st.Q * 1e-6 * st.q * 1e-6, m: st.m / 1000, R: st.R / 100, A: st.A / 100});
  const force = (s, x) => -s.kQq * x / Math.pow(s.R * s.R + x * x, 1.5);
  // 大振幅的實際週期：T = 4∫₀^A dx/v，v² = (2kQq/m)(1/√(R²+x²) − 1/√(R²+A²))；令 x = A sin u 去掉端點奇異
  function periodA(s) {
    const n = 800, c = 2 * s.kQq / s.m, invA = 1 / Math.hypot(s.R, s.A);
    const f = u => { const x = s.A * Math.sin(u), v2 = c * (1 / Math.hypot(s.R, x) - invA); return v2 > 0 ? s.A * Math.cos(u) / Math.sqrt(v2) : 0; };
    // u → π/2 時 cos u / √v2 有有限極限；用中點法避開端點
    let sum = 0; for (let k = 0; k < n; k++) sum += f((k + .5) * (Math.PI / 2) / n);
    return 4 * sum * (Math.PI / 2) / n;
  }
  function model(st) {
    const s = si(st), w0 = Math.sqrt(s.kQq / (s.m * s.R ** 3)), T0 = TAU / w0, TA = periodA(s);
    return {...s, w0, T0, TA, Fmax: 2 * s.kQq / (3 * Math.sqrt(3) * s.R * s.R)};
  }

  function mountRing(root) {
    layout(root, {
      title: "帶電圓環的簡諧運動", sub: "Ring SHM", aria: "帶電圓環與軸上點電荷的三維圖。沿軸拖曳點電荷設定振幅，拖曳空白處旋轉視角。",
      formula: `<p>圓環軸上的電場（背離圓心）：</p>
        <div class="bs-eq"><math display="block"><mrow><mi>E</mi><mo>=</mo><mfrac><mrow><mi>k</mi><mi>Q</mi><mi>x</mi></mrow><msup><mrow><mo>(</mo><msup><mi>R</mi><mn>2</mn></msup><mo>+</mo><msup><mi>x</mi><mn>2</mn></msup><mo>)</mo></mrow><mrow><mn>3</mn><mo>/</mo><mn>2</mn></mrow></msup></mfrac></mrow></math></div>
        <p>負電荷受力指向圓心；|x| ≪ R 時 F ≈ −(kQq/R³)x，是簡諧運動：</p>
        <div class="bs-eq"><math display="block"><mrow><mi>T</mi><mo>=</mo><mn>2</mn><mi>π</mi><msqrt><mfrac><mrow><mi>m</mi><msup><mi>R</mi><mn>3</mn></msup></mrow><mrow><mi>k</mi><mi>Q</mi><mi>q</mi></mrow></mfrac></msqrt></mrow></math></div>
        <p class="bs-tip">🖐 沿軸拖曳<b>點電荷</b>放手；圖中虛線是簡諧近似。</p>`,
      rows: [["x", "位置 x"], ["F", "電力 F"], ["T0", "簡諧公式 2π√(mR³/kQq)", "bs-key"], ["TA", "實際週期（振幅 A）", "bs-key bs-total"], ["r", "實際 ÷ 公式"], ["slow", "畫面速度"], ["t", "計時／已振盪幾次"]],
      sliders,
      segs: [{label: "視角", attr: "view", items: [["iso", "立體", true], ["side", "側視圖"], ["front", "沿軸看"]]}],
      toggles: [["play", "▶ 振盪", true], ["pair", "環上一對小段的力", true], ["field", "軸上電場 E", true], ["force", "電力 F", true]]
    });
    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const host = $(".bs-canvas");
    const st = {R: 10, Q: 2, q: 1, m: 10, A: 2, play: true, pair: true, field: true, force: true, view: "iso"};
    const mo = {x: st.A / 100, v: 0, t: 0, n: 0, last: 0, back: -1};
    let disposed = false, dirty = true, geoDirty = true, raf = 0, cleanup = () => {};
    const reset = (x = st.A / 100) => { mo.x = x; mo.v = 0; mo.t = 0; mo.n = 0; mo.last = 0; mo.back = -(Math.sign(x) || 1); };
    const rk4 = (s, x, v, h) => {
      const a = x => force(s, x) / s.m;
      const k1x = v, k1v = a(x), k2x = v + k1v * h / 2, k2v = a(x + k1x * h / 2), k3x = v + k2v * h / 2, k3v = a(x + k2x * h / 2), k4x = v + k3v * h, k4v = a(x + k3x * h);
      return [x + h * (k1x + 2 * k2x + 2 * k3x + k4x) / 6, v + h * (k1v + 2 * k2v + 2 * k3v + k4v) / 6];
    };
    // 實際時間 dt 換成物理時間：一個週期在畫面上固定播 SHOW 秒
    const advance = dt => {
      const m = model(st), tp = dt * m.TA / SHOW, n = 16, h = tp / n;
      for (let k = 0; k < n; k++) {
        [mo.x, mo.v] = rk4(m, mo.x, mo.v, h);
        const sg = Math.sign(mo.v); if (sg && sg !== mo.last) { if (sg === mo.back && mo.last) mo.n++; mo.last = sg; }
      }
      mo.t += tp;
    };
    const fmt = {R: 1, Q: 1, q: 1, m: 0, A: 1};
    function readouts() {
      const m = model(st), F = force(m, mo.x);
      $('[data-r="x"]').textContent = (mo.x * 100).toFixed(2) + " cm";
      $('[data-r="F"]').textContent = num(Math.abs(F)) + " N" + (Math.abs(F) < 1e-12 ? "" : F < 0 ? "（向 −x，指向圓心）" : "（向 +x，指向圓心）");
      $('[data-r="T0"]').textContent = num(m.T0) + " s";
      $('[data-r="TA"]').textContent = num(m.TA) + " s";
      $('[data-r="r"]').textContent = (m.TA / m.T0).toFixed(3) + (st.A / st.R <= .2 ? "（A ≪ R，幾乎相同）" : "（振幅大，週期變長）");
      const f = SHOW / m.TA; $('[data-r="slow"]').textContent = f > 1 ? `放慢 ${f.toFixed(f < 10 ? 1 : 0)} 倍` : `加快 ${(1 / f).toFixed(1)} 倍`;
      timer();
      for (const [id, , , , , , u] of sliders) { $(`[data-o="${id}"]`).textContent = (+st[id]).toFixed(fmt[id]) + " " + u; $(`[data-s="${id}"]`).value = st[id]; }
      for (const b of $$("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === st.view));
      for (const b of $$("[data-t]")) b.setAttribute("aria-pressed", String(!!st[b.dataset.t]));
      drawGraph();
    }
    const timer = () => { $('[data-r="t"]').textContent = `${num(mo.t)} s／${mo.n} 次`; $('[data-r="x"]').textContent = (mo.x * 100).toFixed(2) + " cm"; };
    // F–x 圖
    const cv = document.createElement("canvas"); cv.width = 560; cv.height = 200; cv.className = "bs-graph"; cv.setAttribute("aria-label", "電力對位置的圖"); $(".bs-read dl").before(cv);
    function drawGraph() {
      const m = model(st), g = cv.getContext("2d"), Wd = cv.width, H = cv.height, xr = Math.max(3 * m.R, 1.15 * m.A), mid = H / 2, amp = H / 2 - 16;
      const X = x => 30 + (x + xr) / (2 * xr) * (Wd - 40), Y = F => mid - F / m.Fmax * amp * .85;
      g.clearRect(0, 0, Wd, H); g.lineWidth = 2;
      g.strokeStyle = "#cbd5e1"; g.beginPath(); g.moveTo(30, mid); g.lineTo(Wd - 10, mid); g.moveTo(X(0), 8); g.lineTo(X(0), H - 8); g.stroke();
      g.fillStyle = "rgba(37,99,235,.08)"; g.fillRect(X(-m.A), 8, X(m.A) - X(-m.A), H - 16);
      g.save(); g.beginPath(); g.rect(30, 4, Wd - 40, H - 8); g.clip();
      g.setLineDash([6, 5]); g.strokeStyle = "#94a3b8"; g.beginPath(); g.moveTo(X(-xr), Y(m.kQq / m.R ** 3 * xr)); g.lineTo(X(xr), Y(-m.kQq / m.R ** 3 * xr)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = "#2563eb"; g.beginPath();
      for (let k = 0; k <= 240; k++) { const x = -xr + 2 * xr * k / 240; k ? g.lineTo(X(x), Y(force(m, x))) : g.moveTo(X(x), Y(force(m, x))); }
      g.stroke(); g.restore();
      g.fillStyle = "#7c3aed"; g.beginPath(); g.arc(X(mo.x), Y(force(m, mo.x)), 6, 0, TAU); g.fill();
      g.font = "600 18px system-ui"; g.fillStyle = "#2563eb"; g.fillText("F", 8, 24); g.fillStyle = "#64748b"; g.fillText("x →", Wd - 44, mid - 8);
      g.font = "600 15px system-ui"; g.fillText("±R", X(m.R) - 10, H - 4); g.fillText("±A", X(m.A) - 10, 20);
      g.strokeStyle = "#94a3b8"; g.lineWidth = 1; g.beginPath(); for (const x of [-m.R, m.R]) { g.moveTo(X(x), mid - 5); g.lineTo(X(x), mid + 5); } g.stroke();
    }
    const changed = (r = true) => { if (r) reset(); readouts(); dirty = true; };
    for (const inp of $$("[data-s]")) inp.addEventListener("input", () => { st[inp.dataset.s] = +inp.value; if (inp.dataset.s === "R") geoDirty = true; changed(); });
    for (const b of $$("[data-t]")) b.addEventListener("click", () => { st[b.dataset.t] = !st[b.dataset.t]; changed(false); });
    const api = {
      state: () => ({...st, ...model(st), x: mo.x, t: mo.t, n: mo.n}),
      set(o) { Object.assign(st, o); if ("R" in o) geoDirty = true; changed(); },
      force: x => force(model(st), x),
      // 用 RK4 數值積分量週期（給測試用）：從 x = A 靜止釋放，到速度第一次由負轉正是半個週期
      simPeriod() {
        const m = model(st); let x = m.A, v = 0, t = 0, h = m.TA / 40000, prev = 0;
        while (t < 3 * m.TA) { [x, v] = rk4(m, x, v, h); t += h; if (prev < 0 && v >= 0) return 2 * (t - h * v / (v - prev)); prev = v; }
        return NaN;
      },
      boxes: () => []
    };
    root.sceneApi = api; readouts();
    loadThree().then(() => { if (!disposed) cleanup = build(); }).catch(e => { $(".bs-loading").textContent = "3D 畫面載入失敗：" + e.message; });

    function build() {
      $(".bs-loading").remove();
      const K = stage(root, host), {T, V, VA, scene, mat, label, show, setArrow, lineGeo} = K;
      let ring = null; const plus = Array.from({length: 10}, () => label("+", "bs-pos"));
      const ringL = label("+Q", "bs-pos bs-big");
      const axis = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({color: 0x94a3b8, dashSize: .12, gapSize: .08})); scene.add(axis);
      const axisL = label("x", "bs-geo");
      const center = new T.Mesh(new T.SphereGeometry(.05, 12, 8), mat(0x334155)); scene.add(center);
      const ball = new T.Mesh(new T.SphereGeometry(.17, 28, 18), mat(0x2563eb, {roughness: .3})); scene.add(ball);
      const hit = new T.Mesh(new T.SphereGeometry(.45, 12, 8), new T.MeshBasicMaterial({visible: false})); scene.add(hit);
      const qL = label("−q", "bs-neg bs-big");
      const fA = K.arrowMesh(0x7c3aed, .04), fL = label(vec("F"), "bs-frc");
      const eArrows = Array.from({length: 12}, () => K.arrowMesh(0x60a5fa, .022));
      const eL = label(vec("E"), "bs-field");
      // 一對對稱小段（上、下）各自對 −q 的吸引力，與它們的分量
      const dTop = new T.Mesh(new T.SphereGeometry(.1, 16, 10), mat(0xf59e0b)), dBot = dTop.clone(); scene.add(dTop, dBot);
      const pA = [K.arrowMesh(0xdb2777, .025), K.arrowMesh(0xdb2777, .025)], cA = [K.arrowMesh(0xf9a8d4, .018), K.arrowMesh(0xf9a8d4, .018)];
      const pLb = label("Δq", "bs-cur"), pLt = label("Δq", "bs-cur"), pF = label("Δ" + vec("F"), "bs-ang");
      const amp = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({color: 0x2563eb, transparent: true, opacity: .45})); scene.add(amp);

      function layoutGeo() {
        const Rw = st.R * S;
        if (ring) { scene.remove(ring); ring.geometry.dispose(); }
        ring = new T.Mesh(new T.TorusGeometry(Rw, .06, 16, 160), mat(0xdc2626, {roughness: .35, metalness: .15})); ring.rotation.y = Math.PI / 2; scene.add(ring);
        plus.forEach((p, k) => { const a = TAU * k / plus.length; p.position.copy(V(0, (Rw + .28) * Math.cos(a), (Rw + .28) * Math.sin(a))); });
        ringL.position.copy(V(0, -Rw * .7, Rw * .95 + .5));
        const h = Math.max(3 * st.R, 32) * S;
        axis.geometry.dispose(); axis.geometry = lineGeo([V(-h, 0, 0), V(h, 0, 0)]); axis.computeLineDistances(); axisL.position.copy(V(h + .3, 0, 0));
        dTop.position.copy(V(0, 0, Rw)); dBot.position.copy(V(0, 0, -Rw)); pLt.position.copy(V(-.2, 0, Rw + .35)); pLb.position.copy(V(-.2, 0, -Rw - .35));
        geoDirty = false;
      }
      function update() {
        if (geoDirty) layoutGeo();
        const m = model(st), xw = mo.x * 100 * S, P = [xw, 0, 0], Pv = VA(P), Rw = st.R * S;
        ball.position.copy(Pv); hit.position.copy(Pv); qL.position.copy(VA([xw, 0, .45]));
        const Aw = st.A * S; amp.geometry.dispose(); amp.geometry = lineGeo([V(-Aw, 0, -.25), V(Aw, 0, -.25)]);
        // 電力 F（長度對最大值正規化）
        const F = force(m, mo.x), fl = F / m.Fmax * 1.6, fOn = st.force && Math.abs(fl) > .02;
        setArrow(fA, Pv, VA([xw + fl, 0, 0]), .18); fA.visible = fOn; show(fL, fOn); fL.position.copy(VA([xw + fl + Math.sign(fl) * .25, 0, .2]));
        // 軸上電場（背離圓心）
        const xs = [-3, -2.2, -1.5, -1, -.6, -.3, .3, .6, 1, 1.5, 2.2, 3].map(f => f * m.R);
        eArrows.forEach((a, k) => {
          const x = xs[k], E = KC * st.Q * 1e-6 * x / Math.pow(m.R * m.R + x * x, 1.5), Emax = 2 * KC * st.Q * 1e-6 / (3 * Math.sqrt(3) * m.R * m.R), l = E / Emax * .9;
          setArrow(a, V(x * 100 * S, 0, -.6), V(x * 100 * S + l, 0, -.6), .14); a.visible = st.field;
        });
        show(eL, st.field); eL.position.copy(V(2.2 * Rw + .3, 0, -.25));
        // 對稱一對小段：各自吸引 −q（指向該小段），垂直分量抵消、沿軸分量相加
        const pOn = st.pair; dTop.visible = dBot.visible = pOn; show(pLt, pOn); show(pLb, pOn); show(pF, pOn);
        const r = Math.hypot(xw, Rw), L = 1.3, ux = -xw / r, uz = Rw / r;
        [[uz, 0], [-uz, 1]].forEach(([z, k]) => {
          setArrow(pA[k], Pv, VA([xw + ux * L, 0, z * L]), .16); pA[k].visible = pOn;
          setArrow(cA[k], VA([xw + ux * L, 0, 0]), VA([xw + ux * L, 0, z * L]), .12); cA[k].visible = pOn && Math.abs(z * L) > .05;
        });
        pF.position.copy(VA([xw + ux * L * .6, 0, uz * L + .25]));
      }
      const views = {iso: [.55, -1, .55], side: [0, -1, .02], front: [1, -.02, .02]};
      const go = instant => {
        const d = Math.max(st.R * S * 4.2, st.A * S * 2.4) + 4, dir = views[st.view], n = Math.hypot(...dir);
        const to = VA(mul(dir, d / n)), look = V(0, 0, 0); instant ? K.jump(to, look) : K.flyTo(to, look);
      };
      for (const b of $$("[data-view]")) b.addEventListener("click", () => { st.view = b.dataset.view; readouts(); go(false); });
      go(true);
      const dragging = K.dragPoint(hit, ball, q => {
        const x = clamp(Math.round(q[0] / S * 2) / 2, -30, 30), a = Math.max(.5, Math.abs(x));
        st.A = a; reset(Math.sign(x || 1) * a / 100); readouts(); dirty = true;
      });
      let last = 0, lastR = st.R;
      const tick = time => {
        if (disposed) return; raf = requestAnimationFrame(tick);
        const dt = Math.min(.05, (time - last) / 1000 || 0); last = time;
        if (st.play && !dragging()) { advance(dt); timer(); drawGraph(); dirty = true; }
        if (st.R !== lastR) { lastR = st.R; go(false); }
        K.stepCamera();
        if (dirty || geoDirty) { update(); dirty = false; }
        K.renderer.render(scene, K.camera); K.labels.render(scene, K.camera);
      };
      raf = requestAnimationFrame(tick);
      api.project = () => K.project(ball);
      return () => K.dispose();
    }
    return () => { disposed = true; cancelAnimationFrame(raf); cleanup(); };
  }

  EM.scenes.push({id: "ring-shm", title: "帶電圓環的簡諧運動週期", sections: ["1-2"], chapter: 1,
    lead: "負電荷放在帶正電圓環的軸上，離開圓心一點點放手，會怎麼動？週期多長？",
    description: "均勻帶電圓環軸上的電場把負電荷拉回圓心：看一對對稱小段的力如何只剩沿軸分量、F–x 圖在小振幅時是直線，比較簡諧公式與大振幅的實際週期。",
    steps: ["打開「環上一對小段的力」：上下兩小段對 −q 的力，哪個分量抵消、哪個分量相加？", "振幅 A = 2 cm（A ≪ R）：實際週期和 2π√(mR³/kQq) 差多少？看 F–x 圖在這一段是不是直線。", "把 Q 或 q 加倍、m 加倍、R 加倍，週期各變成幾倍？用公式驗證。", "把振幅加大到和 R 一樣：週期變長還是變短？為什麼（看 F–x 圖）？", "如果點電荷改成正電荷，放在軸上會怎樣？"],
    takeaway: "軸上 E = kQx/(R² + x²)^{3/2}；|x| ≪ R 時負電荷受的力 F ≈ −(kQq/R³)x，做簡諧運動，T = 2π√(mR³/(kQq))。振幅變大時恢復力比線性小，週期變長。",
    full: true, space: true, mount: mountRing});
})();
