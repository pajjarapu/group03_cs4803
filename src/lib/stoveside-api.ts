import { Platform } from 'react-native';

import type { KitchenAction } from '@/store/kitchen-actions';
import type { AppState } from '@/types';

export type Account = { id: string; email: string };
export type Session = { user: Account; state: AppState; token?: string };
export type KitchenResult = { state: AppState; newlyEarned: NonNullable<AppState['celebration']> };

const base = Platform.OS === 'web'
  ? '/api/v1'
  : process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(
  path: string, { body, token, timeoutMs = 17_000 }: { body?: object; token?: string; timeoutMs?: number } = {},
): Promise<T> {
  if (!base) throw new ApiError(0, 'The Stoveside API needs to be configured for this device.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      credentials: Platform.OS === 'web' ? 'same-origin' : 'omit',
      headers: {
        accept: 'application/json',
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(Platform.OS !== 'web' ? { 'x-stoveside-client': 'native' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload === null) {
      throw new ApiError(response.status, payload?.error ?? 'Could not complete that request. Try again.');
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, 'Could not reach Stoveside. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
  }
}

export type KitchenCommand = { operationId: string; action: KitchenAction; photo?: string };

export function newOperationId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export function photoSource(uri: string, token?: string) {
  if (!uri.startsWith('/kitchen/photos/')) return { uri };
  return {
    uri: (base ?? '/api/v1') + uri,
    headers: token ? { authorization: `Bearer ${token}`, 'x-stoveside-client': 'native' } : undefined,
  };
}
