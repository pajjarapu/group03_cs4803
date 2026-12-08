const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, relative, resolve } = require('node:path');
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
    if (specifier.startsWith('.')) {
      return loadSource(relative(resolve(__dirname, '../src'), resolve(dirname(filename), specifier)).replace(/\.ts$/, ''));
    }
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
  mapMealToRecipe,
  parseSteps,
  resolveIngredient,
} = loadSource('lib/meal-db');
const { scaleIngredientAmount } = loadSource('lib/servings');

const meal = {
  idMeal: '52772',
  strMeal: 'Teriyaki Chicken Casserole',
  strCategory: 'Chicken',
  strArea: 'Japanese',
  strInstructions: 'Preheat oven to 350 F.\r\nBake for 35 minutes.',
  strMealThumb: 'https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg',
  strTags: 'Meat,Casserole',
  strSource: 'https://example.com/recipe',
  strIngredient1: 'soy sauce',
  strMeasure1: '3/4 cup',
  strIngredient2: 'chopped tomatoes',
  strMeasure2: '1 can',
  strIngredient3: 'minced garlic',
  strMeasure3: '1 teaspoon',
  strIngredient4: 'garlic',
  strMeasure4: '2 cloves',
  strIngredient5: '',
};

test('a MealDB meal maps into the app recipe shape', () => {
  const recipe = mapMealToRecipe(meal);

  assert.equal(recipe.id, '52772');
  assert.equal(recipe.name, 'Teriyaki Chicken Casserole');
  assert.equal(recipe.category, 'Chicken');
  assert.equal(recipe.area, 'Japanese');
  assert.equal(recipe.imageUrl, meal.strMealThumb);
  assert.equal(recipe.sourceUrl, 'https://example.com/recipe');
  assert.deepEqual(recipe.tags, ['Meat', 'Casserole']);
  assert.deepEqual(recipe.steps, ['Preheat oven to 350 F.', 'Bake for 35 minutes.']);
  assert.ok(recipe.tools.includes('Oven'));
  assert.equal(recipe.minutes, 45);
  assert.equal(recipe.servingsCount, 4);

  assert.deepEqual(recipe.ingredients, [
    { id: 'soy-sauce', name: 'Soy sauce', category: 'Pantry', amount: '3/4 cup' },
    { id: 'canned-tomatoes', name: 'Canned tomatoes', category: 'Pantry', amount: '1 can' },
    { id: 'garlic', name: 'Garlic', category: 'Produce', amount: '1 teaspoon + 2 cloves' },
  ]);
});

test('ingredient aliases bridge MealDB labels and the pantry catalog', () => {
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

test('numbered MealDB instructions become readable steps', () => {
  assert.deepEqual(parseSteps('1) Heat the pan.\n2. Add the eggs.\n3: Serve.'), [
    'Heat the pan.',
    'Add the eggs.',
    'Serve.',
  ]);
});

test('recipe ingredients expand the pantry suggestion catalog', () => {
  const recipe = mapMealToRecipe(meal);
  const catalog = ingredientsFromRecipes([recipe]);
  assert.ok(catalog.some(({ id, name, category }) =>
    id === 'soy-sauce' && name === 'Soy sauce' && category === 'Pantry'));
});

test('ingredient amounts scale with serving changes', () => {
  assert.equal(scaleIngredientAmount('24 crackers', 0.5), '12 crackers');
  assert.equal(scaleIngredientAmount('6 Tbsp.', 1.5), '9 Tbsp.');
  assert.equal(scaleIngredientAmount('3/4 cup', 2), '1 1/2 cup');
  assert.equal(scaleIngredientAmount('1 1/2 cups', 2), '3 cups');
  assert.equal(scaleIngredientAmount('1-2 cloves', 2), '2-4 cloves');
  assert.equal(scaleIngredientAmount('1½ cups', 2), '3 cups');
  assert.equal(scaleIngredientAmount('to taste', 2), 'to taste');
});

test('cook time estimation falls back to a sensible default', () => {
  assert.equal(estimateMinutes('Simmer for 20 minutes.', 6, 4), 30);
  assert.equal(estimateMinutes('', 4, 3), 25);
  assert.equal(estimateMinutes('Bake for 1 hour.', 4, 3), 70);
});

test('shipped custom recipes point at real pantry ingredients', () => {
  const { CUSTOM_RECIPES } = loadSource('data/custom-recipes');
  const { INGREDIENTS_BY_ID } = loadSource('data/ingredients');

  for (const recipe of CUSTOM_RECIPES) {
    assert.ok(recipe.id && recipe.name, 'custom recipe needs an id and name');
    assert.ok(recipe.sourceUrl?.startsWith('https://'), 'custom recipe needs a source URL');
    assert.ok(recipe.steps.length > 0, 'custom recipe needs steps');
    for (const ingredient of recipe.ingredients) {
      assert.ok(
        INGREDIENTS_BY_ID[ingredient.id],
        `custom recipe ingredient ${ingredient.id} must exist in the pantry catalog`,
      );
    }
  }
});
