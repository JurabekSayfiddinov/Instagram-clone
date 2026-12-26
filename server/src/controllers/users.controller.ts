import { reportProfile, setBlocked } from "../services/profile-social.service.js"
import { AppError } from "../utils/app-error.js"
import type { Request, Response, NextFunction } from "express"
import { searchUsers, followUser, unfollowUser, getUserProfile, getProfilePosts, updateOwnProfile, getMutualFollowers, setRestriction, listRecommendations, getConnections } from "../services/users.service.js"
import { searchUsersSchema, updateOwnProfileSchema } from "../validators/users.validator.js"
import { sendErrors } from "../validators/post.validator.js"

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

    const users = await searchUsers(result.data.q, result.data.limit, req.userId!)
    res.status(200).json({ data: users })
  } catch (error) {
    next(error)
  }
}

export async function getProfile(
  req: Request<{ username: string }>,
  res: Response,
  next: NextFunction
) {
  try {
    const user = await getUserProfile(req.params.username, req.userId!, req.query.view !== "summary")
    res.status(200).json({ data: user })
  } catch (error) {
    next(error)
  }
}

export async function listProfilePosts(
  req: Request<{ username: string }>,
  res: Response,
  next: NextFunction
) {
  try {
    const { page, limit } = res.locals.pagination
    const result = await getProfilePosts(req.params.username, req.userId!, page, limit, typeof req.query.media === "string" ? req.query.media : undefined)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function getRecommendations(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await listRecommendations(req.userId!, 8) })
  } catch (error) {
    next(error)
  }
}

export function listConnections(direction: "followers" | "following") {
  return async (req: Request<{ username: string }>, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = res.locals.pagination
      res.json(await getConnections(req.params.username, direction, req.userId!, page, limit))
    } catch (error) {
      next(error)
    }
  }
}

export async function listMutualFollowers(
  req: Request<{ username: string }>,
  res: Response,
  next: NextFunction
) {
  try {
    const { page, limit } = res.locals.pagination
    const result = await getMutualFollowers(req.params.username, req.userId!, page, limit)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function patchOwnProfile(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.is("application/json") && !req.is("multipart/form-data")) {
      res.status(415).json({ status: "error", message: "Expected JSON or multipart form data" })
      return
    }

    const result = updateOwnProfileSchema.safeParse(req.body ?? {})
    if (!result.success) {
      sendErrors(res, result.error)
      return
    }

    if (!req.file && result.data.username === undefined && result.data.fullName === undefined && result.data.bio === undefined) {
      res.status(400).json({ status: "error", message: "Provide username, fullName, bio or avatar" })
      return
    }

    const user = await updateOwnProfile(req.userId!, result.data, req.file?.buffer)
    res.status(200).json({ data: user })
  } catch (error) {
    next(error)
  }
}

export async function follow(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
) {
  try {
    const isNew = await followUser(req.userId!, req.params.id)
    res.status(isNew ? 201 : 200).json({ data: { following: true } })
  } catch (error) {
    next(error)
  }
}

export async function unfollow(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
) {
  try {
    await unfollowUser(req.userId!, req.params.id)
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export async function changeRestriction(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
) {
  try {
    const data = await setRestriction(req.userId!, req.params.id, req.method === "PUT")
    res.status(200).json({ data })
  } catch (error) {
    next(error)
  }
}

export async function changeBlock(req: Request<{ id: string }>, res: Response, next: NextFunction) {
  try {
    const blocked = req.method === "PUT"
    await setBlocked(req.userId!, req.params.id, blocked)
    res.json({ data: { blocked } })
  } catch (error) { next(error) }
}

export async function createProfileReport(req: Request<{ id: string }>, res: Response, next: NextFunction) {
  try {
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : ""
    if (!reason || reason.length > 500) throw new AppError(400, "Provide a reason of up to 500 characters")
    await reportProfile(req.userId!, req.params.id, reason)
    res.status(204).end()
  } catch (error) { next(error) }
}
