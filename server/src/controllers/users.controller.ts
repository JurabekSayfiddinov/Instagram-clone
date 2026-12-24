import type { Request, Response, NextFunction } from "express"
import { searchUsers } from "../services/users.service.js"
import { searchUsersSchema } from "../validators/users.validator.js"

export async function getUsersSearch(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = searchUsersSchema.safeParse(req.query)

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

    const users = await searchUsers(result.data.q, result.data.limit)
    res.status(200).json({ data: users })
  } catch (error) {
    next(error)
  }
}
