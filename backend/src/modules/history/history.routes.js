import { Router } from "express";
import { z } from "zod";
import { authenticateRequest } from "../../common/middleware/authenticate.js";
import { resolveListAccess } from "../lists/list-access.js";
import { ForbiddenError, NotFoundError } from "../../common/errors.js";
import { parseOrThrow } from "../../common/validation/validate.js";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0)
});

export function historyRoutes({ config, pool }) {
  const router = Router();

  router.use(authenticateRequest(config));

  router.get("/lists/:listId", async (req, res, next) => {
    try {
      const { listId } = req.params;
      const parsed = parseOrThrow(querySchema, req.query);
      const access = await resolveListAccess(pool, { listId, userId: req.auth.userId });

      if (!access.exists) {
        throw new NotFoundError("List not found");
      }
      if (!access.role) {
        throw new ForbiddenError("No list access");
      }

      const result = await pool.query(
        `SELECT id, list_id, actor_user_id, entity_type, entity_id, action,
                before_snapshot, after_snapshot, client_version, server_version,
                conflict_flag, created_at
         FROM change_logs
         WHERE list_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [listId, parsed.limit, parsed.offset]
      );

      res.status(200).json({
        entries: result.rows,
        pagination: {
          limit: parsed.limit,
          offset: parsed.offset
        }
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
