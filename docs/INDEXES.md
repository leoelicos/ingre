# Database indexes (B.16)

Frequent filter columns and the index that serves each:

| Query / filter                                                                                           | Index                                                                                |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| A user's saved recipes (`saved_recipes.user_id`)                                                         | `saved_recipes_pkey (user_id, recipe_id)`                                            |
| The saves of one recipe (`saved_recipes.recipe_id`), e.g. when a recipe is deleted and its saves cascade | `saved_recipes_recipe_idx (recipe_id)`, added in `0009_saved_recipes_recipe_idx.sql` |
| A recipe by public id (`recipes.public_id`)                                                              | unique constraint on `recipes.public_id`                                             |
| Recipe lines by recipe (`recipe_ingredients.recipe_id`)                                                  | primary key `(recipe_id, position)`                                                  |
| Suggestions by ingredient (`recipe_ingredients.ingredient_id`)                                           | `recipe_ingredients_ingredient_idx`                                                  |
| Catalogue recipes (`recipes.library_id`)                                                                 | `recipes_library_id_idx`                                                             |
| A user by email, case-insensitive                                                                        | `users_email_lower_idx`                                                              |
| A user by public id                                                                                      | unique constraint on `users.public_id`                                               |

## EXPLAIN (PGlite, the test Postgres, after all migrations)

Lookups by recipe, `select user_id from saved_recipes where recipe_id = $1`:

```
Bitmap Heap Scan on saved_recipes
  Recheck Cond: (recipe_id = '1'::bigint)
  ->  Bitmap Index Scan on saved_recipes_recipe_idx
        Index Cond: (recipe_id = '1'::bigint)
```

A user's saved recipes, `select recipe_id from saved_recipes where user_id = $1 order by position`:

```
Sort
  Sort Key: "position"
  ->  Bitmap Heap Scan on saved_recipes
        Recheck Cond: (user_id = '1'::bigint)
        ->  Bitmap Index Scan on saved_recipes_pkey
              Index Cond: (user_id = '1'::bigint)
```

The tables are empty in these plans, so the planner's choice on production-sized data can differ.
`server/src/postgres/indexes.test.ts` checks that the new index exists and is used for lookups by recipe.
