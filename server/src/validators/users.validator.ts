import type { Request, Response, NextFunction } from "express"
import { z } from "zod"

export const searchUsersSchema = z.object({
  q: z.string().trim().min(1).max(100),
  limit: z.string().regex(/^[0-9]+$/).transform(Number).pipe(
    z.number().int().min(1).max(50)
  ).optional().default(20),
})

export const updateOwnProfileSchema = z.strictObject({
  fullName: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(160).optional(),
}).refine(({ fullName, bio }) => fullName !== undefined || bio !== undefined, {
  message: "Provide fullName or bio",
})

const userIdSchema = z.object({
  id: z.uuid("Invalid user ID"),
})

export function validateUserId(req: Request, res: Response, next: NextFunction) {
  const result = userIdSchema.safeParse(req.params)

  if (!result.success) {
    res.status(400).json({
      status: "error",
      message: "Validation failed",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    })
    return
  }

  next()
}
