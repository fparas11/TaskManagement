import { createApp } from "../src/app/createApp.js";
import { createDbPool } from "../src/db/pool.js";
import { ensureSchema } from "../src/db/schema.js";
import { createServer } from "http";
import { createSocketServer } from "../src/realtime/socket.js";
import { SyncGateway } from "../src/modules/sync/sync.gateway.js";

export function buildTestConfig(overrides = {}) {
  return {
    port: 0,
    jwtSecret: process.env.JWT_SECRET || "test-secret-key-for-vitest-only",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "15m",
    databaseUrl:
      process.env.TEST_DATABASE_URL ||
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@localhost:5432/task_system",
    corsOrigin: process.env.CORS_ORIGIN || "*",
    ...overrides
  };
}

export async function setupTestContext() {
  const config = buildTestConfig();
  const pool = createDbPool(config);
  await ensureSchema(pool);

  const syncGateway = {
    publishAcceptedMutation: () => ({ delivered: true })
  };

  const app = createApp({ config, pool, syncGateway });

  return { app, config, pool };
}

export async function truncateAll(pool) {
  await pool.query(
    `TRUNCATE TABLE change_logs, list_members, tasks, lists, users RESTART IDENTITY CASCADE`
  );
}

export async function setupTestSocketContext() {
  const config = buildTestConfig();
  const pool = createDbPool(config);
  await ensureSchema(pool);

  const httpServer = createServer();
  const io = createSocketServer(httpServer, { config, pool });
  const syncGateway = new SyncGateway(io);
  const app = createApp({ config, pool, syncGateway });
  httpServer.on("request", app);

  await new Promise((resolve) => httpServer.listen(0, resolve));
  const address = httpServer.address();
  const port = typeof address === "object" && address ? address.port : 0;

  return {
    app,
    config,
    pool,
    httpServer,
    io,
    syncGateway,
    port,
    baseUrl: `http://127.0.0.1:${port}`
  };
}

export async function teardownTestSocketContext(ctx) {
  if (!ctx) return;
  if (ctx.io) {
    await new Promise((resolve) => ctx.io.close(resolve));
  }
  if (ctx.httpServer && ctx.httpServer.listening) {
    await new Promise((resolve) => ctx.httpServer.close(resolve));
  }
  if (ctx.pool) {
    await ctx.pool.end();
  }
}

let counter = 0;
export function uniqueEmail(prefix = "user") {
  counter += 1;
  return `${prefix}_${Date.now()}_${process.pid}_${counter}@example.test`;
}

export async function registerUser(request, overrides = {}) {
  const email = overrides.email || uniqueEmail();
  const payload = {
    email,
    password: overrides.password || "StrongPass123!",
    displayName: overrides.displayName || "Test User"
  };
  const res = await request.post("/api/auth/register").send(payload);
  if (res.status !== 201) {
    throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { ...res.body, password: payload.password };
}

export function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}
