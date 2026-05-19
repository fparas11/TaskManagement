export function createListStore() {
  const listsById = new Map();
  const listeners = new Set();

  function emit() {
    for (const fn of listeners) {
      try {
        fn();
      } catch (error) {
        console.error("[listStore] listener failed", error);
      }
    }
  }

  return {
    setAll(lists) {
      listsById.clear();
      for (const list of lists || []) {
        if (list?.id) listsById.set(list.id, list);
      }
      emit();
    },
    upsert(list) {
      if (!list || !list.id) return;
      const previous = listsById.get(list.id);
      // Preserve access_role if the realtime payload doesn't include it.
      const merged = previous && !list.access_role
        ? { ...list, access_role: previous.access_role }
        : list;
      listsById.set(list.id, merged);
      emit();
    },
    remove(listId) {
      if (listsById.delete(listId)) emit();
    },
    getAll() {
      return Array.from(listsById.values());
    },
    get(listId) {
      return listsById.get(listId) || null;
    },
    clear() {
      if (listsById.size === 0) return;
      listsById.clear();
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
