# Working on BasinLoc

Start at the [source setup](README.md#run-from-source). Run commands from the repository root. Use synthetic fixtures for issues, tests and screenshots. Keep survey files, saved sessions and machine-specific paths out of Git.

## Where changes belong

| Path | Responsibility |
| --- | --- |
| [web/](web/) | Dashboard markup and styling, CSV parsing, browser estimators, plots and exports. The worker runs the computation in `core.js`. |
| [basinloc/](basinloc/) | Page assembly, loopback service, propagation model, IPOPT, geometric selection and local refinements. |
| [examples/](examples/) | The two synthetic CSVs embedded into both editions. |
| [windows/](windows/) | Browser lifetime, Python bundling and the release file allowlist. |
| [tests/](tests/) | Numerical, data-split, browser and Windows launch checks. |
| [docs/](docs/) | Screenshot and the English and Persian guides included in the ZIP. |

Edit the source files and regenerate the page. The browser bundle only needs standard Python. Native operation requires the solver libraries. The service generates its page on startup, so restart after changes.

## Check a change

```sh
python -m pytest -q
python -m basinloc.bundle
npm ci
npx playwright install chromium
npm test
```

The UI test launches a temporary server, opens the standalone HTML and native application, imports both fixtures, checks fix counts and median errors, exercises downloads and solves a known noiseless position three ways. It writes reports to `dist/qa/`. Set `BROWSER_PATH` to an installed Chromium browser to skip the browser download. Use `PYTHON` to select an interpreter if needed.

When modifying a method, report changes in fix count, scored count, median and P90 on identical targets. Explain changes to expected values before updating tests. Keep each snapshot together. Never use a held-out target’s true coordinates as estimator inputs.

## Verify the GitHub download

On Windows with repository access, GitHub CLI, Node and Playwright installed, run these commands from the root in PowerShell 7. Use an empty download directory.

```powershell
gh release download v6.0.1 --dir dist/release-check
pwsh -NoProfile -File tests/release.ps1
```

The script checks both SHA-256 values against the manifest and the hashes pinned in the test. It extracts the ZIP, removes development paths from the test process, checks the loaded runtime DLLs and uses the shipped samples and HTML. Its test server skips the normal desktop launch. Run the separate window test below for that path. A hosted Windows runner may include development tools.

When preparing another release, update the tag in the workflow and this guide, the expected hashes in `tests/release.ps1`, and the title in the desktop test. Test the candidate locally before publishing. The Windows job verifies a specific published version and does not compile branch changes.

## Build the portable Windows edition

Use a Windows x64 Conda installation with its standard `envs` and `pkgs` directories. The packaging script reads upstream notices from the package cache. Keep the cache until packaging finishes. The explicit package list targets the DLL names used by the spec. It is separate from the portable development environment.

```powershell
conda create -n radio-build --file windows/conda-win64.txt
conda activate radio-build
python -m pip install --target build/tools pyinstaller==6.22.3
$env:PYTHONPATH = (Resolve-Path build/tools).Path
python -m basinloc.bundle
python -m PyInstaller --noconfirm --workpath build --distpath dist windows/BasinLoc.spec
python windows/package.py
```

For a release, extract `dist/BasinLoc-Windows-x64.zip` to a fresh directory. With Node and the Playwright dependencies above available, run the regression check from PowerShell in a desktop session.

```powershell
Expand-Archive dist/BasinLoc-Windows-x64.zip dist/smoke
./tests/desktop.ps1 -Folder dist/smoke/BasinLoc
```

Close other BasinLoc sessions first. This check opens the packaged app and a second client, closes the original window, waits 12 seconds, reloads and runs the 16 site methods. It needs Edge or Chrome. It does not replace a clean-machine installation test.

Check the extracted files for the bilingual guides, both synthetic samples and third-party notices. Attach the ZIP, HTML and SHA-256 checksums to a tagged GitHub release. Keep the build directory and generated binaries out of Git.
