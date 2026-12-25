import type { Request, Response, NextFunction } from "express";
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
