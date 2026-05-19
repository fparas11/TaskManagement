import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import supertest from "supertest";
import { setupTestContext, truncateAll, uniqueEmail, authHeader } from "./helpers.js";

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

describe("POST /api/auth/register", () => {
  it("registers a new user (happy path)", async () => {
    const email = uniqueEmail("register");
    const res = await request
      .post("/api/auth/register")
      .send({ email, password: "StrongPass123!", displayName: "New User" });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.user).toMatchObject({
      email,
      display_name: "New User"
    });
    expect(res.body.user.id).toBeTypeOf("string");
  });

  it("rejects duplicate email with 400 / VALIDATION_ERROR", async () => {
    const email = uniqueEmail("dup");
    const first = await request
      .post("/api/auth/register")
      .send({ email, password: "StrongPass123!", displayName: "First" });
    expect(first.status).toBe(201);

    const second = await request
      .post("/api/auth/register")
      .send({ email, password: "AnotherPass123!", displayName: "Second" });
    expect(second.status).toBe(400);
    expect(second.body.error?.code).toBe("VALIDATION_ERROR");
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with correct credentials", async () => {
    const email = uniqueEmail("login");
    const password = "StrongPass123!";
    await request
      .post("/api/auth/register")
      .send({ email, password, displayName: "Login User" });

    const res = await request.post("/api/auth/login").send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.user.email).toBe(email);
  });

  it("rejects wrong password with 401", async () => {
    const email = uniqueEmail("wrongpw");
    await request
      .post("/api/auth/register")
      .send({ email, password: "StrongPass123!", displayName: "User" });

    const res = await request
      .post("/api/auth/login")
      .send({ email, password: "WrongPass!!!" });
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("AUTH_UNAUTHORIZED");
  });
});

describe("GET /api/auth/me", () => {
  it("returns authenticated user with a valid token", async () => {
    const email = uniqueEmail("me");
    const register = await request
      .post("/api/auth/register")
      .send({ email, password: "StrongPass123!", displayName: "Me User" });
    const token = register.body.token;

    const res = await request.get("/api/auth/me").set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(email);
  });

  it("rejects with 401 when no token is provided", async () => {
    const res = await request.get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("AUTH_UNAUTHORIZED");
  });
});
