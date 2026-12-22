/**
 * Copies the web catalogue into the native apps (#195).
 * One source: client/src/data. Never hand-edit the copies.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const names = ["ingredients.json", "recipes.json"];
/* iOS gets the web files as they are; Android gets its own shape, generated below. */
const destinations = ["ios/Ingre/Resources"];

for (const dest of destinations) {
  const dir = join(root, dest);
  mkdirSync(dir, { recursive: true });
  for (const name of names) {
    copyFileSync(join(root, "client/src/data", name), join(dir, name));
  }
}

console.log("Copied ingredients.json and recipes.json into ios/.");

/*
 * D.10: Android reads its own shape, so its copies are generated from the web catalogue
 * instead of copied byte for byte. Recipes are a plain array, each ingredient line carries
 * the ingredient's name and category, and the method steps are joined into "instructions".
 */
const androidDir = join(root, "android/app/src/main/assets");
const webIngredients = JSON.parse(
  readFileSync(join(root, "client/src/data/ingredients.json"), "utf8"),
).ingredients;
const webRecipes = JSON.parse(
  readFileSync(join(root, "client/src/data/recipes.json"), "utf8"),
).recipes;
const ingredientById = new Map(webIngredients.map((row) => [row.id, row]));

const androidIngredients = webIngredients.map(({ id, name }) => ({ id, name }));
const androidRecipes = webRecipes.map((recipe) => ({
  id: recipe.id,
  name: recipe.name,
  portions: recipe.portions,
  ingredients: recipe.ingredients.map((line) => {
    const ingredient = ingredientById.get(line.ingredientId);
    return {
      ingredientId: line.ingredientId,
      name: ingredient.name,
      quantity: line.quantity,
      measure: line.measure,
      category: ingredient.category,
    };
  }),
  instructions: recipe.method.join("\n"),
}));

mkdirSync(androidDir, { recursive: true });
writeFileSync(
  join(androidDir, "ingredients.json"),
  JSON.stringify(androidIngredients, null, 2) + "\n",
);
writeFileSync(
  join(androidDir, "recipes.json"),
  JSON.stringify(androidRecipes, null, 2) + "\n",
);

console.log("Wrote the Android catalogue from the web catalogue.");
