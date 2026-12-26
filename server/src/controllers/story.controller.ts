import type { Request, Response, NextFunction } from "express";
import { storyService } from "../services/story.service.js";
import { AppError } from "../utils/app-error.js";

export const storyController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { imageUrl, imagePublicId } = req.body;

      if (!imageUrl || !imagePublicId) {
        throw new AppError("imageUrl and imagePublicId are required", 400);
      }

      const story = await storyService.create(userId, imageUrl, imagePublicId);
      res.status(201).json({ status: "success", data: { story } });
    } catch (err) {
      next(err);
    }
  },

  async getFeed(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const stories = await storyService.getFeedStories(userId);
      res.json({ status: "success", data: { stories } });
    } catch (err) {
      next(err);
    }
  },

  async view(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { storyId } = req.params;

      const story = await storyService.viewStory(userId, storyId);
      if (!story) throw new AppError("Story not found or expired", 404);

      res.json({ status: "success", data: { story } });
    } catch (err) {
      next(err);
    }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { storyId } = req.params;

      const story = await storyService.deleteStory(userId, storyId);
      if (!story) throw new AppError("Story not found or not yours", 404);

      res.json({ status: "success", message: "Story deleted" });
    } catch (err) {
      next(err);
    }
  },
};
