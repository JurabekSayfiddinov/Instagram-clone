import { Router } from "express";
import { storyController } from "../controllers/story.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(requireAuth);

router.get("/", storyController.getFeed);
router.post("/", storyController.create);
router.post("/:storyId/view", storyController.view);
router.delete("/:storyId", storyController.delete);

export default router;
