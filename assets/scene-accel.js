/*
 * scene-accel.js —— 電場中的等加速度運動（three.js 3D，與必歐－沙伐同一套版面）
 * 粒子先經加速電壓 U 得到 v₀ = √(2|q|U/m)，以仰角 α 射入長 L 的平行板（板距 d、上板比下板高 V）。
 * 板間 E = V/d 向下（V > 0），a = qE/m 為定值：x 方向等速、z 方向等加速度（類拋體）；U = 0 時由靜止直線加速。
 * 離開平行板後不受力，直線打到螢光幕。座標單位 cm，x 向右、z 向上。
 */
(() => {
  const {loadThree, v: {add, mul}, vec, layout, stage} = EM.s3d;
  const {clamp, num} = EM.sceneKit;
  const EC = 1.602e-19, PL = 5, DS = 10, XS = PL + DS, W = 4, SCREEN = 5;   // 板長、板到螢光幕距離、板寬、螢光幕半高（cm）
  const PART = {electron: {name: "電子", q: -EC, m: 9.109e-31, z: -1}, proton: {name: "質子", q: EC, m: 1.673e-27, z: 1}, alpha: {name: "α 粒子", q: 2 * EC, m: 6.645e-27, z: 2}};
  const sliders = [["U", "加速電壓 U（0 ＝ 由靜止釋放）", 0, 2000, 50, 1000, "V"], ["alpha", "射入仰角 α", -45, 45, 1, 0, "°"],
    ["V", "板間電壓 V（上板 − 下板）", -400, 400, 10, 150, "V"], ["d", "板距 d", 1, 4, .5, 2, "cm"]];

  // 解運動：回傳軌跡（cm）、時間與各種讀值（SI）
  function solve(st) {
    const P = PART[st.kind], L = PL / 100, d = st.d / 100, a = -P.q * st.V / (P.m * d);       // z 向上；V > 0 時 E 向下
    const v0 = Math.sqrt(2 * Math.abs(P.q) * st.U / P.m), al = st.alpha * Math.PI / 180, vx = v0 * Math.cos(al), vz0 = v0 * Math.sin(al);
    const E = st.V / d;
    // 撞板：½at² + vz0 t = ±d/2 的最小正根
    const roots = [];
    for (const h of [d / 2, -d / 2]) {
      if (Math.abs(a) < 1e-30) { if (vz0) roots.push(h / vz0); continue; }
      const disc = vz0 * vz0 + 2 * a * h;
      if (disc >= 0) for (const s of [-1, 1]) roots.push((-vz0 + s * Math.sqrt(disc)) / a);
    }
    const tHit = Math.min(...roots.filter(t => t > 1e-15), Infinity), tExit = vx > 0 ? L / vx : Infinity;
    const hit = tHit < tExit, tIn = Math.min(tHit, tExit);
    const z = t => vz0 * t + .5 * a * t * t, still = !isFinite(tIn);
    const zEnd = still ? 0 : z(tIn), vzEnd = still ? vz0 : vz0 + a * tIn;
    const hitWhere = hit ? (zEnd > 0 ? "上板" : "下板") : null, xHit = hit ? vx * tHit * 100 : null;
    const Y = hit || still ? null : (zEnd + vzEnd / vx * DS / 100);
    const tFree = hit || still ? 0 : (DS / 100) / vx, total = still ? 0 : tIn + tFree;
    const at = t => {                     // 時刻 t 的位置（cm）、速度（m/s）、是否在板間
      if (t <= tIn) return {p: [vx * t * 100, 0, z(t) * 100], v: [vx, 0, vz0 + a * t], inside: true};
      const s = t - tIn; return {p: [(L + vx * s) * 100, 0, (zEnd + vzEnd * s) * 100], v: [vx, 0, vzEnd], inside: false};
    };
    // 動能變化 = q × 經過的電位差。板間電位 φ(z) = V(z/d + 1/2)
    const dK = -P.q * st.V * zEnd / d / EC;
    return {P, v0, vx, vz0, a, E, tIn, hit, hitWhere, xHit, zEnd, vzEnd, Y, total, at, still, dK,
      formula: st.alpha === 0 && st.U > 0 ? st.V * PL * PL / (4 * st.d * st.U) : null};
  }

  function mountAccel(root) {
    layout(root, {
      title: "電場中的等加速度運動", sub: "Uniform E-field", aria: "平行板間帶電粒子運動的三維圖。拖曳空白處旋轉視角。",
      formula: `<div class="bs-eq"><math display="block"><mrow><mi>a</mi><mo>=</mo><mfrac><mrow><mi>q</mi><mi>E</mi></mrow><mi>m</mi></mfrac><mo>,</mo><mspace width="0.6em"/><mi>E</mi><mo>=</mo><mfrac><mi>V</mi><mi>d</mi></mfrac></mrow></math></div>
        <p>沿板等速、垂直板等加速度（類拋體）：</p>
        <div class="bs-eq"><math display="block"><mrow><mi>x</mi><mo>=</mo><msub><mi>v</mi><mrow><mn>0</mn><mi>x</mi></mrow></msub><mi>t</mi><mo>,</mo><mspace width="0.6em"/><mi>y</mi><mo>=</mo><msub><mi>v</mi><mrow><mn>0</mn><mi>y</mi></mrow></msub><mi>t</mi><mo>+</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><mi>a</mi><msup><mi>t</mi><mn>2</mn></msup></mrow></math></div>
        <p class="bs-tip">½mv₀² = |q|U；水平射入時 y = VL²/(4dU)。U 拉到 0 看由靜止直線加速。</p>`,
      rows: [["v0", "射入速率 v₀"], ["E", "板間電場 E"], ["a", "加速度 a = qE/m", "bs-key"], ["t", "在板間的時間"], ["y", "離開平行板時的偏移 y", "bs-key bs-total"],
        ["f", "公式 VL²/(4dU)"], ["Y", "螢光幕上的偏移 Y"], ["k", "動能增加 = qΔV"]],
      sliders,
      segs: [{label: "粒子", attr: "kind", items: Object.entries(PART).map(([k, p], i) => [k, p.name, i === 0])},
        {label: "視角", attr: "view", items: [["front", "正視圖", true], ["iso", "立體"], ["top", "上視圖"]]}],
      toggles: [["fire", "▶ 再發射一次", false], ["keep", "保留先前的軌跡", true], ["comp", "速度分量", true], ["field", "電場 E", true]]
    });
    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const host = $(".bs-canvas");
    const st = {kind: "electron", U: 1000, alpha: 0, V: 150, d: 2, keep: true, comp: true, field: true, view: "front"};
    const fly = {s: 0, sol: solve(st)};        // s：0 → 1 的動畫進度
    let disposed = false, dirty = true, geoDirty = true, raf = 0, cleanup = () => {}, newShot = true;
    const dir = z => Math.abs(z) < 1e-12 ? "" : z > 0 ? "（向上）" : "（向下）";
    function readouts() {
      const s = fly.sol = solve(st), P = s.P;
      $('[data-r="v0"]').textContent = st.U === 0 ? "0（由靜止釋放）" : num(s.v0) + " m/s";
      $('[data-r="E"]').textContent = num(Math.abs(s.E)) + " V/m" + (st.V ? (st.V > 0 ? "（向下）" : "（向上）") : "");
      $('[data-r="a"]').textContent = num(Math.abs(s.a)) + " m/s²" + dir(s.a);
      $('[data-r="t"]').textContent = s.still ? "—" : num(s.tIn) + " s" + (s.hit ? "（撞板）" : "");
      $('[data-r="y"]').textContent = s.still ? "沒有初速也沒有電場：靜止" : s.hit ? `撞到${s.hitWhere}（x = ${s.xHit.toFixed(2)} cm）` : `${(Math.abs(s.zEnd) * 100).toFixed(3)} cm${dir(s.zEnd)}`;
      $('[data-r="f"]').textContent = s.formula === null ? "只適用於水平射入（α = 0）" : (Math.abs(s.formula) >= st.d / 2 ? "≥ d/2，會撞板" : Math.abs(s.formula).toFixed(3) + " cm");
      $('[data-r="Y"]').textContent = s.Y === null ? "—" : Math.abs(s.Y * 100) > SCREEN ? "超出螢光幕" : `${(Math.abs(s.Y) * 100).toFixed(2)} cm${dir(s.Y)}`;
      $('[data-r="k"]').textContent = s.still ? "—" : `${s.dK.toFixed(1)} eV`;
      for (const [id, , , , , , u] of sliders) { $(`[data-o="${id}"]`).textContent = (+st[id]).toFixed(id === "d" ? 1 : 0) + " " + u; $(`[data-s="${id}"]`).value = st[id]; }
      for (const b of $$("[data-kind]")) b.setAttribute("aria-pressed", String(b.dataset.kind === st.kind));
      for (const b of $$("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === st.view));
      for (const b of $$("[data-t]")) if (b.dataset.t !== "fire") b.setAttribute("aria-pressed", String(!!st[b.dataset.t]));
    }
    const fire = () => { readouts(); fly.s = 0; newShot = true; dirty = true; };
    for (const inp of $$("[data-s]")) inp.addEventListener("input", () => { st[inp.dataset.s] = +inp.value; if (inp.dataset.s === "d" || inp.dataset.s === "V") geoDirty = true; fire(); });
    for (const b of $$("[data-kind]")) b.addEventListener("click", () => { st.kind = b.dataset.kind; fire(); });
    for (const b of $$("[data-t]")) b.addEventListener("click", () => { if (b.dataset.t === "fire") return fire(); st[b.dataset.t] = !st[b.dataset.t]; readouts(); dirty = true; });
    const api = {state: () => ({...st, ...fly.sol, at: undefined}), set(o) { Object.assign(st, o); geoDirty = true; fire(); }, solve: o => { const s = solve({...st, ...o}); delete s.at; delete s.P; return s; }, boxes: () => []};
    root.sceneApi = api; readouts();
    loadThree().then(() => { if (!disposed) cleanup = build(); }).catch(e => { $(".bs-loading").textContent = "3D 畫面載入失敗：" + e.message; });

    function build() {
      $(".bs-loading").remove();
      const K = stage(root, host), {T, V, VA, scene, mat, label, show, setArrow, lineGeo} = K;
      // 電子槍、平行板、螢光幕
      const gun = new T.Mesh(new T.CylinderGeometry(.45, .45, 1, 24), mat(0x94a3b8, {metalness: .5})); K.placeCyl(gun, V(-2.6, 0, 0), V(-.4, 0, 0)); scene.add(gun);
      const gunL = label("加速 U", "bs-geo"); gunL.position.copy(V(-1.5, 0, .9));
      const plate = c => new T.Mesh(new T.BoxGeometry(PL, .14, W), mat(c, {metalness: .3, roughness: .4}));
      const top = plate(0xdc2626), bot = plate(0x64748b); scene.add(top, bot);
      const topL = label("", "bs-big"), botL = label("", "bs-big");
      const screen = new T.Mesh(new T.BoxGeometry(.08, SCREEN * 2, W + 2), new T.MeshStandardMaterial({color: 0x1e293b, roughness: .8, transparent: true, opacity: .85})); screen.position.copy(V(XS + .04, 0, 0)); scene.add(screen);
      const scrL = label("螢光幕", "bs-geo"); scrL.position.copy(V(XS, 0, SCREEN + .5));
      const grid = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({color: 0x475569})); scene.add(grid);
      { const pts = []; for (let z = -SCREEN; z <= SCREEN; z++) pts.push(V(XS - .01, -(W + 2) / 2, z), V(XS - .01, (W + 2) / 2, z)); grid.geometry = lineGeo(pts); }
      const spot = new T.Mesh(new T.SphereGeometry(.16, 20, 12), new T.MeshBasicMaterial({color: 0x86efac})); scene.add(spot);
      const halo = new T.Mesh(new T.SphereGeometry(.34, 20, 12), new T.MeshBasicMaterial({color: 0x86efac, transparent: true, opacity: .35})); scene.add(halo);
      const axis = new T.Line(lineGeo([V(-.4, 0, 0), V(XS, 0, 0)]), new T.LineDashedMaterial({color: 0x94a3b8, dashSize: .2, gapSize: .15})); axis.computeLineDistances(); scene.add(axis);
      // 電場箭頭（板間）
      const field = new T.Group(); scene.add(field);
      const fA = Array.from({length: 15}, () => { const a = K.arrowMesh(0x60a5fa, .02); scene.remove(a); field.add(a); return a; });
      const eL = label(vec("E"), "bs-field bs-big");
      // 粒子、軌跡、速度、加速度
      const ball = new T.Mesh(new T.SphereGeometry(.17, 24, 16), mat(0x2563eb, {emissive: 0x1e3a8a, emissiveIntensity: .3})); scene.add(ball);
      const pL = label("", "bs-big");
      const trail = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({color: 0xf59e0b})); scene.add(trail);
      let ghosts = [];
      const vA = K.arrowMesh(0x16a34a, .035), vxA = K.arrowMesh(0x86efac, .022), vzA = K.arrowMesh(0x86efac, .022), aA = K.arrowMesh(0x7c3aed, .035);
      const vL = label(vec("v"), "bs-vel"), aL = label(vec("a"), "bs-frc");

      function layoutGeo() {
        const h = st.d / 2;
        top.position.copy(V(PL / 2, 0, h + .07)); bot.position.copy(V(PL / 2, 0, -h - .07));
        const hiTop = st.V >= 0;
        top.material.color.set(st.V === 0 ? 0x64748b : hiTop ? 0xdc2626 : 0x64748b); bot.material.color.set(st.V === 0 ? 0x64748b : hiTop ? 0x64748b : 0xdc2626);
        topL.element.className = "bs-label bs-big " + (hiTop && st.V ? "bs-pos" : "bs-geo"); botL.element.className = "bs-label bs-big " + (!hiTop && st.V ? "bs-pos" : "bs-geo");
        topL.element.textContent = st.V >= 0 ? `+${st.V} V` : `${st.V} V`; botL.element.textContent = "0 V";
        topL.position.copy(V(PL + .9, 0, h + .3)); botL.position.copy(V(PL + .9, 0, -h - .3));
        const sgn = Math.sign(st.V); field.visible = st.field && sgn !== 0; show(eL, st.field && sgn !== 0);
        let k = 0;
        for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
          const x = .5 + i * (PL - 1) / 4, y = -W / 2 + .6 + j * (W - 1.2) / 2, a = fA[k++];
          setArrow(a, V(x, y, sgn * (h - .12)), V(x, y, -sgn * (h - .12)), .18);
        }
        eL.position.copy(V(PL / 2, 0, -h - 1));
        geoDirty = false;
      }
      const pathPts = (s, upto) => Array.from({length: 121}, (_, k) => VA(s.at(upto * k / 120).p));
      function update() {
        if (geoDirty) layoutGeo();
        const s = fly.sol, t = s.total * fly.s;
        field.visible = st.field && st.V !== 0; show(eL, st.field && st.V !== 0);
        if (newShot) {
          if (st.keep && trail.userData.done) { const g = new T.Line(trail.geometry.clone(), new T.LineBasicMaterial({color: 0xfbbf24, transparent: true, opacity: .4})); scene.add(g); ghosts.push(g); }
          if (!st.keep || ghosts.length > 6) { const drop = st.keep ? ghosts.splice(0, ghosts.length - 6) : ghosts.splice(0); for (const g of drop) { scene.remove(g); g.geometry.dispose(); } }
          trail.userData.done = false; newShot = false;
        }
        const cur = s.still ? {p: [0, 0, 0], v: [0, 0, 0], inside: true} : s.at(t);
        ball.position.copy(VA(cur.p)); ball.material.color.set(s.P.q < 0 ? 0x2563eb : 0xdc2626);
        pL.element.className = "bs-label bs-big " + (s.P.q < 0 ? "bs-neg" : "bs-pos"); pL.element.textContent = s.P.q < 0 ? "e⁻" : s.P.z === 2 ? "α²⁺" : "p⁺";
        pL.position.copy(VA(add(cur.p, [0, 0, .5])));
        trail.geometry.dispose(); trail.geometry = lineGeo(s.still ? [V(0, 0, 0), V(0, 0, 0)] : pathPts(s, t));
        if (fly.s >= 1) trail.userData.done = true;
        const landed = fly.s >= 1 && s.Y !== null && Math.abs(s.Y * 100) <= SCREEN;
        spot.visible = halo.visible = landed; if (landed) { spot.position.copy(V(XS - .05, 0, s.Y * 100)); halo.position.copy(spot.position); }
        // 速度箭頭：長度對最大速率正規化
        const vmax = Math.max(Math.hypot(s.vx, s.vz0), Math.hypot(s.vx, s.vzEnd), 1e-9), sc = 2.2 / vmax, P0 = VA(cur.p);
        const vOn = !s.still && Math.hypot(...cur.v) > 1e-9;
        setArrow(vA, P0, VA(add(cur.p, mul(cur.v, sc))), .22); vA.visible = vOn; show(vL, vOn); vL.position.copy(VA(add(cur.p, mul(cur.v, sc * 1.12))));
        const cOn = vOn && st.comp;
        setArrow(vxA, P0, VA(add(cur.p, [cur.v[0] * sc, 0, 0])), .16); vxA.visible = cOn && Math.abs(cur.v[0]) > 1e-9;
        setArrow(vzA, P0, VA(add(cur.p, [0, 0, cur.v[2] * sc])), .16); vzA.visible = cOn && Math.abs(cur.v[2] * sc) > .05;
        const aOn = cur.inside && Math.abs(s.a) > 0 && !(fly.s >= 1 && s.hit);
        setArrow(aA, P0, VA(add(cur.p, [0, 0, Math.sign(s.a) * 1.3])), .2); aA.visible = aOn; show(aL, aOn); aL.position.copy(VA(add(cur.p, [.35, 0, Math.sign(s.a) * 1.45])));
      }
      const views = {front: [0, -1, .02], iso: [-.6, -1, .55], top: [0, -.02, 1]};
      const go = instant => {
        const target = [6.2, 0, 0], d = st.view === "front" ? 35 : 37, dir = views[st.view], n = Math.hypot(...dir);
        const to = VA(add(target, mul(dir, d / n))), look = VA(target); instant ? K.jump(to, look) : K.flyTo(to, look);
      };
      for (const b of $$("[data-view]")) b.addEventListener("click", () => { st.view = b.dataset.view; readouts(); go(false); });
      go(true);
      let last = 0;
      const tick = time => {
        if (disposed) return; raf = requestAnimationFrame(tick);
        const dt = Math.min(.05, (time - last) / 1000 || 0); last = time;
        if (fly.s < 1) { fly.s = Math.min(1, fly.s + dt / 2.6); dirty = true; }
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

  EM.scenes.push({id: "deflect", title: "電場中的等加速度運動：直線加速與平行板偏轉", sections: ["1-2", "1-3"], chapter: 1,
    lead: "帶電粒子在均勻電場中受定力，運動和拋體有什麼一樣？電子與質子用同樣的電壓加速、再射入同樣的平行板，偏轉一樣嗎？",
    description: "由靜止直線加速，或以任意仰角射入平行板做類拋體運動；看速度分量、加速度、軌跡、螢光幕光點，並用 qΔV 檢查動能變化。",
    steps: ["把 U 拉到 0：粒子由靜止往哪一塊板加速？動能增加多少 eV？和板間電位差有什麼關係？", "U = 1000 V 水平射入：速度的水平分量會變嗎？鉛直分量呢？", "偏轉電壓 V 加倍、或加速電壓 U 加倍，離開平行板的偏移 y 各變成幾倍？和公式 VL²/(4dU) 比對。", "把電子換成質子、α 粒子（U、V 不變），軌跡有什麼不同？偏移呢？", "調整仰角 α，讓粒子先往上再被拉回：哪一個仰角剛好從板中央離開？"],
    takeaway: "均勻電場中 a = qE/m 是定值：沿場方向等加速度、垂直場方向等速度，軌跡是拋物線。加速電壓 U 與偏轉電壓 V 都相同時，水平射入的偏移 y = VL²/(4dU)，和粒子的質量、電量無關（只要電荷同號）。",
    full: true, space: true, mount: mountAccel});
})();
