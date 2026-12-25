import type { Request, Response, NextFunction } from "express";
import * as commentService from "../services/comment.service.js";

export const getComments = async (
  req: Request<{ postId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    const { page, limit } = res.locals.pagination;
    const result = await commentService.getComments(
      req.params.postId,
      req.userId!,
      page,
      limit
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const createComment = async (
  req: Request<{ postId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    const comment = await commentService.createComment(
      req.params.postId,
      req.userId!,
      req.body.content
    );

    res.status(201).json({ data: comment });
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (
  req: Request<{ commentId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    await commentService.deleteComment(req.params.commentId, req.userId!);

    res.status(204).end();
  } catch (error) {
    next(error);
  }
};

export const approveComment = async (
  req: Request<{ commentId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    await commentService.approveComment(req.params.commentId, req.userId!);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
