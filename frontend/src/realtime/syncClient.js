import { io } from "socket.io-client";
import { BACKEND_BASE_URL } from "../config.js";

const TASK_EVENT_TYPES = new Set(["task.created", "task.updated", "task.deleted"]);
const LIST_EVENT_TYPES = new Set(["list.updated", "membership.updated"]);

export function createSyncClient({ sessionStore, onTaskEvent, onListEvent, onConnectionChange, onReconnect }) {
  let socket = null;
  let state = "offline";

  function setState(next) {
    if (state === next) return;
    state = next;
    try {
      onConnectionChange?.(state);
    } catch (error) {
      console.error("[sync] onConnectionChange failed", error);
    }
  }

  function dispatch(event) {
    if (!event || typeof event !== "object") return;
    if (TASK_EVENT_TYPES.has(event.type)) {
      onTaskEvent?.(event);
    } else if (LIST_EVENT_TYPES.has(event.type)) {
      onListEvent?.(event);
    } else {
      console.warn("[sync] unhandled list.event type", event.type);
    }
  }

  function connect() {
    const token = sessionStore.getToken();
    if (!token) return;
    if (socket) return;

    setState("connecting");
    socket = io(BACKEND_BASE_URL, {
      transports: ["websocket"],
      auth: { token },
      reconnection: true
    });

    socket.on("connect", () => {
      setState("online");
      try {
        onReconnect?.();
      } catch (error) {
        console.error("[sync] onReconnect failed", error);
      }
    });

    socket.on("disconnect", () => {
      setState("offline");
    });

    socket.on("connect_error", (error) => {
      console.warn("[sync] connect_error", error?.message || error);
      setState("offline");
    });

    socket.on("reconnect_attempt", () => {
      setState("connecting");
    });

    socket.on("list.event", dispatch);
  }

  function disconnect() {
    if (!socket) {
      setState("offline");
      return;
    }
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
    setState("offline");
  }

  function subscribeList(listId) {
    return new Promise((resolve) => {
      if (!socket || !socket.connected) {
        resolve({ ok: false, message: "Socket not connected" });
        return;
      }
      socket.emit("subscribe:list", { listId }, (ack) => {
        resolve(ack || { ok: false, message: "No ack from server" });
      });
    });
  }

  function unsubscribeList(listId) {
    return new Promise((resolve) => {
      if (!socket || !socket.connected) {
        resolve({ ok: false, message: "Socket not connected" });
        return;
      }
      socket.emit("unsubscribe:list", { listId }, (ack) => {
        resolve(ack || { ok: false, message: "No ack from server" });
      });
    });
  }

  return {
    connect,
    disconnect,
    subscribeList,
    unsubscribeList,
    isConnected: () => Boolean(socket?.connected),
    getState: () => state
  };
}
