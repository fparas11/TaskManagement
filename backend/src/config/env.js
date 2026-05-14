import dotenv from "dotenv";

dotenv.config();

const DEFAULT_PORT = 4000;

export function loadConfig() {
  const port = Number(process.env.PORT || DEFAULT_PORT);

  return {
    port,
    jwtSecret: process.env.JWT_SECRET || "replace-me",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "15m",
    databaseUrl:
      process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/task_system",
    corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173"
  };
}
