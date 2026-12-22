-- A.7: natural-language recipe search by Postgres full text. Free and in-database:
-- no extension, no embeddings, no external service.
--
-- recipes.search holds the recipe's name (weight A) and its ingredient lines (weight B,
-- each line's own name, else the catalogue name). Triggers keep it current when a recipe
-- or one of its lines is written. A GIN index makes "search @@ query" fast.
-- (0004 is claimed by open PRs #329, #331 and #333; 0005 may need renumbering on merge.)

alter table recipes add column search tsvector;

create function recipe_search_vector(rid bigint, rname text)
returns tsvector language sql stable as $$
  select setweight(to_tsvector('english', coalesce(rname, '')), 'A')
    || setweight(to_tsvector('english', coalesce((
         select string_agg(coalesce(ri.name, i.name), ' ' order by ri.position)
         from recipe_ingredients ri
         join ingredients i on i.id = ri.ingredient_id
         where ri.recipe_id = rid
       ), '')), 'B')
$$;

create function recipes_search_before() returns trigger language plpgsql as $$
begin
  new.search := recipe_search_vector(new.id, new.name);
  return new;
end
$$;

create trigger recipes_search_before
  before insert or update of name on recipes
  for each row execute function recipes_search_before();

create function recipe_lines_search_after() returns trigger language plpgsql as $$
begin
  update recipes r
    set search = recipe_search_vector(r.id, r.name)
    where r.id = case when tg_op = 'DELETE' then old.recipe_id else new.recipe_id end;
  return null;
end
$$;

create trigger recipe_lines_search_after
  after insert or update or delete on recipe_ingredients
  for each row execute function recipe_lines_search_after();

-- recipes already stored
update recipes set search = recipe_search_vector(id, name);

create index recipes_search_idx on recipes using gin (search);
