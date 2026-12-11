import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

export type SavedRecipe = { id: string; name: string; imageUrl?: string };

type Profile = {
  name: string;
  photoUri?: string;
  saved: SavedRecipe[];
};

type ProfileValue = Profile & {
  setName: (name: string) => void;
  setPhoto: (uri: string | undefined) => void;
  isSaved: (recipeId: string) => boolean;
  toggleSaved: (recipe: SavedRecipe) => void;
};

const STORAGE_KEY = 'stoveside.profile';
const DEFAULT_PROFILE: Profile = { name: 'Home cook', saved: [] };
const canStore = () => Platform.OS === 'web' && typeof window !== 'undefined';

const ProfileContext = createContext<ProfileValue | null>(null);

/**
 * Profile details and saved recipes. On the web they are kept in this browser;
 * the native app keeps them in memory, like the rest of the kitchen.
 */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [loaded, setLoaded] = useState(!canStore());

  useEffect(() => {
    if (!canStore()) return;
    // Deferring the storage read keeps the first browser render consistent with SSR.
    const timer = setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) setProfile({ ...DEFAULT_PROFILE, ...(JSON.parse(saved) as Partial<Profile>) });
      } catch {
        // Fall back to the default profile if storage is unavailable or corrupt.
      }
      setLoaded(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!loaded || !canStore()) return;
    try {
      // Picked photos on the web are temporary blob: URLs, so they are not saved.
      const photoUri = profile.photoUri?.startsWith('blob:') ? undefined : profile.photoUri;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...profile, photoUri }));
    } catch {
      // The profile still works for this session.
    }
  }, [profile, loaded]);

  const setName = useCallback((name: string) => {
    const trimmed = name.trim();
    if (trimmed) setProfile((prev) => ({ ...prev, name: trimmed }));
  }, []);

  const setPhoto = useCallback((photoUri: string | undefined) => {
    setProfile((prev) => ({ ...prev, photoUri }));
  }, []);

  const isSaved = useCallback((recipeId: string) => profile.saved.some(({ id }) => id === recipeId), [profile.saved]);

  const toggleSaved = useCallback((recipe: SavedRecipe) => {
    setProfile((prev) => ({
      ...prev,
      saved: prev.saved.some(({ id }) => id === recipe.id)
        ? prev.saved.filter(({ id }) => id !== recipe.id)
        : [recipe, ...prev.saved],
    }));
  }, []);

  const value = useMemo(
    () => ({ ...profile, setName, setPhoto, isSaved, toggleSaved }),
    [profile, setName, setPhoto, isSaved, toggleSaved],
  );
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile must be used inside ProfileProvider');
  return value;
}
