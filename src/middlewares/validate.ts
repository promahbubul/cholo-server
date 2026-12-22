import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

// Reusable middleware: checks req.body against a Zod schema.
// Bad input → 400 with a message per field. Good input → cleaned data goes on.
export function validate(schema: z.ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: z.flattenError(result.error).fieldErrors,
      });
    }

    req.body = result.data; // trimmed, defaults applied, unknown fields removed
    next();
  };
}
