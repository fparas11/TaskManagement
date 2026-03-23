export function createTaskStore() {
  const tasksById = new Map();

  return {
    upsert(task) {
      tasksById.set(task.id, task);
    },
    remove(taskId) {
      tasksById.delete(taskId);
    },
    getAll() {
      return Array.from(tasksById.values());
    },
    clear() {
      tasksById.clear();
    }
  };
}
