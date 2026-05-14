import { UnauthorizedError } from "../errors.js";
import { verifyAccessToken } from "../security/jwt.js";

export function authenticateRequest(config) {
  return function authenticate(req, _res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(new UnauthorizedError());
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      return next(new UnauthorizedError("Missing bearer token"));
    }

    try {
      const claims = verifyAccessToken(token, config);
      req.auth = {
        userId: claims.sub,
        email: claims.email
      };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
