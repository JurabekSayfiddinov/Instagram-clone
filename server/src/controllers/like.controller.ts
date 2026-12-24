import type { Request, Response, NextFunction } from "express";
import * as likeService from "../services/like.service.js";

export const likePost = async (
  req: Request<{ postId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    const { isNew, likesCount } = await likeService.likePost(
      req.params.postId,
      req.userId!
    );

    res
      .status(isNew ? 201 : 200)
      .json({ data: { likesCount, likedByMe: true } });
  } catch (error) {
    next(error);
  }
};

export const unlikePost = async (
  req: Request<{ postId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    await likeService.unlikePost(req.params.postId, req.userId!);

    res.status(204).end();
  } catch (error) {
    next(error);
  }
};