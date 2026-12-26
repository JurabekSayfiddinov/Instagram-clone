import { Router } from "express";
import authRoutes from "./auth.routes.js";
import healthRoutes from "./health.routes.js";
import highlightsRoutes from "./highlights.routes.js";
import sharesRoutes from "./shares.routes.js";
import usersRoutes from "./users.routes.js";
import postRoutes from "./post.routes.js";
import commentRoutes from "./comment.routes.js";
import notificationRoutes from "./notifications.routes.js";
import liveRoutes from "./live.routes.js";
import momentRoutes from "./moments.routes.js";
import storyRoutes from "./story.routes.js";
import chatRoutes from "./chat.routes.js";
import noteRoutes from "./note.routes.js";
import callRoutes from "./call.routes.js";
import preferencesRoutes from "./preferences.routes.js";

const router = Router();

router.use(healthRoutes);
router.use("/highlights", highlightsRoutes);
router.use("/shares", sharesRoutes);
router.use("/auth", authRoutes);
router.use("/users", usersRoutes);
router.use("/posts", postRoutes);
router.use("/comments", commentRoutes);
router.use("/notifications", notificationRoutes);
router.use("/live", liveRoutes);
router.use("/moments", momentRoutes);
router.use("/stories", storyRoutes);
router.use("/chat", chatRoutes);
router.use("/notes", noteRoutes);
router.use("/calls", callRoutes);
router.use("/preferences", preferencesRoutes);

export default router;
