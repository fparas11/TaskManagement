import { Router } from "express";
import { z } from "zod";
import { authenticateRequest } from "../../common/middleware/authenticate.js";
import { parseOrThrow } from "../../common/validation/validate.js";
import { newId } from "../../common/utils/ids.js";
import { withTransaction } from "../../db/pool.js";
import { ForbiddenError, NotFoundError } from "../../common/errors.js";
import { resolveListAccess } from "./list-access.js";
import { SyncEvents } from "../../contracts/events.js";
import { ensureVersionMatch } from "../tasks/task.service.js";

const listCreateSchema = z.object({
  name: z.string().trim().min(1).max(128),
  visibilityType: z.enum(["private", "shared"]).default("private")
});

const listUpdateSchema = z.object({
  name: z.string().trim().min(1).max(128).optional(),
  visibilityType: z.enum(["private", "shared"]).optional(),
  version: z.number().int().nonnegative()
});

export function listRoutes({ config, pool, syncGateway }) {
  const router = Router();

  router.use(authenticateRequest(config));

  router.get("/", async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT l.id, l.owner_id, l.name, l.visibility_type, l.version, l.created_at, l.updated_at,
                CASE WHEN l.owner_id = $1 THEN 'owner' ELSE lm.role END AS access_role
         FROM lists l
         LEFT JOIN list_members lm
           ON lm.list_id = l.id AND lm.user_id = $1
         WHERE l.owner_id = $1 OR lm.user_id = $1
         ORDER BY l.updated_at DESC`,
        [req.auth.userId]
      );

      res.status(200).json({ lists: result.rows });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", async (req, res, next) => {
    try {
      const input = parseOrThrow(listCreateSchema, req.body);
      const result = await withTransaction(pool, async (client) => {
        const listId = newId();
        const listResult = await client.query(
          `INSERT INTO lists (id, owner_id, name, visibility_type, version)
           VALUES ($1, $2, $3, $4, 1)
           RETURNING *`,
          [listId, req.auth.userId, input.name, input.visibilityType]
        );

        await client.query(
          `INSERT INTO list_members (list_id, user_id, role, granted_by)
           VALUES ($1, $2, 'owner', $2)
           ON CONFLICT (list_id, user_id) DO NOTHING`,
          [listId, req.auth.userId]
        );

        await client.query(
          `INSERT INTO change_logs
           (id, list_id, actor_user_id, entity_type, entity_id, action, after_snapshot, server_version)
           VALUES ($1, $2, $3, 'list', $2, 'create', $4::jsonb, 1)`,
          [
            newId(),
            listId,
            req.auth.userId,
            JSON.stringify({ name: input.name, visibilityType: input.visibilityType })
          ]
        );

        return listResult.rows[0];
      });

      res.status(201).json({ list: result });
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/:listId", async (req, res, next) => {
    try {
      const input = parseOrThrow(listUpdateSchema, req.body);
      const { listId } = req.params;

      const access = await resolveListAccess(pool, { listId, userId: req.auth.userId });
      if (!access.exists) {
        throw new NotFoundError("List not found");
      }
      if (access.role !== "owner") {
        throw new ForbiddenError("Only owner can update list metadata");
      }

      const result = await withTransaction(pool, async (client) => {
        const current = await client.query(`SELECT * FROM lists WHERE id = $1`, [listId]);
        const currentList = current.rows[0];
        ensureVersionMatch({
          clientVersion: input.version,
          persistedVersion: currentList.version
        });

        const nextName = input.name ?? currentList.name;
        const nextVisibilityType = input.visibilityType ?? currentList.visibility_type;

        const updated = await client.query(
          `UPDATE lists
           SET name = $2, visibility_type = $3, version = version + 1, updated_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [listId, nextName, nextVisibilityType]
        );

        const row = updated.rows[0];
        await client.query(
          `INSERT INTO change_logs
           (id, list_id, actor_user_id, entity_type, entity_id, action, before_snapshot, after_snapshot, client_version, server_version)
           VALUES ($1, $2, $3, 'list', $2, 'update', $4::jsonb, $5::jsonb, $6, $7)`,
          [
            newId(),
            listId,
            req.auth.userId,
            JSON.stringify({
              name: currentList.name,
              visibilityType: currentList.visibility_type,
              version: currentList.version
            }),
            JSON.stringify({
              name: row.name,
              visibilityType: row.visibility_type,
              version: row.version
            }),
            input.version,
            row.version
          ]
        );

        return row;
      });

      syncGateway.publishAcceptedMutation({
        listId,
        eventType: SyncEvents.LIST_UPDATED,
        payload: { list: result }
      });

      res.status(200).json({ list: result });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:listId", async (req, res, next) => {
    try {
      const { listId } = req.params;
      const access = await resolveListAccess(pool, { listId, userId: req.auth.userId });

      if (!access.exists) {
        throw new NotFoundError("List not found");
      }
      if (access.role !== "owner") {
        throw new ForbiddenError("Only owner can delete list");
      }

      await withTransaction(pool, async (client) => {
        const currentList = await client.query(
          `SELECT id, owner_id, name, visibility_type, version FROM lists WHERE id = $1`,
          [listId]
        );
        const listSnapshot = currentList.rows[0];

        await client.query(
          `INSERT INTO change_logs
           (id, list_id, actor_user_id, entity_type, entity_id, action, before_snapshot, server_version)
           VALUES ($1, $2, $3, 'list', $4, 'delete', $5::jsonb, $6)`,
          [
            newId(),
            listId,
            req.auth.userId,
            listId,
            JSON.stringify({
              id: listSnapshot.id,
              ownerId: listSnapshot.owner_id,
              name: listSnapshot.name,
              visibilityType: listSnapshot.visibility_type,
              version: listSnapshot.version
            }),
            listSnapshot.version
          ]
        );
        await client.query(`DELETE FROM lists WHERE id = $1`, [listId]);
      });

      syncGateway.publishAcceptedMutation({
        listId,
        eventType: SyncEvents.LIST_UPDATED,
        payload: { listId, deleted: true }
      });

      res.status(204).send();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
