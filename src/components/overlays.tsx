import { useApp } from '@/store/app-store';

import { AchievementModal } from './achievement-modal';
import { LogMealSheet } from './log-meal-sheet';

/** Global overlays that can appear above any screen. */
export function AppOverlays() {
  const { state } = useApp();
  return (
    <>
      <LogMealSheet />
      {!state.logSheetRecipeId && <AchievementModal />}
    </>
  );
}
