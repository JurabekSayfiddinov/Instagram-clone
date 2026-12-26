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

export async function getDiscover(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit } = res.locals.pagination
    res.json(await listFeed(req.userId!, page, limit, req.query.tab === "popular" ? "popular-videos" : "discover"))
  } catch (error) {
    next(error)
  }
}

export async function getReels(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit } = res.locals.pagination
    const scope = req.query.tab === "friends" ? "friends-reels" : "reels"
    res.json(await listFeed(req.userId!, page, limit, scope))
  } catch (error) {
    next(error)
  }
}
