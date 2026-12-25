import { Router } from "express";
import { approveComment, deleteComment } from "../controllers/comment.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validateCommentId } from "../validators/comment.validator.js";

const router = Router();

router.delete("/:commentId", authMiddleware, validateCommentId, deleteComment);
router.patch("/:commentId/approve", authMiddleware, validateCommentId, approveComment);

export default router;
