import { Router } from "express";
import authRoutes from "./auth.routes.js";
import healthRoutes from "./health.routes.js";
import usersRoutes from "./users.routes.js";
import notificationRoutes from "./notifications.routes.js";
import followListRoutes from "./follow-list.routes.js";
import postRoutes from "./post.routes.js";
import repostRoutes from "./repost.routes.js";
import commentRoutes from "./comment.routes.js";
import storyRoutes from "./story.routes.js";
import chatRoutes from "./chat.routes.js";
import noteRoutes from "./note.routes.js";
const router = Router();

router.use(healthRoutes);
router.use("/auth", authRoutes);
router.use("/users", usersRoutes);
router.use("/notifications", notificationRoutes);
router.use("/users", followListRoutes);
router.use("/posts", postRoutes);
router.use("/posts", repostRoutes);
router.use("/comments", commentRoutes);
router.use("/stories", storyRoutes);
router.use("/chat", chatRoutes);
router.use("/notes", noteRoutes);

export default router;
