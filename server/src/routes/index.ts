import { Router } from "express";
import authRoutes from "./auth.routes.js";
import healthRoutes from "./health.routes.js";
import usersRoutes from "./users.routes.js";
import postRoutes from "./post.routes.js";
import commentRoutes from "./comment.routes.js";
import notificationRoutes from "./notifications.routes.js";
import liveRoutes from "./live.routes.js";
import momentRoutes from "./moments.routes.js";

const router = Router();

router.use(healthRoutes);
router.use("/auth", authRoutes);
router.use("/users", usersRoutes);
router.use("/posts", postRoutes);
router.use("/comments", commentRoutes);
router.use("/notifications", notificationRoutes);
router.use("/live", liveRoutes);
router.use("/moments", momentRoutes);

export default router;
