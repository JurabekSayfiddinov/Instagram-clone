import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { sendErrors } from "../validators/post.validator.js";
import * as postService from "../services/post.service.js";

export const createPost = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const post = await postService.createPost(
      req.userId!,
      req.file!.buffer,
      req.body.caption
    );

    res.status(201).json({ data: post });
  } catch (error) {
    next(error);
  }
};

export const createReel = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await postService.createPost(req.userId!, req.file!.buffer, req.body.caption, true);
    res.status(201).json({ data: post });
  } catch (error) {
    next(error);
  }
};

export const createVideoPost = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await postService.createPost(req.userId!, req.file!.buffer, req.body.caption, true, false);
    res.status(201).json({ data: post });
  } catch (error) {
    next(error);
  }
};

export const getPost = async (
  req: Request<{ postId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    const post = await postService.getPost(req.params.postId, req.userId!);

    res.status(200).json({ data: post });
  } catch (error) {
    next(error);
  }
};

export const updatePost = async (
  req: Request<{ postId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    const post = await postService.updatePost(
      req.params.postId,
      req.userId!,
      req.body.caption
    );

    res.status(200).json({ data: post });
  } catch (error) {
    next(error);
  }
};

export const deletePost = async (
  req: Request<{ postId: string }>,
  res: Response,
  next: NextFunction
) => {
  try {
    await postService.deletePost(req.params.postId, req.userId!);

    res.status(204).end();
  } catch (error) {
    next(error);
  }
};

export async function changeRepost(req: Request<{ postId: string }>, res: Response, next: NextFunction) {
  try {
    const data = await postService.setRepost(req.params.postId, req.userId!, req.method === "PUT");
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

const tagListSchema = z.object({ usernames: z.array(z.string().trim().min(1).max(50)).max(10) });

export async function updateTags(req: Request<{ postId: string }>, res: Response, next: NextFunction) {
  try {
    const result = tagListSchema.safeParse(req.body);
    if (!result.success) {
      sendErrors(res, result.error);
      return;
    }
    res.json({ data: await postService.replaceTags(req.params.postId, req.userId!, [...new Set(result.data.usernames)]) });
  } catch (error) {
    next(error);
  }
}
