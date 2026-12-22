#!/usr/bin/env node
/*
 * A.14: builds client/src/data/nutrition-usda.json from USDA FoodData Central (public domain, CC0).
 *
 * Source: USDA's published full downloads (Foundation Foods and SR Legacy, JSON), which are the same
 * records the FDC API serves:
 *   https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_json_2025-04-24.zip
 *   https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_json_2018-04.zip
 * The FDC API (https://api.nal.usda.gov/fdc/v1/foods/search) allows only 10 requests an hour on
 * DEMO_KEY, so pass --api with FDC_API_KEY=<your key> to read each food from the API instead.
 *
 * Each catalogue ingredient is mapped by hand to one FDC food (scripts/usda-nutrition-map.json).
 * Values are copied as published, per 100 g: Energy (kcal, nutrient 208), Protein (203),
 * Total lipid (fat) (204), Carbohydrate, by difference (205). A mapped food missing any of the
 * four is left out and reported, never filled in. Unmapped ingredients get no row.
 *
 * Usage: node scripts/import-usda-nutrition.mjs [--dir <folder with the two zips>] [--api]
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const dirArg = args.indexOf("--dir");
const dir = dirArg === -1 ? join(root, ".fdc-cache") : args[dirArg + 1];
const useApi = args.includes("--api");
const DOWNLOADS = {
  Foundation: "FoodData_Central_foundation_food_json_2025-04-24",
  "SR Legacy": "FoodData_Central_sr_legacy_food_json_2018-04",
};
const NUTRIENTS = {
  208: "energyKcal",
  203: "proteinG",
  204: "fatG",
  205: "carbsG",
};

const loadDownloads = () => {
  mkdirSync(dir, { recursive: true });
  const foods = new Map();
  for (const [type, name] of Object.entries(DOWNLOADS)) {
    const zip = join(dir, `${name}.zip`);
    if (!existsSync(zip)) {
      execFileSync("curl", [
        "-sfL",
        "-o",
        zip,
        `https://fdc.nal.usda.gov/fdc-datasets/${name}.zip`,
      ]);
    }
    const json = JSON.parse(
      execFileSync("unzip", ["-p", zip], { maxBuffer: 1 << 30 }).toString()
    );
    for (const food of Object.values(json)[0])
      if (food) foods.set(food.fdcId, { ...food, dataType: type });
  }
  return foods;
};

const loadApi = async (ids) => {
  const key = process.env.FDC_API_KEY ?? "DEMO_KEY";
  const foods = new Map();
  for (const id of ids) {
    const res = await fetch(
      `https://api.nal.usda.gov/fdc/v1/food/${id}?api_key=${key}`
    );
    if (res.status === 429) {
      console.error(
        `Rate limited by the FDC API after ${foods.size} foods; stopping.`
      );
      break;
    }
    if (!res.ok) throw new Error(`FDC API ${res.status} for ${id}`);
    foods.set(id, await res.json());
  }
  return foods;
};

const per100g = (food) => {
  const out = {};
  for (const n of food.foodNutrients ?? []) {
    const key = NUTRIENTS[n.nutrient?.number];
    if (key && n.nutrient.unitName !== "kJ" && typeof n.amount === "number")
      out[key] = n.amount;
  }
  return Object.keys(NUTRIENTS).length === Object.keys(out).length ? out : null;
};

const map = JSON.parse(
  readFileSync(join(root, "scripts/usda-nutrition-map.json"), "utf8")
);
const ids = Object.values(map.matches).map((m) => m.fdcId);
const foods = useApi ? await loadApi(ids) : loadDownloads();
const ingredients = {};
const skipped = [];
for (const [id, m] of Object.entries(map.matches)) {
  const food = foods.get(m.fdcId);
  const values = food && per100g(food);
  if (!food || !values) {
    skipped.push(id);
    continue;
  }
  ingredients[id] = {
    fdcId: food.fdcId,
    description: food.description,
    dataType: food.dataType,
    per100g: values,
  };
}
const out = {
  source: "USDA FoodData Central",
  license: "Public domain (CC0), U.S. Department of Agriculture",
  datasets: Object.values(DOWNLOADS).map(
    (n) => `https://fdc.nal.usda.gov/fdc-datasets/${n}.zip`
  ),
  ingredients,
  unmatched: map.unmatched,
};
writeFileSync(
  join(root, "client/src/data/nutrition-usda.json"),
  JSON.stringify(out, null, 2) + "\n"
);
console.log(
  `Imported ${Object.keys(ingredients).length} ingredients; skipped ${
    skipped.length
  } (${skipped.join(", ") || "none"}); unmatched ${map.unmatched.length}.`
);
