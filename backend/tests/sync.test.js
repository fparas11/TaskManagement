import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import supertest from "supertest";
import { io as ioClient } from "socket.io-client";
import {
  setupTestSocketContext,
  teardownTestSocketContext,
  truncateAll,
  registerUser,
  authHeader
} from "./helpers.js";

let ctx;
let request;

beforeAll(async () => {
  ctx = await setupTestSocketContext();
  request = supertest(ctx.app);
});

afterAll(async () => {
  await teardownTestSocketContext(ctx);
});

beforeEach(async () => {
  await truncateAll(ctx.pool);
});

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(ctx.baseUrl, {
      transports: ["websocket"],
      auth: token ? { token } : {},
      reconnection: false,
      timeout: 4000,
      forceNew: true
    });
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", (err) => {
      socket.close();
      reject(err);
    });
  });
}

function waitForEvent(socket, expectedType, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out waiting for list.event ${expectedType}`)),
      timeoutMs
    );
    socket.on("list.event", (event) => {
      if (event?.type === expectedType) {
        clearTimeout(timer);
        resolve(event);
      }
    });
  });
}

async function subscribeOk(socket, listId) {
  const ack = await new Promise((resolve) =>
    socket.emit("subscribe:list", { listId }, resolve)
  );
  if (!ack?.ok) {
    throw new Error(`subscribe:list failed: ${JSON.stringify(ack)}`);
  }
  return ack;
}

describe("Socket.IO authentication", () => {
  it("rejects connections without a token", async () => {
    await expect(connectSocket(undefined)).rejects.toThrow();
  });

  it("accepts connections with a valid token", async () => {
    const user = await registerUser(request);
    const socket = await connectSocket(user.token);
    expect(socket.connected).toBe(true);
    socket.close();
  });
});

describe("subscribe:list authorization", () => {
  it("denies subscribe for inaccessible lists and allows for accessible lists", async () => {
    const owner = await registerUser(request);
    const outsider = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Sync list" });
    const listId = list.body.list.id;

    const ownerSocket = await connectSocket(owner.token);
    const ownerAck = await new Promise((resolve) =>
      ownerSocket.emit("subscribe:list", { listId }, resolve)
    );
    expect(ownerAck.ok).toBe(true);
    ownerSocket.close();

    const outsiderSocket = await connectSocket(outsider.token);
    const outsiderAck = await new Promise((resolve) =>
      outsiderSocket.emit("subscribe:list", { listId }, resolve)
    );
    expect(outsiderAck.ok).toBe(false);
    outsiderSocket.close();
  });
});

describe("task.updated event delivery", () => {
  it("subscriber receives task.updated after PATCH /api/tasks/:taskId", async () => {
    const owner = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Realtime list" });
    const listId = list.body.list.id;

    const created = await request
      .post(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token))
      .send({ title: "Sync me" });
    const taskId = created.body.task.id;

    const socket = await connectSocket(owner.token);
    try {
      const ack = await new Promise((resolve) =>
        socket.emit("subscribe:list", { listId }, resolve)
      );
      expect(ack.ok).toBe(true);

      const eventPromise = waitForEvent(socket, "task.updated");

      const patch = await request
        .patch(`/api/tasks/${taskId}`)
        .set(authHeader(owner.token))
        .send({ version: 1, status: "in_progress" });
      expect(patch.status).toBe(200);

      const event = await eventPromise;
      expect(event.type).toBe("task.updated");
      expect(event.payload?.task?.id).toBe(taskId);
      expect(event.payload?.task?.status).toBe("in_progress");
    } finally {
      socket.close();
    }
  });
});

describe("task.created event delivery", () => {
  it("subscriber receives task.created after POST /api/tasks/list/:listId", async () => {
    const owner = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Created list" });
    const listId = list.body.list.id;

    const socket = await connectSocket(owner.token);
    try {
      await subscribeOk(socket, listId);

      const eventPromise = waitForEvent(socket, "task.created");

      const created = await request
        .post(`/api/tasks/list/${listId}`)
        .set(authHeader(owner.token))
        .send({ title: "Brand new task" });
      expect(created.status).toBe(201);
      const taskId = created.body.task.id;

      const event = await eventPromise;
      expect(event.type).toBe("task.created");
      expect(event.payload?.task?.id).toBe(taskId);
      expect(event.payload?.task?.title).toBe("Brand new task");
      expect(event.payload?.task?.list_id).toBe(listId);
    } finally {
      socket.close();
    }
  });
});

describe("task.deleted event delivery", () => {
  it("subscriber receives task.deleted after DELETE /api/tasks/:taskId", async () => {
    const owner = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Deletion list" });
    const listId = list.body.list.id;

    const created = await request
      .post(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token))
      .send({ title: "Soon to be gone" });
    const taskId = created.body.task.id;

    const socket = await connectSocket(owner.token);
    try {
      await subscribeOk(socket, listId);

      const eventPromise = waitForEvent(socket, "task.deleted");

      const del = await request
        .delete(`/api/tasks/${taskId}`)
        .set(authHeader(owner.token));
      expect(del.status).toBe(204);

      const event = await eventPromise;
      expect(event.type).toBe("task.deleted");
      expect(event.payload?.taskId).toBe(taskId);
    } finally {
      socket.close();
    }
  });
});

describe("list.updated event delivery", () => {
  it("subscriber receives list.updated after PATCH /api/lists/:listId", async () => {
    const owner = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Original name" });
    const listId = list.body.list.id;

    const socket = await connectSocket(owner.token);
    try {
      await subscribeOk(socket, listId);

      const eventPromise = waitForEvent(socket, "list.updated");

      const patch = await request
        .patch(`/api/lists/${listId}`)
        .set(authHeader(owner.token))
        .send({ name: "Renamed", version: 1 });
      expect(patch.status).toBe(200);

      const event = await eventPromise;
      expect(event.type).toBe("list.updated");
      expect(event.payload?.list?.id).toBe(listId);
      expect(event.payload?.list?.name).toBe("Renamed");
      expect(event.payload?.deleted).toBeUndefined();
    } finally {
      socket.close();
    }
  });

  it("subscriber receives list.updated with deleted=true after DELETE /api/lists/:listId", async () => {
    const owner = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "List to delete" });
    const listId = list.body.list.id;

    const socket = await connectSocket(owner.token);
    try {
      await subscribeOk(socket, listId);

      const eventPromise = waitForEvent(socket, "list.updated");

      const del = await request
        .delete(`/api/lists/${listId}`)
        .set(authHeader(owner.token));
      expect(del.status).toBe(204);

      const event = await eventPromise;
      expect(event.type).toBe("list.updated");
      expect(event.payload?.listId).toBe(listId);
      expect(event.payload?.deleted).toBe(true);
    } finally {
      socket.close();
    }
  });
});

describe("membership.updated event delivery", () => {
  it("subscriber receives membership.updated with action=share after POST .../members", async () => {
    const owner = await registerUser(request);
    const collaborator = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Sharing list" });
    const listId = list.body.list.id;

    const socket = await connectSocket(owner.token);
    try {
      await subscribeOk(socket, listId);

      const eventPromise = waitForEvent(socket, "membership.updated");

      const shared = await request
        .post(`/api/sharing/lists/${listId}/members`)
        .set(authHeader(owner.token))
        .send({ email: collaborator.user.email });
      expect(shared.status).toBe(201);

      const event = await eventPromise;
      expect(event.type).toBe("membership.updated");
      expect(event.payload?.action).toBe("share");
      expect(event.payload?.member?.userId).toBe(collaborator.user.id);
      expect(event.payload?.member?.role).toBe("collaborator");
    } finally {
      socket.close();
    }
  });

  it("subscriber receives membership.updated with action=member_role_update after PATCH .../members/:userId", async () => {
    const owner = await registerUser(request);
    const collaborator = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Role update list" });
    const listId = list.body.list.id;

    await request
      .post(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(owner.token))
      .send({ email: collaborator.user.email });

    const socket = await connectSocket(owner.token);
    try {
      await subscribeOk(socket, listId);

      const eventPromise = waitForEvent(socket, "membership.updated");

      const patched = await request
        .patch(`/api/sharing/lists/${listId}/members/${collaborator.user.id}`)
        .set(authHeader(owner.token))
        .send({ role: "collaborator" });
      expect(patched.status).toBe(200);

      const event = await eventPromise;
      expect(event.type).toBe("membership.updated");
      expect(event.payload?.action).toBe("member_role_update");
      expect(event.payload?.member?.userId).toBe(collaborator.user.id);
      expect(event.payload?.member?.role).toBe("collaborator");
    } finally {
      socket.close();
    }
  });

  it("subscriber receives membership.updated with action=unshare after DELETE .../members/:userId", async () => {
    const owner = await registerUser(request);
    const collaborator = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Unshare list" });
    const listId = list.body.list.id;

    await request
      .post(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(owner.token))
      .send({ email: collaborator.user.email });

    const socket = await connectSocket(owner.token);
    try {
      await subscribeOk(socket, listId);

      const eventPromise = waitForEvent(socket, "membership.updated");

      const removed = await request
        .delete(`/api/sharing/lists/${listId}/members/${collaborator.user.id}`)
        .set(authHeader(owner.token));
      expect(removed.status).toBe(204);

      const event = await eventPromise;
      expect(event.type).toBe("membership.updated");
      expect(event.payload?.action).toBe("unshare");
      expect(event.payload?.member?.userId).toBe(collaborator.user.id);
    } finally {
      socket.close();
    }
  });
});

describe("socket reconnect resumes event delivery", () => {
  it("subscriber that disconnects and reconnects still receives the next task.updated", async () => {
    const owner = await registerUser(request);
    const list = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Reconnect list" });
    const listId = list.body.list.id;

    const created = await request
      .post(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token))
      .send({ title: "Reconnect task" });
    const taskId = created.body.task.id;

    const firstSocket = await connectSocket(owner.token);
    await subscribeOk(firstSocket, listId);
    firstSocket.close();
    await new Promise((resolve) => setTimeout(resolve, 50));

    const secondSocket = await connectSocket(owner.token);
    try {
      await subscribeOk(secondSocket, listId);

      const eventPromise = waitForEvent(secondSocket, "task.updated");

      const patch = await request
        .patch(`/api/tasks/${taskId}`)
        .set(authHeader(owner.token))
        .send({ version: 1, status: "done" });
      expect(patch.status).toBe(200);

      const event = await eventPromise;
      expect(event.type).toBe("task.updated");
      expect(event.payload?.task?.id).toBe(taskId);
      expect(event.payload?.task?.status).toBe("done");
    } finally {
      secondSocket.close();
    }
  });
});
