import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

const captionSchema = z
  .string()
  .trim()
  .max(1000, "Caption must not exceed 1000 characters");

const createPostSchema = z.object({
  caption: captionSchema.optional(),
});

const updatePostSchema = z.object({
  caption: captionSchema,
});

const postIdSchema = z.object({
  postId: z.uuid("Invalid post ID"),
});

export const sendErrors = (res: Response, error: z.ZodError) => {
  res.status(400).json({
    status: "error",
    message: "Validation failed",
    errors: error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  });
};

const validateBody = (
  schema: typeof createPostSchema | typeof updatePostSchema
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      sendErrors(res, result.error);
      return;
    }

    req.body = result.data;
    next();
  };
};

export const validateCreatePost = validateBody(createPostSchema);
export const validateUpdatePost = validateBody(updatePostSchema);

export const validatePostId = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = postIdSchema.safeParse(req.params);

  if (!result.success) {
    sendErrors(res, result.error);
    return;
  }

  next();
};