const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const report = "dist/qa";
fs.mkdirSync(report, { recursive: true });
const server = process.env.LAB_URL
  ? null
  : spawn(process.env.PYTHON || "python", ["-m", "basinloc", "--no-browser"], {
      stdio: ["ignore", "pipe", "inherit"],
    });
const ready =
  process.env.LAB_URL ||
  new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(Error("Startup timed out")), 30000);
    server.on("error", reject);
    server.on("exit", (code) => {
      clearTimeout(timer);
      reject(Error("Server exited " + code));
    });
    server.stdout.on("data", (chunk) => {
      buf += chunk;
      if (buf.includes("\n")) {
        clearTimeout(timer);
        resolve(buf.trim());
      }
    });
  });
const phone = {
  weighted: 120.788,
  nearest: 122.306,
  uniform: 146.031,
  gaussian: 126.06,
  forest: 120.314,
};
const sites = {
  loss: 77.8,
  centroid: 104.8,
  top: 186.3,
  strong: 84.6,
  ipopt: 166.7,
  profile: 77.2,
  robust: 186.9,
  fallback: 186.9,
  selected: 186.9,
  midpoint: 120.7,
  guarded: 144.6,
  iso: 166.3,
  sector: 191.4,
  spatial: 167.3,
  hybrid: 139.4,
  hybridBack: 139.4,
};
(async () => {
  const url = await ready;
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH,
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1400, height: 1000 },
    });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(url))
        errors.push(r.url());
    });

    const done = async () => {
      await page.waitForFunction(
        () => !document.querySelector("#run").disabled,
      );
      assert.equal(await page.innerText("#notice"), "");
      assert(await page.isVisible("#results"));
    };
    await page.goto(
      require("node:url").pathToFileURL(
        process.env.LAB_HTML || "dist/BasinLoc.html",
      ).href,
    );
    await done();
    assert.deepEqual(
      await page.evaluate(() => stats().map((row) => row.key)),
      Object.keys(phone),
    );
    await page.click("#site");
    await done();
    assert.deepEqual(
      await page.evaluate(() => stats().map((row) => row.key)),
      Object.keys(sites).slice(0, 4),
    );
    assert.match(await page.innerText("#nativeStatus"), /BasinLoc\.exe/);
    await page.click("#lang");
    assert.match(await page.innerText("#nativeStatus"), /BasinLoc\.exe/);
    await page.click("#lang");
    console.log("Offline HTML passed both examples.");
    await page.goto(url);
    await done();
    assert.match(await page.innerText("#modeLabel"), /IPOPT/);
    for (const [file, expect] of [
      ["phone", phone],
      ["sites", sites],
    ]) {
      const isPhone = file === "phone";
      if (!isPhone) {
        await page.click("#site");
        await done();
      }
      await page.setInputFiles(
        "#file",
        path.join(process.env.LAB_SAMPLES || "examples", file + ".csv"),
      );
      await page.waitForFunction(() => !sample);
      await done();
      const actual = await page.evaluate(() => stats());
      assert.deepEqual(
        actual.map((r) => r.key),
        Object.keys(expect),
      );
      for (const r of actual) {
        assert.equal(r.n, isPhone ? 31 : 6);
        assert.equal(r.fixes, isPhone ? 30 : 6);
        assert.equal(r.count, r.fixes);
        assert(
          Math.abs(r.median - expect[r.key]) < 0.15,
          r.key + " median " + r.median,
        );
        await page
          .locator('#methods tr[data-index="' + actual.indexOf(r) + '"] button')
          .click();
        assert.equal(await page.evaluate(() => res.methods[method]), r.key);
        console.log(
          "PASS",
          r.key,
          r.fixes + "/" + r.n,
          r.median.toFixed(3) + " m",
        );
      }
      fs.writeFileSync(
        path.join(report, file + ".json"),
        JSON.stringify(actual, null, 2),
      );
      const download = page.waitForEvent("download");
      await page.click("#download");
      const output = path.join(report, file + "-results.csv");
      await (await download).saveAs(output);
      const rows = fs.readFileSync(output, "utf8").trim().split(/\r?\n/);
      assert.match(rows.shift(), /^"id","method","estimated_latitude"/);
      assert.equal(rows.length, actual.length * actual[0].n);
      for (const r of actual) {
        const subset = rows.filter(
          (row) => row.split(",")[1] === JSON.stringify(r.key),
        );
        assert.equal(new Set(subset.map((row) => row.split(",")[0])).size, r.n);
        assert.equal(
          subset.filter((row) => row.split(",")[7] === '"1"').length,
          r.fixes,
        );
      }
      await page.screenshot({ path: path.join(report, file + ".png") });

      // Simulate an unlabeled survey and keep predictions separate from scoring.
      const blind = fs
        .readFileSync(
          path.join(process.env.LAB_SAMPLES || "examples", file + ".csv"),
          "utf8",
        )
        .split(/\r?\n/)
        .map((line, i) => {
          if (!i || !line || (isPhone && !line.startsWith("test,")))
            return line;
          const fields = line.split(",");
          fields.splice(isPhone ? 2 : 5, 2, "", "");
          return fields.join(",");
        })
        .join("\n");
      const name = file + "-blind.csv";
      await page.setInputFiles("#file", {
        name,
        mimeType: "text/csv",
        buffer: Buffer.from(blind),
      });
      await page.waitForFunction((n) => filename === n, name);
      await done();
      const unscored = await page.evaluate(() => stats());
      assert.deepEqual(
        unscored.map((r) => r.key),
        Object.keys(expect),
      );
      for (const r of unscored) {
        assert.equal(r.count, 0, r.key + " must not score absent labels");
        assert.equal(r.fixes, isPhone ? 30 : r.key === "hybrid" ? 0 : 6, r.key);
      }
      await page.click("#lang");
      assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
      assert.deepEqual(await page.evaluate(() => stats()), unscored);
      await page.click("#lang");
      console.log("PASS", file, "blind import and Persian language switch");
    }
    const response = await page.evaluate(async () => {
      const xy = [
        [0, 0],
        [100, 0],
        [0, 100],
        [100, 100],
        [80, 60],
        [20, 70],
        [50, -10],
        [-30, 12],
      ];
      const power = xy.map(
        ([x, y]) => -30 - 30 * Math.log10(Math.hypot(x - 36, y - 42)),
      );
      const body = {
        xy,
        power,
        cells: xy.map(() => 0),
        settings: [-30, 3, 1.5, 6],
        seed: [40, 45],
      };
      const resp = await fetch("/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return await resp.json();
    });
    for (const [i, p] of response.points.entries()) {
      assert(p);
      const d = Math.hypot(p[0] - 36, p[1] - 42);
      console.log("Native IPOPT", i, "error (meters)", d);
      assert(d < 0.01);
    }
    assert.equal(response.points.length, 3);
    assert.deepEqual(errors, []);
    console.log(
      "21/21 methods passed. Three known-position IPOPT solves passed.",
    );
  } finally {
    await browser.close();
  }
})()
  .finally(() => server?.kill())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
