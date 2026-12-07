import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

export type Appearance = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'stoveside.appearance';
const listeners = new Set<() => void>();

function readSaved(): Appearance {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'system';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}

let current: Appearance = readSaved();

export function setAppearance(next: Appearance) {
  current = next;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (next === 'system') window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The user's light/dark choice. 'system' follows the device setting. */
export function useAppearance(): Appearance {
  return useSyncExternalStore(subscribe, () => current, () => 'system');
}
