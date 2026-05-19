import { styles, escapeHtml } from "./styles.js";

export function renderLoginScreen({ container, api, onAuthenticated }) {
  let mode = "login";
  let errorMessage = "";
  let busy = false;

  function render() {
    const isRegister = mode === "register";
    container.innerHTML = `
      <main style="${styles.page}">
        <h1>Task Management MVP</h1>
        <div style="${styles.card}">
          <h2 style="margin-top:0;">${isRegister ? "Register" : "Log in"}</h2>
          ${errorMessage ? `<div style="${styles.errorBox}">${escapeHtml(errorMessage)}</div>` : ""}
          <form id="authForm">
            ${isRegister ? `
              <div style="${styles.formRow}">
                <input id="displayName" placeholder="Display name" required style="${styles.input}" />
              </div>
            ` : ""}
            <div style="${styles.formRow}">
              <input id="email" type="email" placeholder="Email" required style="${styles.input}" />
            </div>
            <div style="${styles.formRow}">
              <input id="password" type="password" placeholder="Password" required minlength="8" style="${styles.input}" />
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <button type="submit" style="${styles.button}" ${busy ? "disabled" : ""}>${isRegister ? "Register" : "Log in"}</button>
              <button type="button" id="toggleMode" style="${styles.buttonLink}">
                ${isRegister ? "Already have an account? Log in" : "No account? Register"}
              </button>
            </div>
          </form>
        </div>
        <p style="${styles.muted}">Backend: source of truth. Token is persisted to localStorage.</p>
      </main>
    `;

    container.querySelector("#toggleMode").addEventListener("click", () => {
      mode = isRegister ? "login" : "register";
      errorMessage = "";
      render();
    });

    container.querySelector("#authForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy) return;
      const email = container.querySelector("#email").value.trim();
      const password = container.querySelector("#password").value;
      const displayName = isRegister ? container.querySelector("#displayName").value.trim() : null;

      busy = true;
      errorMessage = "";
      render();
      try {
        const path = isRegister ? "/api/auth/register" : "/api/auth/login";
        const body = isRegister ? { email, password, displayName } : { email, password };
        const result = await api.request(path, {
          method: "POST",
          body: JSON.stringify(body)
        });
        onAuthenticated({ token: result.token, user: result.user });
      } catch (error) {
        errorMessage = error.message || "Authentication failed";
        busy = false;
        render();
      }
    });
  }

  render();
  return () => {
    container.innerHTML = "";
  };
}
