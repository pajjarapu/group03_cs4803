const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, relative, resolve } = require('node:path');
const { test } = require('node:test');
const { compileFunction } = require('node:vm');
const ts = require('typescript');

// Run the same TypeScript used by the app without Metro or a second test compiler.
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
  defaultRecipeFilters,
  hasCustomRecipeFilters,
  kitchenMatches,
} = loadSource('lib/kitchen');
const { addDays, currentStreak } = loadSource('lib/dates');
const { INGREDIENTS } = loadSource('data/ingredients');
const { CUSTOM_RECIPES } = loadSource('data/custom-recipes');
const { addIngredients, createInitialState, recordMeal, restoreKitchen, serializeKitchen } =
  loadSource('store/kitchen-state');

const tomatoSkillet = 'tomato-egg-skillet';

// MealDB-shaped fixtures keep these tests deterministic without a network call.
const RECIPES = [
  {
    id: tomatoSkillet, name: 'Tomato Egg Skillet', minutes: 15, difficulty: 'Easy',
    rating: 0, ratingCount: 0, panLabel: '1 pan', tools: ['Large skillet'], cleanupNote: 'One pan',
    ingredients: [{ id: 'eggs', amount: '2' }, { id: 'tomato', amount: '1' }, { id: 'spinach', amount: '1 cup' }],
    steps: ['Cook the tomato.', 'Add the eggs.'],
  },
  {
    id: 'lemon-chicken', name: 'One-Pan Lemon Chicken', minutes: 30, difficulty: 'Easy',
    rating: 0, ratingCount: 0, panLabel: '1 pan', tools: ['Large skillet'], cleanupNote: 'One pan',
    ingredients: [{ id: 'chicken-thighs', amount: '4' }, { id: 'lemon', amount: '1' }],
    steps: ['Cook the chicken.'],
  },
  {
    id: 'black-bean-quesadilla', name: 'Black Bean Quesadilla', minutes: 8, difficulty: 'Easy',
    rating: 0, ratingCount: 0, panLabel: 'Microwave', tools: ['Microwave'], cleanupNote: 'One plate',
    ingredients: [{ id: 'black-beans', amount: '1/2 cup' }, { id: 'cheddar', amount: '1/4 cup' }],
    steps: ['Microwave until melted.'],
  },
  ...Array.from({ length: 7 }, (_, index) => ({
    id: `fixture-${index + 1}`,
    name: `Fixture Recipe ${index + 1}`,
    minutes: 20 + index,
    difficulty: 'Easy',
    rating: 0,
    ratingCount: 0,
    panLabel: '1 pan',
    tools: ['Large skillet'],
    cleanupNote: 'One pan',
    ingredients: [{ id: 'rice', amount: '1 cup' }],
    steps: ['Cook it.'],
  })),
];

test('a new kitchen can find, cook, and save a meal using its pantry', () => {
  const now = new Date(2026, 10, 29, 12);
  const empty = createInitialState(false, now);
  assert.equal(empty.pantry.length, 0);
  assert.equal(empty.mealsCooked, 0);

  const kitchen = addIngredients(
    {
      ...empty,
      prefs: {
        dietary: ['Vegetarian'],
        equipment: ['skillet'],
        time: '15 min',
        skill: 'Beginner',
        goals: ['Use up food'],
      },
    },
    ['eggs', 'tomato', 'spinach', 'eggs'],
  );
  assert.equal(kitchen.pantry.length, 3);

  const available = kitchenMatches(kitchen, RECIPES);
  const recipe = available.find(({ recipe }) => recipe.id === tomatoSkillet);
  assert.deepEqual(recipe.match.missing, []);
  assert.deepEqual(recipe.match.low, []);
  assert.ok(!available.some(({ recipe }) => recipe.id === 'lemon-chicken'));
  assert.ok(!available.some(({ recipe }) => recipe.id === 'black-bean-quesadilla'));

  const cooked = recordMeal(
    { ...kitchen, logSheetRecipeId: tomatoSkillet },
    {
      recipeId: tomatoSkillet,
      recipeName: 'Tomato Egg Skillet',
      onePan: true,
      updates: [
        { ingredientId: 'eggs', status: 'used' },
        { ingredientId: 'spinach', status: 'low' },
      ],
      rating: 5,
      photoUri: 'blob:sample-photo',
    },
    now,
  );
  assert.equal(cooked.mealsCooked, 1);
  assert.equal(cooked.recipesTried, 1);
  assert.deepEqual(cooked.celebration, ['first-meal', 'one-pan']);
  assert.equal(currentStreak(cooked.cookedDays, now), 1);
  assert.equal(cooked.history[0].photoUri, 'blob:sample-photo');

  const reloaded = restoreKitchen(serializeKitchen(cooked));
  assert.deepEqual(reloaded.prefs, kitchen.prefs);
  assert.equal(reloaded.logSheetRecipeId, null);
  assert.equal(reloaded.celebration, null);
  assert.deepEqual(reloaded.earnedAchievementIds, ['first-meal', 'one-pan']);
  assert.equal(reloaded.history[0].recipeId, tomatoSkillet);
  assert.equal(reloaded.history[0].rating, 5);
  assert.equal(reloaded.history[0].photoUri, undefined);
  assert.equal(reloaded.pantry.find(({ id }) => id === 'tomato').status, 'have');

  const nextMatch = kitchenMatches(reloaded, RECIPES).find(({ recipe }) => recipe.id === tomatoSkillet);
  assert.deepEqual(nextMatch.match.missing, ['Eggs']);
  assert.deepEqual(nextMatch.match.low, ['Spinach']);
});

