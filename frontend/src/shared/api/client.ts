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

async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const refresh = getRefreshToken();
    if (!refresh) {
      return false;
    }

    const response = await fetch(apiUrl("/token/refresh/"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });

    const body: unknown = await parseBody(response);
    if (!response.ok) {
      clearTokens();
      return false;
    }

    const access =
      typeof body === "object" && body !== null && "access" in body
        ? body.access
        : null;
    const nextRefresh =
      typeof body === "object" && body !== null && "refresh" in body
        ? body.refresh
        : refresh;

    if (typeof access !== "string" || typeof nextRefresh !== "string") {
      clearTokens();
      return false;
    }

    setTokens({ access, refresh: nextRefresh });
    return true;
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

    return fetch(apiUrl(path), {
      ...rest,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };

  let response = await send(skipAuth ? null : getAccessToken());

  if (response.status === 401 && !skipAuth) {
    const refreshed = await refreshSession();
    if (refreshed) {
      response = await send(getAccessToken());
    }
  }

  const payload = await parseBody(response);

  if (!response.ok) {
    if (response.status === 401 && !skipAuth) {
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
