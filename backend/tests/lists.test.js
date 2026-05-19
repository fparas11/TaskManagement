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

async function newOwner() {
  return registerUser(request);
}

describe("Lists CRUD", () => {
  it("creates a list and returns it from GET /api/lists", async () => {
    const owner = await newOwner();

    const created = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "My List" });
    expect(created.status).toBe(201);
    expect(created.body.list).toMatchObject({
      name: "My List",
      visibility_type: "private",
      version: 1
    });

    const list = await request.get("/api/lists").set(authHeader(owner.token));
    expect(list.status).toBe(200);
    expect(list.body.lists).toHaveLength(1);
    expect(list.body.lists[0].id).toBe(created.body.list.id);
    expect(list.body.lists[0].access_role).toBe("owner");
  });

  it("rejects PATCH and DELETE from non-owner with 403", async () => {
    const owner = await newOwner();
    const stranger = await registerUser(request);

    const created = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Owner List" });
    const listId = created.body.list.id;

    const patch = await request
      .patch(`/api/lists/${listId}`)
      .set(authHeader(stranger.token))
      .send({ name: "Hacked", version: 1 });
    expect(patch.status).toBe(403);

    const del = await request
      .delete(`/api/lists/${listId}`)
      .set(authHeader(stranger.token));
    expect(del.status).toBe(403);
  });

  it("returns 409 VERSION_CONFLICT on PATCH with stale version", async () => {
    const owner = await newOwner();
    const created = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Versioned List" });
    const listId = created.body.list.id;

    const firstPatch = await request
      .patch(`/api/lists/${listId}`)
      .set(authHeader(owner.token))
      .send({ name: "Renamed", version: 1 });
    expect(firstPatch.status).toBe(200);
    expect(firstPatch.body.list.version).toBe(2);

    const stale = await request
      .patch(`/api/lists/${listId}`)
      .set(authHeader(owner.token))
      .send({ name: "Again", version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error?.code).toBe("VERSION_CONFLICT");
  });
});

describe("List deletion preserves audit trail (Task 4)", () => {
  it("inserts a 'list' delete tombstone before hard-deleting the list", async () => {
    const owner = await newOwner();
    const created = await request
      .post("/api/lists")
      .set(authHeader(owner.token))
      .send({ name: "Doomed List" });
    const listId = created.body.list.id;

    const del = await request
      .delete(`/api/lists/${listId}`)
      .set(authHeader(owner.token));
    expect(del.status).toBe(204);

    const lists = await ctx.pool.query(`SELECT id FROM lists WHERE id = $1`, [listId]);
    expect(lists.rowCount).toBe(0);

    const tombstones = await ctx.pool.query(
      `SELECT id, list_id, actor_user_id, entity_type, entity_id, action, before_snapshot
       FROM change_logs
       WHERE entity_type = 'list' AND action = 'delete' AND entity_id = $1`,
      [listId]
    );
    expect(tombstones.rowCount).toBeGreaterThanOrEqual(1);
    const row = tombstones.rows[0];
    expect(row.actor_user_id).toBe(owner.user.id);
    expect(row.before_snapshot).toBeTruthy();
    expect(row.before_snapshot.name).toBe("Doomed List");
  });
});