test('recipe filters start from saved kitchen preferences', () => {
  const prefs = {
    dietary: ['Vegetarian'],
    time: '15 min',
    equipment: ['skillet'],
    skill: 'Beginner',
    goals: [],
  };
  const filters = defaultRecipeFilters(prefs);

  assert.equal(filters.time, '15 min');
  assert.deepEqual(filters.equipment, ['skillet']);
  assert.deepEqual(filters.dietary, ['Vegetarian']);
  assert.equal(filters.difficulty, 'Easy');
  assert.equal(filters.readiness, 'Any');
  assert.equal(hasCustomRecipeFilters(filters, prefs), false);
  assert.equal(hasCustomRecipeFilters({ ...filters, onePan: true }, prefs), true);
});

test('recipe matching can override dietary and equipment preferences', () => {
  const recipe = (id, tool, ingredient) => ({
    id,
    name: id,
    minutes: 10,
    difficulty: 'Easy',
    rating: 0,
    ratingCount: 0,
    panLabel: '1 pan',
    tools: ['Cutting board', tool],
    cleanupNote: '',
    ingredients: [{ id: ingredient, category: ingredient === 'chicken' ? 'Meat & Fish' : 'Produce', amount: '1' }],
    steps: ['Cook it.'],
  });
  const recipes = [
    recipe('veggie-skillet', 'Large skillet', 'spinach'),
    recipe('meat-skillet', 'Large skillet', 'chicken'),
    recipe('veggie-oven', 'Oven', 'spinach'),
  ];
  const state = {
    ...createInitialState(),
    prefs: {
      dietary: ['Vegetarian'],
      time: '30 min',
      equipment: ['oven'],
      skill: 'Comfortable',
      goals: [],
    },
  };

  assert.deepEqual(
    kitchenMatches(state, recipes).map(({ recipe: match }) => match.id),
    ['veggie-oven'],
  );
  assert.deepEqual(
    kitchenMatches(state, recipes, { dietary: [], equipment: ['skillet'] })
      .map(({ recipe: match }) => match.id),
    ['veggie-skillet', 'meat-skillet'],
  );
});

test('dietary filters handle nuts, pescatarian, and halal rules', () => {
  const makeRecipe = (id, ingredients) => ({
    id,
    name: id,
    minutes: 10,
    difficulty: 'Easy',
    rating: 0,
    ratingCount: 0,
    panLabel: '1 pan',
    tools: ['Cutting board', 'Large skillet'],
    cleanupNote: '',
    ingredients,
    steps: ['Cook it.'],
  });
  const recipes = [
    makeRecipe('peanut-snack', [{ id: 'peanut-butter', category: 'Pantry', amount: '1' }]),
    makeRecipe('chicken-dinner', [{ id: 'chicken', category: 'Meat & Fish', amount: '1' }]),
    makeRecipe('salmon-dinner', [{ id: 'salmon', category: 'Meat & Fish', amount: '1' }]),
    makeRecipe('bacon-dinner', [{ id: 'bacon', category: 'Meat & Fish', amount: '1' }]),
    makeRecipe('prawn-dinner', [{ id: 'prawn', category: 'Meat & Fish', amount: '1' }]),
  ];
  const base = createInitialState();
  const idsFor = (dietary) => kitchenMatches(
    { ...base, prefs: { ...base.prefs, dietary } },
    recipes,
  ).map(({ recipe }) => recipe.id);

  assert.deepEqual(idsFor(['Nut-free']), ['chicken-dinner', 'salmon-dinner', 'bacon-dinner', 'prawn-dinner']);
  assert.deepEqual(idsFor(['Pescatarian']), ['peanut-snack', 'salmon-dinner', 'prawn-dinner']);
  assert.deepEqual(idsFor(['Halal']), ['peanut-snack', 'chicken-dinner', 'salmon-dinner', 'prawn-dinner']);
});

