import type { Request, Response, NextFunction } from "express";
import { storyService } from "../services/story.service.js";
import { uploadMedia, removeMedia } from "../services/media.service.js";
import { AppError } from "../utils/app-error.js";

export const storyController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const media = await uploadMedia(req.file!.buffer, "instagram-clone/stories");
      try {
        const story = await storyService.create(req.userId!, media.imageUrl, media.imagePublicId);
        res.status(201).json({ status: "success", data: { story } });
      } catch (error) {
        await removeMedia(media.imagePublicId);
        throw error;
      }
    } catch (err) {
      next(err);
    }
  },

  async getFeed(req: Request, res: Response, next: NextFunction) {
    try {
      const stories = await storyService.getFeedStories(req.userId!);
      res.json({ status: "success", data: { stories } });
    } catch (err) {
      next(err);
    }
  },

  async archive(req: Request, res: Response, next: NextFunction) {
    try {
      const stories = await storyService.getArchive(req.userId!);
      res.json({ status: "success", data: { stories } });
    } catch (err) {
      next(err);
    }
  },

  async view(req: Request<{ storyId: string }>, res: Response, next: NextFunction) {
    try {
      const story = await storyService.viewStory(req.userId!, req.params.storyId);
      if (!story) throw new AppError(404, "Story not found or expired");
      res.json({ status: "success" });
    } catch (err) {
      next(err);
    }
  },

  async delete(req: Request<{ storyId: string }>, res: Response, next: NextFunction) {
    try {
      const story = await storyService.deleteStory(req.userId!, req.params.storyId);
      if (!story) throw new AppError(404, "Story not found");
      await removeMedia(story.imagePublicId);
      res.json({ status: "success" });
    } catch (err) {
      next(err);
    }
  },
};
