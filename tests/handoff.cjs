const { chromium } = require("playwright"),
  fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH,
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.goto(process.argv[2]);
    const connected = () =>
      page.waitForFunction(
        () =>
          window.basinWindow?.readyState === 1 &&
          !document.querySelector("#run").disabled,
      );
    await connected();
    fs.writeFileSync(process.argv[3], "ready");
    const deadline = Date.now() + 45000;
    while (fs.existsSync(process.argv[3]) && Date.now() < deadline)
      await page.waitForTimeout(200);
    assert(!fs.existsSync(process.argv[3]));
    await page.waitForTimeout(12000);
    await page.reload();
    await connected();
    console.log(
      "Server survived closing initial window, 12-second wait and reload",
    );
    await page.click("#site");
    await connected();
    const rows = await page.evaluate(() => stats());
    assert.equal(rows.length, 16);
    assert(rows.every((x) => x.fixes === 6));
    console.log(
      "All 16 methods ran in the second window via production launch",
      rows.slice(4, 7),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
