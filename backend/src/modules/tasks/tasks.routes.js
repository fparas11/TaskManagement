import { Router } from "express";
import { z } from "zod";
import { authenticateRequest } from "../../common/middleware/authenticate.js";
import { ensureVersionMatch } from "./task.service.js";
import { parseOrThrow } from "../../common/validation/validate.js";
import { resolveListAccess } from "../lists/list-access.js";
import { ForbiddenError, NotFoundError } from "../../common/errors.js";
import { withTransaction } from "../../db/pool.js";
import { newId } from "../../common/utils/ids.js";
import { SyncEvents } from "../../contracts/events.js";

const taskCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional().nullable(),
  status: z.enum(["todo", "in_progress", "done"]).default("todo"),
  priority: z.number().int().min(1).max(5).optional().nullable(),
  position: z.number().int().nonnegative().default(0),
  dueDate: z.string().datetime({ offset: true }).optional().nullable()
});

const taskUpdateSchema = z.object({
  version: z.number().int().nonnegative(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(4000).optional().nullable(),
  status: z.enum(["todo", "in_progress", "done"]).optional(),
  priority: z.number().int().min(1).max(5).optional().nullable(),
  position: z.number().int().nonnegative().optional(),
  dueDate: z.string().datetime({ offset: true }).optional().nullable()
});

export function taskRoutes({ config, pool, syncGateway }) {
  const router = Router();

  router.use(authenticateRequest(config));

  router.get("/list/:listId", async (req, res, next) => {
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
        `SELECT * FROM tasks WHERE list_id = $1 ORDER BY position ASC, created_at ASC`,
        [listId]
      );
      res.status(200).json({ tasks: result.rows });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/list/:listId", async (req, res, next) => {
    try {
      const { listId } = req.params;
      const input = parseOrThrow(taskCreateSchema, req.body);
      const access = await resolveListAccess(pool, { listId, userId: req.auth.userId });
      if (!access.exists) {
        throw new NotFoundError("List not found");
      }
      if (!access.role) {
        throw new ForbiddenError("No list access");
      }

      const task = await withTransaction(pool, async (client) => {
        const taskId = newId();
        const result = await client.query(
          `INSERT INTO tasks
           (id, list_id, title, description, status, priority, position, due_date, version, last_updated_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9)
           RETURNING *`,
          [
            taskId,
            listId,
            input.title,
            input.description ?? null,
            input.status,
            input.priority ?? null,
            input.position,
            input.dueDate ?? null,
            req.auth.userId
          ]
        );

        await client.query(
          `INSERT INTO change_logs
           (id, list_id, actor_user_id, entity_type, entity_id, action, after_snapshot, server_version)
           VALUES ($1, $2, $3, 'task', $4, 'create', $5::jsonb, 1)`,
          [newId(), listId, req.auth.userId, taskId, JSON.stringify({ title: input.title })]
        );

        return result.rows[0];
      });

      syncGateway.publishAcceptedMutation({
        listId,
        eventType: SyncEvents.TASK_CREATED,
        payload: { task }
      });

      res.status(201).json({ task });
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/:taskId", async (req, res, next) => {
    try {
      const input = parseOrThrow(taskUpdateSchema, req.body);
      const { taskId } = req.params;

      const currentResult = await pool.query(`SELECT * FROM tasks WHERE id = $1`, [taskId]);
      if (currentResult.rowCount === 0) {
        throw new NotFoundError("Task not found");
      }

      const currentTask = currentResult.rows[0];
      const access = await resolveListAccess(pool, {
        listId: currentTask.list_id,
        userId: req.auth.userId
      });

      if (!access.role) {
        throw new ForbiddenError("No list access");
      }

      let task;
      try {
        task = await withTransaction(pool, async (client) => {
          ensureVersionMatch({
            clientVersion: input.version,
            persistedVersion: currentTask.version
          });

          const updatedResult = await client.query(
            `UPDATE tasks
             SET title = $2,
                 description = $3,
                 status = $4,
                 priority = $5,
                 position = $6,
                 due_date = $7,
                 version = version + 1,
                 updated_at = NOW(),
                 last_updated_by = $8
             WHERE id = $1
             RETURNING *`,
            [
              taskId,
              input.title ?? currentTask.title,
              input.description ?? currentTask.description,
              input.status ?? currentTask.status,
              input.priority ?? currentTask.priority,
              input.position ?? currentTask.position,
              input.dueDate ?? currentTask.due_date,
              req.auth.userId
            ]
          );

          const row = updatedResult.rows[0];
          await client.query(
            `INSERT INTO change_logs
             (id, list_id, actor_user_id, entity_type, entity_id, action, before_snapshot, after_snapshot, client_version, server_version)
             VALUES ($1, $2, $3, 'task', $4, 'update', $5::jsonb, $6::jsonb, $7, $8)`,
            [
              newId(),
              row.list_id,
              req.auth.userId,
              row.id,
              JSON.stringify({
                title: currentTask.title,
                status: currentTask.status,
                version: currentTask.version
              }),
              JSON.stringify({ title: row.title, status: row.status, version: row.version }),
              input.version,
              row.version
            ]
          );

          return row;
        });
      } catch (error) {
        if (error.code === "VERSION_CONFLICT") {
          await pool.query(
            `INSERT INTO change_logs
             (id, list_id, actor_user_id, entity_type, entity_id, action, client_version, server_version, conflict_flag)
             VALUES ($1, $2, $3, 'task', $4, 'conflict_reject', $5, $6, TRUE)`,
            [
              newId(),
              currentTask.list_id,
              req.auth.userId,
              currentTask.id,
              input.version,
              currentTask.version
            ]
          );
        }
        throw error;
      }

      syncGateway.publishAcceptedMutation({
        listId: task.list_id,
        eventType: SyncEvents.TASK_UPDATED,
        payload: { task }
      });

      return res.status(200).json({ task });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:taskId", async (req, res, next) => {
    try {
      const { taskId } = req.params;
      const currentResult = await pool.query(`SELECT * FROM tasks WHERE id = $1`, [taskId]);
      if (currentResult.rowCount === 0) {
        throw new NotFoundError("Task not found");
      }

      const currentTask = currentResult.rows[0];
      const access = await resolveListAccess(pool, {
        listId: currentTask.list_id,
        userId: req.auth.userId
      });
      if (!access.role) {
        throw new ForbiddenError("No list access");
      }

      await withTransaction(pool, async (client) => {
        await client.query(
          `INSERT INTO change_logs
           (id, list_id, actor_user_id, entity_type, entity_id, action, before_snapshot)
           VALUES ($1, $2, $3, 'task', $4, 'delete', $5::jsonb)`,
          [
            newId(),
            currentTask.list_id,
            req.auth.userId,
            currentTask.id,
            JSON.stringify({
              title: currentTask.title,
              version: currentTask.version
            })
          ]
        );
        await client.query(`DELETE FROM tasks WHERE id = $1`, [taskId]);
      });

      syncGateway.publishAcceptedMutation({
        listId: currentTask.list_id,
        eventType: SyncEvents.TASK_DELETED,
        payload: { taskId: currentTask.id }
      });

      res.status(204).send();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
