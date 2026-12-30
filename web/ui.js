const icons = {
  phone: "M7 2h10v20H7z M11 18h2",
  site: "M7 22l5-14 5 14M9 17h6M5 4q-4 4 0 8M19 4q4 4 0 8M8 6q-2 2 0 4M16 6q2 2 0 4",
  upload: "M12 16V3M6 9l6-6 6 6M4 15v6h16v-6",
  run: "M6 4l13 8L6 20z",
  settings: "M3 7h5m4 0h9M8 4h4v6H8zM3 17h10m4 0h4m-8-3h4v6h-4z",
  openSession: "M2 18V5h8l2 3h9v3M2 19l3-8h17l-3 8z",
  saveSession: "M3 3h14l4 4v14H3zM8 3v6h8V3M8 21v-7h8v7",
  mapPanel: "M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15",
  ranking: "M3 3v18h18M7 16h12M7 11h8M7 6h5",
  pdf: "M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z",
  avail: "M4 14l5 5 11-13M3 8a10 10 0 1 1 0 9",
  median:
    "M12 2v5M12 17v5M2 12h5M17 12h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
  tail: "M3 19V5M3 19h18M7 15v-3m5 3V8m5 7V4",
  scored: "M6 3h12v18H6zM9 9l2 2 4-4M9 16h6",
};
function glyph(k) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [a, b] of Object.entries({
    viewBox: "0 0 24 24",
    width: 16,
    height: 16,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.8,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    s.setAttribute(a, b);
  const path = document.createElementNS(s.namespaceURI, "path");
  path.setAttribute("d", icons[k]);
  s.append(path);
  return s;
}
function decorateMetrics() {
  [...$("metrics").children].forEach((a, i) => {
    a.append(glyph(["avail", "median", "tail", "scored"][i]));
    if (i === 1) a.firstChild.textContent = L("Median error|میانه خطا");
    if (i === 2) a.firstChild.textContent = L("P90 error|صدک ۹۰ خطا");
  });
}
function setupUI() {
  $("modeLabel").textContent = nativeSolver
    ? L("Native · IPOPT|حل‌گر IPOPT")
    : L("Browser only|فقط مرورگر");
  for (const k of [
    "phone",
    "site",
    "upload",
    "run",
    "settings",
    "openSession",
    "saveSession",
    "pdf",
    "mapPanel",
    "ranking",
  ]) {
    const el = $(k).querySelector("h2") || $(k);
    el.querySelector("svg")?.remove();
    el.prepend(glyph(k));
  }
  const rank = $("rankBy"),
    prev = rank.value;
  rank.replaceChildren();
  for (const [v, l] of [
    ["original", "Default order|ترتیب اصلی"],
    ["median", "Lowest median|کمترین میانه"],
    ["p90", "Lowest P90|کمترین صدک ۹۰"],
    ["mean", "Lowest mean|کمترین میانگین"],
    ["fixes", "Most fixes|بیشترین تخمین"],
  ])
    rank.add(new Option(L(l), v));
  rank.value = prev || "original";
  rank.setAttribute("aria-label", L("Sort methods|مرتب‌سازی روش‌ها"));
  $("methodSearch").placeholder = L("Find a method|جستجوی روش");
  $("methodSearch").setAttribute("aria-label", $("methodSearch").placeholder);
  $("methodSearch").value = "";
}
function orderMethods(list, print = false) {
  const key = $("rankBy").value,
    query = print ? "" : $("methodSearch").value.trim().toLowerCase();
  const table = $("methods"),
    items = [...table.querySelectorAll("tr[data-index]")];
  function score(row) {
    const v = list[+row.dataset.index];
    return key === "original"
      ? +row.dataset.index
      : key === "fixes"
        ? -v.fixes
        : (v[key] ?? Infinity);
  }
  let visible = 0;
  for (const row of items.sort((a, b) => score(a) - score(b))) {
    row.hidden = !row
      .querySelector("button")
      .textContent.toLowerCase()
      .includes(query);
    if (!row.hidden) visible++;
    table.append(row);
  }
  $("noMatch").hidden = !!visible;
  $("noMatch").textContent = L(
    "No matching methods. Clear the search to see all methods.|روشی پیدا نشد. جستجو را پاک کنید.",
  );
}
function peek(i) {
  const t = res.result[i];
  $("targetPeek").hidden = !t;
  if (!t) return;
  $("targetId").textContent = t.id;
  const f = t.fixes[method];
  $("peekError").textContent =
    f.error == null
      ? word(f.p ? "only" : "notFound")
      : word("error") + " " + fmt(f.error);
}
function initUI() {
  const none = node("p", null, "hint");
  none.id = "noMatch";
  none.hidden = true;
  $("methods").after(none);
  for (const el of [$("methodSearch"), $("rankBy")])
    el.oninput = () => {
      if (res) {
        orderMethods(stats());
        $("methods").parentElement.scrollTop = 0;
      }
    };
  $("jump").onclick = () => $("inspect").scrollIntoView({ block: "center" });
  window.addEventListener("beforeprint", () => {
    if (res) orderMethods(stats(), true);
  });
  window.addEventListener("afterprint", () => {
    if (res) orderMethods(stats());
  });
}
function compareTargets() {
  const select = $("peerMethod"),
    prev = select.value;
  select.replaceChildren(...res.methods.map((k) => new Option(mName(k), k)));
  const preferred = phone ? "nearest" : "strong";
  select.value =
    res.methods.includes(prev) && prev !== res.methods[method]
      ? prev
      : res.methods[method] === preferred
        ? res.methods[0]
        : preferred;
  select.options[method].disabled = true;
  select.setAttribute(
    "aria-label",
    L("Compare selected method with|مقایسه روش انتخابی با"),
  );
  pairedSummary();
}
function pairedSummary() {
  const j = $("peerMethod").selectedIndex;
  const delta = [];
  for (const t of res.result) {
    const a = t.fixes[method].error,
      b = t.fixes[j].error;
    if (Number.isFinite(a) && Number.isFinite(b)) delta.push(a - b);
  }
  const box = $("pairStats");
  box.replaceChildren();
  if (!delta.length) {
    box.textContent = L(
      "No targets scored by both methods.|هدف مشترک ارزیابی‌شده وجود ندارد.",
    );
    return;
  }
  const wins = delta.filter((x) => x < -0.000001).length,
    losses = delta.filter((x) => x > 0.000001).length;
  for (const [k, v] of [
    [L("Shared targets|هدف مشترک"), delta.length],
    [L("Lower error|خطای کمتر"), wins],
    [L("Higher error|خطای بیشتر"), losses],
    [L("Tied|برابر"), delta.length - wins - losses],
  ]) {
    const item = node("div");
    item.append(node("small", k), node("b", v));
    box.append(item);
  }
}
