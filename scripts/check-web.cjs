const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

const dist = process.argv[2] ? resolve(process.argv[2]) : resolve(__dirname, '../dist');
assert.ok(existsSync(resolve(dist, 'client/stoveside.svg')), 'Expected the branded favicon in the web build');

// Exercise the Expo Router server export in process so the check needs no port.
const { getStreamingContent } = require(resolve(dist, 'server/_expo/server/render.js'));
const { htmlRoutes, assets } = require(resolve(dist, 'server/_expo/routes.json'));

const screens = [
  ['/', [/Sign up/, /aria-label="Email"/, /type="password"/]],
  ['/onboarding', [/Set up your kitchen/, /Microwave/, /Cooking skill/, /Your goals/]],
  ['/pantry', [/Your pantry/, /Eggs/]],
  ['/home', [/cooking tonight/, /Add ingredients/]],
  ['/cook-now', [/Find a recipe/, /Ready to cook/, /Fewest tools/, /Fewest ingredients/]],
  ['/recipe/tomato-egg-skillet', [/Tomato Egg Skillet/], { id: 'tomato-egg-skillet' }],
  ['/cook/tomato-egg-skillet', [/Tomato Egg Skillet/], { id: 'tomato-egg-skillet' }],
  ['/progress', [/Your cooking wins/, /Achievements/, /10 Recipes/]],
  ['/settings', [/Kitchen settings/, /Reset kitchen/]],
];

async function checkScreens() {
  for (const [path, expected, params = {}] of screens) {
    const url = new URL(path, 'http://stoveside.test');
    const route = htmlRoutes.find(({ namedRegex }) => new RegExp(namedRegex).test(path));
    assert.ok(route, 'Missing route: ' + path);
    const pageAssets = {
      css: [...assets.css, ...route.assets.css],
      js: [...assets.js, ...route.assets.js],
    };
    assert.ok(pageAssets.js.length > 0, path + ' has no browser bundles in the manifest');
    const stream = await getStreamingContent(url, {
      route, params, assets: pageAssets, request: new Request(url),
    });
    const html = await new Response(stream).text();
    for (const pattern of expected) assert.ok(pattern.test(html), path + ' did not render ' + pattern);
    const loadedScripts = new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1]));
    for (const script of pageAssets.js) {
      assert.ok(loadedScripts.has(script), path + ' does not load ' + script);
      assert.ok(existsSync(resolve(dist, 'client', script.slice(1))), 'Missing bundle: ' + script);
    }
    console.log(path + ' renders with browser bundles');
  }
}

checkScreens().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
