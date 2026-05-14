import { ForbiddenError } from "../errors.js";

// Backend-only list access decision point; never trust role hints from client.
export function authorizeListAccess(requiredRoles = ["owner", "collaborator"]) {
  return function checkListAccess(req, _res, next) {
    const listRole = req.listAccessRole;
    if (!listRole || !requiredRoles.includes(listRole)) {
      return next(new ForbiddenError("Insufficient list permissions"));
    }
    return next();
  };
}
