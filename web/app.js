const $ = (id) => document.getElementById(id),
  L = (s) => s.split("|")[+fa] ?? s;
let fa = false,
  phone = true,
  source = "",
  filename = "",
  sample = true,
  head = [],
  map = {},
  o = {},
  res = null,
  method = 0,
  focusIndex = -1,
  page = 0,
  descending = false,
  heat = false,
  historyRows = [],
  roadsData = null,
  worker = null;
const names = {
  iso: "Local isotropic|همسانگرد محلی",
  sector: "Directional sectors|آنتن جهت‌دار",
  spatial: "Spatial covariance|کوواریانس مکانی",
  hybrid: "Physics + ridge|فیزیک و رگرسیون ریج",
  hybridBack: "Ridge or geometry fallback|ریج یا قاعده هندسی",
  selected: "Geometry OR disagreement|هندسه یا اختلاف",
  guarded: "Geometry AND disagreement · exploratory|هندسه و اختلاف · آزمایشی",
  midpoint: "Huber–strongest midpoint|میانگین هوبر و قوی‌ترین",
  radius90: "Peer radius (90% target)|شعاع برآوردی (هدف ۹۰٪)",
  fallback: "Huber or strongest if missing|هوبر یا قوی‌ترین در نبود تخمین",
  ipopt: "IPOPT · fixed RSS|IPOPT · توان ثابت",
  profile: "IPOPT · fitted RSS|IPOPT · برازش توان",
  robust: "IPOPT · Huber|IPOPT · هوبر",
  p0: "P₀ at 1 m (dBm)|توان در ۱ متر (dBm)",
  beta: "Fixed exponent β|ضریب ثابت β",
  nativeError:
    "Local solver unavailable. Reopen BasinLoc.exe or restart the Python service and use the new address.|حل‌گر در دسترس نیست. فایل BasinLoc.exe یا سرویس پایتون را دوباره اجرا کنید و آدرس جدید را باز کنید.",
  snapshot: "Snapshot ID|شناسه نمونه",
  site: "Site ID|شناسه سایت",
  cell: "Cell ID|شناسه سلول",
  signal: "RSS (dBm)|توان سیگنال (dBm)",
  lat: "Latitude|عرض جغرافیایی",
  lon: "Longitude|طول جغرافیایی",
  trueLat: "Site latitude (optional)|عرض سایت (اختیاری)",
  trueLon: "Site longitude (optional)|طول سایت (اختیاری)",
  split: "Train / test|آموزش / آزمون",
  time: "Time|زمان",
  mode: "Holdout method|روش جداسازی آزمون",
  percent: "Test share (%)|سهم آزمون (٪)",
  k: "Neighbors (k)|همسایه‌ها (k)",
  sigma: "Kernel width (dB)|پهنای هسته (dB)",
  trees: "Trees|تعداد درخت",
  depth: "Maximum depth|عمق بیشینه",
  leaf: "Minimum leaf size|حداقل اندازه برگ",
  seed: "Random seed|بذر تصادفی",
  tile: "Tile side (m)|ضلع خانه (متر)",
  top: "Strong readings|تعداد سیگنال قوی",
  radius: "Search radius (m)|شعاع جستجو (متر)",
  nmin: "Minimum exponent|کمینه ضریب افت",
  nmax: "Maximum exponent|بیشینه ضریب افت",
  weighted: "Weighted k-NN|همسایه وزن‌دار",
  nearest: "Nearest|نزدیک‌ترین نمونه",
  uniform: "Uniform k-NN|میانگین همسایه‌ها",
  gaussian: "Gaussian k-NN|همسایه گاوسی",
  forest: "Randomized trees|درخت‌های تصادفی",
  loss: "Path loss|افت مسیر",
  centroid: "Power centroid|مرکز توان",
  topMethod: "Top signals|مرکز قوی‌ترین‌ها",
  strong: "Strongest|قوی‌ترین سیگنال",
  file: "CSV labels|برچسب‌های فایل",
  random: "Random groups|گروه‌های تصادفی",
  timeSplit: "Latest timestamps|زمان‌های انتهایی",
  space: "Spatial tiles|خانه‌های مکانی",
  rows: "Readings|مشاهدات",
  cells: "Cells|سلول‌ها",
  reference: "Reference points|نقاط مرجع",
  targets: "Targets|هدف‌ها",
  missing: "No truth|فاقد موقعیت واقعی",
  duplicate: "Repeated readings|سیگنال تکراری",
  unknown: "Unseen cells|سلول جدید",
  unsupported: "No shared cells|بدون سلول مشترک",
  revisited: "Repeated locations|مکان تکراری",
  sparse: "No path-loss fit|بدون برازش افت مسیر",
  badCSV:
    "Check CSV rows or quotation marks|ردیف‌ها و علامت نقل قول را بررسی کنید",
  badHeader: "Empty or duplicate header|عنوان تکراری یا خالی",
  required: "Map this column|این ستون را تعیین کنید",
  pair: "Map both site coordinates or neither|هر دو مختصات سایت را تعیین یا حذف کنید",
  duplicateMap:
    "Each input column can be used once|هر ستون فقط یک بار قابل انتخاب است",
  columns: "Wrong field count|تعداد ستون اشتباه",
  coordinates: "Missing or invalid coordinates|مختصات نامعتبر یا ناقص",
  emptyID: "Missing ID|شناسه خالی",
  badSplit: "Expected train or test|برچسب train یا test لازم است",
  power:
    "Expected negative dBm above −200|توان باید منفی و بزرگ‌تر از منفی ۲۰۰ باشد",
  leak: "ID in both train and test|شناسه مشترک آموزش و آزمون",
  differentTime: "Conflicting snapshot times|زمان‌های ناسازگار یک نمونه",
  conflict: "Conflicting coordinates|مختصات ناسازگار",
  badTime:
    "Use numeric or ISO time consistently|زمان عددی یا ISO یکسان وارد کنید",
  fewGroups:
    "Need two or more groups. Check time or reduce tile size.|حداقل دو گروه لازم است. زمان یا اندازه خانه را بررسی کنید.",
  needBoth: "Need train and test targets|هر دو بخش آموزش و آزمون لازم است",
  extent:
    "Use a survey within 50 km of center|محدوده برداشت حداکثر ۵۰ کیلومتر از مرکز باشد",
  param: "Invalid or out of range|خارج از محدوده یا نامعتبر",
  format: "Unable to read file|خواندن فایل ممکن نیست",
  large: "File too large|حجم فایل بیش از حد مجاز است",
  mapFile:
    "Use GeoJSON lines or Overpass JSON with geometry|فایل خطی GeoJSON یا داده Overpass همراه هندسه لازم است",
  err: "Calculation failed|خطا در محاسبه",
  example: "Synthetic demo|نمونه ساختگی",
  notFound: "Unavailable|ناموجود",
  only: "Estimate only|فقط تخمین",
  scored: "Scored|ارزیابی‌شده",
  noTruth: "No scored estimates|تخمین قابل ارزیابی وجود ندارد",
  phone: "Phone|گوشی",
  sites: "Site|سایت",
  median: "Median|میانه",
  mean: "Mean|میانگین",
  method: "Method|روش",
  fixes: "Fixes|تخمین",
  id: "ID|شناسه",
  avail: "Availability|دسترس‌پذیری",
  error: "Error|خطا",
  truth: "Ground truth|موقعیت واقعی",
  prediction: "Estimate|تخمین",
  date: "Run time|زمان اجرا",
  data: "Dataset|مجموعه داده",
  settings: "Parameters|پارامترها",
};
const word = (k) => L(names[k] || k),
  mName = (k) => word(k === "top" ? "topMethod" : k),
  splitName = (s) => word(s === "time" ? "timeSplit" : s);
