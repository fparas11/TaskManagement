import { styles } from "./styles.js";

export function renderConnectionIndicator(state) {
  if (state === "online") {
    return `<span style="${styles.indicatorOnline}"><span style="width:8px;height:8px;border-radius:50%;background:#16a34a;"></span>online</span>`;
  }
  if (state === "connecting") {
    return `<span style="${styles.indicatorConnecting}"><span style="width:8px;height:8px;border-radius:50%;background:#d97706;"></span>connecting…</span>`;
  }
  return `<span style="${styles.indicatorOffline}"><span style="width:8px;height:8px;border-radius:50%;background:#dc2626;"></span>offline / reconnecting</span>`;
}
