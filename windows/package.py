"""Assemble a portable ZIP from an explicit allowlist. No research inputs."""

import hashlib
import json
import sys
import zipfile
from importlib.metadata import distribution
from pathlib import Path

here = Path(__file__).resolve().parent
project = here.parent
build = project / "dist"
exe = build / "BasinLoc.exe"
dest = build / "BasinLoc-Windows-x64.zip"
prefix = Path(sys.prefix)
read = lambda p: p.read_text(encoding="utf-8-sig")
en = read(project / "docs/START_EN.txt")
fa = read(project / "docs/START_FA.txt")
licenses = {
    "BasinLoc": "BasinLoc Windows x64 • runtime components and upstream source locations"
}
names = {
    "python",
    "ipopt",
    "cyipopt",
    "numpy",
    "mumps-seq",
    "libblas",
    "libcblas",
    "liblapack",
    "libffi",
    "libexpat",
    "liblzma",
    "libmpdec",
    "openssl",
    "mkl",
    "bzip2",
    "libzlib",
    "ucrt",
    "vc14_runtime",
}
with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:

    def add(file, name):
        z.write(file, "BasinLoc/" + name)

    def txt(name, s):
        z.writestr(
            "BasinLoc/" + name,
            s.replace("\r\n", "\n").replace("\n", "\r\n").encode("utf-8-sig"),
        )

    add(exe, "BasinLoc.exe")
    txt("START_FA.txt", fa)
    txt("START_EN.txt", en)
    for f in ["samples/phone.csv", "samples/sites.csv", "MAP_LICENSE.txt"]:
        add(
            project / ("web" if f == "MAP_LICENSE.txt" else "examples") / Path(f).name,
            f,
        )
    for meta in sorted((prefix / "conda-meta").glob("*.json")):
        pkg = json.loads(read(meta))
        n = pkg["name"]
        if n not in names:
            continue
        names.remove(n)
        p = prefix.parents[1] / "pkgs" / meta.stem / "info/licenses"
        if not p.is_dir():
            raise FileNotFoundError(p)
        licenses[n] = n + " " + pkg["version"] + "  " + pkg["url"]
        for file in p.rglob("*"):
            if file.is_file():
                add(file, "Notices/" + n + "/" + file.relative_to(p).as_posix())
    if names:
        raise RuntimeError(f"Missing package notices: {sorted(names)}")
    for directory in [
        prefix / "Lib/site-packages/numpy-2.5.1.dist-info/licenses",
        Path(
            distribution("pyinstaller").locate_file(
                "pyinstaller-6.22.3.dist-info/licenses"
            )
        ),
    ]:
        if not directory.is_dir():
            raise FileNotFoundError(directory)
        for f in directory.rglob("*"):
            if f.is_file():
                add(
                    f,
                    "Notices/"
                    + directory.parent.name.split("-")[0]
                    + "-extra/"
                    + f.relative_to(directory).as_posix(),
                )
    txt(
        "Notices/COMPONENTS.txt",
        "\n".join(licenses.values())
        + """
IPOPT 3.14.19  https://github.com/coin-or/Ipopt/tree/releases/3.14.19
cyipopt 1.7.0  https://github.com/mechmotum/cyipopt/releases/tag/v1.7.0
MUMPS 5.8.2  https://mumps-solver.org/MUMPS_5.8.2.tar.gz
PyInstaller 6.22.3 bootloader  https://github.com/pyinstaller/pyinstaller
Numerical libraries distributed unmodified. Map attribution in MAP_LICENSE.txt.
""",
    )
print(
    dest,
    dest.stat().st_size,
    hashlib.file_digest(dest.open("rb"), "sha256").hexdigest(),
)
