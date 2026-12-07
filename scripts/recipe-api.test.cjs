const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { compileFunction } = require('node:vm');
const ts = require('typescript');

const modules = new Map();
function loadSource(path) {
  const filename = resolve(__dirname, '../src', path + '.ts');
  if (modules.has(filename)) return modules.get(filename).exports;

  const source = readFileSync(filename, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  const importSource = (specifier) => {
    if (specifier === '../data/ingredients.ts') return loadSource('data/ingredients');
    if (!specifier.startsWith('@/')) throw new Error('Unsupported source import: ' + specifier);
    return loadSource(specifier.slice(2));
  };
  modules.set(filename, module);
  compileFunction(outputText, ['exports', 'require'], { filename })(module.exports, importSource);
  return module.exports;
}

const {
  estimateMinutes,
  ingredientsFromRecipes,
  mapApiRecipe,
  resolveIngredient,
} = loadSource('lib/recipe-api');
const { matchRecipe } = loadSource('lib/pantry');

const apiRecipe = {
  id: 449,
  name: 'Beef Tostadas',
  description: 'Crispy tortillas topped with seasoned beef and fresh toppings.',
  difficulty: 'easy',
  meal_type: 'main',
  cuisine: 'mexican',
  dietary_tags: ['nut_free'],
  servings: 6,
  prep_time: 15,
  cook_time: 15,
  calories_per_serving: 450,
  protein: 25,
  image_url: 'https://example.com/tostadas.jpg',
  instructions: [
    'heat the vegetable oil in a frying pan over medium heat',
    'add the beef and cook until browned',
    'serve immediately',
  ],
  ingredients: [
    { id: 58, name: 'Chili powder', category: 'spice', quantity: 1, unit: 'tsp' },
    { id: 37, name: 'Garlic', category: 'vegetable', quantity: 2, unit: 'clove' },
    { id: 8, name: 'Cheddar cheese', category: 'dairy', quantity: 100, unit: 'g' },
    { id: 38, name: 'Garlic', category: 'vegetable', quantity: 1, unit: 'clove', optional: true },
    { id: 99, name: '', quantity: 1, unit: 'g' },
  ],
};

test('a recipeapi.io recipe maps into the app recipe shape', () => {
  const recipe = mapApiRecipe(apiRecipe);

  assert.equal(recipe.id, 'recipeapi-449');
  assert.equal(recipe.name, 'Beef Tostadas');
  assert.equal(recipe.minutes, 30);
  assert.equal(recipe.difficulty, 'Easy');
  assert.equal(recipe.category, 'Main');
  assert.equal(recipe.area, 'Mexican');
  assert.equal(recipe.description, apiRecipe.description);
  assert.equal(recipe.servings, 6);
  assert.equal(recipe.calories, 450);
  assert.equal(recipe.protein, 25);
  assert.equal(recipe.imageUrl, apiRecipe.image_url);
  assert.deepEqual(recipe.tags, ['Nut Free']);
  assert.deepEqual(recipe.steps, [
    'Heat the vegetable oil in a frying pan over medium heat.',
    'Add the beef and cook until browned.',
    'Serve immediately.',
  ]);
  assert.ok(recipe.tools.includes('Large skillet'));
  assert.equal(recipe.panLabel, '1 pan');
});

test('ingredient quantities, aliases, and API categories are preserved', () => {
  const recipe = mapApiRecipe(apiRecipe);

  assert.deepEqual(recipe.ingredients, [
    { id: 'chili-powder', name: 'Chili Powder', category: 'Pantry', amount: '1 tsp' },
    { id: 'garlic', name: 'Garlic', category: 'Produce', amount: '2 clove + 1 clove (optional)' },
    { id: 'cheddar', name: 'Cheddar', category: 'Dairy & Eggs', amount: '100 g' },
  ]);
});

test('hard difficulty and missing times are handled', () => {
  const hard = mapApiRecipe({
    id: 7,
    name: 'Slow Roast',
    difficulty: 'hard',
    prep_time: null,
    cook_time: null,
    instructions: ['Bake for 40 minutes.'],
    ingredients: [{ name: 'Beef', quantity: 1, unit: 'kg' }],
  });

  assert.equal(hard.difficulty, 'Hard');
  assert.equal(hard.minutes, 50);
});

test('pantry ingredient aliases still bridge recipe labels', () => {
  assert.deepEqual(resolveIngredient('Greek yoghurt'), {
    id: 'yogurt', name: 'Greek yogurt', category: 'Dairy & Eggs',
  });
  assert.equal(resolveIngredient('free range eggs').id, 'eggs');
  assert.equal(resolveIngredient('red onions').id, 'onion');
  assert.equal(resolveIngredient('aubergine').category, 'Produce');
  assert.equal(resolveIngredient('coconut milk').category, 'Pantry');
  assert.equal(resolveIngredient('chicken breasts').id, 'chicken');
  assert.equal(resolveIngredient('warm water').id, 'water');
  assert.equal(resolveIngredient('pepper').id, 'black-pepper');
});

test('recipe ingredients expand the pantry suggestion catalog', () => {
  const recipe = mapApiRecipe(apiRecipe);
  const catalog = ingredientsFromRecipes([recipe]);
  assert.ok(catalog.some(({ id, name, category }) =>
    id === 'chili-powder' && name === 'Chili Powder' && category === 'Pantry'));
});

test('cook time estimation falls back to a sensible default', () => {
  assert.equal(estimateMinutes('Simmer for 20 minutes.', 6, 4), 30);
  assert.equal(estimateMinutes('', 4, 3), 25);
  assert.equal(estimateMinutes('Bake for 1 hour.', 4, 3), 70);
});

test('optional imports do not block a pantry match and mixed requirements do', () => {
  const fixture = mapApiRecipe({
    ...apiRecipe,
    ingredients: [
      { name: 'Tomato', quantity: 1 },
      { name: 'Tomato', quantity: 2, optional: true },
      { name: 'Edible flowers', optional: true },
    ],
  });
  assert.deepEqual(matchRecipe(fixture, []).missing, ['Tomato']);
  assert.deepEqual(matchRecipe(fixture, [{ id: 'tomato', name: 'Tomato', category: 'Produce', status: 'have' }]).missing, []);
});
