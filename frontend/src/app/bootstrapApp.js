import { createSessionStore } from "../auth/sessionStore.js";
import { createHttpClient, ApiError } from "../api/httpClient.js";
import { createSyncClient } from "../realtime/syncClient.js";
import { createTaskStore } from "../features/tasks/taskStore.js";
import { createListStore } from "../features/lists/listStore.js";
import { createMembersStore } from "../features/sharing/membersStore.js";
import { applyServerTaskEvent } from "../features/tasks/applyServerTaskEvent.js";
import { applyServerListEvent } from "../features/lists/applyServerListEvent.js";
import { renderLoginScreen } from "../ui/renderLoginScreen.js";
import { renderListsScreen } from "../ui/renderListsScreen.js";
import { renderListDetailScreen } from "../ui/renderListDetailScreen.js";

export function bootstrapApp({ container }) {
  const session = createSessionStore();
  const taskStore = createTaskStore();
  const listStore = createListStore();
  const membersStore = createMembersStore();
  const api = createHttpClient(session, {
    onUnauthorized: () => {
      // Session token rejected by server; force a clean re-login.
      if (session.isAuthenticated() || cleanupScreen) {
        logout();
      }
    }
  });

  let openListId = null;
  let cleanupScreen = null;
  const connectionListeners = new Set();

  function onConnectionStateChange(listener) {
    connectionListeners.add(listener);
    return () => connectionListeners.delete(listener);
  }

  function notifyConnectionState(state) {
    for (const fn of connectionListeners) {
      try {
        fn(state);
      } catch (error) {
        console.error("[app] connection listener failed", error);
      }
    }
  }

  const sync = createSyncClient({
    sessionStore: session,
    onTaskEvent: (event) => {
      // Only apply task events for the currently open list to keep the store scoped.
      const taskListId = event.payload?.task?.list_id;
      if (event.type === "task.deleted") {
        // Server payload lacks list_id; we apply unconditionally since we subscribe per list.
        applyServerTaskEvent(taskStore, event);
        return;
      }
      if (!openListId || (taskListId && taskListId !== openListId)) {
        return;
      }
      applyServerTaskEvent(taskStore, event);
    },
    onListEvent: (event) => {
      applyServerListEvent(listStore, event, {
        onListDeleted: (listId) => {
          if (openListId === listId) {
            openListId = null;
            taskStore.clear();
            membersStore.clear();
            renderLists();
          }
        },
        onMembershipChanged: () => {
          // A share/unshare/role change may affect which lists we can see.
          refreshLists().catch((error) => {
            console.warn("[app] failed to refresh lists after membership change", error);
          });
          if (openListId) {
            membersStore.load(api, openListId).catch((error) => {
              console.warn("[app] failed to refresh members after membership change", error);
            });
          }
        }
      });
    },
    onConnectionChange: (state) => {
      notifyConnectionState(state);
    },
    onReconnect: () => {
      // Snapshot-on-(re)connect: refresh lists and (if open) the open list's tasks + resubscribe.
      handleReconnectSnapshot().catch((error) => {
        console.warn("[app] reconnect snapshot failed", error);
      });
    }
  });

  async function refreshLists() {
    const result = await api.request("/api/lists");
    listStore.setAll(result?.lists || []);
  }

  async function refreshTasks(listId) {
    const result = await api.request(`/api/tasks/list/${encodeURIComponent(listId)}`);
    taskStore.setAll(result?.tasks || []);
  }

  function loadMembers(listId) {
    return membersStore.load(api, listId);
  }

  async function handleReconnectSnapshot() {
    if (!session.isAuthenticated()) return;
    await refreshLists();
    if (openListId) {
      const updatedList = listStore.get(openListId);
      if (!updatedList) {
        // List no longer accessible to us; bounce back to lists view.
        openListId = null;
        taskStore.clear();
        membersStore.clear();
        renderLists();
        return;
      }
      const ack = await sync.subscribeList(openListId);
      if (!ack?.ok) {
        console.warn("[app] resubscribe failed after reconnect", ack?.message);
      }
      await refreshTasks(openListId);
      await membersStore.load(api, openListId);
    }
  }

  function disposeScreen() {
    if (cleanupScreen) {
      try {
        cleanupScreen();
      } catch (error) {
        console.error("[app] screen cleanup failed", error);
      }
      cleanupScreen = null;
    }
  }

  function renderLogin() {
    disposeScreen();
    cleanupScreen = renderLoginScreen({
      container,
      api,
      onAuthenticated: ({ token, user }) => {
        session.setSession({ token, user });
        startAuthenticated();
      }
    });
  }

  function renderLists() {
    disposeScreen();
    cleanupScreen = renderListsScreen({
      container,
      api,
      session,
      listStore,
      getConnectionState: () => sync.getState(),
      onConnectionStateChange,
      onOpenList: (list) => openList(list),
      onLogout: () => logout()
    });
  }

  function renderDetail(list) {
    disposeScreen();
    cleanupScreen = renderListDetailScreen({
      container,
      api,
      session,
      list,
      taskStore,
      getConnectionState: () => sync.getState(),
      onConnectionStateChange,
      onBack: () => closeOpenList(),
      onLogout: () => logout(),
      refreshTasks: () => refreshTasks(list.id),
      membersStore,
      loadMembers: () => loadMembers(list.id)
    });
  }

  async function openList(list) {
    if (openListId && openListId !== list.id) {
      sync.unsubscribeList(openListId).catch(() => {});
    }
    openListId = list.id;
    taskStore.clear();
    membersStore.clear();
    renderDetail(list);

    try {
      await refreshTasks(list.id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        logout();
        return;
      }
      console.error("[app] failed to load tasks", error);
    }

    const ack = await sync.subscribeList(list.id);
    if (!ack?.ok) {
      console.warn("[app] subscribe:list failed", ack?.message);
    }
  }

  async function closeOpenList() {
    const previous = openListId;
    openListId = null;
    if (previous) {
      sync.unsubscribeList(previous).catch(() => {});
    }
    taskStore.clear();
    membersStore.clear();
    renderLists();
  }

  async function startAuthenticated() {
    sync.connect();
    try {
      await refreshLists();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        logout();
        return;
      }
      console.error("[app] failed to load lists", error);
    }
    renderLists();
  }

  function logout() {
    const wasOpen = openListId;
    openListId = null;
    if (wasOpen) {
      sync.unsubscribeList(wasOpen).catch(() => {});
    }
    sync.disconnect();
    taskStore.clear();
    membersStore.clear();
    listStore.clear();
    session.clear();
    renderLogin();
  }

  function mount() {
    if (session.isAuthenticated()) {
      startAuthenticated();
    } else {
      renderLogin();
    }
  }

  return {
    mount,
    session,
    api,
    sync,
    taskStore,
    listStore
  };
}
