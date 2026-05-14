import { createServer } from "http";
import { createApp } from "./app/createApp.js";
import { loadConfig } from "./config/env.js";
import { createDbPool } from "./db/pool.js";
import { ensureSchema } from "./db/schema.js";
import { createSocketServer } from "./realtime/socket.js";
import { SyncGateway } from "./modules/sync/sync.gateway.js";

async function main() {
  const config = loadConfig();
  const pool = createDbPool(config);
  await ensureSchema(pool);

  const httpServer = createServer();
  const io = createSocketServer(httpServer, { config, pool });
  const syncGateway = new SyncGateway(io);
  const app = createApp({ config, pool, syncGateway });

  httpServer.on("request", app);

  httpServer.listen(config.port, () => {
    console.log(`[backend] listening on port ${config.port}`);
  });

  const shutdown = async () => {
    await new Promise((resolve) => io.close(resolve));
    await pool.end();
    httpServer.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("[backend] startup failed", error);
  process.exit(1);
});
