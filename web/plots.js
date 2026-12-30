let view = { x: 0, y: 0, z: 1 },
  drag = null,
  features = [],
  locations = [],
  mapSize = null,
  baseScale = 1;
function streetLines(data) {
  let lines = [];
  function add(coords, name, type) {
    if (coords?.length > 1)
      lines.push([
        String(name || ""),
        String(type || ""),
        coords.map((p) => [p[0], p[1]]),
      ]);
  }
  if (Array.isArray(data.elements)) {
    for (let o of data.elements)
      if (o.geometry && o.tags?.highway)
        add(
          o.geometry.map((p) => [p.lon, p.lat]),
          o.tags.name,
          o.tags.highway,
        );
  } else {
    for (let f of data.features || [data]) {
      let g = f.geometry || f,
        p = f.properties || {};
      if (g.type === "LineString") add(g.coordinates, p.name, p.highway);
      if (g.type === "MultiLineString")
        for (let a of g.coordinates) add(a, p.name, p.highway);
    }
  }
  validate(validLines(lines), "mapFile");
  return lines;
}
function validLines(lines) {
  return (
    Array.isArray(lines) &&
    lines.length > 0 &&
    lines.every(
      (l) =>
        Array.isArray(l) &&
        typeof l[0] === "string" &&
        typeof l[1] === "string" &&
        Array.isArray(l[2]) &&
        l[2].length >= 2 &&
        l[2].every(
          (p) =>
            Array.isArray(p) &&
            p.length >= 2 &&
            Number.isFinite(p[0]) &&
            Number.isFinite(p[1]) &&
            Math.abs(p[0]) <= 180 &&
            Math.abs(p[1]) < 90,
        ),
    )
  );
}
function canvas(id) {
  let el = $(id),
    w = el.clientWidth,
    h = el.clientHeight,
    d = Math.max(1, window.devicePixelRatio || 1);
  el.width = w * d;
  el.height = h * d;
  const ctx = el.getContext("2d");
  ctx.scale(d, d);
  ctx.font = "11px Segoe UI, Tahoma";
  return [ctx, w, h];
}
function resizeView() {
  let l = Infinity,
    r = -Infinity,
    t = -Infinity,
    b = Infinity;
  function include(p) {
    if (!p) return;
    l = Math.min(l, p[0]);
    r = Math.max(r, p[0]);
    b = Math.min(b, p[1]);
    t = Math.max(t, p[1]);
  }
  res.reference.forEach(include);
  for (let row of res.result) {
    include(row.truth);
    include(row.fixes[method].p);
  }
  view = { x: (l + r) / 2, y: (t + b) / 2, z: 1 };
  mapSize = [Math.max(50, r - l), Math.max(50, t - b)];
}
function local(p) {
  let [lat, lon] = res.origin,
    c = (6371000 * Math.PI) / 180;
  return [(p[0] - lon) * c * Math.cos((lat * Math.PI) / 180), (p[1] - lat) * c];
}
function prepareRoads() {
  features = (roadsData || bundled).map(([name, type, points]) => {
    let data = points.map(local),
      a = Infinity,
      b = -Infinity,
      c = Infinity,
      d = -Infinity;
    for (let [x, y] of data) {
      a = Math.min(a, x);
      b = Math.max(b, x);
      c = Math.min(c, y);
      d = Math.max(d, y);
    }
    return { name, type, data, a, b, c, d };
  });
}
function paint() {
  if (!res || !mapSize) return;
  let [g, w, h] = canvas("map");
  const s = (baseScale =
    Math.min((w - 76) / mapSize[0], (h - 67) / mapSize[1]) * view.z);
  const X = (x) => w / 2 + (x - view.x) * s,
    Y = (y) => h / 2 - (y - view.y) * s;
  function line(x, y, u, v, color, lineWidth = 1) {
    g.beginPath();
    g.strokeStyle = color;
    g.lineWidth = lineWidth;
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.stroke();
  }
  function dot(x, y, r, color, stroke = false) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = g.strokeStyle = color;
    g.lineWidth = 1.8;
    stroke ? g.stroke() : g.fill();
  }
  g.fillStyle = "#edf1f4";
  g.fillRect(0, 0, w, h);
  for (let x = X(0) % 80; x < w; x += 80) line(x, 0, x, h, "#e3eae7");
  for (let y = Y(0) % 80; y < h; y += 80) line(0, y, w, y, "#e3eae7");
  let shown = features.filter(
    (f) => X(f.a) <= w && X(f.b) >= 0 && Y(f.d) <= h && Y(f.c) >= 0,
  );
  $("roadStatus").textContent =
    (roadsData
      ? L("Custom layer · |لایه سفارشی · ")
      : L("Tehran demo · |نمونه تهران · ")) +
    (shown.length
      ? L("Drag / scroll to zoom|جابجایی و بزرگ‌نمایی با ماوس")
      : L("No local streets in view|در این محدوده معابری بارگذاری نشده است"));
  g.lineJoin = g.lineCap = "round";
  let labels = [];
  for (let f of shown) {
    let main = /primary|secondary|trunk|motorway|tertiary/.test(f.type);
    g.beginPath();
    for (let [x, y] of f.data) g.lineTo(X(x), Y(y));
    let width = Math.min(15, Math.max(main ? 4 : 1.7, s * (main ? 14 : 6)));
    g.lineWidth = width + 1.2;
    g.strokeStyle = main ? "#dcd6c2" : "#d7e0df";
    g.stroke();
    g.lineWidth = width;
    g.strokeStyle = main ? "#fff0c5" : "#fff";
    g.stroke();
    if (
      f.name &&
      (main || s > 1.2) &&
      Math.hypot(f.a - f.b, f.c - f.d) * s > 68
    ) {
      const p = f.data[f.data.length >> 1],
        x = X(p[0]),
        y = Y(p[1]);
      if (
        x > 55 &&
        x < w - 65 &&
        y > 18 &&
        y < h - 35 &&
        !labels.some((l) => Math.abs(l.x - x) < 95 && Math.abs(l.y - y) < 36)
      )
        labels.push({ x, y, name: f.name });
    }
  }
  g.textAlign = "center";
  for (let l of labels) {
    g.fillStyle = "#637674";
    g.fillText(l.name, l.x, l.y, 100);
  }
  locations = [];
  if (!heat) {
    for (let p of res.reference) dot(X(p[0]), Y(p[1]), 2.2, "#55759489");
    for (let [i, t] of res.result.entries()) {
      let a = t.truth,
        p = t.fixes[method].p;
      if (a && p) line(X(a[0]), Y(a[1]), X(p[0]), Y(p[1]), "#cd643a9e", 1.3);
      if (a) {
        dot(X(a[0]), Y(a[1]), 4, "#c64d12", true);
        locations.push([X(a[0]), Y(a[1]), i]);
      }
      if (p) {
        dot(X(p[0]), Y(p[1]), 5, "white");
        dot(X(p[0]), Y(p[1]), 3.7, "#2355d9");
        locations.push([X(p[0]), Y(p[1]), i]);
      }
    }
    $("legend").replaceChildren();
    for (let [v, c] of [
      [word("reference"), "#61778d"],
      [word("truth"), "#c64d12"],
      [word("prediction"), "#2355d9"],
    ]) {
      const tag = node("b", "●");
      tag.style.color = c;
      $("legend").append(tag, node("span", v));
    }
  } else {
    let bins = new Map(),
      max = 0;
    for (let [i, t] of res.result.entries()) {
      let value = t.fixes[method].error;
      if (value == null) continue;
      let x = Math.floor(t.truth[0] / 100),
        y = Math.floor(t.truth[1] / 100),
        id = x + "," + y;
      if (!bins.has(id)) bins.set(id, { x, y, sum: 0, n: 0 });
      let a = bins.get(id);
      a.n++;
      a.sum += value;
      locations.push([X(t.truth[0]), Y(t.truth[1]), i]);
    }
    for (let t of bins.values()) max = Math.max(max, t.sum / t.n);
    for (let { x, y, sum, n } of bins.values()) {
      let ratio = max ? sum / n / max : 0;
      g.fillStyle = "hsla(" + Math.round(158 - ratio * 153) + ",78%,40%,.68)";
      let left = X(x * 100),
        top = Y((y + 1) * 100);
      g.fillRect(left, top, Math.max(1, 100 * s - 1), Math.max(1, 100 * s - 1));
      if (s > 0.48) {
        g.fillStyle = "#102b38";
        g.fillText(Math.round(sum / n) + " m", left + s * 50, top + s * 50);
      }
    }
    $("legend").textContent = bins.size
      ? L(
          "Mean error by true location · 100 m cells · Green 0 to red |میانگین خطا در خانه‌های ۱۰۰ متری موقعیت واقعی · از سبز صفر تا قرمز ",
        ) + fmt(max)
      : word("noTruth");
  }
  const row = res.result[focusIndex];
  if (row) {
    const point = heat ? row.truth : row.fixes[method].p || row.truth;
    if (point) {
      dot(X(point[0]), Y(point[1]), 8, "#122e42", true);
      dot(X(point[0]), Y(point[1]), 10, "white", true);
    }
  }
  let unit = 10 ** Math.floor(Math.log10(90 / s));
  if (5 * unit * s < 90) unit *= 5;
  else if (2 * unit * s < 90) unit *= 2;
  g.fillStyle = "#ffffffed";
  g.fillRect(7, h - 40, unit * s + 16, 34);
  g.fillStyle = "#132e44";
  g.textAlign = "left";
  g.fillText(unit + " m", 14, h - 22);
  line(14, h - 14, 14 + unit * s, h - 14, "#132e44", 2);
  g.fillText("↑ N", 13, 17);
}
function graph(id, v) {
  let [g, w, h] = canvas(id),
    cdf = id === "cdf",
    left = 42,
    base = h - 33,
    dx = w - left - 20,
    dy = base - 15;
  g.fillStyle = "#516979";
  g.textAlign = "center";
  if (!v.length) {
    g.fillText(word("noTruth"), w / 2, h / 2);
    return;
  }
  let bins = Array(12).fill(0),
    max = Math.max(1, v.at(-1));
  for (let x of v) bins[Math.min(11, Math.floor((x * 12) / max))]++;
  const ceiling = cdf ? 100 : Math.max(4, Math.ceil(Math.max(...bins) / 4) * 4);
  for (let j = 0; j <= 4; j++) {
    let y = base - (dy * j) / 4;
    g.fillStyle = "#ccd6e3";
    g.fillRect(left, y, dx, 0.55);
    g.textAlign = "right";
    g.fillText((ceiling * j) / 4 + (cdf ? "%" : ""), left - 6, y + 3);
    g.textAlign = "center";
    g.fillText(
      Math.round((max * j) / 4) + " m",
      left + (dx * j) / 4,
      base + 18,
    );
  }
  if (cdf) {
    g.beginPath();
    g.moveTo(left, base);
    v.forEach((x, i) => {
      let xx = left + (dx * x) / max;
      g.lineTo(xx, base - (dy * i) / v.length);
      g.lineTo(xx, base - (dy * (i + 1)) / v.length);
    });
    g.strokeStyle = "#2355d9";
    g.lineWidth = 2;
    g.stroke();
    g.lineTo(left + dx, base);
    g.closePath();
    g.fillStyle = "#315eff20";
    g.fill();
  } else {
    bins.forEach((n, i) => {
      let height = (dy * n) / ceiling;
      g.fillStyle = "#0b8a83";
      g.fillRect(left + (i * dx) / 12 + 1, base - height, dx / 12 - 2, height);
      if (n) g.fillText(n, left + ((i + 0.5) * dx) / 12, base - height - 3);
    });
  }
}
function drawAll(reset) {
  if (!res) return;
  if (reset) {
    resizeView();
    prepareRoads();
  } else if (view.z === 1) resizeView();
  paint();
  const v = res.result
    .map((t) => t.fixes[method].error)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  graph("cdf", v);
  graph("hist", v);
}
function mapEvents() {
  const c = $("map");
  function zoom(f) {
    view.z = Math.min(80, Math.max(0.2, view.z * f));
    paint();
  }
  $("plus").onclick = () => zoom(1.5);
  $("minus").onclick = () => zoom(1 / 1.5);
  $("reset").onclick = () => {
    resizeView();
    paint();
  };
  c.onwheel = (e) => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.25 : 0.8);
  };
  c.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, view.x, view.y];
    c.setPointerCapture(e.pointerId);
  };
  c.onpointermove = (e) => {
    if (!drag) return;
    view.x = drag[2] - (e.clientX - drag[0]) / baseScale;
    view.y = drag[3] + (e.clientY - drag[1]) / baseScale;
    paint();
  };
  c.onpointercancel = () => (drag = null);
  c.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 5) {
      let best = 14,
        k = -1;
      for (let [x, y, i] of locations) {
        let d = Math.hypot(e.offsetX - x, e.offsetY - y);
        if (d < best) {
          best = d;
          k = i;
        }
      }
      if (k >= 0) {
        $("search").value = "";
        descending = false;
        page = Math.floor(k / 50);
        focusIndex = k;
        explore();
        paint();
      }
    }
    drag = null;
  };
  window.addEventListener("resize", () => drawAll(false));
  window.addEventListener("beforeprint", () => drawAll(false));
  window.addEventListener("afterprint", () => drawAll(false));
}
