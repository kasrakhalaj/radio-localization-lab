"use strict";
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
function validate(condition, key, arg = "") {
  if (!condition) throw Object.assign(Error(key), { arg: String(arg) });
}
function csv(text, header = false) {
  text = text.replace(/^\uFEFF/, "").replace(/[\r\n]+$/, "");
  let field = "",
    row = [],
    a = [],
    quote = false;
  const first = text.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, "");
  const sep = [",", ";", "\t"].sort(
    (x, y) => first.split(y).length - first.split(x).length,
  )[0];
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (c === '"') {
      if (quote && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quote = !quote;
    } else if (!quote && (c === sep || c === "\n")) {
      row.push(field.trim());
      field = "";
      if (c === "\n") {
        if (row.some(Boolean)) a.push(row);
        row = [];
        if (header && a.length) break;
      }
    } else field += c;
  }
  validate(!quote && a.length >= (header ? 1 : 2), "badCSV");
  validate(
    a[0].every(Boolean) &&
      new Set(a[0].map((k) => k.toLowerCase())).size === a[0].length,
    "badHeader",
  );
  return header ? a[0] : a;
}
const num = (s) =>
  Number(
    String(s)
      .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776)
      .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632)
      .replace("٫", ".")
      .replace("−", "-"),
  );
