(() => {
  "use strict";

  const lessons = {
    midpoint: {
      model: window.RestoringMidpoint,
      initial: 0.24, min: -0.55, max: 0.55, unit: "r",
      slider: "q 相對中點 C 的位移", scale: "r 是中點到 A 或 B 的距離。",
      stages: [
        ["先看 A 對 q 的推力", "A 和 q 都帶正電。A 在左側，所以 q 受到向右的推力。", "A 的推力大小", "kQq / (r + x)²"],
        ["再看 B 對 q 的推力", "把 q 留在原位，單獨看右側的 B。B 也帶正電，將 q 向左推。", "B 的推力大小", "kQq / (r − x)²"],
        ["把兩個推力相加", "", "向右取正", "Fₓ = Fₓ(A) + Fₓ(B)"],
        ["把每個位置的合力畫成曲線", "移動 q，觀察圖上的點。中點附近，曲線貼近一條負斜率直線。", "當 |x| ≪ r", "Fₓ ≈ −k′x"]
      ]
    },
    ring: {
      model: window.RestoringRing,
      initial: 0.85, min: 0, max: 4, unit: "a",
      slider: "負電荷與環心的軸向距離", scale: "a 是圓環半徑。",
      stages: [
        ["取出圓環上對稱的兩小段", "均勻帶正電的圓環上，各取一小段等量電荷。兩段分別吸引軸上的負電荷。", "每小段到負電荷的距離", "√(a² + x²)"],
        ["拆開兩支斜向的力", "沿軸、垂直軸各看一次。兩個垂直分量等大反向，沿軸分量則相加。", "垂直於軸的分量和", "Σ F⊥ = 0"],
        ["加總整個圓環的吸引力", "", "整個圓環的合力方向", ""],
        ["沿著圓環軸線移動電荷", "觀察力的大小。靠近環心時，力約與距離成正比。離得很遠時，力按距離平方反比衰減。", "當 x ≪ a ／ 當 x ≫ a", "|F| ∝ x　／　|F| ∝ 1/x²"]
      ]
    }
  };

  function mount(root, {demo}) {
    let mode = demo === "ring" ? "ring" : "midpoint";
    let stage = 0, x = lessons[mode].initial, timer = 0, sweep = 0;
    root.innerHTML = `<section class="rf-player" aria-label="回復力分步動畫">
      <header class="rf-toolbar">
        <div class="rf-modes" role="group" aria-label="選擇受力情境">
          <button type="button" data-rf-mode="midpoint">兩點電荷</button>
          <button type="button" data-rf-mode="ring">帶電圓環</button>
        </div><div data-sim-bar></div>
      </header>
      <div class="rf-lesson">
        <div class="rf-heading" aria-live="polite" aria-atomic="true">
          <div class="rf-count"><b></b><span>/ 04</span></div>
          <div class="rf-heading-text"><h2></h2><p></p></div>
        </div>
        <div class="rf-board">
          <div class="rf-visuals">
            <div class="rf-drawing" data-rf-diagram></div>
            <div class="rf-graph" data-rf-graph hidden></div>
          </div>
          <div class="rf-equation"><span></span><strong></strong></div>
        </div>
        <div class="rf-position">
          <div class="rf-slider-title"><label for="rf-displacement"></label><output for="rf-displacement"></output></div>
          <div class="rf-track"><input id="rf-displacement" type="range" step="0.01" aria-describedby="rf-scale"></div>
          <div class="rf-scale"><span id="rf-scale"></span><button type="button" data-rf-action="scan" hidden>掃描位移</button></div>
        </div>
      </div>
      <footer class="rf-controls">
        <div><button type="button" class="rf-play" data-rf-action="play"></button>
        <button type="button" data-rf-action="restart">重來</button></div>
        <div><button type="button" data-rf-action="prev">上一步</button>
        <button type="button" class="rf-next" data-rf-action="next">下一步 →</button></div>
      </footer>
    </section>`;
    const $ = selector => root.querySelector(selector);
    const player = $(".rf-player"), diagram = $("[data-rf-diagram]"), graph = $("[data-rf-graph]");
    const range = $("#rf-displacement"), play = $("[data-rf-action=play]"), scan = $("[data-rf-action=scan]");

    function stopSweep() {
      cancelAnimationFrame(sweep);
      sweep = 0;
      scan.textContent = "掃描位移";
      scan.setAttribute("aria-pressed", "false");
    }
    function stopPlayback() {
      clearInterval(timer);
      timer = 0;
      play.innerHTML = '<span aria-hidden="true">▶</span><span>播放</span>';
      play.setAttribute("aria-pressed", "false");
    }
    function stop() {
      stopPlayback();
      stopSweep();
    }
    function renderPosition(entering) {
      const lesson = lessons[mode];
      player.classList.toggle("restoring-stage-enter", entering);
      const value = Math.abs(x).toFixed(2);
      const position = (x < 0 ? "−" : x > 0 && mode === "midpoint" ? "+" : "") + value;
      $(".rf-position output").textContent = "x = " + position + lesson.unit;
      range.value = x;
      const description = lesson.stages[stage];
      let caption = description[1], formula = description[3];
      if (stage === 2 && mode === "midpoint") {
        caption = x === 0 ? "q 恰在中點，兩支箭頭等長、方向相反，合力為零。"
          : x > 0 ? "q 靠近右側的 B，B 向左推得更強。兩力相加，合力向左指回 C。"
          : "q 靠近左側的 A，A 向右推得更強。兩力相加，合力向右指回 C。";
      } else if (stage === 2 && mode === "ring") {
        caption = x === 0 ? "負電荷位在環心，每一對正電小段的力都互相抵消。"
          : "把圓環上每一對小段都加進來。垂直分量成對抵消，剩下的合力沿軸指向環心。";
        formula = x === 0 ? "Fₓ = 0" : "Fₓ < 0，指向環心";
      }
      if ($(".rf-heading-text p").textContent !== caption) $(".rf-heading-text p").textContent = caption;
      $(".rf-equation strong").textContent = formula;
      diagram.innerHTML = lesson.model.renderDiagram(x, stage);
      graph.hidden = stage !== 3;
      graph.innerHTML = stage === 3 ? lesson.model.renderGraph(x) : "";
    }
    function renderStage() {
      const lesson = lessons[mode], slide = lesson.stages[stage];
      player.dataset.mode = mode;
      player.dataset.stage = stage;
      root.querySelectorAll("[data-rf-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.rfMode === mode)));
      $(".rf-count b").textContent = String(stage + 1).padStart(2, "0");
      $(".rf-heading-text h2").textContent = slide[0];
      $(".rf-equation span").textContent = slide[2];
      $(".rf-slider-title label").textContent = lesson.slider;
      let note = lesson.scale;
      if (mode === "ring" && stage < 2) note += " 兩支力箭頭共用比例，距離較遠時會一起放大。";
      if (stage === 3) note += mode === "ring" ? " 圖中 F₀ = kQq/a²，Q、q 為電量大小。" : " 圖中 F₀ = kQq/r²。";
      $("#rf-scale").textContent = note;
      range.min = lesson.min;
      range.max = lesson.max;
      $("[data-rf-action=prev]").disabled = stage === 0;
      $("[data-rf-action=next]").disabled = stage === 3;
      scan.hidden = stage !== 3;
      renderPosition(true);
    }
    function reset(nextMode) {
      stop();
      mode = nextMode;
      stage = 0;
      x = lessons[mode].initial;
      renderStage();
    }
    function togglePlay() {
      if (timer) { stopPlayback(); return; }
      stopSweep();
      if (stage === 3) { stage = 0; renderStage(); }
      play.innerHTML = '<span aria-hidden="true">Ⅱ</span><span>暫停</span>';
      play.setAttribute("aria-pressed", "true");
      timer = setInterval(() => {
        stage++;
        renderStage();
        if (stage === 3) stopPlayback();
      }, 4600);
    }
    function toggleSweep() {
      if (sweep) { stopSweep(); return; }
      const lesson = lessons[mode], start = performance.now();
      const stops = [x, lesson.min, lesson.max, x];
      scan.textContent = "停止掃描";
      scan.setAttribute("aria-pressed", "true");
      function advance(now) {
        const progress = Math.min(3, (now - start) / 2600);
        const part = Math.min(2, Math.floor(progress));
        const fraction = (1 - Math.cos(Math.PI * (progress - part))) / 2;
        x = Math.round(100 * (stops[part] + (stops[part + 1] - stops[part]) * fraction)) / 100;
        renderPosition(false);
        if (progress < 3) sweep = requestAnimationFrame(advance);
        else stopSweep();
      }
      sweep = requestAnimationFrame(advance);
    }
    range.addEventListener("input", () => {
      stop();
      x = Number(range.value);
      renderPosition(false);
    });
    player.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.rfMode) {
        if (mode !== button.dataset.rfMode) reset(button.dataset.rfMode);
        return;
      }
      switch (button.dataset.rfAction) {
        case "play": togglePlay(); break;
        case "scan": toggleSweep(); break;
        case "restart": reset(mode); break;
        case "prev":
        case "next":
          stop();
          stage += button.dataset.rfAction === "next" ? 1 : -1;
          renderStage();
          break;
      }
    });
    stop();
    renderStage();
    return stop;
  }

  EM.scenes.push({
    id: "restoring-force", title: "電荷偏離中心時的回復力", chapter: 1, sections: ["1-1"],
    lead: "把受力電荷移到中點右側，左、右兩個正電荷各把它往哪裡推？",
    description: "先分別觀察 A、B 的推力，再疊加出合力與位移曲線。切換圓環可觀察軸向吸引力。",
    steps: ["保持 q 的位置不變，依序觀察兩個電荷的推力，再比較兩支箭頭的長度。", "在合力這一步，把 q 移到中點，再移到另一側。預測力與位移的圖形後，按下一步。", "切換到帶電圓環，觀察一對小段的力如何加成沿軸的吸引力。"],
    takeaway: "試著用箭頭說明中點附近的回復力，再指出帶電圓環的曲線在近處與遠處各有什麼特徵。",
    mount
  });
})();
