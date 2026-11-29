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

const b = pick(page, ["barcodeKey", "offName", "offNut"]);
t("shop-packed meat: same product, different weight, same key", () => {
  const a = b.barcodeKey("2123456004991"), c = b.barcodeKey("2123456012347");
  assert.equal(a.key, "2123456"); assert.ok(a.store); assert.equal(a.key, c.key);
  assert.equal(b.barcodeKey("5000159407236").key, "5000159407236");
  assert.equal(b.barcodeKey("012345678905").key, "0012345678905");
});
t("product name falls back past an empty product_name", () => {
  assert.equal(b.offName({ product_name: "", product_name_en: "Chicken Thighs" }), "Chicken Thighs");
  assert.equal(b.offName({ generic_name: "Greek yoghurt" }), "Greek yoghurt");
  assert.equal(b.offName({ brands: "Tesco", categories_tags: ["en:meats", "en:chicken-breasts"] }), "Tesco chicken breasts");
  assert.equal(b.offName({}), null);
});
t("nutrition comes in the pantry's nut shape", () => {
  const n = b.offNut({ product_name: "Oats", nutriments: { "energy-kcal_100g": 375.4, proteins_100g: 12.04, fat_100g: 8 }, serving_quantity: "40" }, "123");
  assert.equal(n.kcal, 375); assert.equal(n.p, 12); assert.equal(n.f, 8); assert.equal(n.serving_g, 40); assert.equal(n.match, "Oats");
  assert.equal(b.offNut({ nutriments: {} }, "1"), null);
});

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
