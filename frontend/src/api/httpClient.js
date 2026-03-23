export function createHttpClient(sessionStore) {
  async function request(path, options = {}) {
    const token = sessionStore.getToken();
    const headers = new Headers(options.headers || {});
    headers.set("Content-Type", "application/json");
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const response = await fetch(path, {
      ...options,
      headers
    });

    const body = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(body?.error?.message || "API request failed");
    }

    return body;
  }

  return {
    request
  };
}
