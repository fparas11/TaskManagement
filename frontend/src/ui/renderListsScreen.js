import { styles, escapeHtml } from "./styles.js";
import { renderConnectionIndicator } from "./connectionIndicator.js";

export function renderListsScreen({
  container,
  api,
  session,
  listStore,
  getConnectionState,
  onConnectionStateChange,
  onOpenList,
  onLogout
}) {
  let errorMessage = "";
  let busy = false;

  function render() {
    const user = session.getUser();
    const connectionState = getConnectionState();
    const lists = listStore.getAll().slice().sort((a, b) => {
      const aTime = a.updated_at || a.created_at || "";
      const bTime = b.updated_at || b.created_at || "";
      return bTime.localeCompare(aTime);
    });

    container.innerHTML = `
      <main style="${styles.page}">
        <header style="${styles.header}">
          <h1 style="margin:0;">Your lists</h1>
          <div style="${styles.topRight}">
            <span>${renderConnectionIndicator(connectionState)}</span>
            <span>logged in as <strong>${escapeHtml(user?.email || "")}</strong></span>
            <button id="logoutBtn" type="button" style="${styles.buttonSecondary}">Logout</button>
          </div>
        </header>

        ${errorMessage ? `<div style="${styles.errorBox}">${escapeHtml(errorMessage)}</div>` : ""}

        <section style="${styles.card}">
          <h3 style="margin-top:0;">Create a new private list</h3>
          <form id="createListForm" style="display:flex;gap:8px;align-items:flex-start;">
            <input id="newListName" placeholder="List name" required style="${styles.input}" />
            <button type="submit" style="${styles.button}" ${busy ? "disabled" : ""}>Create</button>
          </form>
        </section>

        <section>
          ${lists.length === 0
            ? `<p style="${styles.muted}">No lists yet. Create one above.</p>`
            : lists.map((list) => `
              <div style="${styles.listItem}">
                <div>
                  <strong>${escapeHtml(list.name)}</strong>
                  <span style="${styles.badge} ${list.access_role === "owner" ? styles.badgeOwner : styles.badgeCollab}">${escapeHtml(list.access_role || "")}</span>
                  <div style="${styles.muted}">visibility: ${escapeHtml(list.visibility_type)} · v${list.version}</div>
                </div>
                <button type="button" data-action="open" data-list-id="${escapeHtml(list.id)}" style="${styles.button}">Open</button>
              </div>
            `).join("")}
        </section>
      </main>
    `;

    container.querySelector("#logoutBtn").addEventListener("click", () => onLogout());

    container.querySelector("#createListForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy) return;
      const name = container.querySelector("#newListName").value.trim();
      if (!name) return;
      busy = true;
      errorMessage = "";
      render();
      try {
        const result = await api.request("/api/lists", {
          method: "POST",
          body: JSON.stringify({ name, visibilityType: "private" })
        });
        if (result?.list) {
          listStore.upsert({ ...result.list, access_role: "owner" });
        }
      } catch (error) {
        errorMessage = error.message || "Failed to create list";
      } finally {
        busy = false;
        render();
      }
    });

    container.querySelectorAll("[data-action='open']").forEach((btn) => {
      btn.addEventListener("click", () => {
        const listId = btn.getAttribute("data-list-id");
        const list = listStore.get(listId);
        if (list) onOpenList(list);
      });
    });
  }

  const unsubscribeStore = listStore.subscribe(render);
  const unsubscribeConnection = onConnectionStateChange(render);

  render();

  return () => {
    unsubscribeStore();
    unsubscribeConnection();
    container.innerHTML = "";
  };
}
