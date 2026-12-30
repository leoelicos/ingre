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
- tradition_lineage: object — origin, lineage, optional notes. See Provenance.
- reference_context: string — statement that the method matches a documented practice in the lineage.
- cross_border_variant: boolean — true when multiple recognized forms exist.
- is_authentic: boolean — true when lineage, primary source, and core technique all match. See Provenance.

### Provenance and authenticity

Authenticity is not exclusive origin. A dish eaten in several countries is not inauthentic. Pho, tacos, bánh mì, and Hainanese chicken rice all have multiple recognized lineages. The record tracks lineage and source fidelity, not a single-country claim.

#### Fields

- tradition_lineage: object — required for finished records
  - origin: string — where the practice began (e.g. "Hainan, China")
  - lineage: string — the specific branch this record describes (e.g. "Singapore/Malaysia" or "Thailand")
  - notes: string — optional, how the lineage relates to the origin

- reference_context: string — required for finished records. A short statement that the ingredients, ratios, and core technique match a documented practice within the stated lineage.

- cross_border_variant: boolean — true when the dish has multiple recognized national or regional forms.

- is_authentic: boolean — true when all three are present:
  1. has_lineage — tradition_lineage is filled
  2. has_primary_source — at least one source is opened and is from the lineage (original language, heritage hawker, regional cookbook, or equivalent)
  3. matches_core_technique — Cooklang follows that source’s governing method

A Singaporean English-language recipe from a heritage hawker is an original-tradition source for the Singapore lineage. An English Wikipedia page alone is not.

Popularity and established practice (national dish, everyday staple) are recorded in the narrative fields. They do not lower the authenticity judgment.

The old 1–5 authenticity_score ladder is retired. Do not use it for new work.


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
