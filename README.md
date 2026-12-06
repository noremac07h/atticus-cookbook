# Cookbook

Meal-prep cookbook, hosted on GitHub Pages. Recipes are `recipes.json`; the
week plan, favourites, cooking history and added recipes live in the same
private Supabase store as the Habit Tracker (documents `cook/plan`,
`cook/ui`, `cook/recipes`), behind the same login. Atticus reads and writes
those documents. Suggestions and the cook-day plan are worked out in the
page: no AI calls.

Pantry scanning runs in its own full-screen layer (`#scanner`), outside the
page, so saves and syncs never restart the camera. A pack held in view counts
once (the same code counts again only after 1.5 s out of view). Each scan
beeps (WAV clips played by `<audio>`, unlocked on the tap that opens the
scanner, so they follow the media volume; Web Audio as the fallback; a
Sound on/off button in the scanner) and shows a card at the bottom: the
item's full name and whether it's new or one you already had. The card goes
after 4 s; tap it to open it (how many, undo, details, "Same as …?"), or tap
a row in the scanned list to open that one again. Unknown barcodes are
photographed: the front when you tap the shutter, the nutrition panel by
itself once the phone reads a nutrition table in view (three or more of its
row names, and calories that agree with the macros). Items can carry `qty`
(how many) and `where` (fridge / freezer / cupboard, overriding the aisle);
the list filters by where things are kept. A recount shows what's still to
find, each with a + to tick it off. Finishing it opens a review: each item
not found is kept or removed on its own, shows where it came from (`from:
"shop"` for the shopping list) and when, and is offered any new scan from
this recount (`stocktake.added`) that looks like it, to fold together. A
recount counts from nothing: the first scan of an item makes it 1, each one
after adds 1. A finished recount can be undone for two days
(`lastRecount`): what it removed comes back and the recount reopens.

Grocery orders don't go straight in. Atticus's `pantry_import_tesco` and
the shopping list's "I bought these" put the items in `cook/pantry`
`incoming`; Pantry (or the scanner) shows "Add from grocery order", a Yes
or No for each, and the button goes once none are left.

Unknown barcodes cost no tokens where possible: remembered codes, then Open
Food Facts, then UPCitemdb (through the `lookup-code` Supabase function in
atticus-plate, no AI). Photos of an unknown pack are read in the browser
(Tesseract.js 5.1.1, loaded only when needed): the title is the biggest print
on the front; the nutrition panel is read live off the camera (or from the
photo) and accepted only when calories agree with the macros. Claude (`read-label`) reads a pack only when that
fails, as `cook/pantry` `settings.labelAI` allows: `ask` (default, a button),
`auto`, or `never`. The iPhone app follows the same setting.


Cooking: a pantry item's **Cooked** button (or "Cooked something") moves raw
food into the fridge as a cooked batch (`cook/batches`, `plain: true`) with
per-portion nutrition from a small cooked-food table (`COOKED`, kept in step
with Atticus's `ToolExecutor+Cooking.swift`). Finished = used up without
cooking; Tossed = thrown out. Marking a recipe cooked takes its fresh
ingredients from the pantry (Undo in the toast). Every use is logged in
`cook/pantry` `used`; Shopping's **Restock** lists what you use 2+ times in
6 weeks and are out of or down to the last of (tossed food never counts).

Names: an item is the product on the pack. Open Food Facts names keep the
brand and full name; UPCitemdb titles keep everything but bracketed notes.
An item is the same as another only by barcode or by exact full name; only
a plain typed or shopping-list name ("sugar") finds an item by its recipe
label, so brown sugar is never granulated sugar and cornflakes never
sweetcorn. Once (`settings.realNames`), every product barcode already
scanned is looked up again and the item renamed to its real name.

Pantry page: search your items, Scan or add beside it (typing items is in
the scanner), and "Not sure it's right?" opens the recount options. The
"packs the phone can't read" setting is in the scanner.


Pantry shelves: the list groups cupboard food (and jars or sauces kept
elsewhere) into shelves worked out from the name (`SHELVES`, `shelfOf`):
spices and herbs, sauces, baking, breakfast, pasta and rice, bread, tins and
stock, nuts and seeds, drinks, supplements, snacks. Display only: the stored
aisle (`cat`), recount areas and Atticus are unchanged. Each row shows the
pack (`2 × 400 g`): the saved size, else the size its barcode remembers, else
one read from the name; without one it shows "size?" to add it. Labels come
from `productLabel`: pasta shapes by their usual name (quills are penne), and
a recipe word inside a product's name doesn't make it that food (milk
chocolate chips aren't milk). Automatic labels from before were corrected
once (`labelsV: 2`). With 2 or more packs, **Finished 1** takes one off;
More has "Finished all".

Cooking by weight: "Cooked something" takes ingredients by weight from
pantry items with a label (calories add up from the labels' per 100 g) and
the cooked pot's weight (`totalG`). Any batch with a weight (`totalG`, or a
plain batch's portion `g`) has **Weigh**: the grams you took are logged as
part of a portion (`portions: 0.65`, `amount: "260 g"`), so Plate, Atticus
and portions left work unchanged. More, "Weigh the pot" adds `totalG` to a
recipe batch.

Grocery order sheet: everything waiting in `incoming` is taken as yes. Each
row has only **No** (didn't come, isn't yours); tapping a row opens its count,
name and pack size. **Put it all away** puts the rest in. The same product
twice in an order, or already waiting, is one row with the counts added
(`mergeIncoming`; Atticus's Tesco import does the same). Under the list,
"Anything missing?" opens the scanner or the add-an-item sheet.
**Put it all away** shows Undo for a few seconds (`undoPutAway`).
