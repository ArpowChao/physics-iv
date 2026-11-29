(() => {
  const color = {
    ink: "#153448", muted: "#526a77", axis: "#97aeb5", grid: "#dbe5e8",
    a: "#087b78", b: "#b64b28", net: "#5047a9", band: "#deefec"
  };
  const center = 228, radius = 174;
  const position = x => Math.max(-0.55, Math.min(0.55, Number.isFinite(x) ? x : 0.24));
  const format = x => Number(x.toFixed(2)).toString().replace("-", "−");

  // x is measured in units of r. Force is measured in units of F₀ = kQq/r².
  function forces(x) {
    const a = 1 / (1 + x) ** 2;
    const b = -1 / (1 - x) ** 2;
    return {a, b, net: a + b};
  }

  function source(name, x, fill) {
    return `<g data-source="${name}" transform="translate(${x} 98)">
      <circle r="24" fill="${fill}" fill-opacity=".09"/>
      <circle r="19" fill="${fill}" stroke="#fff" stroke-width="2"/>
      <text y="6" fill="#fff" font-size="17" font-weight="700" text-anchor="middle">+Q</text>
      <text y="41" fill="${fill}" font-size="18" font-weight="700" text-anchor="middle">${name}</text>
    </g>`;
  }

  function arrow(length, fill, thickness) {
    const size = Math.abs(length);
    const direction = Math.sign(length);
    const head = Math.min(10, size * 0.6);
    const neck = length - direction * head;
    const headRadius = Math.min(head * 0.68, thickness * 1.6);
    return `<path d="M0 0H${neck + direction * head * 0.25}" fill="none" stroke="${fill}" stroke-width="${Math.min(thickness, size * 0.65)}"/>
      <path d="M${length} 0L${neck} ${-headRadius}V${headRadius}Z" fill="${fill}"/>`;
  }

  function forceVector(name, value, qx, isNet = false) {
    const fill = isNet ? color.net : color[name.toLowerCase()];
    const length = value * 42;
    const y = isNet ? 175 : 56;
    const label = isNet ? (value === 0 ? "合力為 0" : `合力向${value > 0 ? "右" : "左"}`) : `${name} 推 q`;
    const labelX = isNet ? qx + length / 2 : qx + 9 * Math.sign(value);
    const align = isNet ? "middle" : value > 0 ? "start" : "end";
    return `<g data-force="${name}" data-value="${value}">
      <g transform="translate(${qx} ${y})"><g class="mp-force-enter ${isNet ? "mp-net-enter" : ""}">
        ${value === 0 ? `<circle r="4.5" fill="white" stroke="${fill}" stroke-width="2"/>` : arrow(length, fill, isNet ? 5 : 4)}
      </g></g>
      <text x="${labelX}" y="${isNet ? 203 : 40}" fill="${fill}" text-anchor="${align}" font-weight="700" font-size="17">${label}</text>
    </g>`;
  }

  function distance(from, to, label, fill) {
    return `<g fill="${fill}" stroke="${fill}"><path d="M${from} 169v12m0 -6H${to}m0 -6v12" fill="none" stroke-width="1.5" opacity=".74"/>
      <text x="${(from + to) / 2}" y="203" text-anchor="middle" font-size="17" stroke="none">距離 ${label}</text></g>`;
  }

  function displacement(qx) {
    if (qx === center) {
      return `<text x="${center + 7}" y="159" fill="${color.muted}" font-size="15">x = 0</text>`;
    }
    const direction = Math.sign(qx - center);
    const head = Math.min(5, Math.abs(qx - center) * 0.42);
    return `<g stroke="${color.muted}" stroke-width="1.3" fill="none">
      <path d="M${center} 148v10m0 -5H${qx}m${-direction * head} ${-head * 0.6}l${direction * head} ${head * 0.6}l${-direction * head} ${head * 0.6}"/>
      <text x="${qx + direction * 7}" y="163" text-anchor="${direction > 0 ? "start" : "end"}" fill="${color.muted}" stroke="none" font-size="17" font-style="italic">x</text>
    </g>`;
  }

  const ticks = Array.from({length: 9}, (_, i) => {
    const x = center + (i / 4 - 1) * radius;
    return `M${x} 94v8`;
  }).join("");

  function renderDiagram(rawX, stage) {
    const x = position(rawX);
    const qx = center + radius * x;
    const aVisible = stage !== 1, bVisible = stage >= 1, combined = stage >= 2;
    const f = forces(x);
    const description = combined
      ? `A 向右推，B 向左推。${x === 0 ? "兩力相消。" : `合力向${x > 0 ? "左" : "右"}，指回中點 C。`}`
      : stage === 0 ? "只顯示 A 對 q 向右的推力。" : "只顯示 B 對 q 向左的推力。";
    return `<svg class="restoring-midpoint-diagram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 456 216" role="img" aria-label="正電荷 q 在 x/r = ${format(x)} 的受力圖。${description}">
      <title>正電荷 q 的受力圖</title><desc>${description} 中點到任一固定電荷的距離為 r。</desc>
      <style>
        @media (prefers-reduced-motion: no-preference) {
          .restoring-stage-enter .mp-force-enter { animation: mp-arrow-grow .48s cubic-bezier(.2,.72,.3,1) both; transform-origin: 0 0; }
          .restoring-stage-enter .mp-net-enter { animation-delay: .38s; }
        }
        @keyframes mp-arrow-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
      </style>
      <path d="M20 98H436" stroke="${color.axis}" stroke-width="1.4" stroke-dasharray="4 5"/>
      <path d="${ticks}" stroke="${color.axis}" stroke-width="1.2"/>
      <path d="M${center} 85v37" stroke="${color.axis}" stroke-width="1.5"/>
      <path d="M${qx} 56V${combined ? 175 : 98}" fill="none" stroke="${color.muted}" stroke-width="1.1" stroke-dasharray="3 4"/>
      ${aVisible ? source("A", center - radius, color.a) : ""}
      ${bVisible ? source("B", center + radius, color.b) : ""}
      <g data-charge="q" transform="translate(${qx} 98)">
        <circle r="20" fill="#fff" stroke="${color.ink}" stroke-opacity=".17"/>
        <circle r="16" fill="${color.ink}"/>
        <text y="5.5" fill="white" text-anchor="middle" font-size="16" font-weight="700">+q</text>
      </g>
      <text x="${center}" y="139" text-anchor="middle" fill="${color.muted}" font-size="16" paint-order="stroke" stroke="#fff" stroke-width="3.5">中點 C</text>
      ${displacement(qx)}
      ${aVisible ? forceVector("A", f.a, qx) : ""}
      ${bVisible ? forceVector("B", f.b, qx) : ""}
      ${combined ? forceVector("net", f.net, qx, true) : stage === 0 ? distance(center - radius, qx, "r + x", color.a) : distance(qx, center + radius, "r − x", color.b)}
    </svg>`;
  }

  const plot = {left: 40, right: 368, top: 46, bottom: 202};
  const plotX = x => plot.left + (x + 0.6) / 1.2 * (plot.right - plot.left);
  const plotY = f => plot.bottom - (f + 6.1) / 12.2 * (plot.bottom - plot.top);
  const curve = Array.from({length: 161}, (_, i) => {
    const x = (i - 80) * 0.6 / 80;
    return `${i ? "L" : "M"}${plotX(x).toFixed(2)} ${plotY(forces(x).net).toFixed(2)}`;
  }).join("");

  function renderGraph(rawX) {
    const x = position(rawX);
    const f = forces(x).net;
    const px = plotX(x), py = plotY(f);
    const y0 = plotY(0), x0 = plotX(0);
    const grid = [-4, 0, 4].map(v => `<path d="M${plot.left} ${plotY(v)}H${plot.right}" stroke="${color.grid}"/>
      <text x="${plot.left - 8}" y="${plotY(v) + 5}" text-anchor="end">${format(v)}</text>`).join("");
    const xTicks = [-0.5, 0, 0.5].map(v => `<path d="M${plotX(v)} ${plot.bottom - 4}v7" stroke="${color.axis}"/>
      <text x="${plotX(v)}" y="224" text-anchor="middle">${format(v)}</text>`).join("");
    return `<svg class="restoring-midpoint-graph" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" role="img" aria-label="合力與位移關係圖，目前 x/r = ${format(x)}，Fₓ/F₀ = ${format(f)}。">
      <title>合力與位移的關係</title><desc>實線為精確合力，虛線為中點附近的線性近似。色帶標出中點附近，圓點標出 q 的目前位置。F₀ = kQq/r²。</desc>
      <style>
        @media (prefers-reduced-motion: no-preference) {
          .restoring-stage-enter .mp-curve-enter { animation: mp-curve-draw .82s ease-out both; }
        }
        @keyframes mp-curve-draw { from { stroke-dasharray: 1; stroke-dashoffset: 1; } to { stroke-dasharray: 1; stroke-dashoffset: 0; } }
      </style>
      <g fill="${color.ink}" font-size="15">
        <path d="M20 14h24" stroke="${color.net}" stroke-width="3.4"/><text x="50" y="19">合力</text>
        <path d="M116 14h24" stroke="${color.muted}" stroke-width="2.3" stroke-dasharray="5 4"/><text x="146" y="19">小位移近似</text>
        <circle cx="280" cy="14" r="4.7" fill="${color.net}"/><text x="292" y="19">目前位置</text>
      </g>
      <rect x="${plotX(-0.15)}" y="${plot.top}" width="${plotX(0.15) - plotX(-0.15)}" height="${plot.bottom - plot.top}" fill="${color.band}"/>
      <g font-size="14" fill="${color.muted}">${grid}${xTicks}</g>
      <path d="M${plot.left} ${plot.bottom}H${plot.right}M${x0} ${plot.top}V${plot.bottom}M${plot.left} ${y0}H${plot.right}" stroke="${color.axis}" fill="none" stroke-width="1.1"/>
      <text x="16" y="43" fill="${color.ink}" font-size="16" font-weight="700">Fₓ/F₀</text>
      <text x="381" y="225" fill="${color.ink}" font-size="16" font-weight="700" text-anchor="end">x/r</text>
      <text x="${x0}" y="64" text-anchor="middle" fill="${color.a}" font-size="14">中點附近</text>
      <path d="M${plot.left} ${plotY(2.4)}L${plot.right} ${plotY(-2.4)}" fill="none" stroke="${color.muted}" stroke-width="2.5" stroke-dasharray="6 5"/>
      <path class="mp-curve-enter" d="${curve}" pathLength="1" fill="none" stroke="${color.net}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${px} ${y0}V${py}" stroke="${color.net}" stroke-opacity=".55" stroke-dasharray="2.5 3"/>
      <circle data-point="current" cx="${px}" cy="${py}" r="5.3" fill="${color.net}" stroke="#fff" stroke-width="2"/>
    </svg>`;
  }

  window.RestoringMidpoint = {forces, renderDiagram, renderGraph};
})();
