export interface ApiError extends Error {
  status?: number;
}

export type AuthScope = 'club' | 'admin' | 'none';

const CLUB_TOKEN_KEY = 'karate_club_token';
const ADMIN_TOKEN_KEY = 'karate_admin_token';

export function getTokenForScope(scope: 'club' | 'admin'): string | null {
  try {
    return window.localStorage.getItem(scope === 'admin' ? ADMIN_TOKEN_KEY : CLUB_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setTokenForScope(scope: 'club' | 'admin', token: string | null): void {
  try {
    const key = scope === 'admin' ? ADMIN_TOKEN_KEY : CLUB_TOKEN_KEY;
    if (token) window.localStorage.setItem(key, token);
    else window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    scope?: AuthScope;
    tokenOverride?: string | null;
  } = {}
): Promise<T> {
  const scope = options.scope ?? 'none';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (scope !== 'none') {
    const token = options.tokenOverride ?? getTokenForScope(scope);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const resp = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await resp.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { error: text };
    }
  }

  if (!resp.ok) {
    const err = new Error(
      (parsed as { error?: string })?.error || `Lỗi máy chủ (HTTP ${resp.status})`
    ) as ApiError;
    err.status = resp.status;
    throw err;
  }

  return parsed as T;
}
