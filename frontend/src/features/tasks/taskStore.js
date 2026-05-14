export function createTaskStore() {
  const tasksById = new Map();
  const listeners = new Set();

  function emit() {
    for (const fn of listeners) {
      try {
        fn();
      } catch (error) {
        console.error("[taskStore] listener failed", error);
      }
    }
  }

  return {
    upsert(task) {
      if (!task || !task.id) return;
      tasksById.set(task.id, task);
      emit();
    },
    remove(taskId) {
      if (tasksById.delete(taskId)) emit();
    },
    setAll(tasks) {
      tasksById.clear();
      for (const task of tasks || []) {
        if (task?.id) tasksById.set(task.id, task);
      }
      emit();
    },
    getAll() {
      return Array.from(tasksById.values());
    },
    get(taskId) {
      return tasksById.get(taskId) || null;
    },
    clear() {
      if (tasksById.size === 0) return;
      tasksById.clear();
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
