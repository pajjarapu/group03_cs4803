# Stoveside

Stoveside helps students and young adults cook with what they already have. Add pantry ingredients, find a meal that fits your time and equipment, then log what you cooked to update your pantry and track your progress.

This is the CS 4803 Group 03 app, built with Expo, React Native, TypeScript, and Expo Router. Express serves the recipe catalog and saves account data in PostgreSQL.

## Run locally

Use npm with Node.js 22 LTS (22.13+) or Node.js 24 LTS (24.3+). To try the bundled recipes and sample pantry, run the app and select **Try the demo**.

```sh
npm install
npm run web
```

For a native preview, use `npm start` and scan the Expo Go QR code, or run `npm run ios` or `npm run android` with a simulator or emulator.

### Connect the backend

Copy `server/.env.example` to `server/.env` and `.env.example` to `.env`. Start PostgreSQL, apply the migrations, and launch Express.

```sh
docker compose -f server/compose.yaml up -d --wait
npm ci --prefix server
npm --prefix server run db:setup
npm --prefix server start
```

Start the Expo app in a second terminal. For a physical phone, set `EXPO_PUBLIC_API_URL` to the computer's LAN address with port 3000 and path `/api/v1`, and set `HOST=0.0.0.0` in `server/.env`. For web, include the Expo web origin in `APP_ORIGINS`.

Database setup loads the bundled recipes. To add recipes from [recipeapi.io](https://recipeapi.io/), set `RECIPE_API_KEY` in `server/.env` and run `npm --prefix server run db:sync-recipes`. The importer upserts recipes in PostgreSQL. The app reads them from Express.

### Run checks

```sh
npm run lint
npm run typecheck
npm test
npm run check:web
```

Set `TEST_DATABASE_URL` in `server/.env` to a test database whose role can create schemas, then run `npm --prefix server test`. That suite exercises account sessions, recipe imports with fixtures, pantry updates, and meal logging against PostgreSQL.

## Try the cooking loop

- **Sign up** creates an account when the backend is configured. Pick a time budget, equipment, and optional dietary preferences. Add a few basics in the pantry, then open **Find recipes**.
- **Try the demo** starts with sample pantry items and cooking history. It uses the same matching, recipe, and logging screens.
- **Find recipes** separates fully stocked recipes, recipes with low ingredients, and recipes with missing ingredients. Sort each group by best match, fastest, fewest tools, or fewest ingredients. The **One pan** filter includes one-pot meals. Salt, pepper, and water are assumed on hand. Add other required ingredients from the pantry screen.
- **Review a recipe** first: the dish, equipment required, and ingredients, with pantry matches. Tap **I’m ready** to leave the prep view and open the step-by-step cooking screen.
- **Cooking mode** lays every step out on a vertical timeline. Steps with a duration, such as “bake for 30 minutes,” get a countdown timer with start, pause, and reset controls. When a timer finishes, the app shows an alert and vibrates on native.
- **Mark cooked** records the meal and any pantry changes you select. You can optionally rate the meal and attach a photo. New achievements celebrate together in one popup, then stay unlocked in **Progress** alongside your streak and meal history.

With an account, pantry contents, preferences, meal history, photos, and achievements persist between sessions. The demo stores its kitchen locally on web and uses in-memory state on native.

Expo Router screens live in `src/app/`. The recipe overview is `src/app/recipe/[id].tsx` and the cooking screen is `src/app/cook/[id].tsx`. The shared recipe cache lives in `src/store/recipe-catalog.tsx` and timer parsing in `src/lib/step-timers.ts`. API routes are in `server/src/app.mjs` and SQL migrations are in `server/migrations/`. The web app uses the typefaces, colors, stove mark, and skillet illustration from the [Stoveside landing page](https://stoveside.netlify.app/).

## Contributing

- Install dependencies with `npx expo install <package>` to match the Expo SDK.
- Expo generates `ios/` and `android/` from `app.json`. A library that adds native code outside Expo Go needs a development build.
- See [AGENTS.md](AGENTS.md) for project conventions.
