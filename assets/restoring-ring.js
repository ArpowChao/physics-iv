/* 軸上距離以半徑 a 為單位，力的大小以 kQq/a² 為單位。 */
(() => {
  const ink = "#153448", muted = "#486574", guide = "#8fa6b0";
  const teal = "#087b78", orange = "#b64b28", indigo = "#5047a9";
  const force = u => u / (1 + u * u) ** 1.5;
  const n = v => Number(v.toFixed(2));

  const entranceStyles = `<style>
    @media (prefers-reduced-motion: no-preference) {
      .restoring-stage-enter .rr-diagram .rr-draw .rr-shaft {
        stroke-dasharray: 1 1;
        animation: rr-trace .38s ease-out var(--rr-delay, 0s) backwards;
      }
      .restoring-stage-enter .rr-diagram .rr-draw .rr-tip {
        animation: rr-appear .14s ease-out calc(var(--rr-delay, 0s) + .28s) backwards;
      }
      .restoring-stage-enter .rr-diagram .rr-sweep {
        stroke-dasharray: 1 1;
        animation: rr-trace .72s ease-in-out backwards;
      }
      .restoring-stage-enter .rr-diagram .rr-segment {
        animation: rr-appear .25s ease-out var(--rr-delay, 0s) backwards;
      }
      @keyframes rr-trace { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
      @keyframes rr-appear { from { opacity: 0; } to { opacity: 1; } }
    }
  </style>`;

  function label(x, y, value, color = ink, size = 17, anchor = "start") {
    return `<text x="${n(x)}" y="${n(y)}" fill="${color}" font-size="${size}" font-weight="600" text-anchor="${anchor}">${value}</text>`;
  }

  function line(x1, y1, x2, y2, color, width, dash = "") {
    return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
  }

  function arrow(x, y, dx, dy, color, width = 3) {
    const length = Math.hypot(dx, dy);
    if (length < 0.01) return "";
    const ux = dx / length, uy = dy / length;
    const tipX = x + dx, tipY = y + dy;
    const head = Math.min(width * 2.9, length * 0.45), half = head * 0.53;
    const baseX = tipX - ux * head, baseY = tipY - uy * head;
    return `<line class="rr-shaft" pathLength="1" x1="${n(x)}" y1="${n(y)}" x2="${n(baseX + ux)}" y2="${n(baseY + uy)}" stroke="${color}" stroke-width="${width}"/>` +
      `<path class="rr-tip" d="M${n(tipX)} ${n(tipY)} L${n(baseX - uy * half)} ${n(baseY + ux * half)} L${n(baseX + uy * half)} ${n(baseY - ux * half)} Z" fill="${color}"/>`;
  }

  function charge(x, y, r, color, positive) {
    const ringStroke = r < 6 ? 1.2 : 2;
    const signStroke = r < 6 ? 1.35 : 2.2;
    const arm = r * (r < 6 ? 0.5 : 0.43);
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${color}" stroke="white" stroke-width="${ringStroke}"/>` +
      line(x - arm, y, x + arm, y, "white", signStroke) +
      (positive ? line(x, y - arm, x, y + arm, "white", signStroke) : "");
  }

  function renderDiagram(u, stage) {
    const cx = 78, cy = 113, a = 76, ringWidth = 17;
    const qx = cx + a * u, top = cy - a, bottom = cy + a;
    const sum = stage >= 2;
    const title = sum
      ? (u === 0 ? "負電荷位於環心，整個圓環的合力為零" : "正電圓環對負電荷的軸向合力指向環心")
      : (stage === 0 ? "均勻正電圓環的兩個對稱小段各自吸引軸上的負電荷"
        : u === 0 ? "負電荷位於環心，上下分力抵消，軸向分力為零" : "上下分力抵消，兩個軸向分力都朝向環心");
    let picture = line(17, cy, 422, cy, guide, 1.3, "5 5") +
      arrow(409, cy, 15, 0, guide, 1.6) + label(422, cy - 9, "x", muted, 16, "end");

    // 用橢圓投影表示環的平面。所選的一對小段在同一條直徑的兩端。
    picture += `<ellipse cx="${cx}" cy="${cy}" rx="${ringWidth}" ry="${a}" fill="none" stroke="#719896" stroke-width="3.5"/>`;
    picture += line(41, top, 41, cy, guide, 1.2) +
      line(37, top, 46, top, guide, 1.2) + line(37, cy, 46, cy, guide, 1.2) +
      label(34, (top + cy) / 2 + 6, "a", muted, 18, "end") +
      label(cx - ringWidth - 7, cy + 24, "環心", muted, 17, "end");
    picture += `<circle cx="${cx}" cy="${cy}" r="3.2" fill="${guide}"/>`;

    if (!sum) {
      picture += line(qx, cy, cx, top, "#a3c8c6", 1.4, "4 5") +
        line(qx, cy, cx, bottom, "#dcbbb0", 1.4, "4 5");
      picture += charge(cx, top, 9, teal, true) + label(cx + 14, top + 5, "+ΔQ", teal) +
        charge(cx, bottom, 9, orange, true) + label(cx + 14, bottom + 6, "+ΔQ", orange);

      // 兩支分力使用同一倍率。遠處放大兩支箭頭，讓夾角與分解仍可辨識。
      const length = Math.min(60, Math.max(44, 72 / (1 + u * u)));
      const dy = length / Math.hypot(1, u), dx = -dy * u;
      const opacity = stage === 1 ? 0.43 : 1;
      const draw = stage === 0 ? "rr-draw" : "";
      picture += `<g class="${draw}" data-ring-layer="pair" opacity="${opacity}">` +
        arrow(qx, cy, dx, -dy, teal, 3.4) + `<g style="--rr-delay:.19s">` +
        arrow(qx, cy, dx, dy, orange, 3.4) + "</g></g>";
      if (stage === 1) {
        // 分力首尾相接。軸向箭頭上下錯開三個圖面單位，以免等長箭頭重合。
        picture += `<g class="rr-draw" data-ring-layer="components">` +
          arrow(qx + dx, cy, 0, -dy, teal) + arrow(qx + dx, cy, 0, dy, orange) +
          `<g style="--rr-delay:.47s">` + arrow(qx, cy - 2, dx, 0, teal, 2.4) +
          arrow(qx, cy + 2, dx, 0, orange, 2.4) + "</g></g>";
      }
    } else {
      // 由直徑兩端同步描出半圓，每一小段的對側也同時出現。
      const sweep = stage === 2 ? "rr-sweep" : "";
      picture += `<g fill="none" stroke="${teal}" stroke-width="4.5">` +
        `<path class="${sweep}" pathLength="1" d="M${cx} ${top}a${ringWidth} ${a} 0 0 1 0 ${2 * a}"/>` +
        `<path class="${sweep}" pathLength="1" d="M${cx} ${bottom}a${ringWidth} ${a} 0 0 1 0 ${-2 * a}"/></g>`;
      for (let i = 0; i < 8; i++) {
        const angle = (i + 0.5) * Math.PI / 4 - Math.PI / 2;
        const segment = stage === 2 ? "rr-segment" : "";
        picture += `<g class="${segment}" style="--rr-delay:${0.06 + i % 4 * 0.16}s">` +
          charge(cx + ringWidth * Math.cos(angle), cy + a * Math.sin(angle), 5.2, teal, true) + "</g>";
      }
      picture += label(cx + 23, top + 6, "+Q", teal) +
        `<g class="${stage === 2 ? "rr-draw" : ""}" data-ring-layer="resultant" style="--rr-delay:.68s">`;
      if (u > 0) {
        const length = 68 * force(u) / force(Math.SQRT1_2);
        picture += arrow(qx - 11, cy, -length, 0, indigo, 4.8);
        // 固定於電荷上方，避免靠近環心時標籤壓到圓環。
        picture += label(Math.max(cx + 36, qx - 8), cy - 23, "合力", indigo, 18);
      } else {
        picture += label(qx + 28, cy - 20, "|F| = 0", indigo, 18);
      }
      picture += "</g>";
    }

    picture += charge(qx, cy, 11, ink, false) + label(Math.max(cx + ringWidth + 10, qx + 12), cy + 27, "−q", ink, 18);
    // 以尺標把軸上位置連至可操作的無因次距離 x/a。
    const rulerY = 210;
    picture += line(cx, rulerY, cx + 4 * a, rulerY, "#c3cfd4", 1.2);
    for (let i = 0; i <= 4; i++) {
      const xx = cx + i * a;
      picture += line(xx, rulerY - 3, xx, rulerY + 4, guide, 1.3) +
        label(xx, rulerY + 21, i === 0 ? "0" : i === 1 ? "a" : i + "a", muted, 17, "middle");
    }
    picture += `<path d="M${n(qx - 4)} ${rulerY - 9}h8l-4 7z" fill="${ink}"/>`;
    return `<svg class="rr-diagram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 239" role="img" aria-label="${title}"><title>${title}</title>${entranceStyles}${picture}</svg>`;
  }

  function renderGraph(u) {
    const left = 49, right = 405, top = 45, bottom = 189;
    const x = value => left + (right - left) * value / 4;
    const y = value => bottom - (bottom - top) * value / 0.45;
    const curve = (fn, min, max, color, dash) => {
      const points = Array.from({length: 151}, (_, i) => {
        const value = min + (max - min) * i / 150;
        return `${i ? "L" : "M"}${n(x(value))} ${n(y(fn(value)))}`;
      }).join(" ");
      return `<path d="${points}" fill="none" stroke="${color}" stroke-width="${dash ? 2.6 : 3.7}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
    };
    let plot = "";
    for (const value of [0.2, 0.4]) {
      plot += line(left, y(value), right, y(value), "#dce5e7", 1) +
        label(left - 8, y(value) + 5, value.toFixed(1), muted, 17, "end");
    }
    for (let i = 0; i <= 4; i++) {
      plot += line(x(i), bottom, x(i), bottom + 4, guide, 1.3) +
        label(x(i), bottom + 19, String(i), muted, 17, "middle");
    }
    plot += line(left, top, left, bottom, guide, 1.4) +
      line(left, bottom, right + 6, bottom, guide, 1.4) +
      label(12, top - 6, "|F|/F₀", ink, 17) + label(right + 24, bottom + 44, "x/a", ink, 17, "end");
    plot += `<g class="restoring-reveal" data-ring-layer="curves">` +
      curve(v => v, 0, 0.45, teal, "7 5") +
      curve(v => 1 / v ** 2, 1 / Math.sqrt(0.45), 4, orange, "2 4") +
      curve(force, 0, 4, indigo, "") + "</g>";
    const peakX = x(Math.SQRT1_2), peakY = y(force(Math.SQRT1_2));
    plot += line(peakX, peakY - 12, peakX, peakY + 6, guide, 1.1, "2 2") +
      `<circle cx="${n(peakX)}" cy="${n(peakY)}" r="3.4" fill="white" stroke="${muted}" stroke-width="1.6"/>` +
      label(peakX + 22, 52, "最大 x = a/√2", muted, 12, "middle");
    const markerX = x(u), markerY = y(force(u));
    plot += line(markerX, markerY, markerX, bottom, indigo, 1.2, "3 4") +
      `<circle data-ring-point cx="${n(markerX)}" cy="${n(markerY)}" r="5.8" fill="${indigo}" stroke="white" stroke-width="2.3"/>`;
    const series = [[67, indigo, "", "合力大小"], [190, teal, "7 5", "近場 ∝ x"], [307, orange, "2 4", "遠場 ∝ 1/x²"]];
    for (const [xx, color, dash, name] of series) {
      plot += line(xx, 17, xx + 18, 17, color, 3.1, dash) + label(xx + 23, 22, name, ink, 17);
    }
    const title = `圓環軸上合力大小隨距離先增後減，目前 x/a 為 ${u.toFixed(2)}，力的大小為 ${force(u).toFixed(3)} 倍 F₀`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 239" role="img" aria-label="${title}"><title>${title}</title>${plot}</svg>`;
  }

  window.RestoringRing = {renderDiagram, renderGraph};
})();
