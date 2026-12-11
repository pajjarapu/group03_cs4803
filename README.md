# Stoveside

Stoveside helps students and young adults cook with what they already have. Add pantry ingredients, find a meal that fits your time and equipment, then log what you cooked to update your pantry and track your progress.

Stoveside is built with Expo, React Native, TypeScript, Express, and PostgreSQL. The server pulls recipes and their original photos from [TheMealDB](https://www.themealdb.com/documentation). RITZ PB & J Butterflies is the featured recipe and ships with the app.

## Run locally

Use Node.js 22 LTS (22.18+) or Node.js 24 LTS (24.3+). For the web frontend, run these commands from the project root.

```sh
npm install
npm run web -- --localhost
```

Open the localhost URL Expo prints. On the first API request, Expo checks the local Stoveside API on port 3000 and uses the hosted Railway API if the local API is unavailable. Restart Expo to switch backends. Account changes go to the database of the selected API. If neither API is available, **Try the demo** still works with bundled recipes and browser-local progress. Set `STOVESIDE_API_ORIGIN` before starting Expo to use a specific API.

### Run your own API and database

Install the server dependencies and start PostgreSQL.

```sh
npm --prefix server ci
docker compose -f server/compose.yaml up -d --wait
```

Copy `server/.env.example` to `server/.env`. The example `DATABASE_URL` works with the local Docker setup. For an existing PostgreSQL installation, set `DATABASE_URL` to the database you want to use. Set `MEALDB_API_KEY` in the server environment for the premium catalog. Leave it empty to use TheMealDB's test key for local development.

Run these in separate terminals. The API creates its tables at startup. You can also run `npm --prefix server run db:setup` separately.

```sh
npm --prefix server start
npm run web -- --localhost
```

For a native preview, set `EXPO_PUBLIC_API_URL` in the root `.env.local` to the API address reachable by your device, including `/api/v1`. For testing from a phone on the same network, use your computer's LAN IP and set `HOST=0.0.0.0` in `server/.env`. Run `npm start` and scan the Expo Go QR code, or run `npm run ios` or `npm run android` with a simulator or emulator.

```sh
npm run lint
npm run typecheck
npm test
npm run check:web
npm --prefix server test
```

The kitchen tests cover recipe matching, pantry updates, meal history, streaks, and local demo state. The web check renders the exported routes. The server tests cover TheMealDB mapping and fallback behavior. Set `TEST_DATABASE_URL` to a PostgreSQL database where you can create schemas to run account and persistence tests. The test creates and removes its own schema.

## Try the cooking loop

- **Sign up** creates a kitchen linked to your email. Pick a time budget, equipment, and optional dietary preferences, then add a few ingredients. **Sign in** reopens your kitchen on any device.
- **Try the demo** starts with sample pantry items and cooking history. It uses the same matching, recipe, and logging screens.
- **Find recipes** loads live recipes from TheMealDB and separates fully stocked recipes, recipes with low ingredients, and recipes with missing ingredients. Sort each group by best match, fastest, fewest tools, or fewest ingredients. The **One pan** filter includes one-pot meals. Salt, pepper, and water are assumed on hand. Other required ingredients are matched against the pantry; missing ones can be added from the pantry screen.
- **Review a recipe** first: the dish, equipment required, and ingredients, with pantry matches. Tap **I’m ready** to leave the prep view and open the step-by-step cooking screen.
- **Cooking mode** lays every step out on a vertical timeline. Steps with a duration, such as “bake for 30 minutes,” get a countdown timer with start, pause, and reset controls. When a timer finishes, the app shows an alert and vibrates on native.
- **Mark cooked** records the meal and any pantry changes you select. You can optionally rate the meal and attach a photo. New achievements celebrate together in one popup, then stay unlocked in **Progress** alongside your streak and meal history.

Accounts save pantry items, preferences, cooking history, achievements, and attached photos in PostgreSQL. Web sessions use a persistent cookie and native sessions use Expo SecureStore. On the web, the demo kitchen saves to the current browser. Demo photos are available during the current session.

## Deploy the backend version

1. Host the API from this repository with `npm --prefix server ci` and `npm --prefix server start`. Configure `DATABASE_URL`, `MEALDB_API_KEY`, `NODE_ENV=production`, and `APP_ORIGINS` on the server. Set `APP_ORIGINS` to the HTTPS origin of the Expo web alias, with no trailing slash.
2. Configure the Expo web deployment with the server-side environment variable `STOVESIDE_API_ORIGIN`, set to the API's HTTPS origin. The Expo Router proxy uses this to serve the API on the same origin as the web app. The MealDB credential belongs only on the API host.
3. Export the app with `npx expo export --platform web`, then deploy to a separate alias with `npx eas-cli deploy --alias backend-demo`. Check `/api/v1/health` on that alias before sharing it.

Expo Router screens live in `src/app/`. The recipe overview is `src/app/recipe/[id].tsx` and the cooking screen is `src/app/cook/[id].tsx`. The MealDB client lives in `server/src/catalog.mjs`, and the frontend recipe catalog lives in `src/store/recipe-catalog.tsx`. The web app uses the typefaces, colors, stove mark, and skillet illustration from the [Stoveside landing page](https://stoveside.netlify.app/).

## Contributing

- Install dependencies with `npx expo install <package>` to match the Expo SDK.
- Expo generates `ios/` and `android/` from `app.json`. A library that adds native code outside Expo Go needs a development build.
- See [AGENTS.md](AGENTS.md) for project conventions.
