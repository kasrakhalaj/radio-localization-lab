# Radio Localization Lab

**BasinLoc 6.0.1** estimates a phone’s location from a radio fingerprint or a transmitter’s location from receiver measurements. Compare methods on the same CSV, inspect individual errors on an offline map and export the predictions.

[**Download Windows x64**](https://github.com/kasrakhalaj/radio-localization-lab/releases/latest/download/BasinLoc-Windows-x64.zip) · [Browser edition](https://github.com/kasrakhalaj/radio-localization-lab/releases/latest/download/BasinLoc.html) · [English guide](docs/START_EN.txt) · [راهنمای فارسی](docs/START_FA.txt)

<div dir="rtl">

**شروع سریع** — فایل ZIP ویندوز را از حالت فشرده خارج کنید و <code>BasinLoc.exe</code> را اجرا کنید. برای تغییر زبان روی «فارسی» بزنید. برای آزمایش IPOPT حالت «سایت فرستنده» را انتخاب کنید. راهنمای فارسی و هر دو نمونهٔ CSV داخل فایل ZIP قرار دارند.

</div>

## Your first comparison

1. Extract the Windows ZIP and open **BasinLoc.exe**. Allow a few seconds for the window to appear. Look for **Native · IPOPT** at the top.
2. Start in **Phone / tracker**. Select a row in **Method comparison**, then a point on the map to inspect its readings. The synthetic example gives **30 fixes for 31 attempts**. One snapshot has no shared reference cell.
3. Switch to **Cell site** and select **IPOPT · fitted RSS**. The example should give **6 fixes for 6 sites** and a median error near **77 m**. These numbers check the installation only.
4. Choose **Import CSV** for your measurements. Check column mappings in **Data & settings** and select **Run comparison** after changing settings.
5. Use **All results ↓** for a CSV of predictions. Save a session before closing if you want to resume later.

![BasinLoc dashboard showing the synthetic example, comparison table and offline map](docs/dashboard.png)

### Which edition should I use?

| Edition | Phone | Cell site | Requirements |
| --- | ---: | ---: | --- |
| Windows ZIP | 5 | 16 including IPOPT | Windows 10/11 x64, Edge or Chrome, 1 GB free. Python is included. |
| Single HTML file | 5 | 4 | Download the file and open it in a modern desktop browser. No native solver. |
| [Run from source](#run-from-source) | 5 | 16 including IPOPT | Python, NumPy and cyipopt with IPOPT |

The Windows executable is unsigned. Follow your organization’s software policy. GitHub’s **Code → Download ZIP** contains source files. Get the executable and SHA-256 checksums from [Releases](https://github.com/kasrakhalaj/radio-localization-lab/releases/latest).

## Prepare your CSV

Use one row per received signal, WGS84 decimal degrees and negative dBm. Omit unheard signals. Keep each file under 15 MB and use stable radio identifiers. Reused physical cell IDs can make distant locations look identical.

| Goal | Start with | How to supply positions |
| --- | --- | --- |
| Locate a phone | [phone.csv](examples/phone.csv) | Group readings by `snapshot_id`. Give `train` snapshots phone coordinates. For blind `test` snapshots leave both coordinates empty. |
| Locate a transmitter | [sites.csv](examples/sites.csv) | Give receiver coordinates on every row. Use one `site_id` per physical site and `cell_id` per sector. Leave `site_latitude` and `site_longitude` empty for unknown sites. |

**Read the fix count first.** Median and P90 use only predictions with known truth. A method can look more accurate by skipping difficult targets. Compare availability and scored counts alongside errors. For a new route, try a spatial holdout and inspect the exported split. Nearby repeats in a random split can make performance look better than it will be in the field.

For site estimation, **Physics + ridge** needs at least five other eligible labeled sites in the same file. The 90% peer radius needs nine. Keep a physical site under one ID to avoid leaking its coordinates. The [full guide](docs/START_EN.txt) explains assumptions, fallbacks and calibration limits.

## Offline use and troubleshooting

- **Connection refused** — Close stale tabs and reopen `BasinLoc.exe`. It starts a local service on a new port each time. An old bookmark will fail. For startup failures check `%TEMP%\BasinLoc-startup.log`.
- **No IPOPT rows** — Open the Windows app or start the Python service, then select **Cell site**.
- **Points without streets** — The built-in map covers part of Tehran. Use **Load streets** for local GeoJSON lines elsewhere. Street geometry has no effect on estimates.
- **Privacy** — Processing stays on your machine. Saved sessions contain the input CSV and positions in plain text. Review exports before sharing.

## Verification and scope

[Automated checks](https://github.com/kasrakhalaj/radio-localization-lab/actions/workflows/checks.yml) cover source execution on Linux and the published Windows package. [Reproduce the checks](CONTRIBUTING.md#verify-the-github-download) to inspect labeled and blind imports, Persian layout switching, exported counts and three noiseless IPOPT solves.

This private repository contains the research application and synthetic fixtures. No open-source license has been selected for the application. See the bundled notices for third-party software and map terms.

## Run from source

From the repository root with Conda installed, run

```sh
conda env create -f environment.yml
conda activate radio-lab
python -m basinloc
```

Keep the terminal open. To choose a browser yourself, use `python -m basinloc --no-browser` and open the printed URL. Stop the server with Ctrl+C.

The [developer guide](CONTRIBUTING.md) covers the architecture, checks and Windows packaging. The [street layer](web/MAP_LICENSE.txt) is © OpenStreetMap contributors, licensed under ODbL 1.0. All radio examples are synthetic.
