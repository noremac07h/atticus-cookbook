// node test/run.mjs: checks the Cookbook's pantry matching and kitchen schedule.
import assert from "node:assert/strict";
import { pick } from "./pick.mjs";
import { fileURLToPath } from "node:url";
const page = fileURLToPath(new URL("../index.html", import.meta.url));
let failed = 0;
const t = (name, fn) => { try { fn(); console.log("ok  ", name); } catch (e) { failed++; console.log("FAIL", name, "\n     ", e.message); } };

const c = pick(page, ["CANON", "canonicalise", "pantryLabel", "PRODUCT_KIND", "NOT_THE_FOOD", "plainLabel", "productLabel", "TREAT", "isTreat", "inPantry"], { pantry: { items: [] } });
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

t("a recipe word in a product's name doesn't make it that food", () => {
  const L = n => c.productLabel(n).label;
  assert.equal(L("Milk Chocolate Chips"), "Milk Chocolate Chips");
  assert.equal(L("Mentos Sugar Free Clean Breath Ints Mints"), "Mentos Sugar Free Clean Breath Ints Mints");
  assert.equal(L("Celery Salt"), "Celery Salt");
  assert.equal(L("Tomato & Mascarpone Pasta Sauce"), "Tomato & Mascarpone Pasta Sauce");
  assert.equal(L("Garlic Addict"), "Garlic Addict");
  // still the food
  assert.equal(L("Tesco Low Fat Milk 1ltr"), "Milk");
  assert.equal(L("Carrot Bag"), "Carrots");
  assert.equal(L("Free Range Eggs"), c.pantryLabel("Free Range Eggs").label);
  assert.equal(L("Light Brown Soft Sugar"), c.pantryLabel("Light Brown Soft Sugar").label);
  // pasta shapes by their usual names
  assert.equal(L("Tesco Pasta Quills"), "Penne pasta");
  assert.equal(L("Farfalle"), "Bowtie pasta");
  assert.equal(L("Tesco Bows pasta"), "Bowtie pasta");
  items([{ name: "Milk Chocolate Chips", label: "Milk", cat: "Pantry" }]);
  assert.equal(c.inPantry("Milk"), undefined);
});

const sh = pick(page, ["AREAS", "STORES", "areaOf", "SHELVES", "CUPBOARD_CATS", "shelfOf", "sizeFromName", "tidyName"]);
t("pantry shelves", () => {
  const S = (name, cat, where) => sh.shelfOf({ name, cat, where });
  assert.equal(S("Ground Cumin", "Spices"), "Spices & herbs");
  assert.equal(S("Black Pepper", "Other"), "Spices & herbs");
  assert.equal(S("BBQ Sauce", "Spices", "fridge"), "Sauces & condiments");
  assert.equal(S("Sauce Soja", "Spices"), "Sauces & condiments");
  assert.equal(S("Odlums cream plain flour", "Pantry"), "Baking");
  assert.equal(S("Tesco Pasta Quills", "Pantry"), "Pasta, rice & noodles");
  assert.equal(S("Black beans", "Pantry"), "Tins, jars & stock");
  assert.equal(S("Chicken Stock Cubes", "Pantry"), "Tins, jars & stock");
  assert.equal(S("PORRIDGE OATS", "Pantry"), "Breakfast & cereal");
  assert.equal(S("Chocolate PURE WHEY PROTEIN", "Pantry"), "Supplements");
  assert.equal(S("Apple & Cinnamon Tea", "Other"), "Drinks");
  assert.equal(S("McVitie's mini Gingerbread Men", "Snacks"), "Snacks");
  assert.equal(S("Haribo Starmix", "Snacks"), "Snacks");
  assert.equal(S("SMOOTH BOLOGNESE SAUCE", "Meat", "cupboard"), "Sauces & condiments");
  assert.equal(S("Chicken thighs", "Meat", "freezer"), "Meat");
  assert.equal(S("Red Peppers", "Produce", "fridge"), "Produce");
  assert.equal(S("Tesco Blueberries", "Pantry", "fridge"), "Produce");
});
t("pack size from the name, names tidied", () => {
  assert.equal(sh.sizeFromName("Tesco Low Fat Milk 1ltr"), "1 l");
  assert.equal(sh.sizeFromName("Rice 1,5kg"), "1.5 kg");
  assert.equal(sh.sizeFromName("Chunky Soup"), "");
  assert.equal(sh.tidyName("PORRIDGE OATS"), "Porridge Oats");
  assert.equal(sh.tidyName("TESCO GOCHUJANG PASTE"), "Tesco Gochujang Paste");
  assert.equal(sh.tidyName("Kerrygold Butter"), "Kerrygold Butter");
  assert.equal(sh.tidyName("NEVILL'S WHITE TORTILLA WRAPS"), "Nevill's White Tortilla Wraps");
});

