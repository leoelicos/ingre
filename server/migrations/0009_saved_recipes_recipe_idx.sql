-- B.16: look up the saves of one recipe (deleting a recipe cascades through saved_recipes
-- by recipe_id; the primary key (user_id, recipe_id) only helps lookups by user).
create index saved_recipes_recipe_idx on saved_recipes (recipe_id);
