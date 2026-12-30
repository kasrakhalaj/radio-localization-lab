"""Build a single offline page using only Python's standard library."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def render(native=False):
    def read(path):
        return (ROOT / path).read_text(encoding="utf-8-sig")

    def inline(value):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace(
            "<", "\\u003c"
        )

    page = read("web/page.html")
    files = {
        "DESIGN": "design.css",
        "UI": "ui.js",
        "APP": "app.js",
        "CORE": "core.js",
        "PLOT": "plots.js",
    }
    parts = {key: read("web/" + name) for key, name in files.items()}
    parts["SAMPLES"] = inline(
        [read("examples/" + name + ".csv") for name in ("phone", "sites")]
    )
    parts["ROADS"] = inline(json.loads(read("web/streets.json")))
    for key, text in parts.items():
        token = "@@" + key + "@@"
        if page.count(token) != 1:
            raise ValueError("Expected one template slot for " + key)
        page = page.replace(token, text)
    if native:
        page = page.replace("const nativeSolver=false", "const nativeSolver=true")
    return page


if __name__ == "__main__":
    dest = ROOT / "dist" / "BasinLoc.html"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(render(), encoding="utf-8")
    print(dest)
