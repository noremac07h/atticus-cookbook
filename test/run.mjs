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

const g = pick(page, ["parseGS1", "offCat", "sizeOfGrams"]);
t("GS1 DataMatrix on a meat pack: product, use-by and weight", () => {
  const r = g.parseGS1("]d2" + "0105012345678900" + "17261205" + "3103000450");
  assert.equal(r.gtin, "5012345678900"); assert.equal(r.useBy, "2026-12-05"); assert.equal(r.weightG, 450);
  const v = g.parseGS1("01050123456789001012AB\x1d15270100");
  assert.equal(v.useBy, "2027-01-31");   // day 00 = end of the month
  assert.equal(g.parseGS1("(01)05012345678900(17)261205").useBy, "2026-12-05");
  assert.equal(g.parseGS1("5012345678900"), null);   // a plain barcode isn't GS1
  assert.equal(g.sizeOfGrams(1250), "1.3 kg"); assert.equal(g.sizeOfGrams(450), "450 g");
});
t("aisle guessed from Open Food Facts categories", () => {
  assert.equal(g.offCat(["en:meats", "en:poultries", "en:chickens"]), "Meat");
  assert.equal(g.offCat(["en:frozen-foods", "en:meats"]), "Freezer");
  assert.equal(g.offCat(["en:dairies", "en:yogurts"]), "Dairy & eggs");
  assert.equal(g.offCat([]), null);
});
const f = pick(page, ["today", "iso", "staleItem", "lifeOf", "ageDays", "SHORT_LIFE", "LIFE"]);
t("a use-by date wins over the aisle's usual life; the freezer keeps", () => {
  const old = "2020-01-01";
  assert.equal(f.staleItem({ cat: "Meat", added: old }), true);
  assert.equal(f.staleItem({ cat: "Meat", added: old, useBy: "2999-01-01" }), false);
  assert.equal(f.staleItem({ cat: "Meat", added: f.today(), useBy: "2020-01-02" }), true);
  assert.equal(f.staleItem({ cat: "Freezer", added: old }), false);
});

const cp = pick(page, ["steadyStep"]);
t("auto photo: waits for a move, then 0.9 s of stillness", () => {
  const c = { moved: false, steady: 0, stepAt: Date.now() };
  for (let i = 0; i < 10; i++) assert.equal(cp.steadyStep(c, 1, 150), false);   // still, but hasn't moved off the last side yet
  assert.equal(cp.steadyStep(c, 40, 150), false);                                // turning the pack
  let fired = false; for (let i = 0; i < 6 && !fired; i++) fired = cp.steadyStep(c, 2, 150);
  assert.ok(fired);
  const d = { moved: true, steady: 600, stepAt: Date.now() };
  assert.equal(cp.steadyStep(d, 8, 150), false); assert.equal(d.steady, 0);        // a wobble starts the count again
  const e = { moved: false, steady: 0, stepAt: Date.now() - 3000 };
  for (let i = 0; i < 6; i++) cp.steadyStep(e, 2, 150);
  assert.ok(e.steady >= 900);                                                     // already pointed at it: goes after 2.5 s
});

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
