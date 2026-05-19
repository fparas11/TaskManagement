import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import supertest from "supertest";
import {
  setupTestContext,
  truncateAll,
  registerUser,
  authHeader
} from "./helpers.js";

let ctx;
let request;

beforeAll(async () => {
  ctx = await setupTestContext();
  request = supertest(ctx.app);
});

afterAll(async () => {
  if (ctx?.pool) await ctx.pool.end();
});

beforeEach(async () => {
  await truncateAll(ctx.pool);
});

async function createOwnerAndList() {
  const owner = await registerUser(request);
  const list = await request
    .post("/api/lists")
    .set(authHeader(owner.token))
    .send({ name: "Tasks List" });
  return { owner, listId: list.body.list.id };
}

describe("Tasks CRUD", () => {
  it("creates a task and lists it", async () => {
    const { owner, listId } = await createOwnerAndList();

    const created = await request
      .post(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token))
      .send({ title: "First task" });
    expect(created.status).toBe(201);
    expect(created.body.task).toMatchObject({
      title: "First task",
      status: "todo",
      version: 1,
      list_id: listId
    });

    const tasks = await request
      .get(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token));
    expect(tasks.status).toBe(200);
    expect(tasks.body.tasks).toHaveLength(1);
    expect(tasks.body.tasks[0].id).toBe(created.body.task.id);
  });

  it("PATCHes a task with the correct version", async () => {
    const { owner, listId } = await createOwnerAndList();
    const created = await request
      .post(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token))
      .send({ title: "Edit me" });
    const taskId = created.body.task.id;

    const patch = await request
      .patch(`/api/tasks/${taskId}`)
      .set(authHeader(owner.token))
      .send({ version: 1, status: "in_progress" });
    expect(patch.status).toBe(200);
    expect(patch.body.task.status).toBe("in_progress");
    expect(patch.body.task.version).toBe(2);
  });

  it("returns 409 and writes a conflict_flag=true change_log on stale PATCH", async () => {
    const { owner, listId } = await createOwnerAndList();
    const created = await request
      .post(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token))
      .send({ title: "Conflict me" });
    const taskId = created.body.task.id;

    const first = await request
      .patch(`/api/tasks/${taskId}`)
      .set(authHeader(owner.token))
      .send({ version: 1, title: "v2" });
    expect(first.status).toBe(200);

    const stale = await request
      .patch(`/api/tasks/${taskId}`)
      .set(authHeader(owner.token))
      .send({ version: 1, title: "v2-bad" });
    expect(stale.status).toBe(409);
    expect(stale.body.error?.code).toBe("VERSION_CONFLICT");

    const conflicts = await ctx.pool.query(
      `SELECT id, conflict_flag, entity_id, action
       FROM change_logs
       WHERE entity_type = 'task' AND entity_id = $1 AND conflict_flag = TRUE`,
      [taskId]
    );
    expect(conflicts.rowCount).toBeGreaterThanOrEqual(1);
    expect(conflicts.rows[0].action).toBe("conflict_reject");
  });

  it("DELETEs a task (happy path)", async () => {
    const { owner, listId } = await createOwnerAndList();
    const created = await request
      .post(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token))
      .send({ title: "Delete me" });
    const taskId = created.body.task.id;

    const del = await request
      .delete(`/api/tasks/${taskId}`)
      .set(authHeader(owner.token));
    expect(del.status).toBe(204);

    const tasksAfter = await request
      .get(`/api/tasks/list/${listId}`)
      .set(authHeader(owner.token));
    expect(tasksAfter.status).toBe(200);
    expect(tasksAfter.body.tasks).toHaveLength(0);
  });
});
