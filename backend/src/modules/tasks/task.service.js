import { ConflictError } from "../../common/errors.js";

export function ensureVersionMatch({ clientVersion, persistedVersion }) {
  if (clientVersion !== persistedVersion) {
    throw new ConflictError("Task version mismatch", {
      clientVersion,
      persistedVersion,
      policy: "reject-stale-write"
    });
  }
}
