// node test/run.mjs: checks the Cookbook's pantry matching and kitchen schedule.
import assert from "node:assert/strict";
import { pick } from "./pick.mjs";
import { fileURLToPath } from "node:url";
const page = fileURLToPath(new URL("../index.html", import.meta.url));
let failed = 0;
const t = (name, fn) => { try { fn(); console.log("ok  ", name); } catch (e) { failed++; console.log("FAIL", name, "\n     ", e.message); } };

const c = pick(page, ["CANON", "canonicalise", "TREAT", "isTreat", "inPantry"], { pantry: { items: [] } });
const items = list => { c.pantry = { items: list.map((x, i) => Object.assign({ id: "p" + i, level: "full" }, x)) }; };

t("Tesco names match the recipes' ingredient names", () => {
  assert.equal(c.canonicalise("Carrot Bag").label, "Carrots");
  items([{ name: "Carrot Bag", label: "Carrot", cat: "Produce" }, { name: "Red Peppers", label: "Red Peppers", cat: "Produce" }]);
  assert.ok(c.inPantry("Carrots"));
  assert.ok(c.inPantry("Bell peppers"));
});
t("garlic is not garlic powder", () => {
  items([{ name: "Garlic powder", label: "Garlic powder", cat: "Spices" }]);
  assert.equal(c.inPantry("Garlic"), undefined);
});
t("snacks never count as recipe ingredients", () => {
  items([{ name: "Milk Chocolate Chips", label: "Milk Chocolate Chips", cat: "Snacks", treat: true }]);
  assert.equal(c.inPantry("Milk"), undefined);
  assert.ok(c.TREAT.test("Pringles Original"));
  assert.ok(!c.TREAT.test("Chicken thighs"));
});

const k = pick(page, ["CAP", "kitOf", "needs", "minutes", "schedule"]);
t("one oven: two oven dishes never overlap", () => {
  const r = id => ({ id, name: id, cook: "oven", time: "40 min", rings: 0 });
  const [a, b] = k.schedule([r("a"), r("b")]);
  assert.ok(a.end <= b.start || b.end <= a.start, JSON.stringify([a, b]));
});
t("two rings at most at any moment", () => {
  const r = id => ({ id, name: id, cook: "hob", time: "30 min", rings: 1 });
  const jobs = k.schedule([r("a"), r("b"), r("c")]);
  for (let m = 0; m < 300; m += 5) assert.ok(jobs.filter(j => j.start <= m && m < j.end).reduce((s, j) => s + (j.n.ring || 0), 0) <= 2, "at " + m);
});

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
