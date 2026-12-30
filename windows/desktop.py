"""BasinLoc portable Windows entry point. No installation or external server."""

import ctypes
import http.client
import os
import subprocess
import sys
import tempfile
import threading
import time
import traceback
from pathlib import Path

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[1] / "dist"))
for name in ["OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS"]:
    os.environ[name] = "1"
os.environ["MKL_THREADING_LAYER"] = "SEQUENTIAL"
if getattr(sys, "frozen", False):
    os.environ["PATH"] = str(ROOT) + os.pathsep + os.environ["PATH"]
    dlls = os.add_dll_directory(str(ROOT))
else:
    sys.path.insert(0, str(ROOT.parent))


def browser():
    for key in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
        if key not in os.environ:
            continue
        for name in (
            "Microsoft/Edge/Application/msedge.exe",
            "Google/Chrome/Application/chrome.exe",
        ):
            candidate = Path(os.environ[key]) / name
            if candidate.is_file():
                return candidate
    raise RuntimeError(
        "Microsoft Edge or Chrome was not found. Use a standard Windows 10/11 PC with Edge."
    )


class PageLifetime:
    """Keep the solver alive across browser process handoffs and page reloads."""

    def __init__(self):
        self.connected = threading.Event()
        self.condition = threading.Condition()
        self.active = 0
        self.last_close = 0

    def stream(self, request):
        request.send_response(200)
        request.send_header("Content-Type", "text/event-stream")
        request.send_header("Cache-Control", "no-store")
        request.end_headers()
        with self.condition:
            self.active += 1
            self.connected.set()
        try:
            # Server-side keepalives also work when tab timers are throttled.
            request.connection.settimeout(5)
            request.wfile.write(b"retry: 500\n\n")
            while True:
                request.wfile.write(b": alive\n\n")
                time.sleep(1)
        except OSError:
            pass
        finally:
            with self.condition:
                self.active -= 1
                self.last_close = time.monotonic()
                self.condition.notify_all()

    def wait(self, proc):
        if not self.connected.wait(60):
            raise RuntimeError(
                "No connection from the app window. Close the old window and reopen BasinLoc.exe. Browser exit code: "
                + str(proc.poll())
            )
        with self.condition:
            while True:
                if self.active:
                    self.condition.wait()
                else:
                    remaining = self.last_close + 6 - time.monotonic()
                    if remaining <= 0:
                        return
                    self.condition.wait(remaining)


def main():
    # A PyInstaller GUI process has no console streams. BaseHTTPRequestHandler
    # writes to stderr even for successful requests.
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w")
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w")
    import numpy as np

    from basinloc import serve

    # Load and exercise native libraries before opening the window.
    xy = np.array([[0.0, 0.0], [100, 0], [0, 100], [100, 100], [80, 60], [20, 70]])
    t = np.array([38.0, 45.0])
    z = -30 - 30 * np.log10(np.linalg.norm(xy - t, axis=1))
    check = serve.solve(
        dict(xy=xy, power=z, cells=[0] * 6, settings=[-30, 3, 1.5, 6], seed=[40, 45])
    )
    if any(
        v is None or np.linalg.norm(np.asarray(v) - t) > 0.05 for v in check["points"]
    ):
        raise RuntimeError("The native IPOPT startup test failed.")
    if b"const nativeSolver=false" not in (
        raw := (ROOT / "BasinLoc.html").read_bytes()
    ):
        raise RuntimeError("Interface resource missing")
    serve.page = raw.replace(b"const nativeSolver=false", b"const nativeSolver=true")
    lifetime = PageLifetime()

    class DesktopHandler(serve.Handler):
        def do_GET(self):
            if self.path == "/window" and self.headers.get("Host") == serve.host:
                if self.headers.get("Sec-Fetch-Site") != "same-origin":
                    return self.send_error(403)
                return lifetime.stream(self)
            return super().do_GET()

    if "--test-server" not in sys.argv:
        serve.page = serve.page.replace(b"\r\n", b"\n")
        if serve.page.count(b"/* desktop connection */") != 1:
            raise RuntimeError("Missing desktop initialization point")
        serve.page = serve.page.replace(
            b"/* desktop connection */",
            b"window.basinWindow=new EventSource('/window');\n/* desktop connection */",
        )
    with serve.ThreadingHTTPServer(("127.0.0.1", 0), DesktopHandler) as server:
        serve.host = "127.0.0.1:" + str(server.server_port)
        url = "http://" + serve.host + "/"
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            probe = http.client.HTTPConnection(
                "127.0.0.1", server.server_port, timeout=10
            )
            try:
                probe.request("GET", "/")
                response = probe.getresponse()
                if response.status != 200 or response.read() != serve.page:
                    raise RuntimeError("Local interface readiness check failed.")
            finally:
                probe.close()
            if "--test-server" in sys.argv:
                marker = Path.cwd() / "BasinLoc-test.txt"
                marker.write_text(
                    url + "\n" + str(os.getpid()) + "\n" + str(ROOT), encoding="utf-8"
                )
                end = time.monotonic() + 600
                while marker.exists() and time.monotonic() < end:
                    time.sleep(0.2)
                return
            app = browser()
            with tempfile.TemporaryDirectory(
                prefix="BasinLoc-", ignore_cleanup_errors=True
            ) as profile:
                env = os.environ.copy()
                if getattr(sys, "frozen", False):
                    ctypes.windll.kernel32.SetDllDirectoryW(None)
                    env["PATH"] = env["PATH"].split(os.pathsep, 1)[1]
                args = [
                    str(app),
                    "--user-data-dir=" + profile,
                    "--no-first-run",
                    "--no-default-browser-check",
                    "--disable-background-mode",
                    "--disable-background-networking",
                    "--disable-sync",
                    "--disable-features=msEdgeFirstRunExperience,msEdgeDefaultBrowserPrompt",
                    "--app=" + url,
                ]
                proc = subprocess.Popen(args, env=env)
                lifetime.wait(proc)
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        log = Path(tempfile.gettempdir()) / "BasinLoc-startup.log"
        log.write_text(traceback.format_exc(), encoding="utf8")
        if "--test-server" not in sys.argv:
            ctypes.windll.user32.MessageBoxW(
                0, str(e) + "\n\nDetails: " + str(log), "BasinLoc", 16
            )
        sys.exit(1)
