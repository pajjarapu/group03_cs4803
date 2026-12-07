import * as SecureStore from 'expo-secure-store';

import { apiBase } from './kitchen-api';

const key = 'stoveside-session-v1';

export async function readSessionToken(): Promise<string | undefined> {
  try {
    const saved = await SecureStore.getItemAsync(key);
    if (saved) {
      const session = JSON.parse(saved) as { apiBase?: string; token?: string };
      if (session.apiBase === apiBase && typeof session.token === 'string') return session.token;
    }
  } catch {
    // An unavailable keychain still permits a session in memory.
  }
  return undefined;
}

export async function storeSessionToken(token?: string) {
  try {
    if (token) await SecureStore.setItemAsync(key, JSON.stringify({ apiBase, token }));
    else await SecureStore.deleteItemAsync(key);
  } catch {
    // The current session can still be used when secure storage is unavailable.
  }
}
