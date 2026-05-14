export function applyServerTaskEvent(taskStore, event) {
  switch (event.type) {
    case "task.created":
    case "task.updated":
      taskStore.upsert(event.payload.task);
      return;
    case "task.deleted":
      taskStore.remove(event.payload.taskId);
      return;
    case "sync.conflict_detected":
      // MVP strategy: force refresh from backend canonical state.
      console.warn("[sync] conflict detected, refresh snapshot required", event.payload);
      return;
    default:
      console.warn("[sync] unrecognized event", event.type);
  }
}
