(() => {
  "use strict";

  const color = {
    ink: "#153448",
    muted: "#4d6774",
    axis: "#8fa6b0",
    grid: "#dbe5e8",
    a: "#087b78",
    b: "#b64b28",
    net: "#5047a9",
    band: "#deefec"
  };

  const clampX = x => Math.max(-0.55, Math.min(0.55, Number.isFinite(x) ? x : 0.24));
  const round2 = x => Math.round(x * 100) / 100;
  const pt = v => v.toFixed(2);
  const fmt = x => {
    const clean = Math.abs(x) < 0.005 ? 0 : x;
    return clean.toFixed(2).replace("-", "−");
  };

  // 無因次位移 u = x/r，作用力以 F₀ = kQq/r² 為單位
  function forces(x) {
    const a = 1 / (1 + x) ** 2;
    const b = -1 / (1 - x) ** 2;
    return { a, b, net: a + b };
  }

  function trace(from, to, mapX, mapY, fn, steps = 120) {
    return Array.from({ length: steps + 1 }, (_, i) => {
      const v = from + (to - from) * i / steps;
      return `${i ? "L" : "M"}${pt(mapX(v))} ${pt(mapY(fn(v)))}`;
    }).join("");
  }

  const sub = s => `<tspan baseline-shift="sub" font-size="74%">${s}</tspan>`;

  /* ---------- 上方物理配置與即時向量圖（可拖曳 +q） ---------- */
  const STAGE_CX = 360;
  const STAGE_RADIUS = 250;
  const STAGE_Y = 86;

  function hArrow(length, fill, thickness) {
    const size = Math.abs(length);
    if (size < 0.5) {
      return `<circle r="4.5" fill="#fff" stroke="${fill}" stroke-width="2.2"/>`;
    }
    const dir = Math.sign(length);
    const head = Math.min(11, size * 0.55);
    const neck = length - dir * head;
    const hr = Math.min(head * 0.65, thickness * 1.55);
    return `<path d="M0 0H${pt(neck + dir * head * 0.25)}" fill="none" stroke="${fill}" stroke-width="${pt(Math.min(thickness, size * 0.65))}" stroke-linecap="round"/>` +
      `<path d="M${pt(length)} 0L${pt(neck)} ${pt(-hr)}V${pt(hr)}Z" fill="${fill}"/>`;
  }

  function vectorMark(name, value, qx, y, labelY, anchorMode, prefix) {
    const fill = name === "net" ? color.net : color[name.toLowerCase()];
    const length = value * 30;
    const absVal = Math.abs(value);
    const label = absVal < 0.005
      ? `${prefix} = 0`
      : `${prefix}${value > 0 ? "向右" : "向左"}（${fmt(absVal)} F${sub("0")}）`;
    const labelX = anchorMode === "mid" ? qx + length / 2 : qx + 10 * Math.sign(value);
    const anchor = anchorMode === "mid" ? "middle" : value > 0 ? "start" : "end";
    return `<g data-force="${name}" data-value="${value}">
      <g transform="translate(${pt(qx)} ${y})">${hArrow(length, fill, name === "net" ? 5 : 4)}</g>
      <text x="${pt(labelX)}" y="${labelY}" fill="${fill}" text-anchor="${anchor}" font-size="14" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="3">${label}</text>
    </g>`;
  }

  function distBracket(x1, x2, y, text, fill) {
    const mid = (x1 + x2) / 2;
    return `<g stroke="${fill}" fill="${fill}">
      <path d="M${pt(x1)} ${y - 5}v10m0 -5H${pt(x2)}m0 -5v10" fill="none" stroke-width="1.4" opacity=".78"/>
      <text x="${pt(mid)}" y="${y + 17}" text-anchor="middle" font-size="13.5" font-weight="600" stroke="none">${text}</text>
    </g>`;
  }

  const stageTicks = Array.from({ length: 9 }, (_, i) => {
    const tx = STAGE_CX + (i / 4 - 1) * STAGE_RADIUS;
    return `M${pt(tx)} ${STAGE_Y - 4}v8`;
  }).join("");

  function renderStage(x, vis) {
    const qx = STAGE_CX + STAGE_RADIUS * x;
    const f = forces(x);
    const leftX = STAGE_CX - STAGE_RADIUS;
    const rightX = STAGE_CX + STAGE_RADIUS;

    let dispMark = `<text x="${STAGE_CX}" y="${STAGE_Y - 22}" text-anchor="middle" fill="${color.muted}" font-size="13" font-weight="600">中點 C（x = 0）</text>`;
    if (Math.abs(x) >= 0.01) {
      const dir = Math.sign(qx - STAGE_CX);
      const head = Math.min(6, Math.abs(qx - STAGE_CX) * 0.45);
      const midDisp = (STAGE_CX + qx) / 2;
      dispMark = `<text x="${STAGE_CX}" y="${STAGE_Y - 22}" text-anchor="middle" fill="${color.muted}" font-size="13" font-weight="600">C</text>
        <g stroke="${color.muted}" stroke-width="1.4" fill="none">
          <path d="M${STAGE_CX} ${STAGE_Y + 20}v8m0 -4H${pt(qx)}m${pt(-dir * head)} ${pt(-head * 0.55)}l${pt(dir * head)} ${pt(head * 0.55)}l${pt(-dir * head)} ${pt(head * 0.55)}"/>
          <text x="${pt(Math.abs(qx - STAGE_CX) > 42 ? midDisp : qx + dir * 10)}" y="${STAGE_Y + 37}" text-anchor="middle" fill="${color.ink}" stroke="none" font-size="13" font-weight="600">x = ${fmt(x)} r</text>
        </g>`;
    }

    const description = `正電荷 q 位於 x = ${fmt(x)} r；A 向右推 ${fmt(f.a)} F₀，B 向左推 ${fmt(-f.b)} F₀，合力 ${fmt(f.net)} F₀。`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 208" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${description}">
      <title>A、B 對 q 的靜電力配置圖</title>
      <path d="M36 ${STAGE_Y}H684" stroke="${color.axis}" stroke-width="1.5" stroke-dasharray="5 5"/>
      <path d="${stageTicks}" stroke="${color.axis}" stroke-width="1.2"/>
      <path d="M${STAGE_CX} ${STAGE_Y - 14}v30" stroke="${color.axis}" stroke-width="1.5"/>
      <path d="M${pt(qx)} 42V146" stroke="${color.muted}" stroke-width="1.1" stroke-dasharray="3 4"/>
      <g data-source="A" transform="translate(${leftX} ${STAGE_Y})">
        <circle r="24" fill="${color.a}" fill-opacity=".1"/>
        <circle r="18" fill="${color.a}" stroke="#fff" stroke-width="2"/>
        <text y="5.5" fill="#fff" font-size="15.5" font-weight="700" text-anchor="middle">+Q</text>
        <text y="36" fill="${color.a}" font-size="15.5" font-weight="700" text-anchor="middle">A</text>
      </g>
      <g data-source="B" transform="translate(${rightX} ${STAGE_Y})">
        <circle r="24" fill="${color.b}" fill-opacity=".1"/>
        <circle r="18" fill="${color.b}" stroke="#fff" stroke-width="2"/>
        <text y="5.5" fill="#fff" font-size="15.5" font-weight="700" text-anchor="middle">+Q</text>
        <text y="36" fill="${color.b}" font-size="15.5" font-weight="700" text-anchor="middle">B</text>
      </g>
      ${dispMark}
      ${vis.a ? vectorMark("A", f.a, qx, 44, 26, "side", "A 推 q ") : ""}
      ${vis.b ? vectorMark("B", f.b, qx, 44, 26, "side", "B 推 q ") : ""}
      ${vis.net ? vectorMark("net", f.net, qx, 146, 165, "mid", "合力") : ""}
      ${distBracket(leftX, qx, 182, `r${sub("A")} = ${fmt(1 + x)} r`, color.a)}
      ${distBracket(qx, rightX, 182, `r${sub("B")} = ${fmt(1 - x)} r`, color.b)}
      <g data-charge="q" data-drag="q" transform="translate(${pt(qx)} ${STAGE_Y})" style="cursor:grab">
        <circle r="28" fill="transparent"/>
        <circle r="19" fill="#fff" stroke="${color.ink}" stroke-opacity=".22"/>
        <circle r="15.5" fill="${color.ink}"/>
        <text y="5" fill="#fff" font-size="14.5" font-weight="700" text-anchor="middle">+q</text>
      </g>
    </svg>`;
  }

  /* ---------- 下方三張同步關係圖 ---------- */
  const plot = { left: 44, right: 342, top: 46, bottom: 204 };
  const distX = d => plot.left + (d - 0.4) / 1.2 * (plot.right - plot.left);
  const distY = f => plot.bottom - f / 5.4 * (plot.bottom - plot.top);
  const netX = x => plot.left + (x + 0.6) / 1.2 * (plot.right - plot.left);
  const netY = f => plot.bottom - (f + 6.1) / 12.2 * (plot.bottom - plot.top);

  function renderDistGraph(kind, x) {
    const isA = kind === "A";
    const fill = isA ? color.a : color.b;
    const d = isA ? 1 + x : 1 - x;
    const f = 1 / d ** 2;
    const px = distX(d), py = distY(f);
    const rSub = `r${sub(kind)}`;
    const fSub = isA ? `F${sub("A")}` : `|F${sub("B")}|`;
    const title = isA ? `A 與 q 的 F${sub("A")}–r${sub("A")} 關係` : `B 與 q 的 F${sub("B")}–r${sub("B")} 關係`;
    const pushNote = isA ? "向右推（+x）" : "向左推（−x）";

    const grid = [1, 2, 3, 4, 5].map(v => `<path d="M${plot.left} ${pt(distY(v))}H${plot.right}" stroke="${color.grid}"/>
      <text x="${plot.left - 6}" y="${pt(distY(v) + 4)}" text-anchor="end">${v}</text>`).join("");
    const xTicks = [[0.5, "0.5"], [1, "1（中點）"], [1.5, "1.5"]].map(([v, txt]) =>
      `<path d="M${pt(distX(v))} ${plot.bottom - 4}v7" stroke="${color.axis}"/>
      <text x="${pt(distX(v))}" y="222" text-anchor="middle">${txt}</text>`).join("");

    return `<svg data-graph-kind="${kind}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 248" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${title}，d = ${fmt(d)} r，F = ${fmt(f)} F₀">
      <title>${kind} 與 q 的 F–r 關係</title>
      <text x="12" y="21" fill="${fill}" font-size="15.5" font-weight="700">${title}</text>
      <text x="${plot.right}" y="21" text-anchor="end" fill="${color.muted}" font-size="12.5" font-weight="600">${pushNote}</text>
      <g font-size="12.5" fill="${color.muted}">${grid}${xTicks}</g>
      <path d="M${pt(distX(1))} ${plot.top}V${plot.bottom}" stroke="${color.axis}" stroke-dasharray="3 4"/>
      <path d="M${plot.left} ${plot.bottom}H${plot.right}M${plot.left} ${plot.top}V${plot.bottom}" stroke="${color.axis}" fill="none" stroke-width="1.2"/>
      <text x="12" y="42" fill="${color.ink}" font-size="13" font-weight="700">${fSub}/F${sub("0")}</text>
      <text x="${plot.right}" y="241" fill="${color.ink}" font-size="13" font-weight="700" text-anchor="end">距離 ${rSub}（單位 r）</text>
      <path d="${trace(0.45, 1.55, distX, distY, v => 1 / v ** 2)}" fill="none" stroke="${fill}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M${plot.left} ${pt(py)}H${pt(px)}M${pt(px)} ${pt(py)}V${plot.bottom}" stroke="${fill}" stroke-opacity=".58" stroke-dasharray="2.5 3" fill="none"/>
      <circle data-point="${kind}" data-d="${d}" data-f="${f}" cx="${pt(px)}" cy="${pt(py)}" r="5.3" fill="${fill}" stroke="#fff" stroke-width="2"/>
      <g font-size="13.5" font-weight="700" fill="${fill}" text-anchor="end">
        <text x="${plot.right - 2}" y="66">${rSub} = ${fmt(d)} r</text>
        <text x="${plot.right - 2}" y="85">${fSub} = ${fmt(f)} F${sub("0")}</text>
      </g>
    </svg>`;
  }

  function renderNetGraph(x, vis) {
    const f = forces(x);
    const px = netX(x), yA = netY(f.a), yB = netY(f.b), yNet = netY(f.net);
    const y0 = netY(0), x0 = netX(0);

    const grid = [-4, 0, 4].map(v => `<path d="M${plot.left} ${pt(netY(v))}H${plot.right}" stroke="${color.grid}"/>
      <text x="${plot.left - 6}" y="${pt(netY(v) + 4)}" text-anchor="end">${v}</text>`).join("");
    const xTicks = [[-0.5, "−0.5"], [0, "0"], [0.5, "0.5"]].map(([v, txt]) =>
      `<path d="M${pt(netX(v))} ${plot.bottom - 4}v7" stroke="${color.axis}"/>
      <text x="${pt(netX(v))}" y="222" text-anchor="middle">${txt}</text>`).join("");

    const legend =
      `<path d="M12 36h16" stroke="${color.net}" stroke-width="3.2"/><text x="32" y="40">合力</text>` +
      `<path d="M74 36h16" stroke="${color.a}" stroke-opacity=".55" stroke-width="2.4"/><text x="94" y="40">A</text>` +
      `<path d="M116 36h16" stroke="${color.b}" stroke-opacity=".55" stroke-width="2.4"/><text x="136" y="40">B</text>` +
      `<path d="M160 36h16" stroke="${color.muted}" stroke-width="2.2" stroke-dasharray="4 3"/><text x="180" y="40">−k′x</text>`;

    return `<svg data-graph-kind="net" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 248" preserveAspectRatio="xMidYMid meet" role="img" aria-label="合力與位移關係圖，x = ${fmt(x)} r，Fₓ = ${fmt(f.net)} F₀">
      <title>合力 Fₓ–x 關係圖</title>
      <text x="12" y="20" fill="${color.net}" font-size="15.5" font-weight="700">合力 F${sub("x")}–x 關係（向右為正）</text>
      <text x="${plot.right}" y="20" text-anchor="end" fill="${color.net}" font-size="13" font-weight="700">F${sub("x")} = ${fmt(f.net)} F${sub("0")}</text>
      <g font-size="12" fill="${color.ink}">${legend}</g>
      <rect x="${pt(netX(-0.15))}" y="${plot.top}" width="${pt(netX(0.15) - netX(-0.15))}" height="${plot.bottom - plot.top}" fill="${color.band}"/>
      <g font-size="12.5" fill="${color.muted}">${grid}${xTicks}</g>
      <path d="M${plot.left} ${plot.bottom}H${plot.right}M${pt(x0)} ${plot.top}V${plot.bottom}M${plot.left} ${pt(y0)}H${plot.right}" stroke="${color.axis}" fill="none" stroke-width="1.2"/>
      <text x="12" y="54" fill="${color.ink}" font-size="13" font-weight="700">F${sub("x")}/F${sub("0")}</text>
      <text x="${plot.right}" y="241" fill="${color.ink}" font-size="13" font-weight="700" text-anchor="end">位移 x（單位 r）</text>
      <text x="${pt(x0)}" y="62" text-anchor="middle" fill="${color.a}" font-size="12" font-weight="600">|x| ≪ r</text>
      ${vis.approx ? `<path d="M${plot.left} ${pt(netY(2.4))}L${plot.right} ${pt(netY(-2.4))}" fill="none" stroke="${color.muted}" stroke-width="2.2" stroke-dasharray="6 4"/>` : ""}
      ${vis.a ? `<path d="${trace(-0.55, 0.55, netX, netY, v => forces(v).a)}" fill="none" stroke="${color.a}" stroke-opacity=".46" stroke-width="2.2" stroke-linecap="round"/>` : ""}
      ${vis.b ? `<path d="${trace(-0.55, 0.55, netX, netY, v => forces(v).b)}" fill="none" stroke="${color.b}" stroke-opacity=".46" stroke-width="2.2" stroke-linecap="round"/>` : ""}
      ${vis.net ? `<path d="${trace(-0.6, 0.6, netX, netY, v => forces(v).net, 160)}" fill="none" stroke="${color.net}" stroke-width="3.3" stroke-linecap="round"/>` : ""}
      <path d="M${pt(px)} ${pt(yB)}V${pt(yA)}" stroke="${color.muted}" stroke-opacity=".55" stroke-dasharray="3 3" fill="none"/>
      <path d="M${pt(px)} ${pt(y0)}V${pt(yNet)}" stroke="${color.net}" stroke-width="2.2" stroke-opacity=".75" fill="none"/>
      ${vis.a ? `<circle data-net-comp="A" cx="${pt(px)}" cy="${pt(yA)}" r="4" fill="${color.a}" stroke="#fff" stroke-width="1.6"/>` : ""}
      ${vis.b ? `<circle data-net-comp="B" cx="${pt(px)}" cy="${pt(yB)}" r="4" fill="${color.b}" stroke="#fff" stroke-width="1.6"/>` : ""}
      ${vis.net ? `<circle data-point="current" data-f="${f.net}" cx="${pt(px)}" cy="${pt(yNet)}" r="5.3" fill="${color.net}" stroke="#fff" stroke-width="2"/>` : ""}
    </svg>`;
  }

  function mount(root) {
    let x = 0.24;
    let raf = 0, last = 0, phase = Math.acos(clampX(x) / 0.55);
    const vis = { a: true, b: true, net: true, approx: true };

    root.innerHTML = `<section class="rf-sim" aria-label="兩固定正電荷間受測電荷的回復力模擬">
      <header class="rf-toolbar">
        <div class="rf-toggles" role="group" aria-label="圖層顯示">
          <label class="rf-chk" style="--c:${color.a}"><input type="checkbox" data-rf-vis="a" checked><span>A 推 q</span></label>
          <label class="rf-chk" style="--c:${color.b}"><input type="checkbox" data-rf-vis="b" checked><span>B 推 q</span></label>
          <label class="rf-chk" style="--c:${color.net}"><input type="checkbox" data-rf-vis="net" checked><span>合力 Fₓ</span></label>
          <label class="rf-chk" style="--c:${color.muted}"><input type="checkbox" data-rf-vis="approx" checked><span>小位移近似 −k′x</span></label>
        </div>
        <div class="rf-actions">
          <button type="button" class="rf-btn primary" data-rf-act="play" aria-pressed="false">▶ 播放</button>
          <button type="button" class="rf-btn" data-rf-act="zero">中點 x = 0</button>
          <button type="button" class="rf-btn" data-rf-act="reset">重置</button>
          <span data-sim-bar></span>
        </div>
      </header>
      <div class="rf-body">
        <div class="rf-stage" data-rf-diagram></div>
        <div class="rf-graphs" data-rf-graphs>
          <div class="rf-graph-card" data-rf-graph="A"></div>
          <div class="rf-graph-card" data-rf-graph="B"></div>
          <div class="rf-graph-card" data-rf-graph="net"></div>
        </div>
      </div>
      <footer class="rf-slider-bar">
        <div class="rf-slider-head">
          <label for="rf-displacement">拖曳 +q 或滑桿調整位移 x（單位 r，F₀ = kQq/r²）</label>
          <output id="rf-x-out" for="rf-displacement"></output>
        </div>
        <input id="rf-displacement" type="range" min="-0.55" max="0.55" step="0.01" value="${x}">
      </footer>
    </section>`;

    const $ = s => root.querySelector(s);
    const stageEl = $("[data-rf-diagram]");
    const cardA = $('[data-rf-graph="A"]');
    const cardB = $('[data-rf-graph="B"]');
    const cardNet = $('[data-rf-graph="net"]');
    const range = $("#rf-displacement");
    const out = $("#rf-x-out");
    const playBtn = $('[data-rf-act="play"]');

    function render() {
      const f = forces(x);
      out.textContent = `x = ${x > 0 ? "+" : ""}${fmt(x)} r　｜　Fₐ = ${fmt(f.a)} F₀ · |Fᵦ| = ${fmt(-f.b)} F₀ · 合力 = ${fmt(f.net)} F₀`;
      range.value = x;
      stageEl.innerHTML = renderStage(x, vis);
      cardA.innerHTML = renderDistGraph("A", x);
      cardB.innerHTML = renderDistGraph("B", x);
      cardNet.innerHTML = renderNetGraph(x, vis);
    }

    function stopPlay() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      playBtn.textContent = "▶ 播放";
      playBtn.setAttribute("aria-pressed", "false");
    }

    function tick(ts) {
      if (!last) last = ts;
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      phase = (phase + dt * 1.55) % (Math.PI * 2);
      x = round2(clampX(0.55 * Math.cos(phase)));
      render();
      raf = requestAnimationFrame(tick);
    }

    function setX(nextX) {
      x = round2(clampX(nextX));
      phase = Math.acos(clampX(x / 0.55));
      render();
    }

    // 直接在 SVG 畫布上左右拖曳 +q
    let dragging = false;
    const svgClientToX = clientX => {
      const svg = stageEl.querySelector("svg");
      const rect = svg.getBoundingClientRect();
      const svgX = (clientX - rect.left) / rect.width * 720;
      return clampX((svgX - STAGE_CX) / STAGE_RADIUS);
    };

    stageEl.addEventListener("pointerdown", e => {
      if (!e.target.closest('[data-drag="q"]')) return;
      stopPlay();
      dragging = true;
      stageEl.setPointerCapture(e.pointerId);
      const qg = stageEl.querySelector('[data-drag="q"]');
      if (qg) qg.style.cursor = "grabbing";
      e.preventDefault();
    });
    stageEl.addEventListener("pointermove", e => {
      if (!dragging) return;
      setX(svgClientToX(e.clientX));
    });
    const endDrag = () => { dragging = false; };
    stageEl.addEventListener("pointerup", endDrag);
    stageEl.addEventListener("pointercancel", endDrag);

    range.addEventListener("input", () => {
      stopPlay();
      setX(Number(range.value));
    });

    root.querySelector(".rf-toggles").addEventListener("change", e => {
      const key = e.target.dataset.rfVis;
      if (key) {
        vis[key] = e.target.checked;
        render();
      }
    });

    root.querySelector(".rf-actions").addEventListener("click", e => {
      const act = e.target.closest("[data-rf-act]")?.dataset.rfAct;
      if (!act) return;
      if (act === "play") {
        if (raf) stopPlay();
        else {
          phase = Math.acos(clampX(x / 0.55));
          playBtn.textContent = "Ⅱ 暫停";
          playBtn.setAttribute("aria-pressed", "true");
          raf = requestAnimationFrame(tick);
        }
      } else if (act === "zero") {
        stopPlay();
        setX(0);
      } else if (act === "reset") {
        stopPlay();
        setX(0.24);
      }
    });

    render();
    root.sceneApi = {
      setX: v => { stopPlay(); setX(v); },
      state: () => ({ x, ...forces(x) })
    };
    return stopPlay;
  }

  EM.scenes.push({
    id: "restoring-force",
    title: "電荷偏離中心時的回復力",
    chapter: 1,
    sections: ["1-1"],
    lead: "把受力電荷 q 移離兩正電荷的中點時，左右兩顆電荷對它的作用力各自如何變化？合力為什麼指回中點？",
    description: "一個畫面同時呈現 A–q 與 B–q 的 F–r 反平方關係圖，以及兩力疊加後的合力 Fₓ–x 關係圖，可拖曳或全螢幕投影。",
    steps: [
      "左右拖曳畫布上的 +q（或拖曳下方滑桿），觀察下方兩張 F–r 圖上的點如何沿 1/r² 曲線移動。",
      "觀察右側「合力 Fₓ–x」圖：同一個位移 x 上，青線（A）與橘線（B）的高度相加即為紫線合力。",
      "將 q 移到中點附近（|x| ≪ r 色帶內），驗證合力曲線貼近負斜率直線 Fₓ ≈ −k′x；按右上角「全螢幕」適合課堂投影。"
    ],
    takeaway: "雖然個別庫侖力隨距離呈 1/r² 變化，但在等量同號固定電荷的中點附近，兩側相反的變化率抵消偶次項、疊加一次項，使合力呈現線性的回復力 Fₓ ≈ −k′x。",
    mount
  });
})();
