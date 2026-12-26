# Recipe Library Schema

Strongly vetted common-knowledge restaurant dishes, documented as a reference library (not proprietary recipes).

## Entities

### Recipe
- id: string (primary, e.g. "spag-bol")
- name: string (max 255) — canonical name
- name_variations: string[] — other names for this same dish, including spellings. Not separate recipes.
- name_original: object[] — required. The dish's name in its original language(s). Each entry has:
  - text: string — the name in the original script
  - lang: string — ISO 639-1 language code (zh, vi, th, ja, etc.)
  - romanization: string — optional, standard romanization when useful
  - note: string — optional, what this name refers to if there are multiple
  Never replace the original name with a loose English descriptive gloss. The English `name` is a translation or common English form; `name_original` is the searchable authentic term.
- name_line: string — one factual line on the name, for under the title. Written only when a source states it. Empty when the name's origin is not stated. No myth, no guess.
- family: string — dishes that are the same bowl, or the obvious sibling (beef pho and chicken pho). Absent when the dish stands alone.
- what: string — the food itself, as a noun phrase
- who: string — who serves or eats it
- how: string[] — Cooklang steps. Based on an original-language recipe or an original-tradition source, not solely on an English gloss. The original-language source must be recorded in `sources`.
- sources must include at least one original-language recipe or original-tradition source when one can be located. English translations are supplementary.
- disambiguation: string, nullable — set only when the name could be a different thing. Absent otherwise.
- cuisine: string
- category: string — main, appetizer, dessert, drink, etc.
- core_ingredients: IngredientRef[] — required
- optional_ingredients: IngredientRef[]
- pantry_ingredients: IngredientRef[] — staples assumed available (salt, oil, tomato paste, etc.)
- known_swaps: Swap[]
- allergens: string[] — allergen ids, union of the allergens on ingredients that are actually in the dish
- sources: Source[] — required. A recipe is not added without one.
- source_notes: string — what the sources support, and where they disagree. This is not a source.
- from_scratch_notes: string
- authenticity_score: integer 1–5 — how well the dish is attested. See the rubric. This is not a source.
- authenticity_basis: string — which evidence set the score. No method, quantity, or ingredient is copied here.

### Authenticity

The score follows sources that were opened. It is not a rank of cuisines. A French book does not outrank a Vietnamese, Chinese, Mexican, or any other national source. Michelin is not a source. Escoffier authenticates French dishes only.

| Score | Meaning |
|---|---|
| 5 | A source from the dish's own tradition was opened and names it. A culinary-school text of that country qualifies. So does the dish's own reference in its own language. |
| 4 | An opened reference names the dish and a cuisine is stated, but not yet a source from that country itself. |
| 3 | Its own page was opened, but no cuisine is stated. |
| 2 | Named only on a list page, not in an article about the dish. |
| 1 | Catalogue line only. A generated protein-on-a-dish line is a 1 even when the real dish is a 5. |

- restaurant_score: integer 1, or absent. 1 means a web search found a real restaurant menu that lists this dish. Absent means not searched yet. A 1 is not given because an old article used the word "restaurant." No new dish is added because a menu had it.
- restaurant_basis: string — the restaurant, the place, and the menu page. No method or quantities copied.


### Source
Two kinds. Do not invent a title, author, year, URL, quantity, or ingredient.
- kind: "opened-page" — a web page or book that was opened. `url` is that page. `verified` is true.
- kind: "project-catalogue" — one line in the traditional-world files in this project. `url` is that file. `verified` is false. A site name printed inside a generic line (TasteAtlas, Wikipedia, "menu staple") is not promoted to its own source.
- title: string
- author: string — empty when none is named
- year: string — empty when none is printed
- url: string
- publication: string
- accessed: string — ISO date
- verified: boolean
- note: string — what this source supports, and what it does not

If an opened page contradicts the record, write the contradiction in `note` and in `source_notes`. Do not silently change the record to match it, and do not cite a source as if it agreed.

### Ingredient
- id: string (primary, e.g. "onion")
- name: string
- category: string — produce, protein, dairy, spice, etc.
- common_allergens: string[]

### Allergen
- id: string (e.g. "gluten", "dairy", "nuts", "shellfish", "egg", "soy", "fish")

### Swap
- from_ingredient_id: string
- to_ingredient_id: string
- note: string

### IngredientRef
- ingredient_id: string
- quantity_note: string (optional, e.g. "to taste", "1 cup")
