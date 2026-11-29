/*
 * scene-ring.js —— 帶電圓環：單一小段（點電荷）的電場、總電場、近場與遠場，以及軸上的簡諧運動（three.js 3D，與必歐－沙伐同一套版面）
 * 半徑 R、總電量 +Q 的均勻帶電細圓環切成 N 小段，每段 Δq = Q/N 當成點電荷：ΔE = kΔq r/r³（向量）。
 * 軸上各小段的垂直分量兩兩抵消，沿軸分量相同：E = N·kΔq x/r³ = kQx/(R² + x²)^{3/2}（背離圓心）。
 * 近場 |x| ≪ R：E ≈ kQx/R³（線性）；遠場 |x| ≫ R：E ≈ kQ/x²（像圓心一個點電荷 Q）。
 * 軸上點電荷 −q（質量 m）受力 F = −qE 指向圓心，小振幅時 T = 2π√(mR³/(kQq))。
 * 圓環在 y–z 平面、軸沿 x。
 */
(() => {
  const {loadThree, v: {add, mul, len}, vec, layout, stage} = EM.s3d;
  const {clamp, num} = EM.sceneKit;
  const KC = 8.988e9, TAU = Math.PI * 2, S = .2, SHOW = 2.6, AMAX = 60;   // S：1 cm 的畫面長度；SHOW：畫面上一個週期的秒數
  const sliders = [["R", "圓環半徑 R", 5, 20, .5, 10, "cm"], ["Q", "圓環電量 +Q", .5, 5, .1, 2, "μC"], ["N", "切成幾小段 N", 2, 36, 1, 8, "段"],
    ["phi", "選取小段的位置", 0, 355, 5, 90, "°"], ["A", "振幅 A（離圓心）", .5, AMAX, .5, 2, "cm"],
    ["q", "點電荷電量 −q（大小）", .5, 5, .1, 1, "μC"], ["m", "點電荷質量 m", 1, 50, 1, 10, "g"]];
  // SI：k Q q（N·m²）、kQ（N·m²/C）、m（kg）、R（m）
  const si = st => ({kQ: KC * st.Q * 1e-6, kQq: KC * st.Q * 1e-6 * st.q * 1e-6, m: st.m / 1000, R: st.R / 100, A: st.A / 100});
  const fieldAxis = (s, x) => s.kQ * x / Math.pow(s.R * s.R + x * x, 1.5);      // 總電場（沿 x）
  const force = (s, x) => -s.kQq * x / Math.pow(s.R * s.R + x * x, 1.5);
  // 一小段（角度 a）在軸上 x 處的電場向量（SI），小段位置 (0, R cos a, R sin a)
  const elemField = (s, N, x, a) => { const r = [x, -s.R * Math.cos(a), -s.R * Math.sin(a)], d = len(r); return mul(r, s.kQ / N / (d * d * d)); };
  // 大振幅的實際週期：T = 4∫₀^A dx/v，v² = (2kQq/m)(1/√(R²+x²) − 1/√(R²+A²))；令 x = A sin u 去掉端點奇異
  function periodA(s) {
    const n = 800, c = 2 * s.kQq / s.m, invA = 1 / Math.hypot(s.R, s.A);
    const f = u => { const x = s.A * Math.sin(u), v2 = c * (1 / Math.hypot(s.R, x) - invA); return v2 > 0 ? s.A * Math.cos(u) / Math.sqrt(v2) : 0; };
    let sum = 0; for (let k = 0; k < n; k++) sum += f((k + .5) * (Math.PI / 2) / n);
    return 4 * sum * (Math.PI / 2) / n;
  }
  function model(st) {
    const s = si(st), w0 = Math.sqrt(s.kQq / (s.m * s.R ** 3)), T0 = TAU / w0, TA = periodA(s);
    return {...s, w0, T0, TA, Fmax: 2 * s.kQq / (3 * Math.sqrt(3) * s.R * s.R), Emax: 2 * s.kQ / (3 * Math.sqrt(3) * s.R * s.R)};
  }
  const region = r => r < .3 ? "近場" : r > 3 ? "遠場" : "過渡區";

  function mountRing(root) {
    layout(root, {
      title: "帶電圓環的電場", sub: "Ring", aria: "帶電圓環與軸上點電荷的三維圖。沿軸拖曳點電荷改變位置，拖曳空白處旋轉視角。",
      formula: `<p>把圓環切成 N 小段，每段 Δq 都當成點電荷；垂直分量兩兩抵消，沿軸分量相加：</p>
        <div class="bs-eq"><math display="block"><mrow><mi>E</mi><mo>=</mo><mo>∑</mo><mfrac><mrow><mi>k</mi><mi mathvariant="normal">Δ</mi><mi>q</mi></mrow><msup><mi>r</mi><mn>2</mn></msup></mfrac><mfrac><mi>x</mi><mi>r</mi></mfrac><mo>=</mo><mfrac><mrow><mi>k</mi><mi>Q</mi><mi>x</mi></mrow><msup><mrow><mo>(</mo><msup><mi>R</mi><mn>2</mn></msup><mo>+</mo><msup><mi>x</mi><mn>2</mn></msup><mo>)</mo></mrow><mrow><mn>3</mn><mo>/</mo><mn>2</mn></mrow></msup></mfrac></mrow></math></div>
        <p>近場 E ≈ kQx/R³（線性 → 簡諧運動）；遠場 E ≈ kQ/x²（像一個點電荷 Q）。</p>
        <div class="bs-eq"><math display="block"><mrow><mi>T</mi><mo>=</mo><mn>2</mn><mi>π</mi><msqrt><mfrac><mrow><mi>m</mi><msup><mi>R</mi><mn>3</mn></msup></mrow><mrow><mi>k</mi><mi>Q</mi><mi>q</mi></mrow></mfrac></msqrt></mrow></math></div>
        <p class="bs-tip">🖐 沿軸拖曳<b>點電荷</b>（或關掉振盪、用振幅滑桿）把它拉到近處或遠處比較。</p>`,
      rows: [["x", "位置 x"], ["dE", "一小段 ΔE／ΔEₓ"], ["E", "總電場 E", "bs-key bs-total"],
        ["far", "E ÷ kQ/x²（點電荷）"], ["near", "E ÷ kQx/R³（線性）"], ["T", "週期 公式／實際", "bs-key"], ["t", "計時"]],
      sliders,
      segs: [{label: "圖", attr: "graph", items: [["lin", "F–x 圖", true], ["log", "log |E|–log x"]]},
        {label: "視角", attr: "view", items: [["iso", "立體", true], ["side", "側視圖"], ["front", "沿軸看"]]}],
      toggles: [["play", "▶ 振盪", true], ["one", "單一小段 ΔE", true], ["all", "所有小段 ΔE", false], ["total", "總電場 E", true],
        ["point", "點電荷近似（Q 在圓心）", false], ["field", "軸上電場分布", true], ["force", "電力 F", false]]
    });
    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const host = $(".bs-canvas");
    const st = {R: 10, Q: 2, N: 8, phi: 90, A: 2, q: 1, m: 10, play: true, one: true, all: false, total: true, point: false, field: true, force: false, view: "iso", graph: "lin"};
    const mo = {x: st.A / 100, v: 0, t: 0, n: 0, last: 0, back: -1};
    let disposed = false, dirty = true, geoDirty = true, camDirty = false, raf = 0, cleanup = () => {};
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
    // 在位置 x 的各種電場（SI）
    const fields = (m, x) => {
      const a = st.phi * Math.PI / 180, dE = elemField(m, st.N, x, a), E = fieldAxis(m, x);
      const Ept = Math.abs(x) > 1e-9 ? Math.sign(x) * m.kQ / (x * x) : Infinity, Elin = m.kQ * x / m.R ** 3;
      return {a, dE, E, Ept, Elin};
    };
    const fmt = {R: 1, Q: 1, N: 0, phi: 0, A: 1, q: 1, m: 0};
    const dirTxt = v => Math.abs(v) < 1e-15 ? "" : v > 0 ? "（+x）" : "（−x）";
    function live() {
      const m = model(st), f = fields(m, mo.x), r = Math.abs(mo.x) / m.R;
      $('[data-r="x"]').textContent = `${(mo.x * 100).toFixed(1)} cm＝${r.toFixed(2)}R（${region(r)}）`;
      $('[data-r="dE"]').textContent = `${num(len(f.dE))}／${num(f.dE[0])}`;
      $('[data-r="E"]').textContent = num(Math.abs(f.E)) + " N/C" + dirTxt(f.E) + "＝N×ΔEₓ";
      $('[data-r="far"]').textContent = isFinite(f.Ept) ? (f.E / f.Ept).toFixed(3) + (r > 3 ? " ≈ 1" : "") : "—";
      $('[data-r="near"]').textContent = Math.abs(f.Elin) > 1e-12 ? (f.E / f.Elin).toFixed(3) + (r < .3 ? " ≈ 1" : "") : "—";
      const k = SHOW / m.TA;
      $('[data-r="t"]').textContent = `${num(mo.t)} s・${mo.n} 次（${k > 1 ? "放慢" : "加快"} ${(k > 1 ? k : 1 / k).toFixed(k > 1 && k < 10 ? 1 : 0)} 倍）`;
      drawGraph();
    }
    function readouts() {
      const m = model(st);
      $('[data-r="T"]').textContent = `${num(m.T0)}／${num(m.TA)} s`;
      live();
      for (const [id, , , , , , u] of sliders) { $(`[data-o="${id}"]`).textContent = (+st[id]).toFixed(fmt[id]) + " " + u; $(`[data-s="${id}"]`).value = st[id]; }
      for (const b of $$("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === st.view));
      for (const b of $$("[data-graph]")) b.setAttribute("aria-pressed", String(b.dataset.graph === st.graph));
      for (const b of $$("[data-t]")) b.setAttribute("aria-pressed", String(!!st[b.dataset.t]));
    }
    // 圖：F–x（線性），或 log |E|–log(x/R)（近場斜率 +1、遠場斜率 −2）
    const cv = document.createElement("canvas"); cv.width = 560; cv.height = 180; cv.className = "bs-graph"; cv.setAttribute("aria-label", "電力或電場對位置的圖"); $(".bs-read dl").before(cv);
    function drawGraph() {
      const m = model(st), g = cv.getContext("2d"), Wd = cv.width, H = cv.height;
      g.clearRect(0, 0, Wd, H); g.lineWidth = 2; g.font = "600 16px system-ui";
      if (st.graph === "log") {
        const lo = -2, hi = 1.5, X = u => 34 + (u - lo) / (hi - lo) * (Wd - 44);            // u = log10(x/R)
        const Er = m.kQ / m.R ** 2, eLo = -3.2, eHi = .4, Y = e => 10 + (eHi - e) / (eHi - eLo) * (H - 34);   // e = log10(E/(kQ/R²))
        const curve = (fn, color, dash) => { g.strokeStyle = color; g.setLineDash(dash); g.beginPath(); for (let k = 0; k <= 200; k++) { const u = lo + (hi - lo) * k / 200, x = m.R * 10 ** u, e = Math.log10(fn(x) / Er); k ? g.lineTo(X(u), Y(e)) : g.moveTo(X(u), Y(e)); } g.stroke(); g.setLineDash([]); };
        g.save(); g.beginPath(); g.rect(34, 6, Wd - 44, H - 28); g.clip();
        g.fillStyle = "rgba(37,99,235,.07)"; g.fillRect(X(lo), 6, X(Math.log10(.3)) - X(lo), H - 28);
        g.fillStyle = "rgba(234,88,12,.07)"; g.fillRect(X(Math.log10(3)), 6, X(hi) - X(Math.log10(3)), H - 28);
        curve(x => m.kQ * x / m.R ** 3, "#94a3b8", [6, 5]); curve(x => m.kQ / (x * x), "#ea580c", [3, 4]); curve(x => fieldAxis(m, x), "#2563eb", []);
        g.restore();
        g.strokeStyle = "#cbd5e1"; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), 6); g.lineTo(X(0), H - 22); g.stroke();
        const ax = Math.abs(mo.x);
        if (ax > m.R * 10 ** lo) { g.fillStyle = "#7c3aed"; g.beginPath(); g.arc(X(Math.min(hi, Math.log10(ax / m.R))), Y(Math.log10(Math.abs(fieldAxis(m, ax)) / Er)), 6, 0, TAU); g.fill(); }
        g.fillStyle = "#64748b"; g.fillText("x = R", X(0) + 4, H - 6); g.fillText("0.01R", 36, H - 6); g.fillText("30R", Wd - 40, H - 6);
        g.fillStyle = "#2563eb"; g.fillText("|E|", 6, 22); g.fillStyle = "#94a3b8"; g.fillText("近場 kQx/R³（斜率 +1）", 44, 26); g.fillStyle = "#ea580c"; g.fillText("遠場 kQ/x²（斜率 −2）", Wd - 200, 26);
        return;
      }
      const xr = Math.max(3 * m.R, 1.15 * m.A), mid = H / 2, amp = H / 2 - 16;
      const X = x => 30 + (x + xr) / (2 * xr) * (Wd - 40), Y = F => mid - F / m.Fmax * amp * .85;
      g.strokeStyle = "#cbd5e1"; g.beginPath(); g.moveTo(30, mid); g.lineTo(Wd - 10, mid); g.moveTo(X(0), 8); g.lineTo(X(0), H - 8); g.stroke();
      g.fillStyle = "rgba(37,99,235,.08)"; g.fillRect(X(-m.A), 8, X(m.A) - X(-m.A), H - 16);
      g.save(); g.beginPath(); g.rect(30, 4, Wd - 40, H - 8); g.clip();
      g.setLineDash([6, 5]); g.strokeStyle = "#94a3b8"; g.beginPath(); g.moveTo(X(-xr), Y(m.kQq / m.R ** 3 * xr)); g.lineTo(X(xr), Y(-m.kQq / m.R ** 3 * xr)); g.stroke();
      g.setLineDash([3, 4]); g.strokeStyle = "#ea580c";
      for (const sg of [-1, 1]) { g.beginPath(); for (let k = 0; k <= 120; k++) { const x = sg * (m.R * .35 + (xr - m.R * .35) * k / 120), y = Y(-Math.sign(x) * m.kQq / (x * x)); k ? g.lineTo(X(x), y) : g.moveTo(X(x), y); } g.stroke(); }
      g.setLineDash([]); g.strokeStyle = "#2563eb"; g.beginPath();
      for (let k = 0; k <= 240; k++) { const x = -xr + 2 * xr * k / 240; k ? g.lineTo(X(x), Y(force(m, x))) : g.moveTo(X(x), Y(force(m, x))); }
      g.stroke(); g.restore();
      g.fillStyle = "#7c3aed"; g.beginPath(); g.arc(X(clamp(mo.x, -xr, xr)), Y(force(m, mo.x)), 6, 0, TAU); g.fill();
      g.fillStyle = "#2563eb"; g.fillText("F", 8, 22); g.fillStyle = "#64748b"; g.fillText("x →", Wd - 40, mid - 8);
      g.fillStyle = "#94a3b8"; g.fillText("虛線：線性近似", 40, H - 6); g.fillStyle = "#ea580c"; g.fillText("點線：點電荷近似", Wd - 150, H - 6);
      g.strokeStyle = "#94a3b8"; g.lineWidth = 1; g.beginPath(); for (const x of [-m.R, m.R]) { g.moveTo(X(x), mid - 5); g.lineTo(X(x), mid + 5); } g.stroke();
      g.fillStyle = "#64748b"; g.font = "600 14px system-ui"; g.fillText("R", X(m.R) - 4, mid + 20);
    }
    const changed = (r = true) => { if (r) reset(); readouts(); dirty = true; };
    for (const inp of $$("[data-s]")) inp.addEventListener("input", () => {
      const k = inp.dataset.s; st[k] = +inp.value;
      if (k === "R" || k === "N") geoDirty = true;
      if (k === "R" || k === "A") camDirty = true;
      changed(!(k === "N" || k === "phi"));
    });
    for (const b of $$("[data-t]")) b.addEventListener("click", () => { st[b.dataset.t] = !st[b.dataset.t]; changed(false); });
    for (const b of $$("[data-graph]")) b.addEventListener("click", () => { st.graph = b.dataset.graph; readouts(); });
    const api = {
      state: () => { const m = model(st); return {...st, ...m, x: mo.x, t: mo.t, n: mo.n, ...fields(m, mo.x)}; },
      set(o) { Object.assign(st, o); if ("R" in o || "N" in o) geoDirty = true; if ("R" in o || "A" in o) camDirty = true; changed(); },
      force: x => force(model(st), x),
      // 軸上 x（m）處：全部 N 小段 ΔE 的向量和、單一小段、點電荷近似、線性近似
      fieldAt(x) {
        const m = model(st), a0 = st.phi * Math.PI / 180;
        let sum = [0, 0, 0]; for (let j = 0; j < st.N; j++) sum = add(sum, elemField(m, st.N, x, a0 + TAU * j / st.N));
        return {sum, exact: fieldAxis(m, x), one: elemField(m, st.N, x, a0), point: m.kQ / (x * x), near: m.kQ * x / m.R ** 3};
      },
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
      let ring = null, dots = [];
      const ringL = label("+Q", "bs-pos bs-big");
      const axis = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({color: 0x94a3b8, dashSize: .12, gapSize: .08})); scene.add(axis);
      const axisL = label("x", "bs-geo");
      const center = new T.Mesh(new T.SphereGeometry(.05, 12, 8), mat(0x334155)); scene.add(center);
      const ball = new T.Mesh(new T.SphereGeometry(.17, 28, 18), mat(0x2563eb, {roughness: .3})); scene.add(ball);
      const hit = new T.Mesh(new T.SphereGeometry(.45, 12, 8), new T.MeshBasicMaterial({visible: false})); scene.add(hit);
      const qL = label("−q", "bs-neg bs-big");
      const fA = K.arrowMesh(0x7c3aed, .035), fL = label(vec("F"), "bs-frc");
      const eArrows = Array.from({length: 12}, () => K.arrowMesh(0x93c5fd, .02));
      // 單一小段：位置向量 r（虛線）、ΔE、沿軸與垂直分量
      const sel = new T.Mesh(new T.SphereGeometry(.13, 18, 12), mat(0xf59e0b, {emissive: 0x7a4a00, emissiveIntensity: .4})); scene.add(sel);
      const selL = label("Δq", "bs-cur bs-big");
      const rLine = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({color: 0xf59e0b, dashSize: .1, gapSize: .07})); scene.add(rLine);
      const rL = label(vec("r"), "bs-cur");
      const dA = K.arrowMesh(0xdb2777, .03), dAx = K.arrowMesh(0xf9a8d4, .02), dAp = K.arrowMesh(0xf9a8d4, .02);
      const dL = label("Δ" + vec("E"), "bs-ang"), dxL = label("ΔE<sub>x</sub>", "bs-ang"), dpL = label("ΔE<sub>⊥</sub>", "bs-ang");
      const allA = Array.from({length: 36}, () => { const a = K.arrowMesh(0xdb2777, .014); a.children.forEach(c => { c.material = c.material.clone(); c.material.transparent = true; c.material.opacity = .45; }); return a; });
      const tA = K.arrowMesh(0x0f766e, .05), tL = label(vec("E") + "（總）", "bs-tot bs-big");
      const ptBall = new T.Mesh(new T.SphereGeometry(.22, 24, 16), new T.MeshBasicMaterial({color: 0xea580c, transparent: true, opacity: .35})); scene.add(ptBall);
      const ptL = label("Q（點電荷近似）", "bs-geo");
      const pA = K.arrowMesh(0xea580c, .03), pL = label("kQ/x²", "bs-geo");
      const amp = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({color: 0x2563eb, transparent: true, opacity: .45})); scene.add(amp);

      function layoutGeo() {
        const Rw = st.R * S;
        if (ring) { scene.remove(ring); ring.geometry.dispose(); }
        ring = new T.Mesh(new T.TorusGeometry(Rw, .05, 16, 160), mat(0xdc2626, {roughness: .35, metalness: .15, transparent: true, opacity: .75})); ring.rotation.y = Math.PI / 2; scene.add(ring);
        for (const d of dots) scene.remove(d);
        dots = Array.from({length: st.N}, () => { const d = new T.Mesh(new T.SphereGeometry(.075, 12, 8), mat(0xfbbf24)); scene.add(d); return d; });
        ringL.position.copy(V(0, -Rw * .7, Rw * .95 + .5));
        const h = Math.max(3 * st.R, AMAX * 1.05) * S;
        axis.geometry.dispose(); axis.geometry = lineGeo([V(-h, 0, 0), V(h, 0, 0)]); axis.computeLineDistances(); axisL.position.copy(V(h + .3, 0, 0));
        geoDirty = false;
      }
      function update() {
        if (geoDirty) layoutGeo();
        const m = model(st), f = fields(m, mo.x), xw = mo.x * 100 * S, P = [xw, 0, 0], Pv = VA(P), Rw = st.R * S;
        ball.position.copy(Pv); hit.position.copy(Pv); qL.position.copy(VA([xw, 0, .45]));
        const Aw = st.A * S; amp.geometry.dispose(); amp.geometry = lineGeo([V(-Aw, 0, -.25), V(Aw, 0, -.25)]);
        dots.forEach((d, j) => { const a = f.a + TAU * j / st.N; d.position.copy(V(0, Rw * Math.cos(a), Rw * Math.sin(a))); });
        // 電力 F
        const F = force(m, mo.x), fl = F / m.Fmax * 1.4, fOn = st.force && Math.abs(fl) > .02;
        setArrow(fA, Pv, VA([xw + fl, 0, 0]), .16); fA.visible = fOn; show(fL, fOn); fL.position.copy(VA([xw + fl + Math.sign(fl) * .25, 0, -.25]));
        // 軸上電場分布（背離圓心，長度對最大值正規化）
        const xs = [-3, -2.2, -1.5, -1, -.6, -.3, .3, .6, 1, 1.5, 2.2, 3].map(k => k * m.R);
        eArrows.forEach((a, k) => { const x = xs[k], l = fieldAxis(m, x) / m.Emax * .8; setArrow(a, V(x * 100 * S, 0, -.6), V(x * 100 * S + l, 0, -.6), .13); a.visible = st.field; });
        // P 點的箭頭共用一個比例：最長的（ΔE 或總 E）畫成 2.2
        const big = Math.max(len(f.dE) * (st.one || st.all ? 1 : 0), Math.abs(f.E) * (st.total ? 1 : 0), 1e-30), sc = 2.2 / big;
        const sa = f.a, sP = [0, Rw * Math.cos(sa), Rw * Math.sin(sa)];
        sel.visible = st.one; show(selL, st.one); show(rLine, st.one); show(rL, st.one);
        sel.position.copy(VA(sP)); selL.position.copy(VA(mul(sP, 1.18)));
        rLine.geometry.dispose(); rLine.geometry = lineGeo([VA(sP), Pv]); rLine.computeLineDistances(); rL.position.copy(VA(add(mul(add(sP, P), .5), [0, 0, .25])));
        const dv = mul(f.dE, sc), on1 = st.one && len(dv) > .02;
        setArrow(dA, Pv, VA(add(P, dv)), .18); dA.visible = on1; show(dL, on1); dL.position.copy(VA(add(P, mul(dv, 1.12))));
        const axOn = on1 && Math.abs(dv[0]) > .05;
        setArrow(dAx, Pv, VA(add(P, [dv[0], 0, 0])), .13); dAx.visible = axOn; show(dxL, axOn); dxL.position.copy(VA(add(P, [dv[0] * 1.1, 0, -.22])));
        setArrow(dAp, Pv, VA(add(P, [0, dv[1], dv[2]])), .13); dAp.visible = on1; show(dpL, on1); dpL.position.copy(VA(add(P, [0, dv[1] * 1.15, dv[2] * 1.15])));
        allA.forEach((a, j) => {
          const vis = st.all && j < st.N; a.visible = vis; if (!vis) return;
          setArrow(a, Pv, VA(add(P, mul(elemField(m, st.N, mo.x, sa + TAU * j / st.N), sc))), .12);
        });
        const tv = f.E * sc, tOn = st.total && Math.abs(tv) > .02;
        setArrow(tA, Pv, VA([xw + tv, 0, 0]), .22); tA.visible = tOn; show(tL, tOn); tL.position.copy(VA([xw + tv + Math.sign(tv) * .35, 0, .3]));
        // 點電荷近似：Q 放在圓心，kQ/x²（太長就截斷在 3.5）
        ptBall.visible = st.point; show(ptL, st.point); ptL.position.copy(V(0, 0, -.6));
        const pv = isFinite(f.Ept) ? clamp(f.Ept * sc, -3.5, 3.5) : 0, pOn = st.point && Math.abs(pv) > .02;
        setArrow(pA, VA([xw, 0, -.3]), VA([xw + pv, 0, -.3]), .18); pA.visible = pOn; show(pL, pOn); pL.position.copy(VA([xw + pv + Math.sign(pv) * .45, 0, -.45]));
      }
      const views = {iso: [.55, -1, .55], side: [0, -1, .02], front: [1, -.02, .02]};
      const go = instant => {
        const d = Math.max(st.R * S * 4.2, st.A * S * 2.5) + 4, dir = views[st.view], n = Math.hypot(...dir);
        const look = st.A > 2 * st.R ? [st.A * S * .6, 0, 0] : [0, 0, 0];
        const to = VA(add(look, mul(dir, d / n))); instant ? K.jump(to, VA(look)) : K.flyTo(to, VA(look));
      };
      for (const b of $$("[data-view]")) b.addEventListener("click", () => { st.view = b.dataset.view; readouts(); go(false); });
      go(true);
      const dragging = K.dragPoint(hit, ball, q => {
        const x = clamp(Math.round(q[0] / S * 2) / 2, -AMAX, AMAX), a = Math.max(.5, Math.abs(x));
        st.A = a; reset(Math.sign(x || 1) * a / 100); readouts(); dirty = true;
      });
      let last = 0;
      const tick = time => {
        if (disposed) return; raf = requestAnimationFrame(tick);
        const dt = Math.min(.05, (time - last) / 1000 || 0); last = time;
        if (st.play && !dragging()) { advance(dt); live(); dirty = true; }
        if (camDirty && !dragging()) { camDirty = false; go(false); }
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

  EM.scenes.push({id: "ring-shm", title: "帶電圓環：單一小段、總電場、近場與遠場、簡諧運動週期", sections: ["1-2"], chapter: 1,
    lead: "把帶電圓環切成許多點電荷：一小段的電場朝哪？全部加起來呢？離圓環很近、很遠時，總電場各像什麼？",
    description: "選一小段 Δq 看它在軸上的 ΔE 與分量，再看全部小段相加的總電場；和「圓心一個點電荷 Q」的 kQ/x² 及線性 kQx/R³ 比較近場、遠場，並看軸上負電荷的簡諧運動週期。",
    steps: ["只看「單一小段 ΔE」：它沿著 r 的方向，有沿軸與垂直兩個分量。改「選取小段的位置」，哪個分量的方向會變？", "打開「所有小段 ΔE」：N 支箭頭的垂直分量怎麼抵消？總電場 E 是不是等於 N × ΔEₓ？把 N 改大，E 有沒有變？", "關掉振盪，把電荷拉到 x = 5R 以上：總電場和點電荷近似 kQ/x² 差多少？切到 log 圖看遠場斜率。", "拉回 x ≪ R：總電場和 kQx/R³ 差多少？為什麼這一段會做簡諧運動？", "把 Q、q、m、R 加倍，週期各變成幾倍？振幅加大到和 R 一樣時週期怎麼變？"],
    takeaway: "每一小段 Δq 都是點電荷，ΔE = kΔq/r²；軸上垂直分量抵消，E = kQx/(R² + x²)^{3/2}。遠場 E ≈ kQ/x²，整個圓環像圓心一個點電荷；近場 E ≈ kQx/R³ 與 x 成正比，所以軸上負電荷做簡諧運動，T = 2π√(mR³/(kQq))，振幅大時週期變長。",
    full: true, space: true, mount: mountRing});
})();
