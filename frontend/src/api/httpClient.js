import { BACKEND_BASE_URL } from "../config.js";

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildUrl(path) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${BACKEND_BASE_URL}${normalized}`;
}

export function createHttpClient(sessionStore, { onUnauthorized } = {}) {
  async function request(path, options = {}) {
    const token = sessionStore.getToken();
    const headers = new Headers(options.headers || {});
    if (options.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const response = await fetch(buildUrl(path), {
      ...options,
      headers
    });

    const body = response.status === 204
      ? null
      : await response.json().catch(() => null);

    if (!response.ok) {
      if (response.status === 401) {
        try {
          onUnauthorized?.();
        } catch (error) {
          console.error("[httpClient] onUnauthorized handler failed", error);
        }
      }
      throw new ApiError(body?.error?.message || "API request failed", {
        status: response.status,
        code: body?.error?.code,
        details: body?.error?.details
      });
    }

    return body;
  }

  return {
    request
  };
}
