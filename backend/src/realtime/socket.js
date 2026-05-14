import { Server } from "socket.io";
import { verifyAccessToken } from "../common/security/jwt.js";
import { resolveListAccess } from "../modules/lists/list-access.js";

export function createSocketServer(httpServer, { config, pool }) {
  const io = new Server(httpServer, {
    cors: {
      origin: config.corsOrigin
    }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error("Authentication token required"));
    }

    try {
      const claims = verifyAccessToken(token, config);
      socket.data.auth = {
        userId: claims.sub,
        email: claims.email
      };
      return next();
    } catch (error) {
      return next(error);
    }
  });

  io.on("connection", (socket) => {
    socket.on("subscribe:list", async (message, callback) => {
      try {
        const listId = String(message?.listId || "");
        if (!listId) {
          throw new Error("listId is required");
        }

        const access = await resolveListAccess(pool, {
          listId,
          userId: socket.data.auth.userId
        });

        if (!access.exists || !access.role) {
          throw new Error("Access denied");
        }

        await socket.join(`list:${listId}`);
        callback?.({ ok: true, listId, role: access.role });
      } catch (error) {
        callback?.({ ok: false, message: error.message });
      }
    });

    socket.on("unsubscribe:list", async (message, callback) => {
      const listId = String(message?.listId || "");
      if (!listId) {
        callback?.({ ok: false, message: "listId is required" });
        return;
      }

      await socket.leave(`list:${listId}`);
      callback?.({ ok: true, listId });
    });
  });

  return io;
}