const w = pick(page, ["NUTK", "perPortion", "gramsPerPortion", "portionsFor", "scaleNut", "dishTotals", "perOfTotals", "cookPer"]);
t("a dish by weight: calories add up, and a weighed serving is part of a portion", () => {
  const ing = [{ per100: { kcal: 350, p: 12, c: 70, f: 2, fib: 3 }, g: 500 }, { per100: { kcal: 120, p: 22, c: 0, f: 3, fib: 0 }, g: 600 }];
  const tot = w.dishTotals(ing);
  assert.equal(Math.round(tot.kcal), 2470); assert.equal(tot.g, 1100);
  const per = w.cookPer({ ing, portions: 4, pot: 1600 });
  assert.equal(per.kcal, 618);   // 2470 / 4, rounded
  const b = { portions: 4, totalG: 1600, per };
  assert.equal(w.gramsPerPortion(b), 400);
  assert.equal(w.portionsFor(b, 260), 0.65);
  assert.equal(w.scaleNut(per, 0.65).kcal, Math.round(per.kcal * 0.65));
  // a plain batch with a portion weight can be weighed too; one without can't
  assert.equal(w.gramsPerPortion({ portions: 2, g: 180 }), 180);
  assert.equal(w.gramsPerPortion({ portions: 2 }), null);
  // one food weighed in the pot: per portion is the pot's share
  const food = { per100: { kcal: 130, p: 2.7, c: 28, f: 0.3, fib: 0.4 } };
  assert.equal(w.cookPer({ ing: [], food, portions: 3, pot: 900, g: 150 }).kcal, 390);
  assert.equal(w.cookPer({ ing: [], food, portions: 3, pot: 0, g: 150 }).kcal, 195);
  // a label's raw values never meet a cooked weight
  assert.equal(w.cookPer({ ing: [], food: Object.assign({ label_nut: true }, food), portions: 3, pot: 900, g: 150 }).kcal, 195);
});

const gi = pick(page, ["mergeIncoming"]);
t("grocery order: the same product twice is one row with the counts added", () => {
  const out = gi.mergeIncoming([{ name: "Nature Valley Protein", qty: 1 }], [{ name: "nature valley protein" }, { name: "Milk", qty: 2 }, { name: "" }]);
  assert.deepEqual(out.map(e => [e.name, e.qty]), [["Nature Valley Protein", 2], ["Milk", 2]]);
});

