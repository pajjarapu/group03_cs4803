ALTER TABLE recipes
  DROP CONSTRAINT recipes_difficulty_check,
  ADD CONSTRAINT recipes_difficulty_check CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  ADD COLUMN description text,
  ADD COLUMN servings integer,
  ADD COLUMN calories real,
  ADD COLUMN protein real,
  ADD COLUMN image_url text,
  ADD COLUMN category text,
  ADD COLUMN area text,
  ADD COLUMN tags text[],
  ADD COLUMN source_url text;

ALTER TABLE recipe_ingredients ADD COLUMN optional boolean NOT NULL DEFAULT false;
