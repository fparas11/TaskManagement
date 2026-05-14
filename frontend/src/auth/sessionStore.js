const STORAGE_KEY = "thesis.session.v1";

function readPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.token !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePersisted(session) {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // localStorage may be unavailable; non-fatal in MVP.
  }
}

export function createSessionStore() {
  const initial = readPersisted();
  let token = initial?.token ?? null;
  let user = initial?.user ?? null;
  const listeners = new Set();

  function emit() {
    for (const fn of listeners) {
      try {
        fn({ token, user });
      } catch (error) {
        console.error("[session] listener failed", error);
      }
    }
  }

  return {
    setSession({ token: nextToken, user: nextUser }) {
      token = nextToken ?? null;
      user = nextUser ?? null;
      writePersisted(token ? { token, user } : null);
      emit();
    },
    setToken(nextToken) {
      token = nextToken ?? null;
      writePersisted(token ? { token, user } : null);
      emit();
    },
    clear() {
      token = null;
      user = null;
      writePersisted(null);
      emit();
    },
    getToken() {
      return token;
    },
    getUser() {
      return user;
    },
    isAuthenticated() {
      return Boolean(token);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
