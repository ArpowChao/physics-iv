(() => {
  "use strict";

  const K = 8.988e9;
  const color = {
    ink: "#153448",
    muted: "#4d6774",
    axis: "#8fa6b0",
    grid: "#dbe5e8",
    a: "#087b78",
    b: "#b64b28",
    net: "#5047a9",
    band: "#deefec",
    neutral: "#7c919b"
  };

  const clampU = u => Math.max(-0.55, Math.min(0.55, Number.isFinite(u) ? u : 0.24));
  const round2 = v => Math.round(v * 100) / 100;
  const pt = v => v.toFixed(2);
  const sub = s => `<tspan baseline-shift="sub" font-size="74%">${s}</tspan>`;

  function fmt(v, digits = 2) {
    const clean = Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v;
    return clean.toFixed(digits).replace("-", "−");
  }

  function fmtForce(v) {
    const av = Math.abs(v);
    if (av < 1e-4) return "0";
    const d = av >= 100 ? 0 : av >= 10 ? 1 : av >= 0.1 ? 2 : 3;
    return fmt(v, d);
  }

  function fmtQ(q) {
    if (Math.abs(q) < 1e-9) return "0";
    return (q > 0 ? "+" : "−") + Math.abs(q).toString();
  }

  // u = x / r（無因次），回傳 SI 牛頓（沿 +x 為正，向右為正、向左為負）
  function forces(u, p) {
    const rMeters = p.r / 100;
    const rA = (1 + u) * rMeters;
    const rB = (1 - u) * rMeters;
    const a = K * p.qa * p.q * 1e-12 / (rA * rA);
    const b = -K * p.qb * p.q * 1e-12 / (rB * rB);
    return { a, b, net: a + b };
  }

  // 固定物理座標刻度（縱軸 [-11, +11] N；距離軸 0..32 cm；位移軸 -15..+15 cm）
  // 調整 Q_A、Q_B、q 或 r 時，座標軸保持不動，曲線與向量本身真實伸縮移動
  const F_STEP = 5;
  const F_MAX = 11;
  const D_MIN = 0;
  const D_MAX = 32;
  const X_MAX = 15;
  const STAGE_PX_PER_N = 18;
  const STAGE_ARROW_MAX = 185;

  function trace(from, to, mapX, mapY, fn, steps = 120) {
    return Array.from({ length: steps + 1 }, (_, i) => {
      const v = from + (to - from) * i / steps;
      return `${i ? "L" : "M"}${pt(mapX(v))} ${pt(mapY(fn(v)))}`;
    }).join("");
  }

  /* ---------- 上方物理配置與即時向量圖（可拖曳 +q / −q） ---------- */
  const STAGE_CX = 360;
  const PX_PER_CM = 14.5; // 固定比例尺：r = 5..20 cm 對應半距 72.5..290 px，移動 r 時 A、B 真實跟著靠近／拉遠
  const STAGE_Y = 96;

  function hArrow(length, fill, thickness) {
    const size = Math.abs(length);
    if (size < 0.8) {
      return `<circle r="4.5" fill="#fff" stroke="${fill}" stroke-width="2.2"/>`;
    }
    const dir = Math.sign(length);
    const head = Math.min(11, size * 0.55);
    const neck = length - dir * head;
    const hr = Math.min(head * 0.65, thickness * 1.55);
    return `<path d="M0 0H${pt(neck + dir * head * 0.25)}" fill="none" stroke="${fill}" stroke-width="${pt(Math.min(thickness, size * 0.65))}" stroke-linecap="round"/>` +
      `<path d="M${pt(length)} 0L${pt(neck)} ${pt(-hr)}V${pt(hr)}Z" fill="${fill}"/>`;
  }

  function vectorMark(name, value, qx, y, labelY, anchorMode, verb) {
    const fill = name === "net" ? color.net : color[name.toLowerCase()];
    const rawLen = value * STAGE_PX_PER_N;
    const length = Math.max(-STAGE_ARROW_MAX, Math.min(STAGE_ARROW_MAX, rawLen));
    const label = Math.abs(value) < 1e-4
      ? `${verb} = 0`
      : `${verb}${value > 0 ? "向右" : "向左"}（${fmtForce(value)} N）`;
    const labelX = anchorMode === "mid" ? qx + length / 2 : qx + 10 * Math.sign(value || 1);
    const anchor = anchorMode === "mid" ? "middle" : value >= 0 ? "start" : "end";
    return `<g data-force="${name}" data-value="${value}">
      <g transform="translate(${pt(qx)} ${y})">${hArrow(length, fill, name === "net" ? 5 : 4)}</g>
      <text x="${pt(labelX)}" y="${labelY}" fill="${fill}" text-anchor="${anchor}" font-size="13.5" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="3">${label}</text>
    </g>`;
  }

  function distBracket(x1, x2, y, labelX, text, fill) {
    return `<g stroke="${fill}" fill="${fill}">
      <path d="M${pt(x1)} ${y - 5}v10m0 -5H${pt(x2)}m0 -5v10" fill="none" stroke-width="1.4" opacity=".78"/>
      <text x="${pt(labelX)}" y="${y + 16}" text-anchor="middle" font-size="12.5" font-weight="600" stroke="none">${text}</text>
    </g>`;
  }

  const stageRuler = Array.from({ length: 21 }, (_, i) => {
    const cm = -20 + i * 2;
    const tx = STAGE_CX + cm * PX_PER_CM;
    const major = cm % 10 === 0;
    const tick = `<path d="M${pt(tx)} ${STAGE_Y - (major ? 6 : 3.5)}v${major ? 12 : 7}" stroke="${color.axis}" stroke-width="${major ? 1.3 : 1}"/>`;
    const num = major && cm !== 0 ? `<text x="${pt(tx)}" y="${STAGE_Y + 18}" text-anchor="middle" fill="${color.axis}" font-size="10.5">${cm < 0 ? "−" : "+"}${Math.abs(cm)}</text>` : "";
    return tick + num;
  }).join("");

  function chargeColor(val, activeColor) {
    return Math.abs(val) < 1e-9 ? color.neutral : activeColor;
  }

  function renderStage(p, vis) {
    const rPx = p.r * PX_PER_CM;
    const qx = STAGE_CX + rPx * p.u;
    const f = forces(p.u, p);
    const leftX = STAGE_CX - rPx;
    const rightX = STAGE_CX + rPx;
    const rA = (1 + p.u) * p.r;
    const rB = (1 - p.u) * p.r;
    const xCm = p.u * p.r;

    const verbA = p.qa * p.q < 0 ? "A 拉 q " : "A 推 q ";
    const verbB = p.qb * p.q < 0 ? "B 拉 q " : "B 推 q ";
    const sameDir = f.a * f.b > 1e-8;
    const yA = sameDir ? 32 : 48, lblA = sameDir ? 18 : 29;
    const yB = sameDir ? 58 : 48, lblB = sameDir ? 44 : 29;

    let dispMark = `<text x="${STAGE_CX}" y="${STAGE_Y - 19}" text-anchor="middle" fill="${color.muted}" font-size="12.5" font-weight="600">C（x = 0）</text>`;
    if (Math.abs(p.u) >= 0.01) {
      const dir = Math.sign(qx - STAGE_CX);
      const head = Math.min(6, Math.abs(qx - STAGE_CX) * 0.45);
      const midDisp = (STAGE_CX + qx) / 2;
      dispMark = `<text x="${STAGE_CX}" y="${STAGE_Y - 19}" text-anchor="middle" fill="${color.muted}" font-size="12.5" font-weight="600">C</text>
        <g stroke="${color.muted}" stroke-width="1.4" fill="none">
          <path d="M${STAGE_CX} ${STAGE_Y + 22}v8m0 -4H${pt(qx)}m${pt(-dir * head)} ${pt(-head * 0.55)}l${pt(dir * head)} ${pt(head * 0.55)}l${pt(-dir * head)} ${pt(head * 0.55)}"/>
          <text x="${pt(Math.abs(qx - STAGE_CX) > 48 ? midDisp : qx + dir * 24)}" y="${STAGE_Y + 39}" text-anchor="middle" fill="${color.ink}" stroke="none" font-size="12.5" font-weight="600">x = ${fmt(xCm, 1)} cm</text>
        </g>`;
    }

    const colA = chargeColor(p.qa, color.a);
    const colB = chargeColor(p.qb, color.b);
    const colQ = p.q > 0 ? color.ink : p.q < 0 ? "#245aa4" : color.neutral;
    const qSign = p.q > 0 ? "+" : p.q < 0 ? "−" : "0";
    const lblAX = Math.min((leftX + qx) / 2, qx - 42);
    const lblBX = Math.max((qx + rightX) / 2, qx + 42);
    const description = `受測電荷 q 在 x = ${fmt(xCm, 1)} cm；Fₐ = ${fmtForce(f.a)} N，Fᵦ = ${fmtForce(f.b)} N，合力 = ${fmtForce(f.net)} N。`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 214" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${description}">
      <title>A、B 對 q 的靜電力配置圖</title>
      <path d="M40 ${STAGE_Y}H680" stroke="${color.axis}" stroke-width="1.5" stroke-dasharray="5 5"/>
      ${stageRuler}
      <path d="M${STAGE_CX} ${STAGE_Y - 13}v28" stroke="${color.axis}" stroke-width="1.5"/>
      <path d="M${pt(qx)} 28V152" stroke="${color.muted}" stroke-width="1.1" stroke-dasharray="3 4"/>
      <g data-source="A" data-x="${pt(leftX)}" transform="translate(${pt(leftX)} ${STAGE_Y})">
        <circle r="21" fill="${colA}" fill-opacity=".1"/>
        <circle r="16" fill="${colA}" stroke="#fff" stroke-width="2"/>
        <text y="5" fill="#fff" font-size="12.5" font-weight="700" text-anchor="middle">${fmtQ(p.qa)}</text>
        <text y="-22" fill="${colA}" font-size="13" font-weight="700" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3">A（${fmtQ(p.qa)} μC）</text>
      </g>
      <g data-source="B" data-x="${pt(rightX)}" transform="translate(${pt(rightX)} ${STAGE_Y})">
        <circle r="21" fill="${colB}" fill-opacity=".1"/>
        <circle r="16" fill="${colB}" stroke="#fff" stroke-width="2"/>
        <text y="5" fill="#fff" font-size="12.5" font-weight="700" text-anchor="middle">${fmtQ(p.qb)}</text>
        <text y="-22" fill="${colB}" font-size="13" font-weight="700" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3">B（${fmtQ(p.qb)} μC）</text>
      </g>
      ${dispMark}
      ${vis.a ? vectorMark("A", f.a, qx, yA, lblA, "side", verbA) : ""}
      ${vis.b ? vectorMark("B", f.b, qx, yB, lblB, "side", verbB) : ""}
      ${vis.net ? vectorMark("net", f.net, qx, 152, 170, "mid", "合力 ") : ""}
      ${distBracket(leftX, qx, 188, lblAX, `r${sub("A")} = ${fmt(rA, 1)} cm`, color.a)}
      ${distBracket(qx, rightX, 188, lblBX, `r${sub("B")} = ${fmt(rB, 1)} cm`, color.b)}
      <g data-charge="q" data-drag="q" transform="translate(${pt(qx)} ${STAGE_Y})" style="cursor:grab">
        <circle r="26" fill="transparent"/>
        <circle r="17" fill="#fff" stroke="${colQ}" stroke-opacity=".22"/>
        <circle r="13.5" fill="${colQ}"/>
        <text y="4.5" fill="#fff" font-size="13" font-weight="700" text-anchor="middle">${qSign}q</text>
      </g>
    </svg>`;
  }

  /* ---------- 下方三張同步關係圖（固定物理座標軸，向右為正） ---------- */
  const plot = { left: 48, right: 342, top: 48, bottom: 204 };

  function renderDistGraph(kind, p) {
    const isA = kind === "A";
    const fill = isA ? color.a : color.b;
    const sign = isA ? 1 : -1;
    const Q = isA ? p.qa : p.qb;
    const dCm = (isA ? 1 + p.u : 1 - p.u) * p.r;
    const fn = d => {
      const dm = d / 100;
      return sign * K * Q * p.q * 1e-12 / (dm * dm);
    };
    const fVal = fn(dCm);

    const mapX = d => plot.left + (d - D_MIN) / (D_MAX - D_MIN) * (plot.right - plot.left);
    const mapY = f => plot.bottom - (f + F_MAX) / (2 * F_MAX) * (plot.bottom - plot.top);
    const ySafe = f => Math.max(plot.top - 40, Math.min(plot.bottom + 40, mapY(f)));

    const px = mapX(dCm);
    const outOfRange = Math.abs(fVal) > F_MAX;
    const py = Math.max(plot.top + 3, Math.min(plot.bottom - 3, mapY(fVal)));
    const y0 = mapY(0), xMid = mapX(p.r);
    const rSub = `r${sub(kind)}`;
    const fSub = `F${sub(kind)}`;
    const title = isA ? `A 對 q 的 F${sub("A")}–r${sub("A")}` : `B 對 q 的 F${sub("B")}–r${sub("B")}`;
    const dirNote = Math.abs(fVal) < 1e-4 ? "F = 0" : fVal > 0 ? "向右（+）" : "向左（−）";

    const grid = [-2 * F_STEP, -F_STEP, 0, F_STEP, 2 * F_STEP].map(v => {
      const yy = mapY(v), isZero = v === 0;
      return `<path d="M${plot.left} ${pt(yy)}H${plot.right}" stroke="${isZero ? color.axis : color.grid}" stroke-width="${isZero ? 1.3 : 1}"/>
        <text x="${plot.left - 6}" y="${pt(yy + 4)}" text-anchor="end">${v === 0 ? "0" : fmtForce(v)}</text>`;
    }).join("");

    const xTicks = [0, 10, 20, 30].map(v =>
      `<path d="M${pt(mapX(v))} ${plot.bottom - 4}v7" stroke="${color.axis}"/>
      <text x="${pt(mapX(v))}" y="222" text-anchor="middle">${v}</text>`).join("");

    // 將即時數值標在沒有曲線的另一側象限，避免被曲線蓋住
    const noteY = fVal >= 0 ? 158 : 70;
    const clipId = `rf-clip-${kind}`;

    return `<svg data-graph-kind="${kind}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 248" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${kind} 對 q 的 F–r 關係，${rSub} = ${fmt(dCm, 1)} cm，${fSub} = ${fmtForce(fVal)} N">
      <title>${kind} 對 q 的 F–r 關係</title>
      <defs><clipPath id="${clipId}"><rect x="${plot.left}" y="${plot.top}" width="${plot.right - plot.left}" height="${plot.bottom - plot.top}"/></clipPath></defs>
      <text x="12" y="21" fill="${fill}" font-size="15.5" font-weight="700">${title}（向右為正）</text>
      <text x="${plot.right}" y="21" text-anchor="end" fill="${fill}" font-size="12.5" font-weight="700">${dirNote}</text>
      <g font-size="12" fill="${color.muted}">${grid}${xTicks}</g>
      <path d="M${pt(xMid)} ${plot.top}V${plot.bottom}" stroke="${color.axis}" stroke-dasharray="3 4"/>
      <text x="${pt(xMid)}" y="${plot.top + 12}" text-anchor="middle" fill="${color.muted}" font-size="10.5" font-weight="600" paint-order="stroke" stroke="#fff" stroke-width="3">r = ${p.r}</text>
      <path d="M${plot.left} ${plot.bottom}H${plot.right}M${plot.left} ${plot.top}V${plot.bottom}" stroke="${color.axis}" fill="none" stroke-width="1.2"/>
      <text x="10" y="42" fill="${color.ink}" font-size="12.5" font-weight="700">${fSub} (N)</text>
      <text x="${plot.right}" y="241" fill="${color.ink}" font-size="12.5" font-weight="700" text-anchor="end">距離 ${rSub}（cm）</text>
      <g clip-path="url(#${clipId})">
        <path d="${trace(1.5, D_MAX, mapX, ySafe, fn, 160)}" fill="none" stroke="${fill}" stroke-opacity=".28" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round"/>
        <path data-curve="${kind}" d="${trace(0.45 * p.r, 1.55 * p.r, mapX, ySafe, fn, 100)}" fill="none" stroke="${fill}" stroke-width="3.4" stroke-linecap="round"/>
      </g>
      <path d="M${plot.left} ${pt(py)}H${pt(px)}M${pt(px)} ${pt(py)}V${pt(y0)}" stroke="${fill}" stroke-opacity=".55" stroke-dasharray="2.5 3" fill="none"/>
      <circle data-point="${kind}" data-d="${dCm}" data-f="${fVal}" cx="${pt(px)}" cy="${pt(py)}" r="5.3" fill="${outOfRange ? "#fff" : fill}" stroke="${outOfRange ? fill : "#fff"}" stroke-width="2"/>
      <g font-size="13" font-weight="700" fill="${fill}" text-anchor="end">
        <text x="${plot.right - 4}" y="${noteY}">${rSub} = ${fmt(dCm, 1)} cm</text>
        <text x="${plot.right - 4}" y="${noteY + 18}">${fSub} = ${fmtForce(fVal)} N</text>
      </g>
    </svg>`;
  }

  function renderNetGraph(p, vis) {
    const f = forces(p.u, p);
    const mapX = xCm => plot.left + (xCm + X_MAX) / (2 * X_MAX) * (plot.right - plot.left);
    const mapY = val => plot.bottom - (val + F_MAX) / (2 * F_MAX) * (plot.bottom - plot.top);
    const ySafe = val => Math.max(plot.top - 40, Math.min(plot.bottom + 40, mapY(val)));
    const clampDot = val => Math.max(plot.top + 3, Math.min(plot.bottom - 3, mapY(val)));

    const xCmNow = p.u * p.r;
    const px = Math.max(plot.left + 3, Math.min(plot.right - 3, mapX(xCmNow)));
    const yA = clampDot(f.a);
    const yB = clampDot(f.b);
    const yNet = clampDot(f.net);
    const netOut = Math.abs(f.net) > F_MAX;
    const y0 = mapY(0), x0 = mapX(0);

    const grid = [-2 * F_STEP, -F_STEP, 0, F_STEP, 2 * F_STEP].map(v => {
      const yy = mapY(v), isZero = v === 0;
      return `<path d="M${plot.left} ${pt(yy)}H${plot.right}" stroke="${isZero ? color.axis : color.grid}" stroke-width="${isZero ? 1.3 : 1}"/>
        <text x="${plot.left - 6}" y="${pt(yy + 4)}" text-anchor="end">${v === 0 ? "0" : fmtForce(v)}</text>`;
    }).join("");

    const xTicks = [-10, -5, 0, 5, 10].map(v =>
      `<path d="M${pt(mapX(v))} ${plot.bottom - 4}v7" stroke="${color.axis}"/>
      <text x="${pt(mapX(v))}" y="222" text-anchor="middle">${v < 0 ? "−" : ""}${Math.abs(v)}</text>`).join("");

    // 中點 u = 0 處的一階泰勒線性展開：F_x(x) ≈ F_x(0) - 2k(Q_A + Q_B)q/r² · (x / r)
    const rM = p.r / 100;
    const f0 = forces(0, p).net;
    const slopeU = -2 * K * (p.qa + p.qb) * p.q * 1e-12 / (rM * rM);
    const linFn = xCm => f0 + (slopeU / p.r) * xCm;

    const xLo = Math.max(-X_MAX, -0.92 * p.r);
    const xHi = Math.min(X_MAX, 0.92 * p.r);
    const clipId = "rf-clip-net";

    const asymptotes = p.r <= X_MAX
      ? `<path d="M${pt(mapX(-p.r))} ${plot.top}V${plot.bottom}" stroke="${color.a}" stroke-opacity=".35" stroke-dasharray="3 3"/>
         <text x="${pt(mapX(-p.r))}" y="${plot.top + 11}" text-anchor="middle" fill="${color.a}" font-size="10.5" font-weight="700">A</text>
         <path d="M${pt(mapX(p.r))} ${plot.top}V${plot.bottom}" stroke="${color.b}" stroke-opacity=".35" stroke-dasharray="3 3"/>
         <text x="${pt(mapX(p.r))}" y="${plot.top + 11}" text-anchor="middle" fill="${color.b}" font-size="10.5" font-weight="700">B</text>`
      : "";

    const legend =
      `<path d="M74 36h15" stroke="${color.net}" stroke-width="3.2"/><text x="93" y="40">合力</text>` +
      `<path d="M130 36h15" stroke="${color.a}" stroke-opacity=".55" stroke-width="2.4"/><text x="149" y="40">A</text>` +
      `<path d="M170 36h15" stroke="${color.b}" stroke-opacity=".55" stroke-width="2.4"/><text x="189" y="40">B</text>` +
      `<path d="M212 36h15" stroke="${color.muted}" stroke-width="2.2" stroke-dasharray="4 3"/><text x="231" y="40">一次近似</text>`;

    return `<svg data-graph-kind="net" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 248" preserveAspectRatio="xMidYMid meet" role="img" aria-label="合力與位移關係圖，x = ${fmt(xCmNow, 1)} cm，Fₓ = ${fmtForce(f.net)} N">
      <title>合力 Fₓ–x 關係圖</title>
      <defs><clipPath id="${clipId}"><rect x="${plot.left}" y="${plot.top}" width="${plot.right - plot.left}" height="${plot.bottom - plot.top}"/></clipPath></defs>
      <text x="12" y="20" fill="${color.net}" font-size="15.5" font-weight="700">合力 F${sub("x")}–x 關係（向右為正）</text>
      <text x="${plot.right}" y="20" text-anchor="end" fill="${color.net}" font-size="12.5" font-weight="700">F${sub("x")} = ${fmtForce(f.net)} N</text>
      <text x="10" y="40" fill="${color.ink}" font-size="12.5" font-weight="700">F${sub("x")} (N)</text>
      <g font-size="12" fill="${color.ink}">${legend}</g>
      <g clip-path="url(#${clipId})">
        <rect x="${pt(mapX(-0.15 * p.r))}" y="${plot.top}" width="${pt(mapX(0.15 * p.r) - mapX(-0.15 * p.r))}" height="${plot.bottom - plot.top}" fill="${color.band}"/>
      </g>
      <g font-size="12" fill="${color.muted}">${grid}${xTicks}</g>
      ${asymptotes}
      <path d="M${plot.left} ${plot.bottom}H${plot.right}M${pt(x0)} ${plot.top}V${plot.bottom}" stroke="${color.axis}" fill="none" stroke-width="1.2"/>
      <text x="${plot.right}" y="241" fill="${color.ink}" font-size="12.5" font-weight="700" text-anchor="end">位移 x（cm）</text>
      <text x="${pt(x0)}" y="62" text-anchor="middle" fill="${color.a}" font-size="11.5" font-weight="600">|x| ≪ r</text>
      <g clip-path="url(#${clipId})">
        ${vis.approx ? `<path d="${trace(-X_MAX, X_MAX, mapX, ySafe, linFn, 40)}" fill="none" stroke="${color.muted}" stroke-width="2.1" stroke-dasharray="6 4"/>` : ""}
        ${vis.a ? `<path d="${trace(xLo, xHi, mapX, ySafe, x => forces(x / p.r, p).a, 140)}" fill="none" stroke="${color.a}" stroke-opacity=".48" stroke-width="2.2" stroke-linecap="round"/>` : ""}
        ${vis.b ? `<path d="${trace(xLo, xHi, mapX, ySafe, x => forces(x / p.r, p).b, 140)}" fill="none" stroke="${color.b}" stroke-opacity=".48" stroke-width="2.2" stroke-linecap="round"/>` : ""}
        ${vis.net ? `<path data-curve="net" d="${trace(xLo, xHi, mapX, ySafe, x => forces(x / p.r, p).net, 180)}" fill="none" stroke="${color.net}" stroke-width="3.3" stroke-linecap="round"/>` : ""}
      </g>
      <path d="M${pt(px)} ${pt(yB)}V${pt(yA)}" stroke="${color.muted}" stroke-opacity=".55" stroke-dasharray="3 3" fill="none"/>
      <path d="M${pt(px)} ${pt(y0)}V${pt(yNet)}" stroke="${color.net}" stroke-width="2.2" stroke-opacity=".75" fill="none"/>
      ${vis.a ? `<circle data-net-comp="A" cx="${pt(px)}" cy="${pt(yA)}" r="4" fill="${color.a}" stroke="#fff" stroke-width="1.6"/>` : ""}
      ${vis.b ? `<circle data-net-comp="B" cx="${pt(px)}" cy="${pt(yB)}" r="4" fill="${color.b}" stroke="#fff" stroke-width="1.6"/>` : ""}
      ${vis.net ? `<circle data-point="current" data-f="${f.net}" cx="${pt(px)}" cy="${pt(yNet)}" r="5.3" fill="${netOut ? "#fff" : color.net}" stroke="${netOut ? color.net : "#fff"}" stroke-width="2"/>` : ""}
    </svg>`;
  }

  function mount(root) {
    const defaults = { qa: 2, qb: 2, q: 1, r: 10, u: 0.24 };
    let p = { ...defaults };
    let raf = 0, last = 0, phase = Math.acos(clampU(p.u) / 0.55);
    const vis = { a: true, b: true, net: true, approx: true };

    root.innerHTML = `<section class="rf-sim" aria-label="兩固定電荷間受測電荷的回復力模擬">
      <header class="rf-toolbar">
        <div class="rf-toggles" role="group" aria-label="圖層顯示">
          <label class="rf-chk" style="--c:${color.a}"><input type="checkbox" data-rf-vis="a" checked><span>A 對 q</span></label>
          <label class="rf-chk" style="--c:${color.b}"><input type="checkbox" data-rf-vis="b" checked><span>B 對 q</span></label>
          <label class="rf-chk" style="--c:${color.net}"><input type="checkbox" data-rf-vis="net" checked><span>合力 F${sub("x")}</span></label>
          <label class="rf-chk" style="--c:${color.muted}"><input type="checkbox" data-rf-vis="approx" checked><span>一次近似</span></label>
        </div>
        <div class="rf-actions">
          <button type="button" class="rf-btn primary" data-rf-act="play" aria-pressed="false">▶ 播放</button>
          <button type="button" class="rf-btn" data-rf-act="zero">中點 x = 0</button>
          <button type="button" class="rf-btn" data-rf-act="reset">重置</button>
          <span data-sim-bar></span>
        </div>
      </header>
      <div class="rf-params" role="group" aria-label="物理參數調整">
        <label class="rf-param" for="rf-qa" style="--c:${color.a}">
          <span class="rf-param-head"><span>左側 Q${sub("A")}</span><output id="rf-out-qa" for="rf-qa"></output></span>
          <input id="rf-qa" data-rf-param="qa" type="range" min="-5" max="5" step="0.5" value="${p.qa}">
        </label>
        <label class="rf-param" for="rf-qb" style="--c:${color.b}">
          <span class="rf-param-head"><span>右側 Q${sub("B")}</span><output id="rf-out-qb" for="rf-qb"></output></span>
          <input id="rf-qb" data-rf-param="qb" type="range" min="-5" max="5" step="0.5" value="${p.qb}">
        </label>
        <label class="rf-param" for="rf-q" style="--c:${color.ink}">
          <span class="rf-param-head"><span>受測 q</span><output id="rf-out-q" for="rf-q"></output></span>
          <input id="rf-q" data-rf-param="q" type="range" min="-4" max="4" step="0.5" value="${p.q}">
        </label>
        <label class="rf-param" for="rf-r" style="--c:${color.muted}">
          <span class="rf-param-head"><span>半距 r</span><output id="rf-out-r" for="rf-r"></output></span>
          <input id="rf-r" data-rf-param="r" type="range" min="5" max="20" step="1" value="${p.r}">
        </label>
      </div>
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
          <label for="rf-displacement">拖曳 q 或滑桿調整位移 x（向右為正）</label>
          <output id="rf-x-out" for="rf-displacement"></output>
        </div>
        <input id="rf-displacement" type="range" min="-0.55" max="0.55" step="0.01" value="${p.u}">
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
      const f = forces(p.u, p);
      const xCm = p.u * p.r;
      $("#rf-out-qa").textContent = `${fmtQ(p.qa)} μC`;
      $("#rf-out-qb").textContent = `${fmtQ(p.qb)} μC`;
      $("#rf-out-q").textContent = `${fmtQ(p.q)} μC`;
      $("#rf-out-r").textContent = `${p.r} cm`;
      for (const k of ["qa", "qb", "q", "r"]) $("#rf-" + k).value = p[k];
      range.value = p.u;
      out.textContent = `x = ${xCm > 0.005 ? "+" : ""}${fmt(xCm, 1)} cm（${p.u > 0.005 ? "+" : ""}${fmt(p.u)} r） ｜ Fₐ = ${fmtForce(f.a)} N · Fᵦ = ${fmtForce(f.b)} N · 合力 = ${fmtForce(f.net)} N`;
      stageEl.innerHTML = renderStage(p, vis);
      cardA.innerHTML = renderDistGraph("A", p);
      cardB.innerHTML = renderDistGraph("B", p);
      cardNet.innerHTML = renderNetGraph(p, vis);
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
      p.u = round2(clampU(0.55 * Math.cos(phase)));
      render();
      raf = requestAnimationFrame(tick);
    }

    function setU(nextU) {
      p.u = round2(clampU(nextU));
      phase = Math.acos(clampU(p.u / 0.55));
      render();
    }

    let dragging = false;
    const svgClientToU = clientX => {
      const svg = stageEl.querySelector("svg");
      const rect = svg.getBoundingClientRect();
      const svgX = (clientX - rect.left) / rect.width * 720;
      return clampU((svgX - STAGE_CX) / (p.r * PX_PER_CM));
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
      setU(svgClientToU(e.clientX));
    });
    const endDrag = () => { dragging = false; };
    stageEl.addEventListener("pointerup", endDrag);
    stageEl.addEventListener("pointercancel", endDrag);

    range.addEventListener("input", () => {
      stopPlay();
      setU(Number(range.value));
    });

    root.querySelector(".rf-params").addEventListener("input", e => {
      const k = e.target.dataset.rfParam;
      if (!k) return;
      p[k] = Number(e.target.value);
      render();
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
          phase = Math.acos(clampU(p.u / 0.55));
          playBtn.textContent = "Ⅱ 暫停";
          playBtn.setAttribute("aria-pressed", "true");
          raf = requestAnimationFrame(tick);
        }
      } else if (act === "zero") {
        stopPlay();
        setU(0);
      } else if (act === "reset") {
        stopPlay();
        p = { ...defaults };
        phase = Math.acos(clampU(p.u / 0.55));
        render();
      }
    });

    render();
    root.sceneApi = {
      set: patch => {
        stopPlay();
        Object.assign(p, patch);
        p.u = round2(clampU(p.u));
        render();
      },
      state: () => ({ ...p, x: p.u * p.r, ...forces(p.u, p) })
    };
    return stopPlay;
  }

  EM.scenes.push({
    id: "restoring-force",
    title: "電荷偏離中心時的回復力",
    chapter: 1,
    sections: ["1-1"],
    lead: "把受力電荷 q 移離兩電荷的中點時，左右兩顆電荷對它的作用力方向與大小如何變化？調整電量與間距後還會是回復力嗎？",
    description: "自由調整 Q_A、Q_B、q 與半距 r，一個畫面同時呈現 A–q 與 B–q 的有方向 F–r 關係圖（向右為正、向左為負）及合力 Fₓ–x 曲線。",
    steps: [
      "預設兩側皆為 +2 μC、受測 +1 μC：注意 A 對 q 向右推為正值，B 對 q 向左推為負值，合力為兩條曲線在同一位置的相加。",
      "調整左側 Q_A、右側 Q_B、受測 q 正負或半距 r，觀察三張圖的上下翻轉（相斥 ↔ 相吸）與大小變化。",
      "將 q 移到中點附近（|x| ≪ r 色帶內），觀察合力曲線與一次近似虛線的貼合；按右上角「全螢幕」適合課堂投影。"
    ],
    takeaway: "兩力疊加需考慮方向：以向右為正時，正電荷在右側的推力 F_B 為負值。當兩側同號電荷對中間電荷皆為斥力（或異號為對稱拉力）時，偏離中點附近會出現指向平衡點的回復力；若改成使中央呈不穩定平衡的符號組合，斜率將反轉。",
    mount
  });
})();
