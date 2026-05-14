import { SyncEvents } from "../../contracts/events.js";

export class SyncGateway {
  constructor(io) {
    this.io = io;
  }

  publishAcceptedMutation({ listId, eventType, payload }) {
    if (!Object.values(SyncEvents).includes(eventType)) {
      throw new Error(`Unsupported sync event: ${eventType}`);
    }

    this.io.to(`list:${listId}`).emit("list.event", {
      type: eventType,
      payload
    });

    return {
      delivered: true,
      listId,
      eventType,
      payload
    };
  }
}
