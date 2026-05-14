import { bootstrapApp } from "./app/bootstrapApp.js";

const container = document.querySelector("#app");
const app = bootstrapApp({ container });
app.mount();
