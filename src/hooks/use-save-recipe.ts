import { useCallback } from 'react';

import { useToast } from '@/components/toast';
import { useProfile, type SavedRecipe } from '@/store/profile-store';

/** Save or unsave a recipe to the profile, with a confirmation toast. */
export function useSaveRecipe() {
  const { isSaved, toggleSaved } = useProfile();
  const { showToast } = useToast();

  const toggle = useCallback((recipe: SavedRecipe) => {
    const wasSaved = isSaved(recipe.id);
    toggleSaved(recipe);
    showToast(wasSaved ? 'Removed from profile' : 'Saved to profile');
  }, [isSaved, toggleSaved, showToast]);

  return { isSaved, toggleSave: toggle };
}
