// D.10: the web catalogue (client/src/data) is the source. This checks that the copies the
// native apps ship match it, by recipe id and by content. Plain Node test runner, no dependencies.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  cpSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const names = ["ingredients.json", "recipes.json"];

test("the copy script gives iOS the web catalogue byte for byte", () => {
  // run the real script against a scratch copy of the repo layout
  const scratch = mkdtempSync(join(tmpdir(), "ingre-catalogue-"));
  mkdirSync(join(scratch, "scripts"));
  mkdirSync(join(scratch, "client/src/data"), { recursive: true });
  cpSync(
    join(root, "scripts/copy-native-library.mjs"),
    join(scratch, "scripts/copy-native-library.mjs"),
  );
  for (const name of names)
    cpSync(
      join(root, "client/src/data", name),
      join(scratch, "client/src/data", name),
    );
  execFileSync(process.execPath, [
    join(scratch, "scripts/copy-native-library.mjs"),
  ]);
  for (const name of names) {
    assert.equal(
      readFileSync(join(scratch, "ios/Ingre/Resources", name), "utf8"),
      read("client/src/data/" + name),
      name,
    );
  }
});

test("the iOS build copies the catalogue before it builds", () => {
  const workflow = read(".github/workflows/native.yml");
  assert.match(workflow, /node scripts\/copy-native-library\.mjs/);
});

const byId = (text) => {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : (data.recipes ?? data.ingredients);
  return new Map(list.map((row) => [row.id, row]));
};

// Android ships its own committed copy. It is compared on the fields both shapes share:
// the recipe id, name and portions, and each ingredient id, quantity and measure.
const sharedRecipe = (recipe) => ({
  name: recipe.name,
  portions: recipe.portions,
  ingredients: recipe.ingredients.map(
    ({ ingredientId, quantity, measure }) => ({
      ingredientId,
      quantity,
      measure,
    }),
  ),
});

test("Android ships every web recipe id with the same name, portions and ingredients", () => {
  const web = byId(read("client/src/data/recipes.json"));
  const android = byId(read("android/app/src/main/assets/recipes.json"));
  const missing = [...web.keys()].filter((id) => !android.has(id));
  const extra = [...android.keys()].filter((id) => !web.has(id));
  const changed = [...web.keys()].filter(
    (id) =>
      android.has(id) &&
      JSON.stringify(sharedRecipe(web.get(id))) !==
        JSON.stringify(sharedRecipe(android.get(id))),
  );
  assert.deepEqual(
    { missing, extra, changed },
    { missing: [], extra: [], changed: [] },
  );
});

test("Android ships every web ingredient id with the same name", () => {
  const web = byId(read("client/src/data/ingredients.json"));
  const android = byId(read("android/app/src/main/assets/ingredients.json"));
  assert.deepEqual([...android.keys()].sort(), [...web.keys()].sort());
  for (const [id, row] of web) assert.equal(android.get(id).name, row.name, id);
});

test("the recipes.db copies are the same file everywhere", () => {
  const source = readFileSync(join(root, "catalogue/recipes.db"));
  for (const path of [
    "client/public/recipes.db",
    "ios/Ingre/Resources/recipes.db",
    "android/app/src/main/assets/recipes.db",
  ]) {
    assert.ok(existsSync(join(root, path)), path);
    assert.ok(source.equals(readFileSync(join(root, path))), path);
  }
});

test("catalogue/recipes.db matches client/src/data ingredients and recipes", () => {
  const webIngredients = JSON.parse(
    read("client/src/data/ingredients.json"),
  ).ingredients;
  const webRecipes = JSON.parse(read("client/src/data/recipes.json")).recipes;
  const db = new DatabaseSync(join(root, "catalogue/recipes.db"), {
    readOnly: true,
  });

  try {
    const dbIngredients = db
      .prepare(
        "SELECT id, name, category, pantry, approx_grams, allergens FROM ingredients ORDER BY id",
      )
      .all();
    const expectedIngredients = webIngredients
      .map((ing) => ({
        id: ing.id,
        name: ing.name,
        category: ing.category,
        pantry: ing.pantry ?? null,
        approx_grams: ing.approxGrams ?? null,
        allergens: JSON.stringify(ing.allergens || []),
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
    assert.deepEqual(
      dbIngredients.map((r) => ({ ...r })),
      expectedIngredients,
    );

    const dbMeasures = db
      .prepare(
        "SELECT ingredient_id, measure, grams FROM ingredient_measures ORDER BY ingredient_id, measure",
      )
      .all()
      .map((r) => ({ ...r }));
    const expectedMeasures = webIngredients
      .flatMap((ing) =>
        Object.entries(ing.measureGrams || {}).map(([measure, grams]) => ({
          ingredient_id: ing.id,
          measure,
          grams,
        })),
      )
      .sort(
        (a, b) =>
          a.ingredient_id.localeCompare(b.ingredient_id) ||
          a.measure.localeCompare(b.measure),
      );
    assert.deepEqual(dbMeasures, expectedMeasures);

    const dbRecipes = db
      .prepare("SELECT id, name, portions, method FROM recipes ORDER BY id")
      .all()
      .map((r) => ({ ...r }));
    const expectedRecipes = webRecipes
      .map((rec) => ({
        id: rec.id,
        name: rec.name,
        portions: rec.portions ?? 1,
        method: JSON.stringify(rec.method || []),
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
    assert.deepEqual(dbRecipes, expectedRecipes);

    const dbLines = db
      .prepare(
        "SELECT recipe_id, ingredient_id, quantity, measure FROM recipe_ingredients ORDER BY recipe_id, ingredient_id",
      )
      .all()
      .map((r) => ({ ...r }));
    const expectedLines = webRecipes
      .flatMap((rec) =>
        rec.ingredients.map((line) => ({
          recipe_id: rec.id,
          ingredient_id: line.ingredientId,
          quantity: line.quantity,
          measure: line.measure,
        })),
      )
      .sort(
        (a, b) =>
          a.recipe_id.localeCompare(b.recipe_id) ||
          a.ingredient_id.localeCompare(b.ingredient_id),
      );
    assert.deepEqual(dbLines, expectedLines);
  } finally {
    db.close();
  }
});