const aliases = {
  snapshot: [
    "snapshot_id",
    "snap",
    "snapshot",
    "sample_id",
    "scan_id",
    "measurement_id",
    "id",
    "شناسه نمونه",
  ],
  site: [
    "site_id",
    "site",
    "enb",
    "tower_id",
    "transmitter",
    "id",
    "شناسه سایت",
  ],
  cell: [
    "cell_id",
    "cell",
    "cellid",
    "gateway",
    "gw",
    "bssid",
    "eci",
    "pci",
    "شناسه سلول",
  ],
  signal: ["rsrp", "rssi", "rss", "power", "signal power", "dbm", "توان"],
  lat: ["latitude", "lat", "gps_lat", "عرض جغرافیایی"],
  lon: ["longitude", "lon", "lng", "long", "gps_lon", "طول جغرافیایی"],
  trueLat: ["site_latitude", "site_lat", "tower_lat"],
  trueLon: ["site_longitude", "site_lon", "tower_lon"],
  split: ["split", "set", "partition", "subset"],
  time: ["timestamp", "time", "date", "datetime", "زمان"],
};
const params = {
  p0: [-30, -150, 100, 0.1],
  beta: [3, 0.1, 10, 0.1],
  k: [5, 1, 100],
  sigma: [12, 1, 100],
  trees: [36, 1, 200],
  depth: [10, 1, 18],
  leaf: [2, 1, 100],
  seed: [42, 0, 999999],
  tile: [200, 10, 50000],
  percent: [20, 1, 90],
  top: [10, 1, 200],
  radius: [1500, 50, 5000, 50],
  nmin: [1.5, 0.1, 9, 0.1],
  nmax: [6, 0.2, 10, 0.1],
};
const defaults = () =>
  Object.fromEntries(Object.entries(params).map(([k, v]) => [k, v[0]]));
const fmt = (x) => (x == null ? "—" : x.toFixed(1) + L(" m| متر")),
  coord = (p) => (p ? p.map((x) => x.toFixed(6)).join(", ") : "—");
