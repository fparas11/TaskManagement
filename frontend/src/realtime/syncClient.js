import { applyServerTaskEvent } from "../features/tasks/applyServerTaskEvent.js";

export function createSyncClient(sessionStore, taskStore) {
  let socket = null;

  function connect() {
    if (!sessionStore.isAuthenticated()) {
      return;
    }

    // TODO: replace with WebSocket/Socket.IO implementation.
    socket = {
      connected: true
    };
  }

  function handleEvent(event) {
    // Event payloads from backend are canonical state transitions.
    applyServerTaskEvent(taskStore, event);
  }

  return {
    connect,
    handleEvent,
    isConnected() {
      return Boolean(socket?.connected);
    }
  };
}
