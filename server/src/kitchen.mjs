import { achievementTargets } from '../../src/lib/achievement-thresholds.ts';
import { cookingStreaks } from '../../src/lib/cooking-days.ts';
import { DIETARY, EQUIPMENT, GOALS, SKILLS, TIMES } from '../../src/lib/cooking-preferences.ts';
import { invalid, objectBody } from './http.mjs';

export async function readMeals(db, userId, limit) {
  const { rows } = await db.query(`
    SELECT m.id, m.recipe_id AS "recipeId", m.recipe_name AS name,
      m.cooked_at AS "cookedAt", m.cooked_on::text AS "cookedOn", rating,
      EXISTS (SELECT 1 FROM meal_photos p WHERE p.meal_id = m.id) AS "photoAvailable"
    FROM meal_logs m WHERE m.user_id = $1
    ORDER BY m.cooked_at DESC, m.id DESC LIMIT $2
  `, [userId, limit]);
  return rows;
}

export async function kitchenSnapshot(db, userId) {
  const { rows: [account] } = await db.query(`
    SELECT id, email, time_zone, onboarding_complete, to_char(now() AT TIME ZONE time_zone, 'YYYY-MM-DD') AS today,
      (date_trunc('day', now() AT TIME ZONE time_zone) + interval '1 day') AT TIME ZONE time_zone AS next_midnight
    FROM users WHERE id = $1
  `, [userId]);
  const { rows: [preferences] } = await db.query(`
    SELECT dietary, time_budget AS time, equipment, skill, goals FROM preferences WHERE user_id = $1
  `, [userId]);
  const { rows: pantry } = await db.query(`
    SELECT i.id, i.name, i.category, p.status
    FROM pantry_items p JOIN ingredients i ON i.id = p.ingredient_id
    WHERE p.user_id = $1 ORDER BY i.sort_order, i.id
  `, [userId]);
  const { rows: hides } = await db.query(`
    SELECT recipe_id, hidden_at FROM hidden_recipes WHERE user_id = $1 AND hidden_until > now()
  `, [userId]);
  const { rows: [totals] } = await db.query(`
    SELECT count(*)::int AS "mealsCooked", count(m.rating)::int AS "ratingsCount",
      avg(m.rating)::float AS "avgRating", bool_or(r.pan_label IN ('1 pan', '1 pot')) AS "onePan",
      COALESCE(array_agg(DISTINCT m.recipe_id ORDER BY m.recipe_id), '{}') AS "triedRecipeIds",
      COALESCE(array_agg(DISTINCT m.cooked_on::text ORDER BY m.cooked_on::text), '{}') AS days
    FROM meal_logs m JOIN recipes r ON r.id = m.recipe_id WHERE m.user_id = $1
  `, [userId]);
  const { rows: earned } = await db.query(`
    SELECT achievement_id, earned_at FROM earned_achievements WHERE user_id = $1 ORDER BY earned_at, achievement_id
  `, [userId]);
  const { best, current } = cookingStreaks(totals.days, account.today);
  const recentMeals = await readMeals(db, userId, 20);
  const counts = {
    'first-meal': totals.mealsCooked,
    '7-day': best,
    'one-pan': Number(Boolean(totals.onePan)),
    'pantry-pro': pantry.length,
    '5-recipes': totals.triedRecipeIds.length,
    '30-day': best,
    '10-recipes': totals.triedRecipeIds.length,
  };
  const earnedAt = new Map(earned.map((award) => [award.achievement_id, award.earned_at]));
  const achievements = Object.entries(achievementTargets).map(([id, target]) => ({
    id, count: counts[id], target, unlockedAt: earnedAt.get(id) ?? null,
  }));

  return {
    user: { id: account.id, email: account.email, timeZone: account.time_zone },
    onboardingComplete: account.onboarding_complete,
    preferences,
    pantry,
    hiddenRecipes: Object.fromEntries(hides.map(({ recipe_id, hidden_at }) => [recipe_id, hidden_at.getTime()])),
    recentMeals,
    progress: {
      today: account.today,
      nextLocalMidnightAt: account.next_midnight,
      cookedDays: totals.days,
      bestStreak: best,
      currentStreak: current,
      mealsCooked: totals.mealsCooked,
      recipesTried: totals.triedRecipeIds.length,
      triedRecipeIds: totals.triedRecipeIds,
      onePanTried: Boolean(totals.onePan),
      avgRating: totals.avgRating,
      ratingsCount: totals.ratingsCount,
      achievements,
    },
  };
}

export async function snapshotWithAwards(db, userId) {
  const kitchen = await kitchenSnapshot(db, userId);
  const eligible = kitchen.progress.achievements.filter((award) => !award.unlockedAt && award.count >= award.target);
  if (eligible.length === 0) return { kitchen, newlyEarned: [] };
  const result = await db.query(`
    INSERT INTO earned_achievements (user_id, achievement_id)
    SELECT $1, stage.id FROM unnest($2::text[]) AS stage(id)
    ON CONFLICT DO NOTHING RETURNING achievement_id, earned_at
  `, [userId, eligible.map(({ id }) => id)]);
  const newlyEarned = [];
  for (const award of eligible) {
    const saved = result.rows.find((row) => row.achievement_id === award.id);
    if (saved) {
      award.unlockedAt = saved.earned_at;
      newlyEarned.push(award.id);
    }
  }
  return { kitchen, newlyEarned };
}

function enumValue(value, allowed, label) {
  if (!allowed.includes(value)) throw invalid(`Invalid ${label}.`);
  return value;
}

function enumList(value, allowed, label) {
  if (!Array.isArray(value) || value.length > allowed.length) throw invalid(`Invalid ${label}.`);
  return [...new Set(value.map((item) => enumValue(item, allowed, label)))];
}

export async function savePreferences(db, userId, value) {
  const input = objectBody(value);
  const { rows: [saved] } = await db.query('SELECT * FROM preferences WHERE user_id = $1', [userId]);
  const dietary = 'dietary' in input ? enumList(input.dietary, DIETARY.slice(1), 'dietary preferences') : saved.dietary;
  const time = 'time' in input ? enumValue(input.time, TIMES, 'time budget') : saved.time_budget;
  const equipment = 'equipment' in input
    ? input.equipment === null ? null : enumList(input.equipment, EQUIPMENT.map(({ id }) => id), 'equipment')
    : saved.equipment;
  const skill = 'skill' in input ? enumValue(input.skill, SKILLS, 'skill level') : saved.skill;
  const goals = 'goals' in input ? enumList(input.goals, GOALS, 'goals') : saved.goals;
  if ('onboardingComplete' in input && typeof input.onboardingComplete !== 'boolean') {
    throw invalid('Invalid onboarding status.');
  }
  await db.query(`
    UPDATE preferences SET dietary = $2, time_budget = $3, equipment = $4, skill = $5, goals = $6 WHERE user_id = $1
  `, [userId, dietary, time, equipment, skill, goals]);
  if (input.onboardingComplete) await db.query('UPDATE users SET onboarding_complete = true WHERE id = $1', [userId]);
}
