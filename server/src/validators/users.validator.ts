import { z } from "zod"

export const searchUsersSchema = z.object({
  q: z.string().trim().min(1).max(100),
  limit: z.string().regex(/^[0-9]+$/).transform(Number).pipe(
    z.number().int().min(1).max(50)
  ).optional().default(20),
})
