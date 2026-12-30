"""Serve only the lab and its site solver on an ephemeral loopback port."""

import json
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np

from .physics import local_models
from .selection import decide, guarded
from .site_solver import estimate

lock = threading.Lock()


def solve(item):
    xy = np.asarray(item["xy"], float)
    power = np.asarray(item["power"], float)
    ids = item["cells"]
    p0, beta, lo, hi = map(float, item["settings"])
    seed = None if item["seed"] is None else np.asarray(item["seed"], float)
    n = len(ids)
    if not (
        1 <= n <= 100000
        and xy.shape == (n, 2)
        and power.shape == (n,)
        and all(isinstance(i, int) for i in ids)
        and (np.abs(xy) <= 50001).all()
        and ((power < 0) & (power > -200)).all()
        and -150 <= p0 <= 100
        and 0.1 <= beta <= 10
        and 0.1 <= lo < hi <= 10
        and (seed is None or (seed.shape == (2,) and (np.abs(seed) <= 60000).all()))
    ):
        raise ValueError
    fits = estimate(xy, power, ids, seed, (lo, hi), p0, beta)
    info = decide(xy, power, fits[2])
    info["joint"] = guarded(info)
    base = xy[np.argmax(power)] if info["joint"] == "strong" else fits[2]
    models = local_models(
        xy, power, ids, base if fits[2] is not None else None, p0, beta
    )
    return dict(
        models=[None if x is None else x.tolist() for x in models],
        points=[None if x is None else x.tolist() for x in fits],
        info=info,
    )


class Handler(BaseHTTPRequestHandler):
    def reply(self, body, mime):
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != host or self.path != "/":
            return self.send_error(404)
        self.reply(page, "text/html; charset=utf-8")

    def do_POST(self):
        if (
            self.path != "/solve"
            or self.headers.get("Host") != host
            or self.headers.get("Origin") != "http://" + host
            or self.headers.get_content_type() != "application/json"
        ):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 12 * 1024 * 1024:
                raise ValueError
            with lock:
                body = json.dumps(
                    solve(json.loads(self.rfile.read(size))), allow_nan=False
                ).encode()
        except (ValueError, TypeError, IndexError, KeyError, OverflowError):
            return self.send_error(400)
        self.reply(body, "application/json")


def main():
    from .bundle import render

    global host, page
    page = render(native=True).encode("utf-8")
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as http:
        host = "127.0.0.1:" + str(http.server_port)
        print("http://" + host + "/", flush=True)
        if "--no-browser" not in sys.argv:
            webbrowser.open("http://" + host + "/")
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass
