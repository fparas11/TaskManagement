import { createSessionStore } from "../auth/sessionStore.js";
import { createHttpClient } from "../api/httpClient.js";
import { createSyncClient } from "../realtime/syncClient.js";
import { createTaskStore } from "../features/tasks/taskStore.js";

export function bootstrapApp() {
  const session = createSessionStore();
  const api = createHttpClient(session);
  const tasks = createTaskStore();
  const sync = createSyncClient(session, tasks);

  return {
    session,
    api,
    tasks,
    sync
  };
}
