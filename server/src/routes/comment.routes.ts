import { Router } from "express";
import { deleteComment } from "../controllers/comment.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { validateCommentId } from "../validators/comment.validator.js";

const router = Router();

router.delete("/:commentId", authMiddleware, validateCommentId, deleteComment);

export default router;