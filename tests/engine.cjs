const fs = require("fs"),
  vm = require("vm"),
  assert = require("node:assert/strict");
const data = fs.readFileSync(__dirname + "/../examples/phone.csv", "utf8"),
  engine = fs.readFileSync(__dirname + "/../web/core.js", "utf8");
const { run, csv } = vm.runInNewContext(engine + "\n;({run,csv})");
const map = {
  split: 0,
  snapshot: 1,
  lat: 2,
  lon: 3,
  cell: 4,
  signal: 5,
  time: 6,
};
function evaluate(text, opts = {}) {
  return run({
    text,
    map,
    phone: true,
    o: {
      k: 5,
      sigma: 12,
      depth: 10,
      trees: 36,
      leaf: 2,
      seed: 42,
      split: "file",
      percent: 30,
      tile: 200,
      ...opts,
    },
  });
}
const fixes = (r) =>
  JSON.stringify(r.result.map((t) => t.fixes.map((f) => f.coord)));
const base = evaluate(data);
assert.equal(
  fixes(base),
  fixes(evaluate(data.replace(/^test,([^,]+),[^,]*,[^,]*,/gm, "test,$1,,,"))),
);
assert.equal(fixes(base), fixes(evaluate(data)));
assert.notEqual(fixes(base), fixes(evaluate(data, { seed: 1337 })));
assert.notEqual(fixes(base), fixes(evaluate(data, { trees: 2 })));
const head = "split,snapshot_id,latitude,longitude,cell_id,rsrp,timestamp\n";
const example =
  head +
  "train,a,35,51,c,-85,2025-01-01\ntrain,b,35,51,d,-83,2025-01-02\ntest,t,35,51,c,-85,2025-01-02";
assert.equal(evaluate(example, { split: "time" }).qa.targets, 2);
assert.throws(() => evaluate(example, { split: "space" }), /fewGroups/);
assert.throws(
  () =>
    evaluate(example.replace("2025-01-01", "2025-02-30"), { split: "time" }),
  /badTime/,
);
assert.equal(evaluate(example.replace(",t,", ",a,")).invalid, 1);
assert.equal(evaluate(example.replace("-83", "۰")).invalid, 1);
assert.equal(csv('a\tb\tc\n1\t"X,Y"\t')[1].length, 3);
assert.equal(evaluate(example).result[0].fixes[0].error, 0);
console.log(
  "Determinism, parameter effects, label isolation, time ties, invalid rows and spatial groups passed",
);
