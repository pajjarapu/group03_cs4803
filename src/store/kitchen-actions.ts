import type { AppState, Ingredient, PantryItem, Preferences } from '@/types';

import { addIngredients, createInitialState, recordMeal, restoreIngredient, type LogMealInput } from './kitchen-state.ts';

type PreferencePatch = Omit<Partial<Preferences>, 'equipment'> & { equipment?: string[] | null };

export type KitchenAction =
  | { type: 'add'; ingredients: Ingredient[] }
  | { type: 'restore'; ingredient: PantryItem }
  | { type: 'remove'; id: string }
  | { type: 'status'; id: string; status: PantryItem['status'] }
  | { type: 'preferences'; patch: PreferencePatch; complete: boolean }
  | { type: 'log'; meal: LogMealInput }
  | { type: 'reset' };

export function applyKitchenAction(state: AppState, action: KitchenAction, now = new Date(), today?: string): AppState {
  switch (action.type) {
    case 'add':
      return addIngredients(state, action.ingredients);
    case 'restore':
      return restoreIngredient(state, action.ingredient);
    case 'remove':
      return { ...state, pantry: state.pantry.filter((item) => item.id !== action.id) };
    case 'status':
      return {
        ...state,
        pantry: state.pantry.map((item) => item.id === action.id ? { ...item, status: action.status } : item),
      };
    case 'preferences': {
      const { equipment, ...patch } = action.patch;
      const prefs = { ...state.prefs, ...patch };
      if (equipment !== undefined) prefs.equipment = equipment ?? undefined;
      return { ...state, prefs, started: state.started || action.complete };
    }
    case 'log':
      return recordMeal(state, action.meal, now, today);
    case 'reset':
      return createInitialState();
  }
}
