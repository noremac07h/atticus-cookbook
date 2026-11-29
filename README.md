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
beeps and shows a card at the bottom (what went in, − / + for how many, tap
for details). Unknown barcodes are photographed: it outlines the text it
finds, waits for the phone to hold still, then takes the photo with a shutter
sound. Items can carry `qty` (how many) and `where` (fridge / freezer /
cupboard, overriding the aisle); the list filters by where things are kept.
A recount shows what's still to find, each with a + to tick it off, and a new
scan offers "Same as …?" to match it to an item already on the list.

Unknown barcodes cost no tokens where possible: remembered codes, then Open
Food Facts, then UPCitemdb (through the `lookup-code` Supabase function in
atticus-plate, no AI). Photos of an unknown pack are read in the browser
(Tesseract.js 5.1.1, loaded only when needed): the title is the biggest print
on the front; the nutrition panel is parsed and accepted only when calories
agree with the macros. Claude (`read-label`) reads a pack only when that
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