t("grocery order: undoing Put it all away takes new items out, old counts back, the order waits again", () => {
  const u = pick(page, ["mergeIncoming", "undoPutAway", "findPantryItem", "productLabel"]);
  const was = { items: [{ id: "a", name: "Milk", qty: 1 }, { id: "b", name: "Rice" }], incoming: [{ name: "Milk", qty: 2 }, { name: "Penne", qty: 1 }] };
  const doc = { items: [{ id: "a", name: "Milk", qty: 3 }, { id: "b", name: "Rice" }, { id: "c", name: "Penne", from: "shop" }] };
  const out = u.undoPutAway(doc, was);
  assert.deepEqual(JSON.parse(JSON.stringify(out.items.map(x => [x.id, x.qty || 0]))), [["a", 1], ["b", 0]]);
  assert.deepEqual(JSON.parse(JSON.stringify(out.incoming.map(e => e.name))), ["Milk", "Penne"]);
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

t("products keep their own identity: barcode, else full name, never a shared short label", () => {
  const f = pick(page, ["CANON", "canonicalise", "pantryLabel", "barcodeKey", "findPantryItem"]);
  const items = [{ id: "s", name: "Tesco Sweetcorn In Water 3 Pack", label: "Sweetcorn", barcode: "5000000000011" },
                 { id: "g", name: "Tesco Granulated Sugar 1Kg", label: "Sugar", barcode: "5000000000028" }];
  assert.equal(f.findPantryItem(items, "Kellogg's Corn Flakes", "5000000000035"), undefined);
  assert.equal(f.findPantryItem(items, "Tesco Light Brown Soft Sugar", "5000000000042"), undefined);
  assert.equal(f.findPantryItem(items, "anything", "5000000000028").id, "g");          // same barcode: same item
  assert.equal(f.findPantryItem(items, "tesco granulated sugar 1kg").id, "g");          // same full name
  assert.equal(f.findPantryItem(items, "sugar").id, "g");                                // a plain typed name finds its label
  assert.equal(f.findPantryItem(items, "Caster sugar"), undefined);
  assert.equal(f.pantryLabel("Kellogg's Corn Flakes").label, "Cornflakes");
  assert.equal(f.pantryLabel("Tesco Light Brown Soft Sugar").label, "Brown sugar");
});
t("the name on the pack, brand and all", () => {
  assert.equal(b.offName({ product_name: "Corn Flakes", brands: "Kellogg's" }), "Kellogg's Corn Flakes");
  assert.equal(b.offName({ product_name: "Tesco Granulated Sugar", brands: "Tesco" }), "Tesco Granulated Sugar");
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

const sc = pick(page, ["AREAS", "STORES", "areaOf", "inArea", "qtyOf", "NOISE", "sigWords", "sameAsCandidates", "scannedMatches", "seenCodes", "freshSighting"]);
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
t("the recount review offers the new scan a missing item probably is", () => {
  const items = [{ id: "a", name: "Chicken thighs", label: "Chicken thighs", cat: "Meat" }, { id: "n", name: "Tesco British Chicken Thigh Fillets", label: "x", cat: "Meat" },
                 { id: "m", name: "Semi skimmed milk", label: "Milk", cat: "Dairy & eggs" }];
  const st = { area: "fridge", seen: ["n", "m"], added: ["n", "m"] };
  assert.deepEqual([...sc.scannedMatches(items[0], items, st).map(x => x.id)], ["n"]);
  assert.deepEqual([...sc.scannedMatches(items[0], items, { area: "fridge", seen: [] })], []);   // nothing new scanned: nothing offered
});

const rd = pick(page, ["NOT_TITLE", "pickTitle", "sizeIn", "NUT_ROWS", "parseNutrition", "nutritionOk", "cleanTitle", "upcCat", "NUT_KEYS", "panelFrom", "linesFromWords", "roundNut", "SND_RATE", "synthSound", "wavBytes", "boxMoved", "qtyOf", "cardStatus"]);
// words as the reader gives them: text and a box
const word = (text, x0, y0, w = 60, h = 20) => ({ text, bbox: { x0, y0, x1: x0 + w, y1: y0 + h } });
const panelWords = [word("Nutrition", 40, 10), word("Per", 300, 10, 30), word("100g", 340, 10, 40),
  word("Energy", 40, 40), word("1046kJ/250kcal", 300, 40, 120), word("Fat", 40, 70, 30), word("9.5g", 300, 71, 40),
  word("of", 40, 100, 15), word("which", 60, 100, 40), word("saturates", 105, 100, 70), word("2.1g", 300, 101, 40),
  word("Carbohydrate", 40, 130, 100), word("25.3g", 300, 131, 45), word("Protein", 40, 160), word("15.1g", 300, 159, 45),
  word("Salt", 40, 190, 30), word("1.2g", 300, 190, 40)];
t("a nutrition table is told apart from other print, and outlined", () => {
  const p = rd.panelFrom(panelWords);
  assert.ok(p.n >= 6, "rows found: " + p.n);
  assert.ok(p.box.x <= 40 && p.box.x + p.box.w >= 345 && p.box.y <= 10 && p.box.y + p.box.h >= 210, JSON.stringify(p.box));
  const front = [word("TESCO", 10, 10), word("British", 10, 60, 120, 48), word("Chicken", 140, 60, 140, 48), word("High", 10, 300), word("protein", 80, 300)];
  assert.ok(rd.panelFrom(front).n < 3);
  assert.equal(rd.panelFrom([]).n, 0);
});
t("the reader's loose words go back into rows that parse as a panel", () => {
  const shuffled = panelWords.slice().reverse();
  const text = rd.linesFromWords(shuffled);
  assert.equal(text.split("\n")[4], "Carbohydrate 25.3g");
  const n = rd.roundNut(rd.parseNutrition(text));
  assert.equal(n.kcal, 250); assert.equal(n.c, 25.3); assert.equal(n.sat, 2.1); assert.equal(rd.nutritionOk(n), true);
});
t("the nutrition outline stays locked through small wobbles, and moves when the table does", () => {
  const a = { x: .2, y: .3, w: .5, h: .4 };
  assert.equal(rd.boxMoved(a, { x: .22, y: .31, w: .52, h: .41 }), false);
  assert.equal(rd.boxMoved(a, { x: .4, y: .3, w: .5, h: .4 }), true);
  assert.equal(rd.boxMoved(a, { x: .2, y: .3, w: .7, h: .4 }), true);
});
t("the scan card: a recount counts, adding says what you already had", () => {
  assert.equal(rd.cardStatus({ kind: "found", rc: true }, { qty: 1 }), "Counted · 1 so far");
  assert.equal(rd.cardStatus({ kind: "more", rc: true }, { qty: 2 }), "Counted · 2 so far");
  assert.equal(rd.cardStatus({ kind: "new", rc: true }, {}), "New · counted 1");
  assert.equal(rd.cardStatus({ kind: "more" }, { qty: 3 }), "Already had it · now 3");
  assert.equal(rd.cardStatus({ kind: "added" }, {}), "New to the pantry");
});
t("scan sounds are real WAV clips", () => {
  const s = rd.synthSound("ok"), b = new Uint8Array(rd.wavBytes(s));
  assert.equal(String.fromCharCode(...b.slice(0, 4)), "RIFF"); assert.equal(String.fromCharCode(...b.slice(8, 12)), "WAVE");
  assert.equal(b.length, 44 + s.length * 2);
  assert.ok(s.some(v => Math.abs(v) > .2), "it makes a sound");
  assert.ok(rd.synthSound("shutter").some(v => v !== 0) && rd.synthSound("bad").length > s.length);
});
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
t("UPCitemdb titles keep the whole product name, and get an aisle", () => {
  assert.equal(rd.cleanTitle("LIFEWTR Premium Purified Bottled Water pH Balanced with Electrolytes For Taste 1 Liter Bottle (Packaging May Vary)"), "LIFEWTR Premium Purified Bottled Water pH Balanced with Electrolytes For Taste 1 Liter Bottle");
  assert.equal(rd.cleanTitle("Corn Flakes Cereal", "Kellogg's"), "Kellogg's Corn Flakes Cereal");
  assert.equal(rd.upcCat("Food, Beverages & Tobacco > Food Items > Dairy Products > Cheese"), "Dairy & eggs");
  assert.equal(rd.upcCat("Food > Frozen Vegetables"), "Freezer");
});

const m3 = pick(page, ["merge3"]).merge3, plainObj = x => JSON.parse(JSON.stringify(x));
t("offline changes merge into the cloud's copy instead of replacing it", () => {
  const base = { items: [{ id: "a", n: 1 }, { id: "b", n: 1 }], used: [{ d: 1 }] };
  const mine = { items: [{ id: "a", n: 2 }, { id: "c", n: 1 }], used: [{ d: 1 }, { d: 2 }] };
  const theirs = { items: [{ id: "a", n: 1, x: 5 }, { id: "b", n: 1 }, { id: "d", n: 1 }], used: [{ d: 1 }, { d: 3 }] };
  assert.deepEqual(plainObj(m3(base, mine, theirs)), { items: [{ id: "a", n: 2, x: 5 }, { id: "d", n: 1 }, { id: "c", n: 1 }], used: [{ d: 1 }, { d: 3 }, { d: 2 }] });
  assert.deepEqual(plainObj(m3({ u: [{ d: 1 }] }, { u: [{ d: 1 }, { d: 1 }] }, { u: [{ d: 1 }, { d: 2 }] })), { u: [{ d: 1 }, { d: 2 }, { d: 1 }] });
});
const fz = pick(page, ["placeOf", "daysSince", "ageOf", "cookedIn", "fridge", "today", "iso"], { leftIn: b => b.portions, batches: { items: [] } });
t("cooked food has a place; frozen food is out of the fridge, never lost", () => {
  fz.batches = { items: [{ id: "1", portions: 2, cooked: "2026-01-01" }, { id: "2", portions: 2, cooked: "2026-01-02", place: "freezer" }, { id: "3", portions: 1, cooked: "2026-01-01", gone: true }] };
  assert.deepEqual([...fz.cookedIn("fridge").map(b => b.id)], ["1"]);
  assert.deepEqual([...fz.cookedIn("freezer").map(b => b.id)], ["2"]);
  assert.equal(fz.cookedIn("all").length, 2);
  assert.equal(fz.ageOf({ cooked: "2020-01-01", thawed: fz.today() }), 3);
});
const cf = pick(page, ["READY", "COOKED", "NUTK", "cookedFood"]);
t("ready-made food keeps its own name and label", () => {
  const k = cf.cookedFood("Chicken kievs", { kcal: 230, p: 12, c: 14, f: 14 });
  assert.equal(k.label, null); assert.equal(k.per100.kcal, 230);
  assert.equal(cf.cookedFood("Sirloin steak").label, "Steak");
});
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