function random(seed) {
  let x = seed >>> 0;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function assign(data, o) {
  if (o.split === "file") return;
  const rng = random(o.seed),
    buckets = new Map(),
    time = o.split === "time";
  let numeric = null;
  const lat = avg(data.map((t) => t.point[0])),
    lon = avg(data.map((t) => t.point[1]));
  for (let t of data) {
    let key = t.id;
    if (time) {
      const s = t.stamp;
      const isNum = /^-?\d+(\.\d+)?$/.test(s);
      validate(
        s && (isNum || /^\d{4}-\d{2}-\d{2}([ T].*)?$/.test(s)),
        "badTime",
        t.id,
      );
      if (numeric === null) numeric = isNum;
      let iso = s.replace(" ", "T");
      key = isNum
        ? Number(s)
        : Date.parse(
            iso.length === 10 || /(Z|[+-]\d\d:\d\d)$/i.test(iso)
              ? iso
              : iso + "Z",
          );
      if (!isNum)
        validate(
          Number.isFinite(key) &&
            new Date(s.slice(0, 10)).toISOString().slice(0, 10) ===
              s.slice(0, 10),
          "badTime",
          t.id,
        );
      validate(numeric === isNum && Number.isFinite(key), "badTime", t.id);
    } else if (o.split === "space") {
      key =
        Math.floor(
          ((t.point[1] - lon) * 111320 * Math.cos((lat * Math.PI) / 180)) /
            o.tile,
        ) +
        "," +
        Math.floor(((t.point[0] - lat) * 111320) / o.tile);
    }
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(t);
  }
  const keys = [...buckets.keys()];
  validate(keys.length >= 2, "fewGroups");
  if (time) keys.sort((a, b) => b - a);
  else
    for (let i = keys.length - 1; i > 0; --i) {
      let j = Math.floor(rng() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
  let n = 0;
  keys.forEach((key, i) => {
    let hold =
      i < keys.length - 1 && n < Math.ceil((data.length * o.percent) / 100);
    for (let t of buckets.get(key)) {
      t.train = !hold;
      if (hold) n++;
    }
  });
}
function prepare({ text, phone, o, map }) {
  const rows = csv(text),
    h = rows.shift(),
    issues = [],
    groups = new Map(),
    cells = new Set();
  const fields = phone
    ? ["snapshot", "cell", "signal", "lat", "lon"]
    : ["site", "cell", "signal", "lat", "lon"];
  if (phone && o.split === "file") fields.push("split");
  if (phone && o.split === "time") fields.push("time");
  for (let key of fields)
    validate(map[key] >= 0 && h[map[key]], "required", key);
  if (!phone) validate(map.trueLat >= 0 === map.trueLon >= 0, "pair");
  const selected = Object.values(map).filter((i) => i >= 0);
  validate(new Set(selected).size === selected.length, "duplicateMap");
  let invalid = 0,
    duplicate = 0;
  rows.forEach((row, i) => {
    try {
      const get = (key) => row[map[key]] || "";
      validate(row.length === h.length, "columns");
      function pair(x, y, required) {
        const a = get(x),
          b = get(y);
        if (!a && !b && !required) return null;
        validate(
          a && b && Math.abs(num(a)) < 90 && Math.abs(num(b)) <= 180,
          "coordinates",
        );
        return [num(a), num(b)];
      }
      const id = get(phone ? "snapshot" : "site"),
        cell = get("cell"),
        split = get("split").toLowerCase(),
        stamp = get("time");
      const p = num(get("signal")),
        manual = phone && o.split === "file";
      validate(id && cell, "emptyID");
      validate(!manual || ["train", "test"].includes(split), "badSplit");
      validate(p < 0 && p > -200, "power");
      const point = pair("lat", "lon", !manual || split === "train");
      const truth = phone ? point : pair("trueLat", "trueLon", false);
      const t = groups.get(id) || {
        id,
        train: manual && split === "train",
        signals: new Map(),
        a: [],
        point: null,
        stamp,
      };
      validate(!manual || t.train === (split === "train"), "leak");
      validate(
        !phone || o.split !== "time" || stamp === t.stamp,
        "differentTime",
      );
      validate(
        !truth || !t.point || truth.join() === t.point.join(),
        "conflict",
      );
      if (truth) t.point = truth;
      if (phone && t.signals.has(cell)) duplicate++;
      t.signals.set(cell, Math.max(t.signals.get(cell) ?? -Infinity, p));
      t.a.push({ point, cell, p });
      groups.set(id, t);
      cells.add(cell);
    } catch (e) {
      invalid++;
      if (issues.length < 12) issues.push([i + 2, e.message]);
    }
  });
  if (invalid) return { invalid, issues, rows: rows.length };
  const data = [...groups.values()];
  if (phone) assign(data, o);
  const train = data.filter((t) => t.train),
    test = data.filter((t) => !t.train);
  validate(test.length && (!phone || train.length), "needBoth");
  const source = phone ? train : data.flatMap((t) => t.a),
    lat = avg(source.map((t) => t.point[0])),
    lon = avg(source.map((t) => t.point[1]));
  const sy = (Math.PI * 6371000) / 180,
    sx = sy * Math.cos((lat * Math.PI) / 180);
  const xy = (p) => p && [(p[1] - lon) * sx, (p[0] - lat) * sy],
    geo = (p) => p && [lat + p[1] / sy, lon + p[0] / sx];
  validate(
    source.every((t) => Math.hypot(...xy(t.point)) <= 50000),
    "extent",
  );
  source.forEach((t) => (t.xy = xy(t.point)));
  const known = new Set(train.flatMap((t) => [...t.signals.keys()]));
  const coords = new Set(train.map((t) => t.point.join()));
  const qa = {
    rows: rows.length,
    cells: cells.size,
    reference: source.length,
    targets: test.length,
    missing: test.filter((t) => !t.point).length,
  };
  if (phone)
    Object.assign(qa, {
      duplicate,
      unknown: cells.size - known.size,
      unsupported: test.filter(
        (t) => ![...t.signals.keys()].some((c) => known.has(c)),
      ).length,
      revisited: test.filter((t) => t.point && coords.has(t.point.join()))
        .length,
    });
  else qa.sparse = test.filter((t) => !sufficient(t.a)).length;
  return {
    qa,
    train,
    test,
    known,
    source,
    geo,
    xy,
    origin: [lat, lon],
    groups: data.map((t) => [t.id, t.train ? "train" : "test"]),
  };
}
function center(a, weight = () => 1) {
  let x = 0,
    y = 0,
    s = 0;
  for (let row of a) {
    const w = weight(row);
    x += row.xy[0] * w;
    y += row.xy[1] * w;
    s += w;
  }
  return [x / s, y / s];
}
function sufficient(a) {
  const cell = new Map();
  for (let t of a) {
    if (!cell.has(t.cell)) cell.set(t.cell, new Set());
    cell.get(t.cell).add(t.p);
  }
  return (
    a.length - cell.size >= 3 &&
    new Set(a.map((t) => t.xy.join())).size >= 4 &&
    [...cell.values()].some((g) => g.size > 1)
  );
}
// Extremely randomized regression trees. One random cut per sampled signal,
// squared coordinate loss, deterministic seed. No test coordinates enter fitting.
function ensemble(train, keys, o) {
  const rand = random(o.seed),
    codes = [...keys];
  function grow(rows, depth) {
    const leaf = () => ({ p: center(rows) });
    if (depth >= o.depth || rows.length < 2 * o.leaf) return leaf();
    let best = null,
      gain = 0;
    let options = codes.slice();
    const tries = Math.min(
      options.length,
      Math.max(4, Math.ceil(Math.sqrt(options.length))),
    );
    for (let j = 0; j < tries; j++) {
      let ix = Math.floor(rand() * options.length),
        key = options[ix];
      options[ix] = options[options.length - 1];
      options.pop();
      let min = Infinity,
        max = -Infinity;
      for (let r of rows) {
        let x = r.signals.get(key) ?? -140;
        min = Math.min(min, x);
        max = Math.max(max, x);
      }
      if (max <= min) continue;
      const cut = min + rand() * (max - min);
      let left = [],
        right = [];
      for (let t of rows)
        ((t.signals.get(key) ?? -140) <= cut ? left : right).push(t);
      if (Math.min(left.length, right.length) < o.leaf) continue;
      let a = center(left),
        b = center(right),
        score =
          left.length *
          right.length *
          ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
      if (score > gain) {
        gain = score;
        best = { key, cut, left, right };
      }
    }
    if (!best) return leaf();
    return {
      key: best.key,
      cut: best.cut,
      l: grow(best.left, depth + 1),
      r: grow(best.right, depth + 1),
    };
  }
  const forest = Array.from({ length: o.trees }, () => grow(train, 0));
  return (t) => {
    let x = 0,
      y = 0;
    for (let tree of forest) {
      let node = tree;
      while (!node.p)
        node = (t.signals.get(node.key) ?? -140) <= node.cut ? node.l : node.r;
      x += node.p[0];
      y += node.p[1];
    }
    return [x / forest.length, y / forest.length];
  };
}
function pathloss(a, origin, o) {
  let cell = new Map();
  for (let t of a) {
    if (!cell.has(t.cell)) cell.set(t.cell, []);
    cell.get(t.cell).push(t);
  }
  let groups = [...cell.values()].filter((g) => g.length > 1);
  if (
    a.length - cell.size < 3 ||
    new Set(a.map((t) => t.xy.join())).size < 4 ||
    !groups.some((g) => g.some((t) => t.p !== g[0].p))
  )
    return null;
  let data = groups.map((g) => {
    let p = avg(g.map((t) => t.p));
    return g.map((t) => [...t.xy, t.p - p]);
  });
  function cost(x, y) {
    let ll = 0,
      lr = 0,
      rr = 0;
    for (let g of data) {
      let s = 0;
      for (let [u, v, r] of g) {
        let l = -5 * Math.log10(Math.max(100, (u - x) ** 2 + (v - y) ** 2));
        s += l;
        lr += l * r;
        ll += l * l;
        rr += r * r;
      }
      ll -= (s * s) / g.length;
    }
    let n = Math.min(o.nmax, Math.max(o.nmin, lr / Math.max(ll, 1e-12)));
    return rr - 2 * n * lr + n * n * ll;
  }
  function grid([x, y], radius, step) {
    let loss = Infinity,
      best = null;
    for (let j = -radius; j <= radius; j += step)
      for (let i = -radius; i <= radius; i += step) {
        if (i * i + j * j > radius * radius) continue;
        const e = cost(x + i, y + j);
        if (e < loss) {
          best = [x + i, y + j];
          loss = e;
        }
      }
    return best;
  }
  return grid(grid(origin, o.radius, 50), 75, 10);
}
function run(input) {
  const { phone, o } = input,
    k = o.k;
  const fit = prepare(input);
  if (fit.invalid) return fit;
  const { train, test, source, known, geo, xy, qa, origin, groups } = fit;
  const trees = phone ? ensemble(train, known, o) : null;
  for (let t of train)
    t.energy = [...t.signals.values()].reduce((s, p) => s + (p + 140) ** 2, 0);
  const methods = phone
    ? ["weighted", "nearest", "uniform", "gaussian", "forest"]
    : ["loss", "centroid", "top", "strong"];
  const result = test.map((t) => {
    let predictions,
      neighbors = [];
    if (phone) {
      const observed = [...t.signals].filter(([c]) => known.has(c));
      let energy = observed.reduce((x, [c, p]) => x + (p + 140) ** 2, 0),
        best = [];
      for (let u of train) {
        let dot = 0,
          shared = false;
        for (let [c, p] of observed)
          if (u.signals.has(c)) {
            shared = true;
            dot += (p + 140) * (u.signals.get(c) + 140);
          }
        if (!shared) continue;
        let d = Math.sqrt(Math.max(0, energy + u.energy - 2 * dot));
        if (best.length === k && best[k - 1].d <= d) continue;
        best.push({ xy: u.xy, d, id: u.id });
        best.sort((a, b) => a.d - b.d);
        if (best.length > k) best.pop();
      }
      neighbors = best.map((b) => [b.id, b.d]);
      predictions = best.length
        ? [
            center(best, (b) => (best[0].d === 0 ? +(b.d === 0) : 1 / b.d)),
            best[0].xy,
            center(best),
            center(best, (b) =>
              Math.exp((best[0].d ** 2 - b.d ** 2) / (2 * o.sigma ** 2)),
            ),
            trees(t),
          ]
        : Array(5).fill(null);
    } else {
      let ranked = t.a.slice().sort((a, b) => b.p - a.p),
        top = center(ranked.slice(0, o.top));
      predictions = [
        pathloss(t.a, center(ranked.slice(0, 10)), o),
        center(t.a, (u) => 10 ** (u.p / 10)),
        top,
        ranked[0].xy,
      ];
    }
    const truth = xy(t.point);
    return {
      id: t.id,
      truth,
      actual: t.point,
      neighbors,
      readings: t.a.map((r) => [r.cell, r.p, ...(phone ? [] : r.point)]),
      fixes: predictions.map((p) => ({
        p,
        coord: geo(p),
        error: truth && p ? Math.hypot(p[0] - truth[0], p[1] - truth[1]) : null,
      })),
    };
  });
  return {
    methods,
    result,
    reference: source.map((t) => t.xy),
    phone,
    origin,
    qa,
    groups,
  };
}

async function solveRun(input) {
  const data = run(input);
  if (input.phone || data.invalid || !input.endpoint) return data;
  const { p0, beta, nmin, nmax } = input.o;
  const [lat, lon] = data.origin,
    sy = (Math.PI * 6371000) / 180,
    sx = sy * Math.cos((lat * Math.PI) / 180);
  data.methods.push(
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
  );
  const fix = (t, p) => ({
    p,
    coord: p && [lat + p[1] / sy, lon + p[0] / sx],
    error:
      t.truth && p ? Math.hypot(p[0] - t.truth[0], p[1] - t.truth[1]) : null,
  });
  let completed = 0;
  for (const t of data.result) {
    postMessage({ progress: ++completed, total: data.result.length });
    const ids = new Map(),
      xy = [],
      power = [],
      cells = [];
    for (const [id, p, a, b] of t.readings) {
      if (!ids.has(id)) ids.set(id, ids.size);
      cells.push(ids.get(id));
      xy.push([(b - lon) * sx, (a - lat) * sy]);
      power.push(p);
    }
    try {
      const resp = await fetch(input.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          xy,
          power,
          cells,
          settings: [p0, beta, nmin, nmax],
          seed: t.fixes[0].p,
        }),
      });
      if (!resp.ok) throw Error();
      const { points, info, models } = await resp.json();
      t.geometry = info;
      for (const p of points)
        t.fixes.push({
          p,
          coord: p && [lat + p[1] / sy, lon + p[0] / sx],
          error:
            t.truth && p
              ? Math.hypot(p[0] - t.truth[0], p[1] - t.truth[1])
              : null,
        });
      const strong = t.fixes[3],
        h = t.fixes[6].p ? t.fixes[6] : strong;
      const mid = h.p.map((x, i) => (x + strong.p[i]) / 2);
      t.fixes.push(
        h,
        info.choice === "strong" ? strong : h,
        {
          p: mid,
          coord: [lat + mid[1] / sy, lon + mid[0] / sx],
          error: t.truth
            ? Math.hypot(...mid.map((x, i) => x - t.truth[i]))
            : null,
        },
        info.joint === "strong" ? strong : h,
        ...models.map((p) => fix(t, p)),
      );
    } catch {
      throw Error("nativeError");
    }
  }
  hybridFits(data.result, fix);
  for (const k of ["selected", "guarded"]) {
    const i = data.methods.indexOf(k);
    // Use other sites only. Removing a tied observation gives the same order statistic.
    const scores = data.result.map((t) =>
      t.geometry.scale && t.fixes[i].error != null
        ? t.fixes[i].error / t.geometry.scale
        : null,
    );
    const sorted = scores.filter(Number.isFinite).sort((a, b) => a - b);
    data.result.forEach((t, j) => {
      const n = sorted.length - Number(scores[j] != null),
        r = Math.ceil(0.9 * (n + 1)) - 1;
      const shift = Number(scores[j] != null && scores[j] <= sorted[r]);
      t.geometry[k] =
        n >= 9 && t.geometry.scale
          ? sorted[r + shift] * t.geometry.scale
          : null;
    });
  }
  return data;
}

