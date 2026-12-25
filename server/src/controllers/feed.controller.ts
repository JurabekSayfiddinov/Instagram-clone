import type { NextFunction, Request, Response } from "express"
import { listFeed } from "../services/feed.service.js"

export async function getFeed(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit } = res.locals.pagination
    const feed = await listFeed(req.userId!, page, limit)
    res.status(200).json(feed)
  } catch (error) {
    next(error)
  }
}
