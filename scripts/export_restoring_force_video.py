"""Export the step-by-step restoring-force animation (midpoint + ring) to a 1080p classroom MP4."""
import http.server
import math
import socketserver
import subprocess
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

FPS = 30
ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "exports" / "restoring-force.mp4"

PRESENTATION_CSS = """
html, body {
  margin: 0 !important;
  padding: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  display: block !important;
  overflow: hidden !important;
  background: #edf4f5 !important;
}
#sidebar, .view-toolbar, .app-footer, .breadcrumbs, .page-head,
.lab-observation, .lab-notes, .full-btn, .skip {
  display: none !important;
}
.app-workspace, #main, .shell.page.lab-page.scene-page {
  margin: 0 !important;
  padding: 0 !important;
  width: 100vw !important;
  max-width: none !important;
  min-height: 100vh !important;
  height: 100vh !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
}
#scene-root {
  width: min(1140px, 95vw) !important;
  margin: 0 auto !important;
}
.rf-player {
  box-shadow: 0 18px 46px rgba(21, 52, 72, 0.11);
}
.rf-lesson {
  padding: 15px 24px !important;
}
.rf-heading {
  margin-bottom: 10px !important;
}
.rf-position {
  margin-top: 10px !important;
}
.rf-drawing svg {
  max-height: 330px !important;
}
.rf-graph svg {
  max-height: 315px !important;
}
"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *args):
        pass


def write_frames(pipe, frame_bytes, count):
    for _ in range(count):
        pipe.write(frame_bytes)


def main():
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    url = f"http://127.0.0.1:{port}/#labs/restoring-force"

    ffmpeg_cmd = [
        "ffmpeg", "-y",
        "-f", "image2pipe", "-vcodec", "png", "-r", str(FPS), "-i", "-",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(OUT_PATH),
    ]
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1.5)
            page.goto(url)
            page.locator(".rf-player").wait_for()
            page.add_style_tag(content=PRESENTATION_CSS)
            page.wait_for_timeout(120)

            box = page.locator(".rf-player").bounding_box()
            assert box and box["height"] <= 708, f"Player too tall for 720p canvas: {box}"

            displacement = page.locator("#rf-displacement")
            next_btn = page.locator("[data-rf-action=next]")

            def snap():
                return page.screenshot(type="png")

            def capture_stage(anim_frames, hold_frames, click_next=True):
                if click_next:
                    next_btn.click()
                for _ in range(anim_frames):
                    proc.stdin.write(snap())
                    page.wait_for_timeout(1000 // FPS)
                box_now = page.locator(".rf-player").bounding_box()
                assert box_now and box_now["y"] >= 0 and box_now["y"] + box_now["height"] <= 720, box_now
                last = snap()
                write_frames(proc.stdin, last, hold_frames)
                return last

            def sweep(start, end, steps, hold_after=0):
                for i in range(1, steps + 1):
                    t = (1 - math.cos(math.pi * i / steps)) / 2
                    val = round(start + (end - start) * t, 2)
                    displacement.evaluate(
                        "(el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', {bubbles: true})); }",
                        val,
                    )
                    frame = snap()
                    proc.stdin.write(frame)
                if hold_after > 0:
                    write_frames(proc.stdin, snap(), hold_after)

            # Reset stage 0 cleanly with presentation styles applied so entrance runs smoothly
            page.locator("[data-rf-action=restart]").click()
            capture_stage(anim_frames=24, hold_frames=66, click_next=False)
            capture_stage(anim_frames=24, hold_frames=66)
            capture_stage(anim_frames=30, hold_frames=72)
            capture_stage(anim_frames=30, hold_frames=36)

            # Midpoint displacement sweep
            sweep(0.24, -0.55, 34, hold_after=18)
            sweep(-0.55, 0.00, 26, hold_after=24)
            sweep(0.00, 0.55, 26, hold_after=18)
            sweep(0.55, 0.24, 20, hold_after=42)

            # Switch to Ring mode
            page.locator("[data-rf-mode=ring]").click()
            capture_stage(anim_frames=24, hold_frames=66, click_next=False)
            capture_stage(anim_frames=30, hold_frames=72)
            capture_stage(anim_frames=36, hold_frames=72)
            capture_stage(anim_frames=28, hold_frames=36)

            # Ring displacement sweep (center -> peak a/sqrt(2) -> far field -> initial)
            sweep(0.85, 0.00, 24, hold_after=24)
            sweep(0.00, 0.71, 24, hold_after=30)
            sweep(0.71, 4.00, 48, hold_after=24)
            sweep(4.00, 0.85, 34, hold_after=54)

            browser.close()
        proc.stdin.close()
        stderr = proc.stderr.read().decode("utf-8", errors="replace")
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"ffmpeg failed ({ret}): {stderr}")
        print(f"Exported {OUT_PATH}")
    finally:
        if proc.poll() is None:
            proc.kill()
        httpd.shutdown()
        httpd.server_close()


if __name__ == "__main__":
    main()
