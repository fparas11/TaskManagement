export const styles = {
  page: "font-family: ui-sans-serif, system-ui, sans-serif; max-width: 880px; margin: 32px auto; padding: 0 16px; color: #1f2937;",
  header: "display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; gap: 12px; flex-wrap: wrap;",
  topRight: "display: flex; align-items: center; gap: 12px; font-size: 14px;",
  button: "background: #2563eb; color: white; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 14px;",
  buttonSecondary: "background: #e5e7eb; color: #111827; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 14px;",
  buttonDanger: "background: #dc2626; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 13px;",
  buttonLink: "background: transparent; color: #2563eb; border: none; padding: 4px 6px; cursor: pointer; font-size: 13px; text-decoration: underline;",
  input: "padding: 8px 10px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 14px; width: 100%; box-sizing: border-box;",
  textarea: "padding: 8px 10px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 14px; width: 100%; box-sizing: border-box; min-height: 60px; font-family: inherit;",
  select: "padding: 6px 8px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 13px;",
  card: "background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin-bottom: 12px;",
  listItem: "display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: white; border: 1px solid #e5e7eb; border-radius: 6px; margin-bottom: 8px; gap: 12px;",
  taskRow: "display: grid; grid-template-columns: 1fr auto auto auto; align-items: center; gap: 10px; padding: 10px 14px; background: white; border: 1px solid #e5e7eb; border-radius: 6px; margin-bottom: 8px;",
  formRow: "display: flex; gap: 8px; margin-bottom: 8px; align-items: flex-start;",
  errorBox: "background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; border-radius: 6px; padding: 10px 12px; margin: 8px 0; font-size: 13px;",
  noticeBox: "background: #fffbeb; color: #92400e; border: 1px solid #fde68a; border-radius: 6px; padding: 10px 12px; margin: 8px 0; font-size: 13px;",
  muted: "color: #6b7280; font-size: 13px;",
  badge: "display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; background: #e0e7ff; color: #3730a3; margin-left: 6px;",
  badgeOwner: "background: #dcfce7; color: #166534;",
  badgeCollab: "background: #e0e7ff; color: #3730a3;",
  indicatorOnline: "display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 12px; background: #dcfce7; color: #166534;",
  indicatorOffline: "display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 12px; background: #fee2e2; color: #991b1b;",
  indicatorConnecting: "display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 12px; background: #fef3c7; color: #92400e;"
};

export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
