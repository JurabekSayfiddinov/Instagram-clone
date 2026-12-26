import { Router } from "express";
import { storyController } from "../controllers/story.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { uploadImage } from "../middlewares/upload.middleware.js";

const router = Router();

router.use(authMiddleware);

router.get("/", storyController.getFeed);
router.get("/archive", storyController.archive);
router.post("/", uploadImage, storyController.create);
router.post("/:storyId/view", storyController.view);
router.delete("/:storyId", storyController.delete);

export default router;
