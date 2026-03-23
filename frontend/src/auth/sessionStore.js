export function createSessionStore() {
  let token = null;

  return {
    setToken(nextToken) {
      token = nextToken;
    },
    clear() {
      token = null;
    },
    getToken() {
      return token;
    },
    isAuthenticated() {
      return Boolean(token);
    }
  };
}