// Ridge on four relative displacement vectors. Prefix/suffix accumulators
// exclude each target completely, even from floating-point summation.
function hybridFits(rows, fix) {
  const empty = () => Array(21).fill(0);
  function add(a, t) {
    const X = t.features;
    if (!X || !t.truth) return;
    a[20]++;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 5; j++)
        for (let d = 0; d < 2; d++)
          a[i * 5 + j] +=
            X[i][d] * (j === 4 ? t.truth[d] - t.fixes[10].p[d] : X[j][d]);
  }
  const prefix = empty();
  for (const t of rows) {
    const f = t.fixes,
      base = f[10].p;
    if (f[12].p) {
      t.features = [11, 12, 13, 3].map((i) => {
        const v = f[i].p.map((x, d) => x - (i === 3 ? f[6].p : base)[d]);
        const scale = Math.max(300, Math.hypot(...v));
        return v.map((x) => x / scale);
      });
    }
    t.prefix = prefix.slice();
    add(prefix, t);
  }
  const suffix = empty();
  for (let n = rows.length - 1; n >= 0; n--) {
    const t = rows[n],
      a = t.prefix.map((v, i) => v + suffix[i]);
    t.peers = a[20];
    let p = null;
    if (t.features && t.peers >= 5) {
      for (let i = 0; i < 4; i++) a[i * 6] += 5;
      // Positive definite normal matrix, ridge penalty 5.
      for (let i = 0; i < 4; i++) {
        const pivot = a[i * 6];
        for (let j = i; j < 5; j++) a[i * 5 + j] /= pivot;
        for (let k = 0; k < 4; k++)
          if (k !== i) {
            const factor = a[k * 5 + i];
            for (let j = i; j < 5; j++) a[k * 5 + j] -= factor * a[i * 5 + j];
          }
      }
      p = t.fixes[10].p.map((x, d) =>
        t.features.reduce((s, v, i) => s + v[d] * a[i * 5 + 4], x),
      );
    }
    const hybrid = fix(t, p);
    t.fixes.push(hybrid, p ? hybrid : t.fixes[10]);
    add(suffix, t);
    delete t.features;
    delete t.prefix;
  }
}
