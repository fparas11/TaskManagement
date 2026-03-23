import { bootstrapApp } from "./app/bootstrapApp.js";

const app = bootstrapApp();
const container = document.querySelector("#app");

container.innerHTML = `
  <main style="font-family: ui-sans-serif, system-ui; max-width: 680px; margin: 40px auto; padding: 0 16px;">
    <h1>Task Management MVP Baseline</h1>
    <p>Frontend scaffold is running. Backend remains the canonical source of truth.</p>
    <button id="healthBtn" type="button">Check backend health</button>
    <pre id="output" style="background:#f5f5f5;padding:12px;border-radius:6px;min-height:80px;"></pre>
  </main>
`;

const healthBtn = document.querySelector("#healthBtn");
const output = document.querySelector("#output");

healthBtn.addEventListener("click", async () => {
  output.textContent = "Loading...";
  try {
    const result = await app.api.request("http://localhost:4000/health");
    output.textContent = JSON.stringify(result, null, 2);
  } catch (error) {
    output.textContent = error.message;
  }
});
