import jwt from "jsonwebtoken";
import { UnauthorizedError } from "../errors.js";

export function signAccessToken({ userId, email }, config) {
  return jwt.sign({ sub: userId, email }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn
  });
}

export function verifyAccessToken(token, config) {
  try {
    return jwt.verify(token, config.jwtSecret);
  } catch (_error) {
    throw new UnauthorizedError("Invalid or expired token");
  }
}
