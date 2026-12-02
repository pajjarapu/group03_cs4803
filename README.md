# Stoveside

Stoveside helps students and young adults cook with what they already have. Add pantry ingredients, find a meal that fits your time and equipment, then log what you cooked to update your pantry and track your progress.

This is the CS 4803 Group 03 app, built with Expo, React Native, TypeScript, and Expo Router. Recipes and photos come from [TheMealDB](https://www.themealdb.com/documentation); the app no longer ships hand-written recipe data. The original MVP follows the team's clickable cooking app prototype.

## Run locally

Use npm with Node.js 22 LTS (22.13+) or Node.js 24 LTS (24.3+).

```sh
npm install
npm run web
```

For a native preview, use `npm start` and scan the Expo Go QR code, or run `npm run ios` or `npm run android` with a simulator or emulator.

```sh
npm run lint
npm run typecheck
npm test
npm run check:web
```

The kitchen tests cover recipe matching, MealDB mapping, pantry updates, meal history, streaks, and saving and reloading kitchen data. The web check builds and renders each main route without a browser. For a live click-through, open the URL from `npm run web` in a browser that can reach your machine.

Recipes load from the public TheMealDB API. The free `1` key works out of the box; set `EXPO_PUBLIC_MEALDB_API_KEY` to use a Patreon key instead.

## Try the cooking loop

- **Sign up** is the first screen. Use a sample email and password for the prototype, then pick a time budget, equipment, and optional dietary preferences. Add a few basics in the pantry, then open **Find recipes**.
- **Try the demo** starts with sample pantry items and cooking history. It uses the same matching, recipe, and logging screens.
- **Find recipes** loads live recipes from TheMealDB and separates fully stocked recipes, recipes with low ingredients, and recipes with missing ingredients. Sort each group by best match, fastest, fewest tools, or fewest ingredients. The **One pan** filter includes one-pot meals. Salt, pepper, and water are assumed on hand. Other required ingredients are matched against the pantry; missing ones can be added from the pantry screen.
- **Review a recipe** first: the dish, equipment required, and ingredients, with pantry matches. Tap **I’m ready** to leave the prep view and open the step-by-step cooking screen.
- **Cooking mode** lays every step out on a vertical timeline. Steps with a duration, such as “bake for 30 minutes,” get a countdown timer with start, pause, and reset controls. When a timer finishes, the app shows an alert and vibrates on native.
- **Mark cooked** records the meal and any pantry changes you select. You can optionally rate the meal and attach a photo. New achievements celebrate together in one popup, then stay unlocked in **Progress** alongside your streak and meal history.

On the web, the pantry, preferences, and cooking history are stored in the current browser. Meal photos are available during the current session. The native app currently keeps state in memory. There are no accounts or server-side data stores.

Expo Router screens live in `src/app/`. The recipe overview is `src/app/recipe/[id].tsx` and the cooking screen is `src/app/cook/[id].tsx`. Shared components, the ingredient catalog, matching logic, and browser storage are in `src/components/`, `src/data/`, `src/lib/`, and `src/store/` respectively. The MealDB client is `src/lib/meal-db.ts`, the shared recipe cache is `src/store/recipe-catalog.tsx`, and step timer parsing lives in `src/lib/step-timers.ts`. The web app uses the typefaces, colors, stove mark, and skillet illustration from the [Stoveside landing page](https://stoveside.netlify.app/).

## Contributing

- Install dependencies with `npx expo install <package>` to match the Expo SDK.
- Expo generates `ios/` and `android/` from `app.json`. A library that adds native code outside Expo Go needs a development build.
- See [AGENTS.md](AGENTS.md) for project conventions.
