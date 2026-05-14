import { Router } from "express";
import { z } from "zod";
import { authenticateRequest } from "../../common/middleware/authenticate.js";
import { parseOrThrow } from "../../common/validation/validate.js";
import { resolveListAccess } from "../lists/list-access.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../../common/errors.js";
import { withTransaction } from "../../db/pool.js";
import { newId } from "../../common/utils/ids.js";
import { SyncEvents } from "../../contracts/events.js";

const addMemberSchema = z.object({
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
  role: z.enum(["collaborator"]).default("collaborator")
});

const updateMemberSchema = z.object({
  role: z.enum(["collaborator"])
});

export function sharingRoutes({ config, pool, syncGateway }) {
  const router = Router();

  router.use(authenticateRequest(config));

  router.get("/lists/:listId/members", async (req, res, next) => {
    try {
      const { listId } = req.params;
      const access = await resolveListAccess(pool, { listId, userId: req.auth.userId });
      if (!access.exists) {
        throw new NotFoundError("List not found");
      }
      if (!access.role) {
        throw new ForbiddenError("No list access");
      }

      const result = await pool.query(
        `SELECT lm.user_id, u.email, u.display_name, lm.role, lm.granted_by, lm.created_at
         FROM list_members lm
         JOIN users u ON u.id = lm.user_id
         WHERE lm.list_id = $1
         ORDER BY lm.created_at ASC`,
        [listId]
      );

      res.status(200).json({
        members: result.rows.map((row) => ({
          userId: row.user_id,
          email: row.email,
          displayName: row.display_name,
          role: row.role,
          grantedBy: row.granted_by,
          createdAt: row.created_at
        }))
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/lists/:listId/members", async (req, res, next) => {
    try {
      const { listId } = req.params;
      const input = parseOrThrow(addMemberSchema, req.body);
      const access = await resolveListAccess(pool, { listId, userId: req.auth.userId });
      if (!access.exists) {
        throw new NotFoundError("List not found");
      }
      if (access.role !== "owner") {
        throw new ForbiddenError("Only owner can share list");
      }

      const userResult = await pool.query(
        `SELECT id, email, display_name FROM users WHERE email = $1`,
        [input.email]
      );
      if (userResult.rowCount === 0) {
        throw new NotFoundError("User to share with not found");
      }

      const targetUser = userResult.rows[0];
      if (targetUser.id === req.auth.userId) {
        throw new ValidationError("Owner is already a member");
      }

      await withTransaction(pool, async (client) => {
        await client.query(
          `INSERT INTO list_members (list_id, user_id, role, granted_by)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (list_id, user_id)
           DO UPDATE SET role = EXCLUDED.role, granted_by = EXCLUDED.granted_by`,
          [listId, targetUser.id, input.role, req.auth.userId]
        );

        await client.query(
          `UPDATE lists
           SET visibility_type = 'shared', version = version + 1, updated_at = NOW()
           WHERE id = $1`,
          [listId]
        );

        await client.query(
          `INSERT INTO change_logs
           (id, list_id, actor_user_id, entity_type, entity_id, action, after_snapshot)
           VALUES ($1, $2, $3, 'membership', $4, 'share', $5::jsonb)`,
          [
            newId(),
            listId,
            req.auth.userId,
            targetUser.id,
            JSON.stringify({ userId: targetUser.id, role: input.role })
          ]
        );
      });

      syncGateway.publishAcceptedMutation({
        listId,
        eventType: SyncEvents.MEMBER_UPDATED,
        payload: {
          action: "share",
          member: { userId: targetUser.id, role: input.role }
        }
      });

      res.status(201).json({
        member: {
          userId: targetUser.id,
          email: targetUser.email,
          role: input.role
        }
      });
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/lists/:listId/members/:userId", async (req, res, next) => {
    try {
      const { listId, userId } = req.params;
      const input = parseOrThrow(updateMemberSchema, req.body);
      const access = await resolveListAccess(pool, { listId, userId: req.auth.userId });

      if (!access.exists) {
        throw new NotFoundError("List not found");
      }
      if (access.role !== "owner") {
        throw new ForbiddenError("Only owner can update member role");
      }
      if (userId === req.auth.userId) {
        throw new ValidationError("Owner role cannot be changed here");
      }

      const result = await pool.query(
        `UPDATE list_members
         SET role = $3, granted_by = $4
         WHERE list_id = $1 AND user_id = $2
         RETURNING list_id, user_id, role`,
        [listId, userId, input.role, req.auth.userId]
      );
      if (result.rowCount === 0) {
        throw new NotFoundError("Member not found in this list");
      }

      await pool.query(
        `INSERT INTO change_logs
         (id, list_id, actor_user_id, entity_type, entity_id, action, after_snapshot)
         VALUES ($1, $2, $3, 'membership', $4, 'member_role_update', $5::jsonb)`,
        [newId(), listId, req.auth.userId, userId, JSON.stringify({ role: input.role })]
      );

      syncGateway.publishAcceptedMutation({
        listId,
        eventType: SyncEvents.MEMBER_UPDATED,
        payload: {
          action: "member_role_update",
          member: { userId, role: input.role }
        }
      });

      res.status(200).json({ member: result.rows[0] });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/lists/:listId/members/:userId", async (req, res, next) => {
    try {
      const { listId, userId } = req.params;
      const access = await resolveListAccess(pool, { listId, userId: req.auth.userId });
      if (!access.exists) {
        throw new NotFoundError("List not found");
      }
      if (access.role !== "owner") {
        throw new ForbiddenError("Only owner can remove list members");
      }
      if (userId === req.auth.userId) {
        throw new ValidationError("Owner cannot remove self from own list");
      }

      await withTransaction(pool, async (client) => {
        const deleted = await client.query(
          `DELETE FROM list_members
           WHERE list_id = $1 AND user_id = $2
           RETURNING list_id, user_id`,
          [listId, userId]
        );
        if (deleted.rowCount === 0) {
          throw new NotFoundError("Member not found in this list");
        }

        const collaborators = await client.query(
          `SELECT COUNT(*)::int AS count
           FROM list_members
           WHERE list_id = $1 AND role = 'collaborator'`,
          [listId]
        );
        if (collaborators.rows[0].count === 0) {
          await client.query(
            `UPDATE lists
             SET visibility_type = 'private', version = version + 1, updated_at = NOW()
             WHERE id = $1`,
            [listId]
          );
        }

        await client.query(
          `INSERT INTO change_logs
           (id, list_id, actor_user_id, entity_type, entity_id, action, after_snapshot)
           VALUES ($1, $2, $3, 'membership', $4, 'unshare', $5::jsonb)`,
          [newId(), listId, req.auth.userId, userId, JSON.stringify({ removed: true })]
        );
      });

      syncGateway.publishAcceptedMutation({
        listId,
        eventType: SyncEvents.MEMBER_UPDATED,
        payload: {
          action: "unshare",
          member: { userId }
        }
      });

      res.status(204).send();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
