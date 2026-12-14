import { Platform } from 'react-native';

const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || fallback).replace(/\/$/, '');

type TokenGetter = () => Promise<string | null>;
let getSessionToken: TokenGetter | null = null;

/** Registered by AuthProvider: returns a fresh Clerk session JWT (sent as Bearer). */
export function setTokenGetter(fn: TokenGetter | null) {
  getSessionToken = fn;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export async function api<T>(
  path: string,
  init: { method?: string; json?: unknown; auth?: boolean } = {},
): Promise<T> {
  const { method = 'GET', json, auth = true } = init;
  let res: Response;
  const token = auth && getSessionToken ? await getSessionToken().catch(() => null) : null;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'X-Platform': Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
        'X-Device-Name': `Daily Life Planner (${Platform.OS})`,
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
    });
  } catch {
    throw new ApiError(`Cannot reach server (${API_URL}). Check your connection.`, 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && auth) onUnauthorized?.();
    throw new ApiError((data as { error?: string })?.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}
