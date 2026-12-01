(() => {
  "use strict";

  const base = "exports/electric-field/";
  const worksheetUrl = "https://arpowchao.github.io/physics-iv/#worksheet/electric-field";
  const writingLines = '<div class="efw-print efw-writing" aria-hidden="true"><span></span><span></span><span></span></div>';

  function video(file, title, time, observation) {
    const url = base + file + ".mp4";
    return `<figure class="efw-video">
      <figcaption id="${file}-title">${title} <span>${time}</span></figcaption>
      <video controls playsinline preload="metadata" aria-labelledby="${file}-title" poster="${base + file}.jpg">
        <source src="${url}" type="video/mp4">
      </video>
      <p>${observation} <a class="text-link" href="${url}" download>下載 MP4<span class="efw-visually-hidden">（${title}）</span></a></p>
    </figure>`;
  }

  EM.mountElectricFieldWorksheet = main => {
    main.innerHTML = `<article class="shell page efw">
      <header class="efw-header">
        <div class="efw-heading">
          <p class="eyebrow">靜電學・第 1-2 節</p>
          <h1>電場與電力線・影片學習單</h1>
          <p>先畫下油中顆粒通電後的排列，再用正檢驗電荷定出電場方向。</p>
        </div>
        <div class="action-row efw-header-actions efw-screen">
          <a class="text-link" href="#course/1-2">回到 1-2 導讀</a>
          <button class="button primary" type="button" data-print-worksheet>列印學習單</button>
        </div>
        <div class="efw-print efw-paper-info">
          <div class="efw-student"><span>班級 <i></i></span><span>座號 <i></i></span><span>姓名 <i></i></span></div>
          <div><a href="${worksheetUrl}">${worksheetUrl}</a></div>
        </div>
      </header>

      <div class="efw-activities">
      <section class="efw-activity" aria-labelledby="efw-electrodes">
        <h2 class="section-title" id="efw-electrodes">一、從草籽排列辨認雙點電極</h2>
        <p>先別標正負。播放 A、B，暫停在紋路清楚時，分別畫出兩顆電極之間和外側的草籽排列。</p>
        <div class="efw-pair efw-screen">
          ${video("two-electrodes-a", "影片 A", "0:17", "約 0:12 暫停。看電極之間有沒有連成一束的紋路。")}
          ${video("two-electrodes-b", "影片 B", "0:14", "約 0:10 暫停。比較兩電極中間和外側的紋路。")}
        </div>
        <div class="efw-print efw-pair" aria-hidden="true">
          <div class="efw-sketch">A・約 0:12<span class="efw-electrode-pair"></span></div>
          <div class="efw-sketch">B・約 0:10<span class="efw-electrode-pair efw-electrode-vertical"></span></div>
        </div>
        <ol>
          <li>哪一片是同號？哪一片是異號？各找出一處畫面證據。</li>
          <li>草籽排列像哪一種你看過的磁場圖樣？鐵粉要搭配什麼才能判斷磁極？</li>
          <li>單看異號電極的草籽紋路，能判斷哪邊是正極嗎？若改觀察正檢驗電荷的受力方向，要如何在圖上加箭頭？</li>
        </ol>
        ${writingLines}
        <details class="lesson-disclosure efw-check efw-screen"><summary>觀察後核對</summary><div class="disclosure-content">
          <p>A 的紋路在兩極之間連接，對應異號。B 的紋路往兩側彎開，對應同號。草籽和鐵粉的靜態排列都沒有箭頭。磁場可用指北針的 N 端判方向，電場取正檢驗電荷受力方向。</p>
        </div></details>
      </section>

      <section class="efw-activity" aria-labelledby="efw-point">
        <h2 class="section-title" id="efw-point">二、從圖樣推到點電荷的電場</h2>
        <ol>
          <li>各畫出 +Q、−Q 周圍的電力線。線的切線和疏密各代表什麼？若兩條線相交，交點會有幾個方向？</li>
          <li>同一位置把 |Q| 加倍，場強變成幾倍？固定 |Q|，改在兩倍遠的位置觀察，又變成幾倍？用電力線疏密和公式各解釋一次。</li>
          <li>兩點電荷相距 2r，分別考慮 +Q 與 +Q、+Q 與 −Q。畫出中點的兩個分場，再求合場的方向與量值。寫出電場的 SI 單位。</li>
        </ol>
        <div class="efw-print efw-pair" aria-hidden="true">
          <div class="efw-sketch">正點電荷<span class="efw-sketch-center">+Q</span></div>
          <div class="efw-sketch">負點電荷<span class="efw-sketch-center">−Q</span></div>
        </div>
        ${writingLines}
        <div class="action-row efw-links efw-screen"><a class="text-link" href="#labs/potential-map/field-lines">用電力線模擬比對 →</a></div>
        <details class="lesson-disclosure efw-check efw-screen"><summary>計算後核對</summary><div class="disclosure-content">
          <p>電力線從正電荷向外、朝負電荷向內。切線給方向，同一套畫法下線較密處場較強。電力線不相交，因為同一點的電場有唯一方向（零場處無方向）。</p>
          <p>點電荷的場強 E = k|Q|/r²。|Q| 加倍得 2 倍，r 加倍得 1/4。兩等量同號電荷的中點合場為零。等量異號時，兩個分場都朝 −Q，合場為 2k|Q|/r²。電場的 SI 單位為 N/C。</p>
        </div></details>
      </section>

      <section class="efw-activity" aria-labelledby="efw-plates">
        <h2 class="section-title" id="efw-plates">三、用平行板觀察近似均勻的電場</h2>
        <div class="efw-plate-layout">
          ${video("parallel-plates", "平行板通電示範", "1:27", "約 1:00 開始留意板間的顆粒。比較板中央與兩端附近的排列。")}
          <div>
            <ol>
              <li>畫下板中央與邊緣的排列。以等量異號平行板為模型，自訂兩板正負，在圖上加電力線箭頭。</li>
              <li>忽略邊緣效應與重力。在板中央同一均勻電場，正電荷由靜止釋放和以垂直電場的初速度射入，軌跡各是什麼？用 F = qE、a = F/m 說明。</li>
            </ol>
            <div class="efw-print efw-sketch" aria-hidden="true">平行板・約 1:00<span class="efw-plate-diagram"></span></div>
            ${writingLines}
            <div class="action-row efw-links efw-screen">
              <a class="text-link" href="#labs/potential-map/plates">用平行板模擬比對 →</a>
              <a class="text-link" href="#labs/deflect">觀察電場中的等加速度運動 →</a>
            </div>
            <details class="lesson-disclosure efw-check efw-screen"><summary>畫圖後核對</summary><div class="disclosure-content">
              <p>板中央的電力線近似平行、等距，由正板指向負板。邊緣可能外彎。正電荷的加速度方向和電場相同，量值為 qE/m。由靜止釋放做直線等加速度運動，垂直電場射入則在板間沿拋物線運動。</p>
            </div></details>
          </div>
        </div>
      </section>

      <section class="efw-activity" aria-labelledby="efw-conductor">
        <h2 class="section-title" id="efw-conductor">四、延伸到靜電平衡的導體</h2>
        <ol>
          <li>用正電玻璃棒靠近原本不帶電的金屬球。畫出孤立時近端與遠端的電荷。若玻璃棒留在原位並把球接地，電子會往哪裡移動？</li>
          <li>半徑 R、總電量 +Q 的孤立金屬球，周圍沒有其他物體。畫出電力線，並畫場強 E 隨距球心 r 的變化，分別標出球內和球外。</li>
        </ol>
        <div class="efw-print efw-pair" aria-hidden="true">
          <div class="efw-sketch">導體球與電力線<span class="efw-sketch-center efw-sphere-guide"></span></div>
          <div class="efw-sketch">電場大小與距離<span class="efw-graph-guide"></span></div>
        </div>
        ${writingLines}
        <div class="action-row efw-links efw-screen"><a class="text-link" href="#labs/potential-map/sphere">用帶電導體球模擬比對 →</a></div>
        <details class="lesson-disclosure efw-check efw-screen"><summary>作答後核對</summary><div class="disclosure-content">
          <p>孤立時，電子偏向近端，近端帶負、遠端帶正，球的總電量仍為零。玻璃棒留在原位接地時，電子由大地流入金屬球。球對稱的帶正電導體在靜電平衡時，球內 E = 0，球外 E = kQ/r²，方向徑向向外。</p>
        </div></details>
      </section>
      </div>

      <footer class="efw-sources efw-screen">
        <p>題序改編自《第一章 電場》。影片 A、B 取自《電場教案》投影片 3，為 Walter Lewin 的雙點電極示範摘錄。<a href="https://www.youtube.com/watch?v=Pd9HY8iLiCA">8.02x 第 2 講</a></p>
        <p>平行板片段沿用投影片 2 的剪輯範圍（原片 0:47.510 至 2:14.353）。原示範使用蓖麻油與粗粒小麥粉。<a href="https://www.youtube.com/watch?v=JO_iqqAYJzY">David Ferguson 原片</a></p>
      </footer>
    </article>`;
    main.querySelector("[data-print-worksheet]").addEventListener("click", () => window.print());
  };
})();
