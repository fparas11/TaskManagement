import { ZodError } from "zod";
import { ValidationError } from "../errors.js";

export function parseOrThrow(schema, payload) {
  try {
    return schema.parse(payload);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationError("Invalid request payload", error.issues);
    }
    throw error;
  }
}
