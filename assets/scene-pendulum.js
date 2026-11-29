/*
 * scene-pendulum.js —— 電場中的單擺（three.js 3D，與必歐－沙伐同一套版面）
 * 擺錘質量 m、電量 q，在重力場與均勻電場 E 中：等效重力加速度 g′ = g + qE/m。
 * 平衡位置沿 g′，擺動方程 φ'' = −(g′/L) sin φ（φ 從平衡方向量起），小角度週期 T = 2π√(L/g′)。
 * 物理座標：x 向右、z 向上；電場方向 β 是在 x–z 平面內從 +x 量起（逆時針朝 +z）的角度。
 */
(() => {
  const {loadThree, v: {add, sub, mul, len, dot}, vec, layout, stage} = EM.s3d;
  const {clamp, num} = EM.sceneKit;
  const G0 = 9.8, TAU = Math.PI * 2, S = 3;               // S：1 m 在畫面中的長度
  // 第一類完全橢圓積分 K(k)，用算術－幾何平均（AGM）
  const ellK = k => { let a = 1, b = Math.sqrt(1 - k * k); for (let i = 0; i < 40; i++) { const t = (a + b) / 2; b = Math.sqrt(a * b); a = t; } return Math.PI / (2 * a); };
  // q 用 μC、E 用 kV/m、m 用 g：qE/m 的單位剛好是 m/s²
  function model(st) {
    const ae = st.q * st.E / st.m, b = st.beta * Math.PI / 180, aE = [ae * Math.cos(b), 0, ae * Math.sin(b)];
    const geff = add([0, 0, -G0], aE), G = len(geff), u = G > 1e-9 ? mul(geff, 1 / G) : [0, 0, -1];
    const A = st.A * Math.PI / 180, ok = G > .05;
    return {ae, aE, geff, G, u, p: [-u[2], 0, u[0]], theq: Math.atan2(u[0], -u[2]) * 180 / Math.PI, ok,
      T0: TAU * Math.sqrt(st.L / G0), Ts: ok ? TAU * Math.sqrt(st.L / G) : Infinity, TA: ok ? 4 * Math.sqrt(st.L / G) * ellK(Math.sin(A / 2)) : Infinity};
  }
  const sliders = [["L", "擺長 L", .2, 2, .05, 1, "m"], ["m", "擺錘質量 m", 5, 50, 1, 10, "g"], ["q", "擺錘電量 q", -20, 20, 1, 10, "μC"],
    ["E", "電場強度 E", 0, 20, .5, 5, "kV/m"], ["beta", "電場方向 β（從 +x 量起）", 0, 355, 5, 0, "°"], ["A", "振幅 θ₀（從平衡位置量起）", 2, 60, 1, 10, "°"]];
  const eq = `<math display="block"><mrow><msup><mover><mi>g</mi><mo>→</mo></mover><mo>′</mo></msup><mo>=</mo><mover><mi>g</mi><mo>→</mo></mover><mo>+</mo><mfrac><mrow><mi>q</mi><mover><mi>E</mi><mo>→</mo></mover></mrow><mi>m</mi></mfrac></mrow></math>`;
  const per = `<math display="block"><mrow><mi>T</mi><mo>=</mo><mn>2</mn><mi>π</mi><msqrt><mfrac><mi>L</mi><msup><mi>g</mi><mo>′</mo></msup></mfrac></msqrt><mspace width="1em"/><mtext>（小角度）</mtext></mrow></math>`;

  function mountPendulum(root) {
    layout(root, {
      title: "電場中的單擺", sub: "Pendulum in E-field", aria: "電場中單擺的三維圖。拖曳擺錘設定起始位置，拖曳空白處旋轉視角。",
      formula: `<p>擺錘同時受重力 mg 與電力 qE，兩者都是定力，合起來就像一個「等效重力」：</p><div class="bs-eq">${eq}</div>
        <p>平衡位置沿著 g′ 的方向，擺動快慢由 g′ 的大小決定：</p><div class="bs-eq">${per}</div>
        <p class="bs-tip">🖐 拖曳<b>擺錘</b>到任一位置放手就開始擺；改電場方向、正負電荷，比較平衡角與週期。</p>`,
      rows: [["ae", "電力加速度 qE/m"], ["g", "等效重力 g′", "bs-key bs-total"], ["th", "平衡位置偏離鉛直"], ["Ts", "小角度週期 2π√(L/g′)", "bs-key"],
        ["TA", "實際週期（振幅 θ₀）"], ["T0", "沒有電場時 2π√(L/g)"], ["t", "計時／已擺完幾次"], ["note", "說明"]],
      sliders,
      segs: [{label: "電場方向", attr: "dir", items: [["0", "→ 向右"], ["90", "↑ 向上"], ["270", "↓ 向下"], ["45", "↗ 斜上"]]},
        {label: "視角", attr: "view", items: [["front", "正視圖", true], ["iso", "立體"]]}],
      toggles: [["play", "▶ 擺動", true], ["forces", "力：mg、qE、合力", true], ["field", "電場 E", true], ["eq", "平衡位置", true], ["ghost", "對照：沒有電場的單擺", false]]
    });
    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const host = $(".bs-canvas");
    const st = {L: 1, m: 10, q: 10, E: 5, beta: 0, A: 10, play: true, forces: true, field: true, eq: true, ghost: false, view: "front"};
    const sw = {phi: st.A * Math.PI / 180, w: 0, t: 0, n: 0, last: 0, back: -1, g: st.A * Math.PI / 180, gw: 0};   // 擺角、角速度、計時與對照擺
    let disposed = false, dirty = true, raf = 0, cleanup = () => {}, camDirty = true;
    const release = () => { const m = model(st); sw.phi = st.A * Math.PI / 180 * (Math.sign(sw.phi) || 1); sw.w = 0; sw.t = 0; sw.n = 0; sw.last = 0; sw.back = -Math.sign(sw.phi); sw.g = st.A * Math.PI / 180; sw.gw = 0; return m; };
    // RK4：φ'' = −(g′/L) sin φ
    const step = (phi, w, k, h) => {
      const f = (p) => -k * Math.sin(p);
      const a1 = f(phi), b1 = w, a2 = f(phi + b1 * h / 2), b2 = w + a1 * h / 2, a3 = f(phi + b2 * h / 2), b3 = w + a2 * h / 2, a4 = f(phi + b3 * h), b4 = w + a3 * h;
      return [phi + h * (b1 + 2 * b2 + 2 * b3 + b4) / 6, w + h * (a1 + 2 * a2 + 2 * a3 + a4) / 6];
    };
    const advance = dt => {
      const m = model(st), n = 12, h = dt / n;
      if (!m.ok) return;
      for (let k = 0; k < n; k++) {
        [sw.phi, sw.w] = step(sw.phi, sw.w, m.G / st.L, h);
        [sw.g, sw.gw] = step(sw.g, sw.gw, G0 / st.L, h);
        // 回到出發的那一端（角速度改變方向、與出發時往回擺的方向相反）算擺完一次
        const s = Math.sign(sw.w); if (s && s !== sw.last) { if (s === sw.back && sw.last) sw.n++; sw.last = s; }
      }
      sw.t += dt;
    };
    const fmt = {L: x => x.toFixed(2), m: x => x.toFixed(0), q: x => (x > 0 ? "+" : "") + x.toFixed(0), E: x => x.toFixed(1), beta: x => x.toFixed(0), A: x => x.toFixed(0)};
    function readouts() {
      const m = model(st);
      $('[data-r="ae"]').textContent = num(Math.abs(m.ae)) + " m/s²";
      $('[data-r="g"]').textContent = num(m.G) + " m/s²";
      $('[data-r="th"]').textContent = m.ok ? Math.abs(m.theq).toFixed(1) + "°" + (Math.abs(m.theq) < .05 ? "" : m.theq > 0 ? "（偏向 +x）" : "（偏向 −x）") : "—";
      $('[data-r="Ts"]').textContent = m.ok ? num(m.Ts) + " s" : "不擺動";
      $('[data-r="TA"]').textContent = m.ok ? num(m.TA) + " s" : "—";
      $('[data-r="T0"]').textContent = num(m.T0) + " s";
      $('[data-r="note"]').textContent = !m.ok ? "qE 剛好抵消 mg：g′ ≈ 0，擺錘不會擺回來" : m.u[2] > .02 ? "g′ 朝上：平衡位置在支點上方，細線會鬆，要改用輕桿" :
        Math.abs(m.G - G0) < 1e-6 ? "沒有電力，就是一般單擺" : m.G > G0 ? "g′ > g：擺得比較快，週期變短" : "g′ < g：擺得比較慢，週期變長";
      for (const [id, , , , , , u] of sliders) { $(`[data-o="${id}"]`).textContent = fmt[id](st[id]) + " " + u; $(`[data-s="${id}"]`).value = st[id]; }
      for (const b of $$("[data-dir]")) b.setAttribute("aria-pressed", String(+b.dataset.dir === st.beta));
      for (const b of $$("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === st.view));
      for (const b of $$("[data-t]")) b.setAttribute("aria-pressed", String(!!st[b.dataset.t]));
      timer();
    }
    const timer = () => { $('[data-r="t"]').textContent = `${sw.t.toFixed(2)} s／${sw.n} 次`; };
    const changed = (reset = true) => { if (reset) release(); readouts(); dirty = true; };
    for (const inp of $$("[data-s]")) inp.addEventListener("input", () => { st[inp.dataset.s] = +inp.value; if (inp.dataset.s === "L") camDirty = true; changed(); });
    for (const b of $$("[data-dir]")) b.addEventListener("click", () => { st.beta = +b.dataset.dir; changed(); });
    for (const b of $$("[data-t]")) b.addEventListener("click", () => { st[b.dataset.t] = !st[b.dataset.t]; changed(false); });
    const api = {
      state: () => ({...st, ...model(st), phi: sw.phi, t: sw.t, n: sw.n}),
      set(o) { Object.assign(st, o); if ("L" in o) camDirty = true; changed(); },
      // 數值積分量週期（給測試用）：從 φ = θ₀ 靜止釋放，量到第一次回到最大角的時間
      simPeriod() {
        const m = model(st); if (!m.ok) return Infinity;
        let phi = st.A * Math.PI / 180, w = 0, t = 0, h = m.Ts / 20000, prev = w;
        while (t < m.Ts * 3) { [phi, w] = step(phi, w, m.G / st.L, h); t += h; if (prev < 0 && w >= 0) return 2 * (t - h * w / (w - prev)); prev = w; }
        return NaN;
      },
      boxes: () => []
    };
    root.sceneApi = api; readouts();
    loadThree().then(() => { if (!disposed) cleanup = build(); }).catch(e => { $(".bs-loading").textContent = "3D 畫面載入失敗：" + e.message; });

    function build() {
      $(".bs-loading").remove();
      const K = stage(root, host), {T, V, VA, scene, mat, label, show, setArrow, lineGeo} = K;
      const pivot = [0, 0, 0];
      const bar = new T.Mesh(new T.BoxGeometry(2.4, .14, .5), mat(0x475569, {metalness: .4})); bar.position.copy(V(0, 0, .08)); scene.add(bar);
      const string = new T.Mesh(new T.CylinderGeometry(.018, .018, 1, 8), mat(0x334155)); scene.add(string);
      const bob = new T.Mesh(new T.SphereGeometry(.26, 32, 20), mat(0xdc2626, {roughness: .3})); scene.add(bob);
      const hit = new T.Mesh(new T.SphereGeometry(.6, 12, 8), new T.MeshBasicMaterial({visible: false})); scene.add(hit);
      const qLabel = label("+q", "bs-pos bs-big");
      const ghostS = new T.Mesh(new T.CylinderGeometry(.012, .012, 1, 8), new T.MeshBasicMaterial({color: 0x94a3b8, transparent: true, opacity: .55}));
      const ghostB = new T.Mesh(new T.SphereGeometry(.2, 24, 16), new T.MeshBasicMaterial({color: 0x94a3b8, transparent: true, opacity: .5})); scene.add(ghostS, ghostB);
      const ghostL = label("沒有電場", "bs-geo");
      // 平衡位置（虛線）與偏角弧
      const eqLine = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({color: 0x0f766e, dashSize: .15, gapSize: .1})); scene.add(eqLine);
      const vert = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({color: 0x94a3b8, dashSize: .12, gapSize: .1})); scene.add(vert);
      const arc = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({color: 0xdb2777})); scene.add(arc);
      const thLabel = label("", "bs-ang");
      const swing = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({color: 0xcbd5e1})); scene.add(swing);
      // 力
      const fG = K.arrowMesh(0x64748b, .035), fE = K.arrowMesh(0x7c3aed, .035), fR = K.arrowMesh(0x0f766e, .04);
      const lG = label(vec("mg"), "bs-geo"), lE = label(vec("qE"), "bs-frc"), lR = label("合力 m" + vec("g′"), "bs-tot");
      // 電場：背景一整片箭頭
      const field = new T.Group(); scene.add(field);
      const fArrows = Array.from({length: 20}, () => { const a = K.arrowMesh(0x93c5fd, .018); scene.remove(a); field.add(a); a.children.forEach(c => { c.material.transparent = true; c.material.opacity = .55; }); return a; });
      const eLabel = label(vec("E"), "bs-field bs-big");
      const tmp = new T.Vector3();

      function update() {
        const m = model(st), Lw = st.L * S, u = m.u, p = m.p;
        const pos = add(pivot, mul(add(mul(u, Math.cos(sw.phi)), mul(p, Math.sin(sw.phi))), Lw)), Pv = VA(pos);
        K.placeCyl(string, VA(pivot), Pv); bob.position.copy(Pv); hit.position.copy(Pv);
        bob.material.color.set(st.q >= 0 ? 0xdc2626 : 0x2563eb);
        qLabel.element.textContent = st.q === 0 ? "q = 0" : st.q > 0 ? "+q" : "−q"; qLabel.element.className = "bs-label bs-big " + (st.q >= 0 ? "bs-pos" : "bs-neg");
        qLabel.position.copy(VA(add(pos, mul(p, .55))));
        // 對照擺：沒有電場，平衡在正下方，放在後面一點（y = +1.2）
        const gp = [Math.sin(sw.g) * Lw, 1.2, -Math.cos(sw.g) * Lw];
        show(ghostS, st.ghost); show(ghostB, st.ghost); show(ghostL, st.ghost);
        if (st.ghost) { K.placeCyl(ghostS, V(0, 1.2, 0), VA(gp)); ghostB.position.copy(VA(gp)); ghostL.position.copy(VA(add(gp, [0, 0, -.5]))); }
        // 平衡位置
        show(eqLine, st.eq && m.ok); show(vert, st.eq); show(arc, st.eq && m.ok && Math.abs(m.theq) > .5); show(thLabel, st.eq && m.ok && Math.abs(m.theq) > .5);
        eqLine.geometry.dispose(); eqLine.geometry = lineGeo([VA(pivot), VA(mul(u, Lw * 1.12))]); eqLine.computeLineDistances();
        vert.geometry.dispose(); vert.geometry = lineGeo([VA(pivot), VA([0, 0, -Lw * 1.12])]); vert.computeLineDistances();
        const r = Math.min(.9, Lw * .35), a0 = -Math.PI / 2, a1 = Math.atan2(u[2], u[0]);
        let da = a1 - a0; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        arc.geometry.dispose(); arc.geometry = lineGeo(Array.from({length: 33}, (_, k) => { const a = a0 + da * k / 32; return V(r * Math.cos(a), 0, r * Math.sin(a)); }));
        const am = a0 + da / 2; thLabel.position.copy(V((r + .35) * Math.cos(am), 0, (r + .35) * Math.sin(am))); thLabel.element.textContent = Math.abs(m.theq).toFixed(1) + "°";
        // 擺動範圍（灰弧）
        const A = st.A * Math.PI / 180;
        swing.geometry.dispose(); swing.geometry = lineGeo(Array.from({length: 41}, (_, k) => { const f = -A + 2 * A * k / 40; return VA(mul(add(mul(u, Math.cos(f)), mul(p, Math.sin(f))), Lw)); }));
        show(swing, m.ok);
        // 力：長度與加速度成正比（重力 g 畫成 1.3）
        const fs = 1.3 / G0, on = st.forces;
        setArrow(fG, Pv, VA(add(pos, [0, 0, -G0 * fs])), .2); fG.visible = on; show(lG, on); lG.position.copy(VA(add(pos, [.25, 0, -G0 * fs - .2])));
        const eOn = on && Math.abs(m.ae) > 1e-6;
        setArrow(fE, Pv, VA(add(pos, mul(m.aE, fs))), .2); fE.visible = eOn; show(lE, eOn); lE.position.copy(VA(add(pos, mul(m.aE, fs * 1.15 + .25 / Math.max(Math.abs(m.ae), 1e-9)))));
        const rOn = on && eOn && m.ok;
        setArrow(fR, Pv, VA(add(pos, mul(m.geff, fs))), .22); fR.visible = rOn; show(lR, rOn); lR.position.copy(VA(add(pos, mul(m.geff, fs + .3 / m.G))));
        // 電場箭頭
        const fOn = st.field && st.E > 0, b = st.beta * Math.PI / 180, e = [Math.cos(b), 0, Math.sin(b)];
        field.visible = fOn; show(eLabel, fOn);
        let k = 0;
        for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
          const c = [(-2 + i) * Lw * .42, 2.2, -Lw * (.05 + j * .33)];
          setArrow(fArrows[k++], VA(add(c, mul(e, -.45))), VA(add(c, mul(e, .45))), .16);
        }
        eLabel.position.copy(VA([2 * Lw * .42 + .6, 2.2, -Lw * .05]));
      }
      const views = {front: [0, -1, .02], iso: [.55, -1, .5]};
      const go = instant => {
        const Lw = st.L * S, target = [0, 0, -Lw * .55], d = Lw * 2.3 + 4.5, dir = views[st.view], n = Math.hypot(...dir);
        const to = VA(add(target, mul(dir, d / n))), look = VA(target);
        instant ? K.jump(to, look) : K.flyTo(to, look);
      };
      for (const b of $$("[data-view]")) b.addEventListener("click", () => { st.view = b.dataset.view; readouts(); go(false); });
      go(true); camDirty = false;
      const dragging = K.dragPoint(hit, bob, q => {
        const m = model(st), rel = q;          // 支點在原點
        const phi = Math.atan2(dot(rel, m.p), dot(rel, m.u)), deg = clamp(Math.round(Math.abs(phi) * 180 / Math.PI), 2, 60);
        st.A = deg; sw.phi = Math.sign(phi || 1) * deg * Math.PI / 180; sw.w = 0; sw.t = 0; sw.n = 0; sw.last = 0; sw.back = -Math.sign(sw.phi); sw.g = st.A * Math.PI / 180; sw.gw = 0;
        readouts(); dirty = true;
      });
      let last = 0;
      const tick = time => {
        if (disposed) return; raf = requestAnimationFrame(tick);
        const dt = Math.min(.05, (time - last) / 1000 || 0); last = time;
        if (st.play && !dragging()) { advance(dt); timer(); dirty = true; }
        if (camDirty) { go(false); camDirty = false; }
        K.stepCamera();
        if (dirty) { update(); dirty = false; }
        K.renderer.render(scene, K.camera); K.labels.render(scene, K.camera);
      };
      raf = requestAnimationFrame(tick);
      api.project = () => K.project(bob);
      return () => K.dispose();
    }
    return () => { disposed = true; cancelAnimationFrame(raf); cleanup(); };
  }

  EM.scenes.push({id: "efield-pendulum", title: "電場中的單擺", sections: ["1-2"], chapter: 1,
    lead: "帶電的擺錘放進均勻電場，平衡位置會偏到哪裡？擺得比較快還是比較慢？",
    description: "擺錘受重力與電力，等效重力 g′ = g + qE/m（向量和）。改電場方向、強度與電荷正負，看平衡角、等效重力與週期，並和沒有電場的單擺對照。",
    steps: ["電場向右：平衡位置偏離鉛直幾度？用 tan θ = qE/mg 驗算。週期比沒有電場時長還是短？", "電場向上、正電荷：週期怎麼變？把 E 加大到 qE = mg 會發生什麼事？", "電場向下：週期變長還是變短？把電荷改成負的呢？", "電場向右時，擺錘是繞哪個位置擺動？打開「對照」，比較兩個擺的週期。", "把振幅加大到 40°以上：實際週期和小角度公式差多少？"],
    takeaway: "重力與電力都是定力，合成等效重力 g′ = g + qE/m（向量和）：平衡位置沿著 g′，小角度週期 T = 2π√(L/g′)。g′ 變大週期變短，g′ 變小週期變長。",
    full: true, space: true, mount: mountPendulum});
})();
