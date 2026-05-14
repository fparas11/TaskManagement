import express from "express";
import cors from "cors";
import { authRoutes } from "../modules/auth/auth.routes.js";
import { listRoutes } from "../modules/lists/lists.routes.js";
import { taskRoutes } from "../modules/tasks/tasks.routes.js";
import { sharingRoutes } from "../modules/sharing/sharing.routes.js";
import { historyRoutes } from "../modules/history/history.routes.js";
import { errorHandler } from "../common/middleware/errorHandler.js";

export function createApp({ config, pool, syncGateway }) {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      service: "backend",
      backendSourceOfTruth: true
    });
  });

  app.use("/api/auth", authRoutes({ config, pool }));
  app.use("/api/lists", listRoutes({ config, pool, syncGateway }));
  app.use("/api/tasks", taskRoutes({ config, pool, syncGateway }));
  app.use("/api/sharing", sharingRoutes({ config, pool, syncGateway }));
  app.use("/api/history", historyRoutes({ config, pool }));

  app.use(errorHandler);
  return app;
}
