import { styles, escapeHtml } from "./styles.js";
import { renderConnectionIndicator } from "./connectionIndicator.js";
import { renderMembersPanelHtml, bindMembersPanel } from "./renderMembersPanel.js";

const STATUS_OPTIONS = ["todo", "in_progress", "done"];

export function renderListDetailScreen({
  container,
  api,
  session,
  list,
  taskStore,
  getConnectionState,
  onConnectionStateChange,
  onBack,
  onLogout,
  refreshTasks,
  membersStore,
  loadMembers
}) {
  let errorMessage = "";
  let noticeMessage = "";
  let busy = false;
  let editingTaskId = null;
  let editingTaskVersion = null;
  let noticeTimer = null;

  function showNotice(message) {
    noticeMessage = message;
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      noticeMessage = "";
      render();
    }, 4000);
  }

  async function handleConflictRefetch() {
    try {
      await refreshTasks();
      showNotice("Refreshed due to concurrent edit");
    } catch (error) {
      errorMessage = error.message || "Failed to refresh tasks";
    }
  }

  function render() {
    const user = session.getUser();
    const connectionState = getConnectionState();
    const tasks = taskStore.getAll().slice().sort((a, b) => {
      if (a.position !== b.position) return (a.position ?? 0) - (b.position ?? 0);
      return (a.created_at || "").localeCompare(b.created_at || "");
    });

    container.innerHTML = `
      <main style="${styles.page}">
        <header style="${styles.header}">
          <div style="display:flex;align-items:center;gap:10px;">
            <button id="backBtn" type="button" style="${styles.buttonSecondary}">← Lists</button>
            <h1 style="margin:0;">${escapeHtml(list.name)}</h1>
            <span style="${styles.badge} ${list.access_role === "owner" ? styles.badgeOwner : styles.badgeCollab}">${escapeHtml(list.access_role || "")}</span>
          </div>
          <div style="${styles.topRight}">
            <span>${renderConnectionIndicator(connectionState)}</span>
            <span>logged in as <strong>${escapeHtml(user?.email || "")}</strong></span>
            <button id="logoutBtn" type="button" style="${styles.buttonSecondary}">Logout</button>
          </div>
        </header>

        ${errorMessage ? `<div style="${styles.errorBox}">${escapeHtml(errorMessage)}</div>` : ""}
        ${noticeMessage ? `<div style="${styles.noticeBox}">${escapeHtml(noticeMessage)}</div>` : ""}

        <section style="${styles.card}">
          <h3 style="margin-top:0;">Add a task</h3>
          <form id="createTaskForm">
            <div style="${styles.formRow}">
              <input id="newTaskTitle" placeholder="Title" required style="${styles.input}" />
            </div>
            <div style="${styles.formRow}">
              <textarea id="newTaskDescription" placeholder="Description (optional)" style="${styles.textarea}"></textarea>
            </div>
            <button type="submit" style="${styles.button}" ${busy ? "disabled" : ""}>Create task</button>
          </form>
        </section>

        <section>
          <h3>Tasks (${tasks.length})</h3>
          ${tasks.length === 0
            ? `<p style="${styles.muted}">No tasks yet.</p>`
            : tasks.map((task) => renderTaskRow(task)).join("")}
        </section>

        ${renderMembersPanelHtml({
          list,
          members: membersStore.getAll(),
          loading: membersStore.isLoading(),
          membersError: membersStore.getError(),
          busy: membersStore.isBusy()
        })}
      </main>
    `;

    container.querySelector("#backBtn").addEventListener("click", () => onBack());
    container.querySelector("#logoutBtn").addEventListener("click", () => onLogout());

    container.querySelector("#createTaskForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy) return;
      const title = container.querySelector("#newTaskTitle").value.trim();
      const description = container.querySelector("#newTaskDescription").value.trim();
      if (!title) return;
      busy = true;
      errorMessage = "";
      render();
      try {
        await api.request(`/api/tasks/list/${encodeURIComponent(list.id)}`, {
          method: "POST",
          body: JSON.stringify({ title, description: description || undefined })
        });
        // The realtime task.created event will upsert it (server emits to sender too).
      } catch (error) {
        errorMessage = error.message || "Failed to create task";
      } finally {
        busy = false;
        render();
      }
    });

    container.querySelectorAll("[data-action='edit']").forEach((btn) => {
      btn.addEventListener("click", () => {
        const taskId = btn.getAttribute("data-task-id");
        const task = taskStore.get(taskId);
        editingTaskId = taskId;
        editingTaskVersion = task?.version ?? null;
        render();
      });
    });

    container.querySelectorAll("[data-action='cancel-edit']").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingTaskId = null;
        editingTaskVersion = null;
        render();
      });
    });

    container.querySelectorAll("[data-action='save-edit']").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const taskId = btn.getAttribute("data-task-id");
        await handleSaveEdit(taskId);
      });
    });

    container.querySelectorAll("[data-action='change-status']").forEach((select) => {
      select.addEventListener("change", async () => {
        const taskId = select.getAttribute("data-task-id");
        const nextStatus = select.value;
        await handlePatchTask(taskId, { status: nextStatus });
      });
    });

    container.querySelectorAll("[data-action='delete']").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const taskId = btn.getAttribute("data-task-id");
        await handleDeleteTask(taskId);
      });
    });

    bindMembersPanel(container, { list, membersStore, api, loadMembers });
  }

  function renderTaskRow(task) {
    const isEditing = editingTaskId === task.id;
    if (isEditing) {
      return `
        <div style="${styles.card}">
          <div style="${styles.formRow}">
            <input id="editTitle-${escapeHtml(task.id)}" value="${escapeHtml(task.title)}" style="${styles.input}" />
          </div>
          <div style="${styles.formRow}">
            <select id="editStatus-${escapeHtml(task.id)}" style="${styles.select}">
              ${STATUS_OPTIONS.map((s) => `<option value="${s}" ${s === task.status ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" data-action="save-edit" data-task-id="${escapeHtml(task.id)}" style="${styles.button}">Save</button>
            <button type="button" data-action="cancel-edit" data-task-id="${escapeHtml(task.id)}" style="${styles.buttonSecondary}">Cancel</button>
          </div>
          <div style="${styles.muted};margin-top:6px;">version: v${task.version}</div>
        </div>
      `;
    }
    return `
      <div style="${styles.taskRow}">
        <div>
          <div><strong>${escapeHtml(task.title)}</strong> <span style="${styles.muted}">v${task.version}</span></div>
          ${task.description ? `<div style="${styles.muted}">${escapeHtml(task.description)}</div>` : ""}
        </div>
        <select data-action="change-status" data-task-id="${escapeHtml(task.id)}" style="${styles.select}">
          ${STATUS_OPTIONS.map((s) => `<option value="${s}" ${s === task.status ? "selected" : ""}>${s}</option>`).join("")}
        </select>
        <button type="button" data-action="edit" data-task-id="${escapeHtml(task.id)}" style="${styles.buttonSecondary}">Edit</button>
        <button type="button" data-action="delete" data-task-id="${escapeHtml(task.id)}" style="${styles.buttonDanger}">Delete</button>
      </div>
    `;
  }

  async function handleSaveEdit(taskId) {
    const task = taskStore.get(taskId);
    if (!task) return;
    const titleInput = container.querySelector(`#editTitle-${CSS.escape(taskId)}`);
    const statusInput = container.querySelector(`#editStatus-${CSS.escape(taskId)}`);
    const title = titleInput?.value.trim();
    const status = statusInput?.value;
    if (!title) return;
    const patch = {};
    if (title !== task.title) patch.title = title;
    if (status !== task.status) patch.status = status;
    if (Object.keys(patch).length === 0) {
      editingTaskId = null;
      editingTaskVersion = null;
      render();
      return;
    }
    // Use the version captured when the user entered edit mode so concurrent
    // edits surface the 409 path instead of being silently overwritten.
    const baseVersion = editingTaskVersion ?? task.version;
    const success = await handlePatchTask(taskId, patch, baseVersion);
    if (success) {
      editingTaskId = null;
      editingTaskVersion = null;
      render();
    }
  }

  async function handlePatchTask(taskId, patch, baseVersion) {
    const task = taskStore.get(taskId);
    if (!task) return false;
    const version = baseVersion ?? task.version;
    errorMessage = "";
    try {
      await api.request(`/api/tasks/${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        body: JSON.stringify({ version, ...patch })
      });
      return true;
    } catch (error) {
      if (error.status === 409 && error.code === "VERSION_CONFLICT") {
        editingTaskId = null;
        editingTaskVersion = null;
        await handleConflictRefetch();
        return false;
      }
      errorMessage = error.message || "Failed to update task";
      render();
      return false;
    }
  }

  async function handleDeleteTask(taskId) {
    errorMessage = "";
    try {
      await api.request(`/api/tasks/${encodeURIComponent(taskId)}`, { method: "DELETE" });
      // Realtime task.deleted will remove from store.
    } catch (error) {
      errorMessage = error.message || "Failed to delete task";
      render();
    }
  }

  const unsubscribeTasks = taskStore.subscribe(render);
  const unsubscribeMembers = membersStore.subscribe(render);
  const unsubscribeConnection = onConnectionStateChange(render);

  loadMembers().catch((error) => {
    console.error("[listDetail] failed to load members", error);
  });
  render();

  return () => {
    if (noticeTimer) clearTimeout(noticeTimer);
    unsubscribeTasks();
    unsubscribeMembers();
    unsubscribeConnection();
    container.innerHTML = "";
  };
}
