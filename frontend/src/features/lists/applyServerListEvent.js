export function applyServerListEvent(listStore, event, { onListDeleted, onMembershipChanged } = {}) {
  switch (event.type) {
    case "list.updated": {
      const payload = event.payload || {};
      if (payload.deleted && payload.listId) {
        listStore.remove(payload.listId);
        onListDeleted?.(payload.listId);
        return;
      }
      if (payload.list) {
        listStore.upsert(payload.list);
      }
      return;
    }
    case "membership.updated": {
      onMembershipChanged?.(event.payload || {});
      return;
    }
    default:
      console.warn("[sync] unrecognized list event", event.type);
  }
}
