import { Router } from "express";
import { z } from "zod";
import { parseOrThrow } from "../../common/validation/validate.js";
import { hashPassword, verifyPassword } from "../../common/security/password.js";
import { newId } from "../../common/utils/ids.js";
import { signAccessToken } from "../../common/security/jwt.js";
import { authenticateRequest } from "../../common/middleware/authenticate.js";
import { UnauthorizedError, ValidationError } from "../../common/errors.js";

const registerSchema = z.object({
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(2).max(64)
});

const loginSchema = z.object({
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(1).max(128)
});

export function authRoutes({ config, pool }) {
  const router = Router();

  router.post("/register", async (req, res, next) => {
    try {
      const input = parseOrThrow(registerSchema, req.body);
      const passwordHash = await hashPassword(input.password);
      const userId = newId();

      const result = await pool.query(
        `INSERT INTO users (id, email, password_hash, display_name)
         VALUES ($1, $2, $3, $4)
         RETURNING id, email, display_name, created_at, updated_at`,
        [userId, input.email, passwordHash, input.displayName]
      );

      const user = result.rows[0];
      const token = signAccessToken({ userId: user.id, email: user.email }, config);
      res.status(201).json({ token, user });
    } catch (error) {
      if (error?.code === "23505") {
        return next(new ValidationError("Email already in use"));
      }
      return next(error);
    }
  });

  router.post("/login", async (req, res, next) => {
    try {
      const input = parseOrThrow(loginSchema, req.body);
      const result = await pool.query(
        `SELECT id, email, display_name, password_hash, created_at, updated_at
         FROM users
         WHERE email = $1`,
        [input.email]
      );

      if (result.rowCount === 0) {
        throw new UnauthorizedError("Invalid credentials");
      }

      const user = result.rows[0];
      const matches = await verifyPassword(input.password, user.password_hash);
      if (!matches) {
        throw new UnauthorizedError("Invalid credentials");
      }

      const token = signAccessToken({ userId: user.id, email: user.email }, config);
      res.status(200).json({
        token,
        user: {
          id: user.id,
          email: user.email,
          display_name: user.display_name,
          created_at: user.created_at,
          updated_at: user.updated_at
        }
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/me", authenticateRequest(config), async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT id, email, display_name, created_at, updated_at
         FROM users
         WHERE id = $1`,
        [req.auth.userId]
      );

      if (result.rowCount === 0) {
        throw new UnauthorizedError("User not found for token");
      }

      res.status(200).json({ user: result.rows[0] });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
