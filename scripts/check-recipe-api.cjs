const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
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
    if (!specifier.startsWith('@/')) throw new Error('Unsupported source import: ' + specifier);
    return loadSource(specifier.slice(2));
  };
  modules.set(filename, module);
  compileFunction(outputText, ['exports', 'require'], { filename })(module.exports, importSource);
  return module.exports;
}

async function main() {
  const { fetchRecipeCatalog, lookupRecipe } = loadSource('lib/recipe-api');
  const recipes = await fetchRecipeCatalog(2);

  assert.ok(recipes.length > 0, 'Expected at least one recipe');
  for (const recipe of recipes) {
    assert.ok(recipe.id, 'Recipe is missing an id');
    assert.ok(recipe.name, `Recipe ${recipe.id} is missing a name`);
    assert.ok(recipe.ingredients.length > 0, `Recipe ${recipe.id} has no ingredients`);
    assert.ok(recipe.steps.length > 0, `Recipe ${recipe.id} has no steps`);
  }

  const detail = await lookupRecipe(recipes[0].id);
  assert.ok(detail, `Could not load recipe ${recipes[0].id}`);

  console.log(`Loaded ${recipes.length} recipes from recipeapi.io`);
  for (const recipe of recipes.slice(0, 5)) {
    console.log(
      `- ${recipe.id}: ${recipe.name} (${recipe.minutes} min, ` +
      `${recipe.ingredients.length} ingredients, ${recipe.steps.length} steps)`,
    );
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
