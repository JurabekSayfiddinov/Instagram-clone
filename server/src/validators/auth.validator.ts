import type { Request, Response, NextFunction } from "express";
import { Buffer } from "node:buffer";
import { z } from "zod";

// Register validation
export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must contain at least 3 characters")
    .max(20, "Username is too long")
    .regex(
      /^[A-Za-z0-9_]+$/,
      "Username can contain only letters, numbers and underscores"
    )
    .transform((value) => value.toLowerCase()),

  email: z
    .string()
    .trim()
    .email("Invalid email")
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Password is too long"
    ),

  fullName: z
    .string()
    .trim()
    .max(50, "Full name is too long")
    .optional(),
});

// Login validation
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Invalid email")
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(1, "Password is required")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Password is too long"
    ),
});

// Validation middleware
const validateBody = (
  schema: typeof registerSchema | typeof loginSchema
) => {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        status: "error",
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });

      return;
    }

    req.body = result.data;

    next();
  };
};

export const validateRegister = validateBody(registerSchema);
export const validateLogin = validateBody(loginSchema);