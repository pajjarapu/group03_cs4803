import { RECIPES } from '../../src/data/recipes.ts';
import { ingredientsFromRecipes } from '../../src/lib/recipe-api.ts';

export async function seedCatalog(db) {
  await putCatalog(db, RECIPES);
}

export async function putCatalog(db, recipes, startOrder = 0) {
  const ingredients = ingredientsFromRecipes(recipes);
  await db.query(`
    INSERT INTO ingredients (id, name, category, sort_order)
    SELECT id, name, category, sort_order
    FROM jsonb_to_recordset($1) AS seed(id text, name text, category text, sort_order integer)
    ON CONFLICT (id) DO UPDATE SET
      name = excluded.name, category = excluded.category, sort_order = excluded.sort_order
  `, [JSON.stringify(ingredients.map((ingredient, sort_order) => ({ ...ingredient, sort_order })))]);

  for (const [order, recipe] of recipes.entries()) {
    await db.query(`
      INSERT INTO recipes (id, name, minutes, difficulty, rating, rating_count, pan_label, tools,
        cleanup_note, steps, sort_order, description, servings, calories, protein, image_url, category,
        area, tags, source_url)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
      ON CONFLICT (id) DO UPDATE SET name = excluded.name, minutes = excluded.minutes,
        difficulty = excluded.difficulty, rating = excluded.rating, rating_count = excluded.rating_count,
        pan_label = excluded.pan_label, tools = excluded.tools, cleanup_note = excluded.cleanup_note,
        steps = excluded.steps, sort_order = excluded.sort_order, description = excluded.description,
        servings = excluded.servings, calories = excluded.calories, protein = excluded.protein,
        image_url = excluded.image_url, category = excluded.category, area = excluded.area,
        tags = excluded.tags, source_url = excluded.source_url
    `, [
      recipe.id, recipe.name, recipe.minutes, recipe.difficulty, recipe.rating, recipe.ratingCount,
      recipe.panLabel, recipe.tools, recipe.cleanupNote, recipe.steps, startOrder + order,
      recipe.description, recipe.servings, recipe.calories, recipe.protein, recipe.imageUrl,
      recipe.category, recipe.area, recipe.tags, recipe.sourceUrl,
    ]);
    await db.query('DELETE FROM recipe_ingredients WHERE recipe_id = $1', [recipe.id]);
    const rows = recipe.ingredients.map(({ id, amount, optional }, sort_order) => ({
      id, amount, optional: optional === true, sort_order,
    }));
    await db.query(`
      INSERT INTO recipe_ingredients (recipe_id, ingredient_id, amount, optional, sort_order)
      SELECT $1, id, amount, optional, sort_order
      FROM jsonb_to_recordset($2) AS entry(id text, amount text, optional boolean, sort_order integer)
    `, [recipe.id, JSON.stringify(rows)]);
  }
}

export async function getCatalog(db) {
  const { rows: ingredients } = await db.query('SELECT id, name, category FROM ingredients ORDER BY sort_order, id');
  const { rows: recipes } = await db.query(`
    SELECT r.id, r.name, r.minutes, r.difficulty, r.rating, r.rating_count AS "ratingCount",
      r.pan_label AS "panLabel", r.tools, r.cleanup_note AS "cleanupNote", r.steps,
      r.description, r.servings, r.calories, r.protein, r.image_url AS "imageUrl", r.category, r.area,
      r.tags, r.source_url AS "sourceUrl",
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', i.id, 'amount', ri.amount, 'name', i.name, 'category', i.category, 'optional', ri.optional
        ) ORDER BY ri.sort_order)
        FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
        WHERE ri.recipe_id = r.id
      ), '[]'::jsonb) AS ingredients
    FROM recipes r ORDER BY r.sort_order, r.id
  `);
  return { ingredients, recipes };
}
