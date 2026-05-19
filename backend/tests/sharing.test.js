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

async function shareSetup() {
  const owner = await registerUser(request);
  const collaborator = await registerUser(request);
  const list = await request
    .post("/api/lists")
    .set(authHeader(owner.token))
    .send({ name: "Shared list", visibilityType: "private" });
  return { owner, collaborator, listId: list.body.list.id };
}

describe("POST /api/sharing/lists/:listId/members", () => {
  it("owner shares list with a second user", async () => {
    const { owner, collaborator, listId } = await shareSetup();
    const res = await request
      .post(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(owner.token))
      .send({ email: collaborator.user.email });
    expect(res.status).toBe(201);
    expect(res.body.member.userId).toBe(collaborator.user.id);
    expect(res.body.member.role).toBe("collaborator");

    const listRow = await ctx.pool.query(
      `SELECT visibility_type FROM lists WHERE id = $1`,
      [listId]
    );
    expect(listRow.rows[0].visibility_type).toBe("shared");
  });

  it("non-owner cannot share (403)", async () => {
    const { owner, collaborator, listId } = await shareSetup();
    const outsider = await registerUser(request);

    const res = await request
      .post(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(outsider.token))
      .send({ email: collaborator.user.email });
    expect(res.status).toBe(403);
  });
});

describe("DELETE /api/sharing/lists/:listId/members/:userId", () => {
  it("flips list back to private when last collaborator is removed", async () => {
    const { owner, collaborator, listId } = await shareSetup();
    const add = await request
      .post(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(owner.token))
      .send({ email: collaborator.user.email });
    expect(add.status).toBe(201);

    const del = await request
      .delete(`/api/sharing/lists/${listId}/members/${collaborator.user.id}`)
      .set(authHeader(owner.token));
    expect(del.status).toBe(204);

    const listRow = await ctx.pool.query(
      `SELECT visibility_type FROM lists WHERE id = $1`,
      [listId]
    );
    expect(listRow.rows[0].visibility_type).toBe("private");
  });
});

describe("GET /api/sharing/lists/:listId/members (Task 3)", () => {
  it("owner can read membership", async () => {
    const { owner, collaborator, listId } = await shareSetup();
    await request
      .post(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(owner.token))
      .send({ email: collaborator.user.email });

    const res = await request
      .get(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(owner.token));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.members)).toBe(true);
    expect(res.body.members.length).toBe(2);

    const roles = res.body.members.map((m) => m.role).sort();
    expect(roles).toEqual(["collaborator", "owner"]);

    const ownerMember = res.body.members.find((m) => m.userId === owner.user.id);
    expect(ownerMember).toBeTruthy();
    expect(ownerMember.email).toBe(owner.user.email);
    expect(ownerMember.role).toBe("owner");
  });

  it("collaborator can read membership", async () => {
    const { owner, collaborator, listId } = await shareSetup();
    await request
      .post(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(owner.token))
      .send({ email: collaborator.user.email });

    const res = await request
      .get(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(collaborator.token));
    expect(res.status).toBe(200);
    expect(res.body.members.length).toBe(2);
  });

  it("outsider gets 403", async () => {
    const { owner, listId } = await shareSetup();
    const outsider = await registerUser(request);
    const res = await request
      .get(`/api/sharing/lists/${listId}/members`)
      .set(authHeader(outsider.token));
    expect(res.status).toBe(403);
  });

  it("missing list returns 404", async () => {
    const someone = await registerUser(request);
    const res = await request
      .get(`/api/sharing/lists/00000000-0000-0000-0000-000000000000/members`)
      .set(authHeader(someone.token));
    expect(res.status).toBe(404);
  });
});