test('an existing kitchen can load before cooking skill and goals have been saved', () => {
  const kitchen = addIngredients(createInitialState(), ['eggs']);
  const savedBeforePreferencesWereRestored = JSON.stringify({
    ...kitchen,
    prefs: { time: '15 min', equipment: ['skillet'], dietary: ['Vegetarian'] },
  });
  const reloaded = restoreKitchen(savedBeforePreferencesWereRestored);
  assert.deepEqual(reloaded.pantry.map(({ id }) => id), ['eggs']);
  assert.deepEqual(reloaded.prefs, {
    time: '15 min', equipment: ['skillet'], dietary: ['Vegetarian'], skill: 'Comfortable', goals: [],
  });
});

test('logging twice in one day only advances a demo streak once', () => {
  const now = new Date(2026, 10, 29, 12);
  const demo = createInitialState(true, now);
  const input = { recipeId: tomatoSkillet, recipeName: 'Tomato Egg Skillet', onePan: true, updates: [], rating: 0 };
  const first = recordMeal(demo, input, now);
  const second = recordMeal({ ...first, celebration: null }, input, now);

  assert.equal(demo.celebration, null);
  assert.deepEqual(first.celebration, ['7-day']);
  assert.equal(second.celebration, null);
  assert.equal(second.mealsCooked, first.mealsCooked + 1);
  assert.equal(second.recipesTried, first.recipesTried);
  assert.equal(second.avgRating, demo.avgRating);
  assert.equal(currentStreak(second.cookedDays, now), 7);
  assert.notEqual(second.history[0].id, second.history[1].id);

  const afterBreak = new Date(2026, 11, 2, 12);
  const restarted = recordMeal(second, input, afterBreak);
  assert.equal(currentStreak(restarted.cookedDays, afterBreak), 1);
  assert.equal(restarted.bestStreak, 7);
});

test('Pantry Pro survives using up ingredients and never announces twice', () => {
  const ids = INGREDIENTS.slice(0, 20).map(({ id }) => id);
  const stocked = addIngredients(createInitialState(), ids);
  assert.deepEqual(stocked.celebration, ['pantry-pro']);

  const reloaded = restoreKitchen(serializeKitchen({ ...stocked, pantry: stocked.pantry.slice(1) }));
  assert.deepEqual(reloaded.earnedAchievementIds, ['pantry-pro']);
  const restocked = addIngredients(reloaded, [ids[0]]);
  assert.equal(restocked.pantry.length, 20);
  assert.equal(restocked.celebration, null);
});

test('recipe-count and streak milestones announce on the qualifying cook', () => {
  const start = new Date(2026, 10, 1, 12);
  let kitchen = createInitialState();
  const milestones = new Map();
  for (let day = 1; day <= 30; day++) {
    kitchen = recordMeal(
      { ...kitchen, celebration: null },
      { recipeId: RECIPES[(day - 1) % RECIPES.length].id, updates: [], rating: 0 },
      addDays(start, day - 1),
    );
    for (const achievement of kitchen.celebration ?? []) milestones.set(achievement, day);
  }

  assert.equal(milestones.get('5-recipes'), 5);
  assert.equal(milestones.get('7-day'), 7);
  assert.equal(milestones.get('10-recipes'), 10);
  assert.deepEqual(kitchen.celebration, ['30-day']);
});

test('the demo kitchen is stocked for every custom recipe', () => {
  const demo = createInitialState(true, new Date(2026, 10, 29, 12));

  for (const recipe of CUSTOM_RECIPES) {
    for (const ingredient of recipe.ingredients) {
      const item = demo.pantry.find((entry) => entry.id === ingredient.id);
      assert.ok(item, `${recipe.name} needs ${ingredient.id} in the demo pantry`);
      assert.equal(item.status, 'have');
    }
  }
});

test('upgrading a saved kitchen keeps existing achievements without a popup', () => {
  const cooked = recordMeal(createInitialState(), { recipeId: tomatoSkillet, onePan: true, updates: [], rating: 0 });
  const legacy = JSON.stringify({ ...cooked, earnedAchievementIds: undefined });
  const reloaded = restoreKitchen(legacy);
  assert.deepEqual(reloaded.earnedAchievementIds, ['first-meal', 'one-pan']);
  assert.equal(reloaded.celebration, null);
});
