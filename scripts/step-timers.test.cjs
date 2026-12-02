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
    if (!specifier.startsWith('@/')) throw new Error('Unsupported source import: ' + specifier);
    return loadSource(specifier.slice(2));
  };
  modules.set(filename, module);
  compileFunction(outputText, ['exports', 'require'], { filename })(module.exports, importSource);
  return module.exports;
}

const { extractStepTimers, formatClock, formatDuration } = loadSource('lib/step-timers');

test('timers are extracted from common recipe step wording', () => {
  assert.deepEqual(extractStepTimers('Cook for 5 minutes.'), [{ seconds: 300, label: '5 min' }]);
  assert.deepEqual(extractStepTimers('Bake for 30 minutes, then rest.'), [{ seconds: 1800, label: '30 min' }]);
  assert.deepEqual(extractStepTimers('Wait 30 seconds.'), [{ seconds: 30, label: '30 sec' }]);
  assert.deepEqual(extractStepTimers('Simmer for 1.5 hours.'), [{ seconds: 5400, label: '1 hr 30 min' }]);
});

test('ranges use the upper bound and compound durations are combined', () => {
  assert.deepEqual(extractStepTimers('Cook for 5-10 minutes.'), [{ seconds: 600, label: '10 min' }]);
  assert.deepEqual(extractStepTimers('Bake for 1 hour 30 minutes.'), [
    { seconds: 5400, label: '1 hr 30 min' },
  ]);
  assert.deepEqual(extractStepTimers('Bake for 1 hour and 15 minutes.'), [
    { seconds: 4500, label: '1 hr 15 min' },
  ]);
});

test('a step can have more than one timer and duplicates are removed', () => {
  assert.deepEqual(extractStepTimers('Rest for 10 minutes, then bake for 30 minutes.'), [
    { seconds: 600, label: '10 min' },
    { seconds: 1800, label: '30 min' },
  ]);
  assert.deepEqual(extractStepTimers('Cook for 5 minutes, then cook for 5 minutes.'), [
    { seconds: 300, label: '5 min' },
  ]);
  assert.deepEqual(extractStepTimers('Stir in the egg and cook for 2 more minutes.'), [
    { seconds: 120, label: '2 min' },
  ]);
});

test('spelled-out durations are recognised', () => {
  assert.deepEqual(extractStepTimers('Let it rest for five minutes.'), [
    { seconds: 300, label: '5 min' },
  ]);
  assert.deepEqual(extractStepTimers('Cook for twenty minutes.'), [
    { seconds: 1200, label: '20 min' },
  ]);
  assert.deepEqual(extractStepTimers('Bake for an hour and a half.'), [
    { seconds: 5400, label: '1 hr 30 min' },
  ]);
  assert.deepEqual(extractStepTimers('Rest for half an hour.'), [
    { seconds: 1800, label: '30 min' },
  ]);
});

test('non-duration text and tiny durations are ignored', () => {
  assert.deepEqual(extractStepTimers('Preheat the oven to 180 degrees.'), []);
  assert.deepEqual(extractStepTimers('Stir for 2 seconds.'), []);
});

test('clock and duration labels stay readable', () => {
  assert.equal(formatClock(5), '0:05');
  assert.equal(formatClock(65), '1:05');
  assert.equal(formatClock(3661), '1:01:01');
  assert.equal(formatDuration(300), '5 min');
  assert.equal(formatDuration(5400), '1 hr 30 min');
  assert.equal(formatDuration(90), '1 min 30 sec');
});
