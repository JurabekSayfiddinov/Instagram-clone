import { Router } from "express";
import authRoutes from "./auth.routes.js";
import healthRoutes from "./health.routes.js";
import usersRoutes from "./users.routes.js";
import postRoutes from "./post.routes.js";
import commentRoutes from "./comment.routes.js";

const router = Router();

router.use(healthRoutes);
router.use("/auth", authRoutes);
router.use("/users", usersRoutes);
router.use("/posts", postRoutes);
router.use("/comments", commentRoutes);

export default router;
