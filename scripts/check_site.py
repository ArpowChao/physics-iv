"""Check learning navigation, concept feedback, simulation outputs, exams, and responsive layout."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright


def check_restoring_force(page):
    sim = page.locator(".rf-sim")
    diagram = sim.locator("[data-rf-diagram]")
    graphs = sim.locator("[data-rf-graphs]")
    displacement = sim.locator("#rf-displacement")
    k_coulomb = 8.988e9

    assert diagram.locator("svg[role=img]").is_visible()
    for kind in ("A", "B", "net"):
        assert graphs.locator(f'svg[data-graph-kind="{kind}"]').is_visible(), kind

    dot_a = graphs.locator('[data-point="A"]')
    dot_b = graphs.locator('[data-point="B"]')
    dot_net = graphs.locator('[data-point="current"]')
    y_mid = (48 + 204) / 2  # y = 0 axis in viewBox (top=48, bottom=204)
    pts_a, pts_b, pts_net = [], [], []
    for u in [-.3, 0, .3]:
        displacement.fill(str(u))
        r_a_m, r_b_m = (1 + u) * .10, (1 - u) * .10
        fa_exp = k_coulomb * 2 * 1 * 1e-12 / (r_a_m ** 2)
        fb_exp = -k_coulomb * 2 * 1 * 1e-12 / (r_b_m ** 2)
        fnet_exp = fa_exp + fb_exp
        for force, expected in [("A", fa_exp), ("B", fb_exp), ("net", fnet_exp)]:
            value = float(diagram.locator(f'[data-force="{force}"]').get_attribute("data-value"))
            assert math.isclose(value, expected, rel_tol=1e-4), (u, force, value, expected)
        assert math.isclose(float(dot_a.get_attribute("data-d")), (1 + u) * 10, abs_tol=1e-4)
        assert math.isclose(float(dot_a.get_attribute("data-f")), fa_exp, rel_tol=1e-4)
        assert math.isclose(float(dot_b.get_attribute("data-d")), (1 - u) * 10, abs_tol=1e-4)
        assert math.isclose(float(dot_b.get_attribute("data-f")), fb_exp, rel_tol=1e-4)
        assert float(dot_b.get_attribute("data-f")) < 0
        assert math.isclose(float(dot_net.get_attribute("data-f")), fnet_exp, rel_tol=1e-4)
        cy_a, cy_b = float(dot_a.get_attribute("cy")), float(dot_b.get_attribute("cy"))
        # F_A > 0 sits above y = 0; F_B < 0 sits below y = 0.
        assert cy_a < y_mid < cy_b, (u, cy_a, y_mid, cy_b)
        pts_a.append((float(dot_a.get_attribute("cx")), cy_a))
        pts_b.append((float(dot_b.get_attribute("cx")), cy_b))
        pts_net.append((float(dot_net.get_attribute("cx")), float(dot_net.get_attribute("cy"))))

    # Moving right moves A down-right (smaller positive force), B down-left (more negative force), Net down-right.
    assert [p[0] for p in pts_a] == sorted(p[0] for p in pts_a) and [p[1] for p in pts_a] == sorted(p[1] for p in pts_a)
    assert [p[0] for p in pts_b] == sorted((p[0] for p in pts_b), reverse=True) and [p[1] for p in pts_b] == sorted(p[1] for p in pts_b)
    assert [p[0] for p in pts_net] == sorted(p[0] for p in pts_net) and [p[1] for p in pts_net] == sorted(p[1] for p in pts_net)

    # Parameter controls: on fixed physical axes, changing Q_A, q, and r visibly moves dots & curves.
    displacement.fill("0")
    xa_10 = float(diagram.locator('[data-source="A"]').get_attribute("data-x"))
    xb_10 = float(diagram.locator('[data-source="B"]').get_attribute("data-x"))
    cx_a_10 = float(dot_a.get_attribute("cx"))
    cy_a_2 = float(dot_a.get_attribute("cy"))
    path_net_10 = graphs.locator('svg[data-graph-kind="net"] [data-curve="net"]').get_attribute("d")

    sim.locator("#rf-qa").fill("4")
    cx_a_4 = float(dot_a.get_attribute("cx"))
    cy_a_4 = float(dot_a.get_attribute("cy"))
    path_net_4 = graphs.locator('svg[data-graph-kind="net"] [data-curve="net"]').get_attribute("d")
    assert cx_a_4 == cx_a_10 and cy_a_4 < cy_a_2, (cx_a_10, cx_a_4, cy_a_2, cy_a_4)
    assert path_net_4 != path_net_10

    sim.locator("#rf-q").fill("-1")
    sim.locator("#rf-r").fill("20")
    xa_20 = float(diagram.locator('[data-source="A"]').get_attribute("data-x"))
    xb_20 = float(diagram.locator('[data-source="B"]').get_attribute("data-x"))
    assert xa_20 < xa_10 and xb_20 > xb_10, (xa_10, xa_20, xb_10, xb_20)
    fa_neg = float(diagram.locator('[data-force="A"]').get_attribute("data-value"))
    fb_neg = float(diagram.locator('[data-force="B"]').get_attribute("data-value"))
    assert fa_neg < 0 < fb_neg
    assert math.isclose(fa_neg, -k_coulomb * 4e-12 / 0.20 ** 2, rel_tol=1e-4)
    assert math.isclose(fb_neg, k_coulomb * 2e-12 / 0.20 ** 2, rel_tol=1e-4)
    cx_a_20 = float(dot_a.get_attribute("cx"))
    cy_a_20, cy_b_20 = float(dot_a.get_attribute("cy")), float(dot_b.get_attribute("cy"))
    assert cx_a_20 > cx_a_10, (cx_a_10, cx_a_20)
    assert cy_a_20 > y_mid > cy_b_20, (cy_a_20, y_mid, cy_b_20)
    assert abs(cy_a_20 - y_mid) < abs(cy_a_4 - y_mid), (cy_a_20, cy_a_4, y_mid)

    # Fullscreen toggle fills viewport and restores cleanly.
    page.locator(".scene-fullbar button").click()
    page.wait_for_function("document.querySelector('#scene-root').classList.contains('is-full')")
    assert sim.bounding_box()["height"] > 700
    page.locator(".scene-fullbar button").click()
    page.wait_for_function("!document.querySelector('#scene-root').classList.contains('is-full')")

    # Play, zero, and reset controls
    sim.locator('[data-rf-act="play"]').click()
    page.wait_for_function("document.querySelector('[data-rf-act=\"play\"]').getAttribute('aria-pressed') === 'true'")
    sim.locator('[data-rf-act="zero"]').click()
    assert math.isclose(float(displacement.input_value()), 0, abs_tol=1e-6)
    sim.locator('[data-rf-act="reset"]').click()
    assert math.isclose(float(displacement.input_value()), .24, abs_tol=1e-6)
    assert float(sim.locator("#rf-qa").input_value()) == 2 and float(sim.locator("#rf-r").input_value()) == 10


def run(base, out):
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 940}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

        def go(route):
            page.goto(f"{base.rstrip('/')}/#{route}")
            wait_route(route)

        def wait_route(route):
            page.wait_for_function(
                "(route) => document.querySelector('main').dataset.route === route",
                arg=route, timeout=5000,
            )

        def value(name, val):
            page.locator(f"#ctl-{name}").fill(str(val))

        def readout():
            return page.locator("#readouts").inner_text()

        go("home")
        assert page.locator(".chapter-card").count() == 3
        assert page.locator("#sidebar .nav-item-node").count() == 12
        assert page.locator("#sidebar .chapter-nav[open]").count() == 0
        assert page.locator(".study-flow > div").count() == 3
        page.locator(".chapter-card a").first.click()
        wait_route("course/chapter-1")
        assert page.locator(".node-list a").count() == 3
        assert page.locator("#sidebar .chapter-nav[open]").count() == 1
        page.locator("#toolbar-back").click()
        wait_route("home")
        sections = page.evaluate("EM.sections.map(({id, lab, topics}) => [id, lab, topics.length, EM.conceptPractice[id]])")
        assert len(sections) == len({i[1] for i in sections}) == 12
        assert sum(s[2] for s in sections) == 30
        assert sum(len(group) for _, _, _, groups in sections for group in groups) == 60
        unique_stems = set()
        for sid, lid, topic_count, groups in sections:
            go(f"course/{sid}")
            assert page.locator('.observe-card a[href^="#labs/"]').count() >= 1
            assert page.locator(f'.observe-card a[href="#labs/{lid}"]').count() == 0
            assert page.locator("#sidebar .nav-item-node[aria-current=page]").get_attribute("href") == f"#course/{sid}"
            assert page.locator(".concept-card").count() == len(groups) == topic_count
            for i, group in enumerate(groups):
                assert len(group) == 2
                details = page.locator(f'.topic-practice[data-topic="{i}"]')
                details.locator("summary").click()
                for j, q in enumerate(group):
                    assert q["stem"] not in unique_stems and q["explanation"]
                    unique_stems.add(q["stem"])
                    assert q["level"] in {"記憶", "理解", "應用", "分析"}
                    assert len(set(q["choices"])) == 4 and 0 <= q["key"] < 4
                    rendered = details.locator(f'[data-question="{j}"]')
                    assert rendered.locator("svg").count() == int(bool(q["figure"]))
                    rendered.locator(f'[data-choice="{q["key"]}"]').click()
                    assert "答對了" in rendered.locator(".check-feedback").inner_text()
                assert "2 / 2" in details.locator("[data-topic-score]").inner_text()
                details.locator("summary").click()
            # 舊的基礎實驗網址導向新的情境實驗或工作臺
            page.goto(f"{base.rstrip('/')}/#labs/{lid}")
            page.wait_for_function("(old) => location.hash !== '#labs/' + old && document.querySelector('main').dataset.route.startsWith('labs/')", arg=lid, timeout=5000)

        go("course/1-1")
        page.locator('.observe-card a[href="#labs/restoring-force"]').click()
        wait_route("labs/restoring-force")
        check_restoring_force(page)
        page.locator("#toolbar-back").click()
        wait_route("course/1-1")
        page.locator("#mark").click()
        page.reload()
        assert page.locator("#mark").get_attribute("aria-pressed") == "true"
        page.locator("#mark").click()
        go("concepts/1")
        assert page.locator(".concept-chapter").count() == 1
        assert "2 / 2" in page.locator(".node-list a").first.inner_text()
        page.locator(".node-list a").first.click()
        wait_route("course/1-1/1")
        assert page.locator(".topic-practice[open]").count() == 1
        assert page.locator("#topic-1-1-1").evaluate("el => el === document.activeElement")
        choice = page.locator(".topic-practice[open] [data-question='0'] [data-choice='0']")
        choice.click()
        assert "答案是 B" in page.locator(".topic-practice[open] .check-feedback").first.inner_text()
        assert "2 / 2" in page.locator(".topic-practice[open] [data-topic-score]").inner_text()

        def ro(name):
            return page.locator(f'[data-ro="{name}"]').inner_text()

        def slide(name, val):
            page.locator(f"#kc-{name}").fill(str(val))

        go("labs/coulomb-law")
        page.wait_for_function("document.querySelector('[data-ro=b]').textContent.includes('N')")
        api = "document.querySelector('#scene-root').sceneApi"
        page.evaluate(f"{api}.place(0, 10, 10); {api}.place(1, 20, 10)")
        assert ro("a") == "10.0 cm" and ro("b") == "3.6 N" and ro("c") == "異號互吸", (ro("a"), ro("b"))
        page.evaluate(f"{api}.place(1, 30, 10)")
        assert ro("b") == "0.899 N"
        slide("q2", 2)
        assert ro("c") == "同號互斥" and ro("d") == "180°"
        page.get_by_role("tab", name="三個電荷：力的合成").click()
        assert "合力" in page.locator('[data-rl="c"]').inner_text()

        go("labs/efield")
        page.get_by_role("tab", name="等量異號").click()
        page.evaluate("document.querySelector('#scene-root').sceneApi.setProbe(0, -4)")
        assert ro("v") == "0 V" and ro("e") != "0 N/C" and ro("dir") == "0°", (ro("v"), ro("e"), ro("dir"))
        page.get_by_role("tab", name="等量同號").click()
        page.evaluate("document.querySelector('#scene-root').sceneApi.setProbe(0, 0)")
        assert ro("e") == "0 N/C" and ro("v") != "0 V"
        page.locator("#kc-profile").select_option("V")
        assert page.locator("[data-kit-chart-wrap]").is_visible()

        # 全螢幕：畫布撐滿、按鈕可切回
        page.locator(".full-btn").click()
        page.wait_for_function("document.querySelector('.scene-root.is-full canvas').getBoundingClientRect().height > innerHeight * 0.5")
        page.locator(".full-btn").click()
        page.wait_for_function("!document.querySelector('.is-full')")

        # 電場中的等加速度運動（取代舊的平行板偏轉）：y = VL²/(4dU)、與粒子無關；U = 0 由靜止加速，動能 = qΔV
        go("labs/deflect")
        page.locator(".bs-canvas canvas").wait_for(state="attached")
        rd = lambda k: page.locator(f'[data-r="{k}"]').inner_text()
        page.wait_for_function("document.querySelector('[data-r=y]').textContent.includes('cm')")
        assert rd("y") == "0.469 cm（向上）" and rd("f") == "0.469 cm", (rd("y"), rd("f"))
        page.locator('[data-kind="proton"]').click()
        assert rd("y") == "0.469 cm（向下）" and rd("v0") != "—", rd("y")
        sv = lambda **o: page.evaluate("(o)=>document.querySelector('#scene-root').sceneApi.solve(o)", o)
        hi = sv(kind="electron", V=400)
        assert hi["hit"] and hi["hitWhere"] == "上板", hi
        rest = sv(kind="electron", U=0, V=150, d=2)
        assert rest["hit"] and rest["xHit"] == 0 and abs(rest["dK"] - 75) < 1e-9 and rest["hitWhere"] == "上板", rest
        al = sv(kind="alpha", U=1000, V=150, d=2, alpha=0)
        assert abs(al["zEnd"] * 100 + .469) < 1e-3
        # 斜射：x 方向等速、末速 vz = vz0 + a t；動能變化 = q × 經過的電位差
        sk = sv(kind="electron", U=800, V=-200, d=3, alpha=20)
        import math
        me, e = 9.109e-31, 1.602e-19
        assert abs(.5 * me * (sk["vx"] ** 2 + sk["vzEnd"] ** 2) / e - (800 + sk["dK"])) < 1e-6 * 800, sk
        for kind in ["electron", "proton", "alpha"]:
            page.locator(f'[data-kind="{kind}"]').click()
            assert not page.locator(".bs-wrap").evaluate("(e)=>/NaN|Infinity/.test(e.innerText)")

        # 電場中的單擺：g′ = |g + qE/m|、tan θ = qE/mg、T = 2π√(L/g′)，數值積分週期與橢圓積分一致
        go("labs/efield-pendulum")
        page.locator(".bs-canvas canvas").wait_for(state="attached")
        api = "document.querySelector('#scene-root').sceneApi"
        pst = lambda **o: page.evaluate(f"(o)=>{{{api}.set(o);return {{...{api}.state(), sim: {api}.simPeriod()}}}}", o)
        s0 = pst(q=0)
        assert abs(s0["Ts"] - 2 * math.pi * (1 / 9.8) ** .5) < 1e-9 and abs(s0["theq"]) < 1e-9
        s1 = pst(q=10, E=5, m=10, beta=0, L=1, A=4)
        assert abs(s1["G"] - (9.8 ** 2 + 25) ** .5) < 1e-9 and abs(s1["theq"] - math.degrees(math.atan(5 / 9.8))) < 1e-9
        assert abs(s1["sim"] / s1["TA"] - 1) < 1e-4 and abs(s1["TA"] / s1["Ts"] - 1) < 1e-3, s1
        s2 = pst(beta=90, A=40)
        assert abs(s2["G"] - 4.8) < 1e-9 and s2["Ts"] > s0["Ts"] and abs(s2["sim"] / s2["TA"] - 1) < 1e-4 and s2["TA"] > s2["Ts"] * 1.02
        s3 = pst(beta=270, q=-10, A=10)
        assert abs(s3["G"] - 4.8) < 1e-9
        flat = pst(beta=90, q=10, E=9.8, m=10)
        assert not flat["ok"] and "抵消" in rd("note"), flat
        assert not page.locator(".bs-wrap").evaluate("(e)=>/NaN/.test(e.innerText)")

        # 帶電圓環：小振幅 T = 2π√(mR³/kQq)；大振幅週期變長；數值積分與能量積分一致；F 在 x = R/√2 最大
        go("labs/ring-shm")
        page.locator(".bs-canvas canvas").wait_for(state="attached")
        rst = lambda **o: page.evaluate(f"(o)=>{{{api}.set(o);return {{...{api}.state(), sim: {api}.simPeriod()}}}}", o)
        r0 = rst(R=10, Q=2, q=1, m=10, A=.5)
        T0 = 2 * math.pi * (0.01 * 0.1 ** 3 / (8.988e9 * 2e-6 * 1e-6)) ** .5
        assert abs(r0["T0"] - T0) < 1e-12 and abs(r0["TA"] / T0 - 1) < 2e-3 and abs(r0["sim"] / r0["TA"] - 1) < 2e-3, r0
        r1 = rst(A=10)
        assert r1["TA"] / r1["T0"] > 1.2 and abs(r1["sim"] / r1["TA"] - 1) < 2e-3, r1
        r2 = rst(A=2, R=20)
        assert abs(r2["T0"] / T0 - 2 ** 1.5) < 1e-9
        rst(R=10)
        fx = page.evaluate(f"[{api}.force(0.06), {api}.force(0.1/Math.SQRT2), {api}.force(0.08)]")
        assert fx[1] <= fx[0] + 1e-12 and fx[1] <= fx[2] + 1e-12 and fx[0] < 0, fx
        assert not page.locator(".bs-wrap").evaluate("(e)=>/NaN/.test(e.innerText)")

        # 單一小段（點電荷）與總電場：N 段向量和的垂直分量抵消、沿軸分量 = kQx/(R²+x²)^{3/2}，與 N、選取位置無關
        for N, phi, x in [(2, 0, .03), (8, 90, .1), (36, 35, .4), (5, 200, -.05)]:
            fa = page.evaluate(f"(()=>{{{api}.set({{R:10, N:{N}, phi:{phi}}});return {api}.fieldAt({x})}})()")
            assert abs(fa["sum"][0] / fa["exact"] - 1) < 1e-12 and abs(fa["sum"][1]) < 1e-9 * abs(fa["exact"]) and abs(fa["sum"][2]) < 1e-9 * abs(fa["exact"]), (N, fa)
            assert abs(N * fa["one"][0] / fa["exact"] - 1) < 1e-12
            r = (0.1 ** 2 + x ** 2) ** .5
            assert abs((fa["one"][0] ** 2 + fa["one"][1] ** 2 + fa["one"][2] ** 2) ** .5 - 8.988e9 * 2e-6 / N / r ** 2) < 1e-9 * abs(fa["exact"]) * N
        # 近場 → 線性、遠場 → 點電荷：比值趨近 1
        near = page.evaluate(f"{api}.fieldAt(0.002)"); far = page.evaluate(f"{api}.fieldAt(1.0)"); mid = page.evaluate(f"{api}.fieldAt(0.1)")
        assert abs(near["exact"] / near["near"] - 1) < 1e-3 and abs(far["exact"] / far["point"] - 1) < .016 and mid["exact"] / mid["point"] < .4 and mid["exact"] / mid["near"] < .4
        page.evaluate(f"{api}.set({{play:false, A:60}})")
        page.locator('[data-graph="log"]').click()
        assert "遠場" in page.locator('[data-r="x"]').inner_text() and page.locator('[data-r="far"]').inner_text().startswith("0.96")
        page.evaluate(f"{api}.set({{A:1}})")
        assert "近場" in page.locator('[data-r="x"]').inner_text()
        for t_ in ["all", "point", "force"]:
            page.locator(f'[data-t="{t_}"]').click()
        assert not page.locator(".bs-wrap").evaluate("(e)=>/NaN|Infinity/.test(e.innerText)")

        go("labs/b-particle")
        assert ro("r") == "10.4 cm" and ro("turn") == "逆時針", (ro("r"), ro("turn"))
        slide("v", 20)
        assert ro("r") == "20.9 cm"
        page.locator("#kc-dir").select_option("out")
        assert ro("turn") == "順時針"

        go("labs/dc-motor")
        page.evaluate("document.querySelector('#scene-root').sceneApi.set(0)")
        page.wait_for_function("document.querySelector('[data-ro=tau]').textContent.startsWith('0.018')")
        assert ro("F") == "0.45 N"

        # 必歐－沙伐 3D：|ΔB| = μ0/4π · I Δℓ sinθ / r²（Δℓ = 0.8 m）
        go("labs/biot-savart")
        page.locator(".bs-canvas canvas").wait_for(state="attached")
        bs = lambda: page.locator('[data-r="b"]').inner_text()
        assert bs() == "1.26 × 10⁻⁸ T", bs()
        page.evaluate("document.querySelector('#scene-root').sceneApi.set({r:1.5})")
        assert bs() == "5.03 × 10⁻⁸ T", bs()   # r 減半 → 4 倍
        page.evaluate("document.querySelector('#scene-root').sceneApi.set({t:90})")
        assert bs() == "7.11 × 10⁻⁸ T", bs()
        st = page.evaluate("(()=>{const s=document.querySelector('#scene-root').sceneApi.state();return s})()")
        # ΔB 方向 = t̂ × r̂，與 r、電流元方向都垂直（彎曲導線上任一段皆然）
        for shape, s in [("curve", 50), ("curve", 20), ("loop", 30), ("straight", 70)]:
            st = page.evaluate(f"(()=>{{const a=document.querySelector('#scene-root').sceneApi;a.set({{shape:'{shape}'}});a.set({{s:{s}}});return a.state()}})()")
            dot = lambda u, v: sum(a * b for a, b in zip(u, v))
            assert abs(dot(st["dir"], st["rv"])) < 1e-9 and abs(dot(st["dir"], st["t"])) < 1e-9, st
            cr = [st["t"][1]*st["rv"][2]-st["t"][2]*st["rv"][1], st["t"][2]*st["rv"][0]-st["t"][0]*st["rv"][2], st["t"][0]*st["rv"][1]-st["t"][1]*st["rv"][0]]
            assert dot(cr, st["dir"]) > 0
            sin = (sum(c * c for c in cr) ** .5) / st["r"]
            assert abs(st["B"] - 1e-7 * 2 * .8 * sin / st["r"] ** 2) < 1e-15, st
        # 整條導線的總磁場（逐段必歐－沙伐求和）：圓線圈圓心 B = μ0 I / 2R 沿 +z；
        sa = "document.querySelector('#scene-root').sceneApi"
        loop = page.evaluate(f"(()=>{{const a={sa};a.set({{shape:'loop'}});a.set({{i:2}});return a.state()}})()")
        assert max(abs(x) for x in loop["P"]) < 1e-9 and abs(loop["Bt"][2] - 4e-7 * 3.141592653589793 * 2 / (2 * 3.2)) < 1e-9 and abs(loop["Bt"][0]) < 1e-12, loop
        # 換電流元位置時 r cos θ、r sin θ、φ、|ΔB| 都不變，P 跟著電流元移動
        a = page.evaluate("(()=>{const a=document.querySelector('#scene-root').sceneApi;a.set({shape:'curve'});a.set({s:50,d:1.5,rho:2.5,p:60});return a.state()})()")
        page.locator('[data-s="s"]').fill("80")
        b = page.evaluate("document.querySelector('#scene-root').sceneApi.state()")
        for k in ("d", "rho", "p", "B"):
            assert abs(a[k] - b[k]) < 1e-9, (k, a[k], b[k])
        assert a["P"] != b["P"] and abs(sum(x * x for x in b["rv"]) ** .5 - (1.5 ** 2 + 2.5 ** 2) ** .5) < 1e-9
        assert page.locator('[data-r="dd"]').inner_text() == "1.50 m" and page.locator('[data-r="rho"]').inner_text() == "2.50 m"
        # 圓柱座標：d = 0、ρ = 3 m → θ = 90°、r = 3 m；d 改成 4 m → r = 5 m、sin θ = 0.6
        page.evaluate("document.querySelector('#scene-root').sceneApi.set({s:50,d:0,rho:3})")
        assert bs() == "1.78 × 10⁻⁸ T", bs()
        assert page.locator('[data-r="t"]').inner_text() == "90.0°"
        page.locator('[data-s="d"]').fill("4")
        assert page.locator('[data-r="r"]').inner_text() == "5.00 m"
        assert bs() == "3.84 × 10⁻⁹ T", bs()
        # 只用 r cos θ、r sin θ 兩個滑桿放 P；r cos θ = 0 → θ = 90°
        assert page.locator('[data-s="r"]').count() == 0 and page.locator('[data-s="t"]').count() == 0
        page.locator('[data-s="d"]').fill("0")
        assert page.locator('[data-r="t"]').inner_text() == "90.0°" and page.locator('[data-r="r"]').inner_text() == "3.00 m"
        page.locator('[data-s="d"]').fill("-3")
        assert page.locator('[data-r="t"]').inner_text() == "135.0°"
        page.get_by_role("button", name="只顯示電流元").click()
        assert page.get_by_role("button", name="只顯示電流元").get_attribute("aria-pressed") == "true"
        page.locator(".scene-fullbar button").click()
        page.wait_for_function("document.querySelector('#scene-root').classList.contains('is-full')")
        h = page.evaluate("document.querySelector('.bs-wrap').getBoundingClientRect().height")
        assert h > 700, h
        page.locator(".scene-fullbar button").click()
        page.wait_for_function("!document.querySelector('#scene-root').classList.contains('is-full')")

        # 螺線管 3D：連續螺旋，中心 B ≈ μ0 n I × 有限長修正（沿 +x），管外遠比管內弱
        go("labs/solenoid-field")
        page.locator(".bs-canvas canvas").wait_for(state="attached")
        sol = page.evaluate("document.querySelector('#scene-root').sceneApi.state()")
        ideal = 4e-7 * 3.141592653589793 * (12 / 12) * 2 * (6 / (36 + 2.2 ** 2) ** .5)
        assert abs(sol["B"][0] / ideal - 1) < .03 and abs(sol["B"][1]) < 1e-7 and sol["inside"], (sol["B"], ideal)
        out_ = page.evaluate("(()=>{const a=document.querySelector('#scene-root').sceneApi;a.set({x:0,rho:4});return a.state()})()")
        assert out_["Bmag"] < sol["Bmag"] * .1 and not out_["inside"], (out_["Bmag"], sol["Bmag"])
        page.locator(".scene-fullbar button").click()
        page.wait_for_function("document.querySelector('#scene-root').classList.contains('is-full')")
        page.locator(".scene-fullbar button").click()

        # 電磁感應 3D：ε = −N dΦ/dt（SI）；滑棒 Fv = I²R、進出磁場全在場內 ε = 0、發電機 Φ 與 ε 差 90°、改變 B 只有變化段有 ε
        go("labs/induction-3d")
        page.locator(".bs-canvas canvas").wait_for(state="attached")
        ph = lambda mode, u, **o: page.evaluate("([m,u,o])=>document.querySelector('#scene-root').sceneApi.phys(m,u,o)", [mode, u, o])
        s = ph("slide", .5)
        assert abs(s["emf"] + .5 * .4 * 1) < 1e-12 and abs(s["I"] - s["emf"] / 1) < 1e-12 and abs(.5 * .4 * abs(s["I"]) * 1 - s["heat"]) < 1e-12, s
        assert abs(ph("slide", 1)["Phi"] / ph("slide", .5)["Phi"] - (3 / 1.6)) < 1e-9
        assert ph("slide", .5, closed=False)["I"] == 0 and abs(ph("slide", .5, closed=False)["emf"] + .2) < 1e-12
        ent, mid, lv = ph("enter", .2), ph("enter", .5), ph("enter", .8)
        assert ent["emf"] < 0 < lv["emf"] and mid["emf"] == 0 and abs(mid["Phi"] - .5 * .4 * .4) < 1e-12, (ent, mid, lv)
        r0, r1 = ph("rotate", 0), ph("rotate", .25)
        assert abs(r0["Phi"] - 20 * .5 * .16) < 1e-12 and abs(r0["emf"]) < 1e-12 and abs(r1["Phi"]) < 1e-9 and abs(r1["emf"] - 20 * .5 * .16 * 2 * 3.141592653589793 * 2) < 1e-9
        v0, v1, v2 = ph("vary", .1), ph("vary", .5), ph("vary", .9)
        assert v0["emf"] == 0 and v2["emf"] == 0 and abs(v1["emf"] + 20 * .16 * (.8 - .5) / (.5 * 4)) < 1e-12 and v2["Phi"] > v0["Phi"], (v0, v1, v2)
        for mode in ["slide", "enter", "rotate", "vary"]:
            page.locator(f'[data-mode="{mode}"]').click()
            page.wait_for_function(f"document.querySelector('#scene-root').sceneApi.state().mode==='{mode}'")
            assert not page.locator(".bs-wrap").evaluate("(e)=>/NaN|Infinity/.test(e.innerText)")

        exams = page.evaluate("EM.exams")
        assert len(exams) == 3
        all_ids = set()
        seen_sections = set()
        for exam in exams:
            qs = exam["questions"]
            assert len(qs) == 12 and sum(q["points"] for q in qs) == 100
            assert sum(q["points"] for q in qs if q["type"] == "written") == 16
            assert sum(q["type"] == "group" for q in qs) == 3
            assert all(len(q["key"]) in (2, 3) for q in qs if q["type"] == "multi")
            assert {q["bloom"] for q in qs} == {"記憶", "理解", "應用", "分析"}
            for q in qs:
                assert q["id"] not in all_ids
                all_ids.add(q["id"])
                seen_sections.add(q["section"])
                if q["key"]:
                    assert len(set(q["key"])) == len(q["key"])
                    assert all(0 <= k < len(q["options"]) for k in q["key"])
            go(f"practice/{exam['chapter']}")
            assert page.locator(".question").count() == 12
            assert page.locator(".group-intro svg").count() == 1
            page.get_by_role("button", name="交卷看詳解").click()
            assert "0 / 84 分" in page.locator("#exam-score").inner_text()
            first_multi = next(q for q in qs if q["type"] == "multi")
            page.locator(f'[name={first_multi["id"]}][value="{first_multi["key"][0]}"]').check()
            page.get_by_role("button", name="交卷看詳解").click()
            assert "0 / 84 分" in page.locator("#exam-score").inner_text()
            for q in qs:
                for k in q["key"] or []:
                    page.locator(f'[name={q["id"]}][value="{k}"]').check()
            page.get_by_role("button", name="交卷看詳解").click()
            assert "84 / 84 分" in page.locator("#exam-score").inner_text()
            page.reload()
            assert page.locator("#exam-form input:checked").count() == sum(len(q["key"] or []) for q in qs)
            page.get_by_role("button", name="清除本卷答案").click()
            assert page.locator("#exam-form input:checked").count() == 0
        assert len(seen_sections) == 12

        routes = ["home", "course", "course/chapter-2", "course/2-4", "course/1-2/1", "course/3-3/2",
                  "labs", "labs/coulomb-law", "labs/restoring-force", "labs/efield", "labs/deflect", "labs/efield-pendulum", "labs/ring-shm", "labs/b-particle", "labs/dc-motor", "labs/magnet-coil", "labs/biot-savart",
                  "concepts", "concepts/3", "practice", "practice/1", "practice/2", "practice/3", "reference"]
        for width in [320, 390, 768, 1024, 1440]:
            page.set_viewport_size({"width": width, "height": 940})
            for route in routes:
                go(route)
                if route == "labs/restoring-force":
                    panels = page.locator("[data-rf-diagram] svg, [data-rf-graphs] svg")
                    assert panels.count() == 4 and panels.evaluate_all(
                        """els => els.every(el => {
                            const rect = el.getBoundingClientRect();
                            return rect.width >= 190 && rect.left >= 0 && rect.right <= innerWidth + 1;
                        })"""
                    ), (width, "force graphics")
                assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), (width, route)
                assert page.locator("main p:not(.eyebrow):visible, .options label span:last-child:visible, .check-options button span:last-child:visible").evaluate_all(
                    """elements => elements.every(e => {
                        const c = getComputedStyle(e);
                        return e.getBoundingClientRect().width >= 90 &&
                            e.scrollWidth <= Math.ceil(e.getBoundingClientRect().width) &&
                            c.writingMode === 'horizontal-tb' && c.wordBreak !== 'break-all';
                    })"""
                ), (width, route, "prose")
            if width <= 900:
                go("home")
                assert not page.locator("#side-links").is_visible()
                page.get_by_role("button", name="開啟導覽選單").click()
                assert page.locator("#side-links").is_visible()
                page.locator("#sidebar [data-route=concepts]").click()
                wait_route("concepts")
                assert not page.locator("#side-links").is_visible()
            if out and width in (390, 1440):
                for route in ["home", "course/1-1", "course/1-2/1", "course/3-3/2", "concepts/3", "labs/particle", "practice/1"]:
                    go(route)
                    page.screenshot(path=out / f"{width}-{route.replace('/', '-')}.png")
        if out:
            for exam in exams:
                n = exam["chapter"]
                go(f"practice/{n}")
                for mode in ["test", "key"]:
                    page.evaluate("(mode) => document.body.dataset.print=mode", mode)
                    page.pdf(path=out / f"print-{n}-{mode}.pdf", prefer_css_page_size=True)
                page.evaluate("delete document.body.dataset.print")
        assert not errors, errors
        browser.close()
    print("Passed: 12 lessons, 30 concepts, 60 concept questions, 12 labs, 36 exam questions, and 5 responsive widths.")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("url", nargs="?", default="http://localhost:8000/")
    args.add_argument("--screenshots", type=Path)
    ns = args.parse_args()
    if ns.screenshots:
        ns.screenshots.mkdir(parents=True, exist_ok=True)
    run(ns.url, ns.screenshots)
