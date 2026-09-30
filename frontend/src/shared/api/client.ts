import { ApiError, messageFromApiBody } from "./errors";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from "./token-store";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "";

let refreshInFlight: Promise<boolean> | null = null;

function apiUrl(path: string): string {
  return `${apiBase}/api${path}`;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function refreshSession(failedToken?: string | null): Promise<boolean> {
  const currentAccess = getAccessToken();
  if (currentAccess && failedToken && currentAccess !== failedToken) {
    return true;
  }

  if (refreshInFlight) {
    const ok = await refreshInFlight;
    if (ok) {
      return true;
    }
  }

  const latestAccess = getAccessToken();
  if (latestAccess && failedToken && latestAccess !== failedToken) {
    return true;
  }

  refreshInFlight = (async () => {
    const refresh = getRefreshToken();
    if (!refresh) {
      return false;
    }

    try {
      const response = await fetch(apiUrl("/token/refresh/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });

      const body: unknown = await parseBody(response);

      if (!response.ok) {
        // Only clear tokens if the refresh token itself is rejected as invalid/expired (400 or 401)
        if (response.status === 401 || response.status === 400) {
          clearTokens();
        }
        return false;
      }

      const access =
        typeof body === "object" && body !== null && "access" in body
          ? body.access
          : null;
      const nextRefresh =
        typeof body === "object" && body !== null && "refresh" in body && typeof body.refresh === "string"
          ? body.refresh
          : refresh;

      if (typeof access !== "string") {
        clearTokens();
        return false;
      }

      setTokens({ access, refresh: nextRefresh });
      return true;
    } catch {
      // Network error during refresh - do not clear stored tokens
      return false;
    }
  })();

  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
}

export async function apiRequest(
  path: string,
  options: ApiRequestOptions = {},
): Promise<unknown> {
  const { body, skipAuth = false, headers, ...rest } = options;

  const send = async (token: string | null): Promise<Response> => {
    const requestHeaders = new Headers(headers);
    if (body !== undefined) {
      requestHeaders.set("Content-Type", "application/json");
    }
    if (!skipAuth && token) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }

    const sendBody =
      body === undefined
        ? undefined
        : typeof body === "string"
        ? body
        : JSON.stringify(body);

    return fetch(apiUrl(path), {
      ...rest,
      headers: requestHeaders,
      body: sendBody,
    });
  };

  const initialToken = skipAuth ? null : getAccessToken();
  let response = await send(initialToken);

  if (response.status === 401 && !skipAuth) {
    const refreshed = await refreshSession(initialToken);
    if (refreshed) {
      const newToken = getAccessToken();
      response = await send(newToken);
    }
  }

  const payload = await parseBody(response);

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && !getRefreshToken()) {
      clearTokens();
    }

    throw new ApiError(
      response.status,
      payload,
      messageFromApiBody(payload, `Ошибка запроса (${response.status})`),
    );
  }

  return payload;
}
