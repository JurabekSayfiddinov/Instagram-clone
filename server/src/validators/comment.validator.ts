import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { sendErrors } from "./post.validator.js";

const commentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Comment is required")
    .max(500, "Comment must not exceed 500 characters"),
});

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const commentIdSchema = z.object({
  commentId: z.uuid("Invalid comment ID"),
});

export const validateComment = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = commentSchema.safeParse(req.body);

  if (!result.success) {
    sendErrors(res, result.error);
    return;
  }

  req.body = result.data;
  next();
};

export const validatePagination = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = paginationSchema.safeParse(req.query);

  if (!result.success) {
    sendErrors(res, result.error);
    return;
  }

  res.locals.pagination = result.data;
  next();
};

export const validateCommentId = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = commentIdSchema.safeParse(req.params);

  if (!result.success) {
    sendErrors(res, result.error);
    return;
  }

  next();
};