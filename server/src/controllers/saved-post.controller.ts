import type { NextFunction, Request, Response } from "express"
import * as savedPosts from "../services/saved-post.service.js"

export async function getSavedPosts(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit } = res.locals.pagination
    const result = await savedPosts.listSavedPosts(req.userId!, page, limit)
    res.set("Cache-Control", "private, no-store").json(result)
  } catch (error) {
    next(error)
  }
}

export async function savePost(req: Request<{ postId: string }>, res: Response, next: NextFunction) {
  try {
    await savedPosts.savePost(req.userId!, req.params.postId)
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

export async function unsavePost(req: Request<{ postId: string }>, res: Response, next: NextFunction) {
  try {
    await savedPosts.unsavePost(req.userId!, req.params.postId)
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}