function node(tag, text, cls) {
  let el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function addRow(id, cells, action = null, mark = false, header = false) {
  const row = node("tr", null, mark ? "mark" : "");
  for (let [i, x] of cells.entries()) {
    let td = node(header ? "th" : "td");
    if (i === 0 && action) {
      let btn = node("button", x);
      td.append(btn);
    } else if (x instanceof Node) td.append(x);
    else td.textContent = x;
    row.append(td);
  }
  if (action) row.onclick = action;
  $(id).append(row);
  return row;
}
function table(id, cols) {
  $(id).replaceChildren();
  addRow(id, cols.map(word), null, false, true);
}
function notice(msg = "", warn = false) {
  $("notice").className = warn ? "warn" : "fine";
  $("notice").textContent = msg;
}
function setError(e) {
  notice(
    (Object.hasOwn(names, e.message) ? word(e.message) : word("err")) +
      (e.arg
        ? " · " +
          (e.message === "required" || e.message === "param"
            ? word(e.arg)
            : e.arg)
        : ""),
    true,
  );
  $("options").hidden = false;
}
function invalidate() {
  if (worker) worker.terminate();
  worker = null;
  $("run").disabled = false;
  $("saveSession").disabled = true;
  res = null;
  $("results").hidden = true;
  notice(L("Run to apply settings.|برای اعمال تنظیمات اجرا کنید."));
}
function mapped() {
  return phone
    ? [
        "snapshot",
        "cell",
        "signal",
        "lat",
        "lon",
        ...(o.split === "file"
          ? ["split"]
          : o.split === "time"
            ? ["time"]
            : []),
      ]
    : ["site", "cell", "signal", "lat", "lon", "trueLat", "trueLon"];
}
function parameters() {
  return phone
    ? [
        "k",
        "sigma",
        "trees",
        "depth",
        "leaf",
        "seed",
        ...(o.split === "space" ? ["tile"] : []),
        ...(o.split === "file" ? [] : ["percent"]),
      ]
    : [
        "top",
        "radius",
        "nmin",
        "nmax",
        ...(nativeSolver ? ["p0", "beta"] : []),
      ];
}
function settings() {
  $("fields").replaceChildren();
  $("params").replaceChildren();
  if (phone) {
    let l = node("label", word("mode")),
      s = node("select");
    s.id = "splitMode";
    for (let x of ["file", "random", "time", "space"])
      s.add(new Option(splitName(x), x));
    s.value = o.split;
    s.onchange = () => {
      o.split = s.value;
      invalidate();
      settings();
    };
    l.append(s);
    $("fields").append(l);
  }
  for (let k of mapped()) {
    let l = node("label", word(k)),
      s = node("select");
    s.id = "col_" + k;
    s.add(new Option("—", -1));
    head.forEach((v, i) => s.add(new Option(v, i)));
    s.value = map[k] ?? -1;
    s.onchange = () => {
      map[k] = +s.value;
      invalidate();
    };
    l.append(s);
    $("fields").append(l);
  }
  for (let k of parameters()) {
    let [v, min, max, step = 1] = params[k],
      l = node("label", word(k)),
      n = node("input");
    Object.assign(n, {
      type: "number",
      value: o[k],
      min,
      max,
      step,
      id: "param_" + k,
    });
    n.oninput = () => {
      o[k] = n.value === "" ? null : +n.value;
      invalidate();
    };
    l.append(n);
    $("params").append(l);
  }
  $("guide").textContent = phone
    ? L(
        "One observation per row. Use stable cell IDs. Training needs GPS. Test GPS is optional only for CSV labels. Use train and test in the split column.|هر ردیف یک سیگنال با شناسه سلول پایدار است. مختصات آموزش الزامی است. فقط هنگام استفاده از برچسب‌های train و test می‌توان مختصات آزمون را خالی گذاشت.",
      )
    : L(
        "Group readings by physical site. Latitude and longitude belong to receivers. Optional site coordinates score fixes and train ridge on other sites. Use one ID per physical site.|اندازه‌گیری‌ها را با شناسه سایت گروه‌بندی کنید. عرض و طول مربوط به گیرنده است. مختصات اختیاری سایت برای ارزیابی و آموزش ریج سایت‌های دیگر است.",
      );
  $("splitHelp").textContent = phone
    ? L(
        "One holdout per run. Groups stay intact. Time uses ISO dates or numeric timestamps. Spatial holds out whole grid tiles, without a buffer. Actual test share may differ.|هر اجرا یک بخش آزمون دارد. گروه‌ها شکسته نمی‌شوند. زمان را عددی یا ISO وارد کنید. روش مکانی خانه‌های کامل را بدون حریم جدا می‌کند. سهم واقعی آزمون ممکن است متفاوت باشد.",
      )
    : L(
        "Search radius uses 50 m steps. Exponent bounds control the fitted path-loss slope. Ridge and peer radii also use labels from other sites.|گام شعاع جستجو ۵۰ متر است. کران‌ها ضریب افت مسیر را محدود می‌کنند. ریج و شعاع عدم قطعیت از مختصات واقعی سایت‌های دیگر هم استفاده می‌کنند.",
      );
}
function setup() {
  $("nativeStatus").textContent = phone
    ? ""
    : nativeSolver
      ? L(
          "IPOPT active · P₀ and β are assumptions|حل‌گر IPOPT فعال است · توان و ضریب ثابت فرضی‌اند",
        )
      : L(
          "For IPOPT open BasinLoc.exe or run python -m basinloc|برای استفاده از IPOPT فایل BasinLoc.exe را اجرا کنید یا سرویس پایتون را راه‌اندازی کنید",
        );
  document.documentElement.lang = fa ? "fa" : "en";
  document.documentElement.dir = fa ? "rtl" : "ltr";
  document
    .querySelectorAll("[data-l]")
    .forEach((e) => (e.textContent = L(e.dataset.l)));
  $("lang").textContent = fa ? "English" : "فارسی";
  $("intro").textContent = phone
    ? L(
        "Locate devices from reference fingerprints.|تخمین موقعیت دستگاه از اثر انگشت رادیویی مرجع",
      )
    : L(
        "Locate transmitters from geotagged signals.|تخمین محل فرستنده از سیگنال‌های دارای مختصات",
      );
  $("phone").classList.toggle("on", phone);
  $("site").classList.toggle("on", !phone);
  $("filename").textContent = sample ? word("example") : filename;
  $("splitExport").hidden = !phone;
  $("search").placeholder = L("Find target ID|جستجوی شناسه");
  for (let [k, t] of [
    ["plus", "Zoom in|بزرگ‌نمایی"],
    ["minus", "Zoom out|کوچک‌نمایی"],
    ["reset", "Fit all|نمای کامل"],
  ])
    $(k).title = L(t);
  setupUI();
  settings();
  historyTable();
}
function loadSource(text, name, isSample, saved = null) {
  const fields = csv(text, true);
  validate(fields.length < 501, "badHeader");
  invalidate();
  source = text;
  filename = name;
  sample = isSample;
  head = fields;
  const clean = (v) => v.toLowerCase().replace(/[\s_-]/g, "");
  map = {};
  for (let [key, names] of Object.entries(aliases)) {
    map[key] = -1;
    for (let n of names) {
      let i = head.findIndex((x) => clean(x) === clean(n));
      if (i >= 0) {
        map[key] = i;
        break;
      }
    }
  }
  o = {
    ...defaults(),
    split: map.split >= 0 ? "file" : map.time >= 0 ? "time" : "random",
  };
  if (saved) {
    map = saved.map;
    o = { ...defaults(), ...saved.o };
  }
  $("options").hidden = sample;
  setup();
  method = 0;
  heat = false;
  if (!saved && !sample && phone && map.split < 0) {
    notice(
      L(
        "No split column. Check the automatic holdout before running.|ستون تقسیم‌بندی پیدا نشد. پیش از اجرا روش جداسازی را بررسی کنید.",
      ),
      true,
    );
    return;
  }
  if (
    sample ||
    saved ||
    mapped().every((k) => k.startsWith("true") || map[k] >= 0)
  )
    calculate(saved);
}
function calculate(saved = null) {
  invalidate();
  try {
    for (let key of parameters())
      validate(
        $("param_" + key).checkValidity() && Number.isFinite(o[key]),
        "param",
        key,
      );
    if (!phone) validate(o.nmin < o.nmax, "param", "nmax");
    const used = Object.fromEntries(mapped().map((k) => [k, map[k]]));
    const url = URL.createObjectURL(
      new Blob(
        [
          $("engine").textContent,
          "\nonmessage=async e=>{try{postMessage(await solveRun(e.data))}catch(e){postMessage({error:e.message,arg:e.arg})}}",
        ],
        { type: "text/javascript" },
      ),
    );
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    $("run").disabled = true;
    notice(L("Calculating…|در حال محاسبه…"));
    worker.onerror = () => {
      invalidate();
      setError(Error("err"));
    };
    worker.onmessage = ({ data }) => {
      if (data.progress) {
        notice(
          L("Solving sites|در حال محاسبه سایت‌ها") +
            " · " +
            data.progress +
            " / " +
            data.total,
        );
        return;
      }
      worker.terminate();
      worker = null;
      $("run").disabled = false;
      if (data.error) return setError({ message: data.error, arg: data.arg });
      if (data.invalid) {
        $("options").hidden = false;
        notice(
          data.invalid +
            L(" invalid rows. First issues: | ردیف نامعتبر. نمونه خطاها: ") +
            data.issues.map(([i, k]) => i + " · " + word(k)).join(" / "),
          true,
        );
        return;
      }
      $("methodSearch").value = "";
      res = data;
      method = saved?.method < data.methods.length ? saved.method : 0;
      page = 0;
      focusIndex = -1;
      descending = false;
      $("search").value = "";
      heat = !!saved?.heat;
      $("saveSession").disabled = false;
      $("results").hidden = false;
      notice();
      if (!saved) {
        historyRows.unshift({
          time: new Date().toISOString(),
          phone,
          filename,
          sample,
          o: { ...o },
          stats: stats(),
        });
        historyRows.length = Math.min(30, historyRows.length);
      }
      render(true);
      historyTable();
    };
    worker.postMessage({
      text: source,
      phone,
      o,
      map: used,
      endpoint: nativeSolver ? location.origin + "/solve" : null,
    });
  } catch (e) {
    setError(e);
  }
}
function quantile(v, p) {
  const x = (v.length - 1) * p,
    l = Math.floor(x);
  return v.length ? v[l] + (x - l) * (v[Math.ceil(x)] - v[l]) : null;
}
function stats() {
  return res.methods.map((key, i) => {
    let a = res.result.map((t) => t.fixes[i]),
      e = a
        .map((f) => f.error)
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
    return {
      key,
      n: a.length,
      fixes: a.filter((f) => f.p).length,
      count: e.length,
      median: quantile(e, 0.5),
      p90: quantile(e, 0.9),
      mean: e.length ? avg(e) : null,
    };
  });
}
function historyTable() {
  table("history", [
    "date",
    "data",
    "mode",
    "settings",
    "method",
    "fixes",
    "median",
    "P90",
  ]);
  for (let r of historyRows) {
    const setting = r.phone
      ? "k " +
        r.o.k +
        " · " +
        word("trees") +
        " " +
        r.o.trees +
        " · " +
        word("seed") +
        " " +
        r.o.seed
      : word("radius") + " " + r.o.radius + " · n " + r.o.nmin + "–" + r.o.nmax;
    for (const a of r.stats)
      addRow("history", [
        new Date(r.time).toLocaleString(fa ? "fa-IR" : "en-GB"),
        r.sample ? word("example") : r.filename,
        r.phone ? splitName(r.o.split) : word("sites"),
        setting,
        mName(a.key),
        a.fixes + "/" + a.n,
        fmt(a.median),
        fmt(a.p90),
      ]);
  }
}
function describe() {
  const desc =
    (phone ? splitName(o.split) : word("sites")) +
    " · " +
    parameters()
      .map((k) => word(k) + " " + o[k])
      .join(" · ");
  return desc;
}
function selector(k) {
  return k === "selected" || k === "guarded";
}
function pick(t, k) {
  return k === "selected" ? t.geometry.choice : t.geometry.joint;
}
function render(reset = false) {
  const list = stats(),
    a = list[method];
  $("selected").textContent = mName(a.key);
  $("metrics").replaceChildren();
  for (let [key, x] of [
    ["avail", ((100 * a.fixes) / a.n).toFixed(1) + "%"],
    ["median", fmt(a.median)],
    ["P90", fmt(a.p90)],
    ["scored", a.count + " / " + a.n],
  ]) {
    const el = node("article");
    el.append(node("small", word(key)), node("b", x));
    $("metrics").append(el);
  }
  table("methods", ["method", "fixes", "mean", "median", "P90"]);
  const max = Math.max(1, ...list.map((v) => v.median || 0));
  list.forEach((v, i) => {
    let td = node("span", fmt(v.median)),
      bar = node("i", null, "meter");
    bar.style.width = (100 * (v.median || 0)) / max + "%";
    td.append(bar);
    const row = addRow(
      "methods",
      [mName(v.key), v.fixes, fmt(v.mean), td, fmt(v.p90)],
      () => {
        method = i;
        render();
        $("methods")
          .querySelector(".mark button")
          ?.focus({ preventScroll: true });
      },
      method === i,
    );
    row.dataset.index = i;
    row
      .querySelector("button")
      .setAttribute("aria-pressed", String(method === i));
  });
  decorateMetrics();
  orderMethods(list);
  compareTargets();
  $("quality").replaceChildren();
  for (let [k, x] of Object.entries(res.qa))
    $("quality").append(
      node(
        "span",
        word(k) + " " + x,
        "chip" +
          (x &&
          [
            "missing",
            "duplicate",
            "unknown",
            "unsupported",
            "revisited",
            "sparse",
          ].includes(k)
            ? " alert"
            : ""),
      ),
    );
  $("report").replaceChildren(
    node("h2", word("settings")),
    node("p", describe()),
    node(
      "p",
      mName(a.key) +
        " · " +
        a.fixes +
        " / " +
        a.n +
        " " +
        word("fixes") +
        " · " +
        (a.count ? word("mean") + " " + fmt(a.mean) : word("noTruth")),
    ),
  );
  $("report").append(
    node(
      "p",
      L(
        "Unscored or unavailable targets are excluded from error statistics. These results describe this input and split only.|هدف‌های بدون برچسب یا تخمین در خطا لحاظ نمی‌شوند. نتیجه فقط مربوط به همین داده و تقسیم‌بندی است.",
      ),
      "hint",
    ),
  );
  if (selector(a.key)) {
    const rows = res.result.filter(
      (t) => t.geometry[a.key] != null && t.fixes[method].error != null,
    );
    const covered = rows.filter(
      (t) => t.fixes[method].error <= t.geometry[a.key],
    ).length;
    const switched = res.result.filter(
      (t) => pick(t, a.key) === "strong",
    ).length;
    $("report").append(
      node(
        "p",
        L("Strongest used|استفاده از قوی‌ترین") +
          " " +
          switched +
          "/" +
          a.n +
          " · " +
          L("Errors over 500 m|خطاهای بالای ۵۰۰ متر") +
          " " +
          res.result.filter((t) => t.fixes[method].error > 500).length +
          "/" +
          a.count,
      ),
      node(
        "p",
        word("radius90") +
          " · " +
          L("Observed inside|در محدوده") +
          " " +
          (rows.length ? covered + "/" + rows.length : "—") +
          " · " +
          L(
            "Requires 9 other labeled sites with Huber fixes. Diagnostic only. Coverage can change across routes.|نیاز به ۹ سایت دیگر با مختصات واقعی و تخمین هوبر دارد. صرفاً برای بررسی است و پوشش در مسیر دیگر تغییر می‌کند.",
          ),
        "hint",
      ),
    );
  }
  if (["iso", "sector", "spatial", "hybrid", "hybridBack"].includes(a.key)) {
    const detail = {
      iso: "Local search around the joint estimate. Equal residual weights.|جست‌وجوی محلی پیرامون تخمین مشترک با وزن برابر.",
      sector:
        "Inferred bearings in 15° steps. At least four readings in one cell. Antenna directions are unverified.|جهت تخمینی با گام ۱۵ درجه و حداقل چهار مشاهده از یک سلول. جهت واقعی معلوم نیست.",
      spatial:
        "Same-cell 100 m blocks. Assumed correlation 0.5.|بلوک‌های ۱۰۰ متری هر سلول با همبستگی فرضی ۰٫۵.",
      hybrid:
        "Needs all physics fits and five other labeled sites. Each site is excluded from its own fit.|نیازمند همه مدل‌های فیزیکی و پنج سایت دیگر با برچسب است. هر سایت از آموزش خودش حذف می‌شود.",
      hybridBack:
        "Uses Geometry AND disagreement when ridge is unavailable. Check each site before relying on it.|اگر ریج در دسترس نباشد از روش مشترک مرحله قبل استفاده می‌شود.",
    };
    $("report").append(node("p", L(detail[a.key]), "hint"));
  }
  const errors = res.result
    .map((t) => t.fixes[method].error)
    .filter(Number.isFinite);
  if (errors.length) {
    let report = node("div", null, "scroll sub"),
      tab = node("table");
    tab.id = "thresholds";
    report.append(tab);
    $("report").append(report);
    table("thresholds", [
      L("Distance limit|حد فاصله"),
      L("Within limit|در محدوده"),
      L("Share of scored|نسبت به ارزیابی‌شده‌ها"),
      L("Share of all targets|نسبت به همه هدف‌ها"),
    ]);
    for (let d of [50, 100, 250, 500, 1000]) {
      const n = errors.filter((x) => x <= d).length;
      addRow("thresholds", [
        fmt(d),
        n,
        ((100 * n) / errors.length).toFixed(1) + "%",
        ((100 * n) / a.n).toFixed(1) + "%",
      ]);
    }
    $("report").append(
      node(
        "p",
        L(
          "Share of all targets counts only verified successes. Targets without truth or estimates remain in its denominator.|نسبت به همه هدف‌ها فقط موفقیت تأییدشده را می‌شمارد. موارد فاقد موقعیت واقعی یا تخمین نیز در مخرج باقی می‌مانند.",
        ),
        "quiet",
      ),
    );
  }
  $("printMeta").textContent =
    "BasinLoc 6.0.1 · " +
    $("filename").textContent +
    " · " +
    new Date().toLocaleDateString(fa ? "fa-IR" : "en-GB") +
    " · " +
    word(phone ? "phone" : "sites");
  $("heat").textContent = heat
    ? L("Show fixes|نمایش تخمین‌ها")
    : L("Error heatmap|نقشه حرارتی خطا");
  explore();
  drawAll(reset);
}
function inspect(i, move = false) {
  focusIndex = i;
  peek(i);
  const t = res.result[i],
    box = $("inspect");
  box.replaceChildren();
  box.hidden = !t;
  if (t) {
    const f = t.fixes[method];
    box.append(
      node(
        "b",
        t.id +
          " · " +
          mName(res.methods[method]) +
          " · " +
          (f.p ? (t.truth ? fmt(f.error) : word("only")) : word("notFound")),
      ),
      node(
        "p",
        word("prediction") +
          " " +
          coord(f.coord) +
          " · " +
          word("truth") +
          " " +
          coord(t.actual),
      ),
    );
    if (res.methods[method] === "fallback" && !t.fixes[6].p)
      box.append(
        node(
          "p",
          L(
            "Strongest reading used. Huber had no fix. This estimate may be far from the site.|به دلیل نبود تخمین هوبر از قوی‌ترین مشاهده استفاده شد. خطا ممکن است زیاد باشد.",
          ),
          "warn",
        ),
      );
    const k = res.methods[method];
    if (k === "hybrid" || k === "hybridBack") {
      const used = t.fixes[14].p
        ? "hybrid"
        : k === "hybridBack"
          ? "guarded"
          : "notFound";
      box.append(
        node(
          "p",
          L("Other eligible training sites|سایت‌های دیگر واجد شرایط آموزش") +
            " " +
            t.peers +
            " · " +
            mName(used),
        ),
      );
    }
    if (selector(k)) {
      const g = t.geometry;
      box.append(
        node(
          "p",
          L("Used|روش انتخابی") +
            " " +
            mName(pick(t, k)) +
            " · " +
            (g.gap == null
              ? L(
                  "Huber unavailable. High uncertainty.|هوبر در دسترس نیست. عدم قطعیت زیاد است.",
                )
              : L("Largest bearing gap|بزرگ‌ترین شکاف زاویه‌ای") +
                " " +
                g.gap.toFixed(1) +
                "° · " +
                L("Disagreement|اختلاف") +
                " " +
                fmt(g.spread) +
                " · " +
                word("radius90") +
                " " +
                fmt(g[k])),
        ),
        node(
          "p",
          k === "selected"
            ? L(
                "Switch at gap ≥180° or disagreement >300 m.|تغییر روش با شکاف ۱۸۰ درجه یا بیشتر یا اختلاف بیش از ۳۰۰ متر.",
              )
            : L(
                "Switch at gap ≥45° and disagreement >200 m. Exploratory rule.|تغییر روش با شکاف حداقل ۴۵ درجه و اختلاف بیش از ۲۰۰ متر. روش آزمایشی است.",
              ),
          "hint",
        ),
      );
    }
    if (t.neighbors.length)
      box.append(
        node(
          "p",
          L(
            "Nearest references (signal distance) |نزدیک‌ترین مراجع (فاصله سیگنال) ",
          ) +
            t.neighbors
              .map(([id, d]) => id + " (" + d.toFixed(1) + ")")
              .join(" · "),
        ),
      );
    let area = node("div", null, "scroll"),
      tab = node("table");
    tab.id = "detailsTable";
    area.append(tab);
    box.append(area);
    table(
      "detailsTable",
      phone ? ["cell", "signal"] : ["cell", "signal", "lat", "lon"],
    );
    for (let r of t.readings) addRow("detailsTable", r);
    if (move) {
      const p = f.p || t.truth;
      if (p) {
        view.x = p[0];
        view.y = p[1];
      }
      paint();
    }
  }
}
function explore() {
  let list = res.result
    .map((t, i) => ({ t, i, f: t.fixes[method] }))
    .filter(({ t }) =>
      t.id.toLowerCase().includes($("search").value.trim().toLowerCase()),
    );
  if (descending) list.sort((a, b) => (b.f.error ?? -1) - (a.f.error ?? -1));
  $("sort").textContent = descending
    ? L("Input order|ترتیب فایل")
    : L("Largest error|بیشترین خطا");
  page = Math.max(0, Math.min(page, Math.ceil(list.length / 50) - 1));
  const items = list.slice(page * 50, page * 50 + 50);
  if (!items.some((r) => r.i === focusIndex)) focusIndex = items[0]?.i ?? -1;
  inspect(focusIndex);
  const key = res.methods[method],
    extra = selector(key);
  table("records", [
    "id",
    "prediction",
    "truth",
    "error",
    L("Status|وضعیت"),
    ...(extra ? ["method", "radius90"] : []),
  ]);
  for (let { t, i, f } of items)
    addRow(
      "records",
      [
        t.id,
        coord(f.coord),
        coord(t.actual),
        fmt(f.error),
        word(f.p ? (t.truth ? "scored" : "only") : "notFound"),
        ...(extra ? [mName(pick(t, key)), fmt(t.geometry[key])] : []),
      ],
      () => {
        focusIndex = i;
        explore();
        inspect(i, true);
      },
      i === focusIndex,
    );
  $("count").textContent =
    (list.length ? page * 50 + 1 : 0) +
    "–" +
    (page * 50 + items.length) +
    " / " +
    list.length;
  $("prev").disabled = !page;
  $("next").disabled = page * 50 + 50 >= list.length;
}
function download(name, data, type = "text/csv") {
  let a = node("a");
  a.href = URL.createObjectURL(
    new Blob([type === "text/csv" ? "\uFEFF" : "", data], { type }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function exportRows(name, rows) {
  const safe = (v) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  download(name, rows.map((row) => row.map(safe).join(",")).join("\r\n"));
}
function demo(p) {
  phone = p;
  roadsData = null;
  loadSource(examples[+!p], p ? "phone.csv" : "sites.csv", true);
}
function boot() {
  initUI();
  $("peerMethod").onchange = pairedSummary;
  $("phone").onclick = () => demo(true);
  $("site").onclick = () => demo(false);
  $("example").onclick = () => demo(phone);
  $("template").onclick = () =>
    download(phone ? "phone.csv" : "sites.csv", examples[+!phone]);
  $("settings").onclick = () => ($("options").hidden = !$("options").hidden);
  $("run").onclick = () => calculate();
  $("lang").onclick = () => {
    fa = !fa;
    setup();
    if (res) render();
    else if (!worker)
      notice(L("Check settings and run.|تنظیمات را بررسی و اجرا کنید."));
  };
  $("search").oninput = () => {
    page = 0;
    explore();
    paint();
  };
  $("sort").onclick = () => {
    descending = !descending;
    page = 0;
    explore();
    paint();
  };
  $("prev").onclick = () => {
    page--;
    explore();
    paint();
  };
  $("next").onclick = () => {
    page++;
    explore();
    paint();
  };
  $("pdf").onclick = () => window.print();
  $("heat").onclick = () => {
    heat = !heat;
    render();
  };
  $("clear").onclick = () => {
    historyRows = [];
    historyTable();
  };
  $("historyCSV").onclick = () =>
    exportRows("BasinLoc-history.csv", [
      [
        "run",
        "file",
        "mode",
        "parameters",
        "method",
        "targets",
        "returned",
        "scored",
        "mean_m",
        "median_m",
        "p90_m",
      ],
      ...historyRows.flatMap((r) =>
        r.stats.map((a) => [
          r.time,
          r.filename,
          r.phone ? "phone" : "site",
          JSON.stringify(r.o),
          a.key,
          a.n,
          a.fixes,
          a.count,
          a.mean,
          a.median,
          a.p90,
        ]),
      ),
    ]);
  $("download").onclick = () => {
    let rows = [
      [
        "id",
        "method",
        "estimated_latitude",
        "estimated_longitude",
        "true_latitude",
        "true_longitude",
        "error_m",
        "returned",
      ],
    ];
    for (let t of res.result)
      t.fixes.forEach((f, i) =>
        rows.push([
          t.id,
          res.methods[i],
          ...(f.coord || ["", ""]),
          ...(t.actual || ["", ""]),
          f.error,
          +!!f.p,
        ]),
      );
    if (res.methods.includes("guarded")) {
      rows[0].push(
        "chosen",
        "gap_deg",
        "disagreement_m",
        "peer_radius90_m",
        "training_peers",
      );
      res.result.forEach((t, j) =>
        res.methods.forEach((k, i) => {
          rows[1 + j * res.methods.length + i].push(
            ...(selector(k)
              ? [
                  pick(t, k),
                  t.geometry.gap,
                  t.geometry.spread,
                  t.geometry[k],
                  "",
                ]
              : ["hybrid", "hybridBack"].includes(k)
                ? [
                    t.fixes[14].p
                      ? "hybrid"
                      : k === "hybridBack"
                        ? "guarded"
                        : "",
                    "",
                    "",
                    "",
                    t.peers,
                  ]
                : ["", "", "", "", ""]),
          );
        }),
      );
    }
    exportRows("BasinLoc-results.csv", rows);
  };
  $("splitExport").onclick = () =>
    exportRows("BasinLoc-split.csv", [["snapshot_id", "split"], ...res.groups]);
  $("qc").onclick = () =>
    exportRows("BasinLoc-quality.csv", [
      ["metric", "value"],
      ...Object.entries(res.qa),
      ...parameters().map((k) => [k, o[k]]),
      ["split", phone ? o.split : "sites"],
      ...mapped().map((k) => ["column_" + k, head[map[k]]]),
    ]);
  $("saveSession").onclick = () =>
    download(
      "BasinLoc-session.json",
      JSON.stringify({
        version: 6,
        phone,
        source,
        filename,
        sample,
        map,
        o,
        fa,
        method,
        heat,
        historyRows,
        roadsData,
      }),
      "application/json",
    );
  for (let [button, id] of [
    ["upload", "file"],
    ["openSession", "session"],
    ["addRoads", "roads"],
  ]) {
    $(button).onclick = () => {
      $(id).value = "";
      $(id).click();
    };
    $(id).onchange = async () => {
      const f = $(id).files[0];
      if (!f) return;
      try {
        validate(f.size <= (id === "session" ? 64 : 15) * 1024 ** 2, "large");
        const text = await f.text();
        if (id === "file") {
          loadSource(text, f.name, false);
          return;
        }
        const x = JSON.parse(text);
        if (id === "roads") {
          roadsData = streetLines(x);
          prepareRoads();
          paint();
          return;
        }
        validate(
          [2, 3, 4, 5, 6].includes(x.version) &&
            typeof x.phone === "boolean" &&
            typeof x.source === "string" &&
            typeof x.filename === "string" &&
            x.o &&
            x.map &&
            ["file", "random", "space", "time"].includes(x.o.split) &&
            Array.isArray(x.historyRows) &&
            x.historyRows.length <= 30 &&
            x.historyRows.every(
              (r) =>
                r &&
                r.o &&
                Array.isArray(r.stats) &&
                r.stats.length &&
                r.stats.every(
                  (a) =>
                    a &&
                    [
                      "weighted",
                      "nearest",
                      "uniform",
                      "gaussian",
                      "forest",
                      "loss",
                      "centroid",
                      "top",
                      "strong",
                      "ipopt",
                      "profile",
                      "robust",
                      "fallback",
                      "selected",
                      "midpoint",
                      "guarded",
                      "iso",
                      "sector",
                      "spatial",
                      "hybrid",
                      "hybridBack",
                    ].includes(a.key) &&
                    [a.median, a.p90].every(
                      (v) => v === null || Number.isFinite(v),
                    ),
                ),
            ) &&
            Object.keys(params).every(
              (k) =>
                Number.isFinite(x.o[k]) ||
                (x.version === 2 && ["p0", "beta"].includes(k)),
            ) &&
            Object.values(x.map).every(Number.isInteger) &&
            Number.isInteger(x.method) &&
            x.method >= 0 &&
            x.method < (x.phone ? 5 : 16),
          "format",
        );
        if (!nativeSolver && !x.phone && x.method >= 4)
          throw Error("nativeError");
        csv(x.source, true);
        if (x.roadsData) validate(validLines(x.roadsData), "mapFile");
        historyRows = x.historyRows;
        phone = x.phone;
        fa = !!x.fa;
        roadsData = x.roadsData;
        loadSource(x.source, x.filename, !!x.sample, x);
      } catch (e) {
        if (id === "file") {
          invalidate();
          $("filename").textContent = f.name;
          source = "";
        }
        setError(Object.hasOwn(names, e.message) ? e : Error("format"));
      }
    };
  }
  $("originalRoads").onclick = () => {
    roadsData = null;
    prepareRoads();
    paint();
  };
  mapEvents();
  demo(true);
}
