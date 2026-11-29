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
const f = pick(page, ["today", "iso", "staleItem", "lifeOf", "ageDays", "SHORT_LIFE", "LIFE", "AREAS", "STORES", "areaOf"]);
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

const sc = pick(page, ["AREAS", "STORES", "areaOf", "inArea", "qtyOf", "NOISE", "sigWords", "sameAsCandidates", "seenCodes", "freshSighting", "textBoxFrom"]);
t("where it's kept: your choice wins, else from its aisle", () => {
  assert.equal(sc.areaOf({ cat: "Meat" }), "fridge");
  assert.equal(sc.areaOf({ cat: "Freezer" }), "freezer");
  assert.equal(sc.areaOf({ cat: "Spices" }), "cupboard");
  assert.equal(sc.areaOf({ cat: "Meat", where: "freezer" }), "freezer");
  assert.ok(sc.inArea({ cat: "Produce" }, "all"));
  assert.equal(sc.qtyOf({}), 1); assert.equal(sc.qtyOf({ qty: 3 }), 3);
});
t("a pack held in view is one scan; out of view and back is another", () => {
  sc.seenCodes.clear();
  assert.equal(sc.freshSighting("501", 1000), true);
  assert.equal(sc.freshSighting("501", 1300), false);
  assert.equal(sc.freshSighting("501", 2600), false);   // still in view: each sighting pushes it on
  assert.equal(sc.freshSighting("501", 4500), true);    // gone for 1.9 s, then back
});
t("a new scan in a recount suggests the item it probably is", () => {
  const items = [{ id: "a", name: "Chicken thighs", label: "Chicken thighs", cat: "Meat" }, { id: "b", name: "Beef mince", label: "Beef mince", cat: "Meat" },
                 { id: "c", name: "Chicken stock", label: "Chicken stock", cat: "Pantry" }, { id: "n", name: "Tesco British Chicken Thigh Fillets", label: "x", cat: "Meat" }];
  const st = { area: "fridge", seen: ["n"] };
  const got = sc.sameAsCandidates("Tesco British Chicken Thigh Fillets", items, st, "n").map(x => x.id);
  assert.deepEqual([...got], ["a"]);
  assert.deepEqual([...sc.sameAsCandidates("Milk", items, null, "n")], []);
});
t("the text finder outlines a block of printing and ignores a plain surface", () => {
  const W = 128, H = 96, flat = new Float32Array(W * H).fill(120);
  assert.equal(sc.textBoxFrom(flat, W, H), null);
  const txt = new Float32Array(W * H).fill(230);
  for (let y = 40; y < 56; y++) for (let x = 24; x < 104; x++) if ((x >> 1) % 2 === 0 && y % 8 < 6) txt[y * W + x] = 20;
  const b = sc.textBoxFrom(txt, W, H);
  assert.ok(b && b.x <= 24 && b.x + b.w >= 100 && b.y <= 40 && b.y + b.h >= 55, JSON.stringify(b));
});

const rd = pick(page, ["NOT_TITLE", "pickTitle", "sizeIn", "NUT_ROWS", "parseNutrition", "nutritionOk", "shortTitle", "upcCat"]);
t("a UK/Irish nutrition panel is read per 100 g, and checked", () => {
  const panel = `Nutrition Typical values Per 100g Per 1/2 pack %RI*
Energy 1046kJ/250kcal 523kJ/125kcal 6%
Fat 9.5g 4.8g 7%
of which saturates 2.1g 1.1g 5%
Carbohydrate 25,3g 12.7g 5%
of which sugars 3.2g 1.6g 4%
Fibre 2.4g 1.2g
Protein 15.1g 7.6g 15%
Salt 1.2g 0.6g 10%`;
  const n = rd.parseNutrition(panel);
  assert.deepEqual({ ...n }, { kcal: 250, f: 9.5, sat: 2.1, c: 25.3, sug: 3.2, fib: 2.4, p: 15.1 });
  assert.equal(rd.nutritionOk(n), true);
});
t("the iPhone's row text (cells joined by |) reads the same way", () => {
  const n = rd.parseNutrition("Energy | 1046kJ | 250kcal\nFat | 9.5g\nCarbohydrate | 25.3g\nProtein | 15.1g");
  assert.equal(n.kcal, 250); assert.equal(n.c, 25.3); assert.equal(rd.nutritionOk(n), true);
});
t("misread or partial panels aren't trusted (so they go to the fallback)", () => {
  assert.equal(rd.nutritionOk(rd.parseNutrition("Energy 250kcal\nFat 95g\nCarbohydrate 25g\nProtein 15g")), false);   // a lost decimal point
  assert.equal(rd.nutritionOk(rd.parseNutrition("Energy 250kcal\nProtein 15g")), false);
  assert.equal(rd.parseNutrition("Energy (kcal) 250 125").kcal, 250);
  assert.equal(rd.parseNutrition("Energy 1046 kJ").kcal, 250);
});
t("the title is the biggest print on the front, two lines if the type matches", () => {
  const lines = [{ text: "TESCO", h: 20, y: 10, conf: 90 }, { text: "BRITISH CHICKEN", h: 48, y: 60, conf: 88 }, { text: "THIGH FILLETS", h: 46, y: 112, conf: 85 },
                 { text: "Keep refrigerated", h: 14, y: 300, conf: 92 }, { text: "500g", h: 30, y: 250, conf: 90 }];
  assert.equal(rd.pickTitle(lines), "British Chicken Thigh Fillets");
  assert.equal(rd.pickTitle([{ text: "Nutrition per 100g", h: 50, y: 0, conf: 90 }]), null);
  assert.equal(rd.sizeIn("Tesco Chicken 500g pack"), "500 g");
});
t("UPCitemdb titles are cut to a short name and given an aisle", () => {
  assert.equal(rd.shortTitle("LIFEWTR Premium Purified Bottled Water pH Balanced with Electrolytes For Taste 1 Liter Bottle (Packaging May Vary)"), "LIFEWTR Premium Purified Bottled Water pH Balanced");
  assert.equal(rd.upcCat("Food, Beverages & Tobacco > Food Items > Dairy Products > Cheese"), "Dairy & eggs");
  assert.equal(rd.upcCat("Food > Frozen Vegetables"), "Freezer");
});

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
