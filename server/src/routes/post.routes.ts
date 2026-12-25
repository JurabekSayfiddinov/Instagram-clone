import { Router } from "express";
import {
  createPost,
  getPost,
  updatePost,
  deletePost,
} from "../controllers/post.controller.js";
import { likePost, unlikePost } from "../controllers/like.controller.js";
import { getFeed } from "../controllers/feed.controller.js";
import { getSavedPosts, savePost, unsavePost } from "../controllers/saved-post.controller.js";
import {
  getComments,
  createComment,
} from "../controllers/comment.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { uploadImage } from "../middlewares/upload.middleware.js";
import {
  validateCreatePost,
  validateUpdatePost,
  validatePostId,
} from "../validators/post.validator.js";
import {
  validateComment,
  validatePagination,
} from "../validators/comment.validator.js";

const router = Router();

router.use(authMiddleware);

router.get("/", validatePagination, getFeed);
router.get("/saved", validatePagination, getSavedPosts);
router.post("/", uploadImage, validateCreatePost, createPost);
router.get("/:postId", validatePostId, getPost);
router.patch("/:postId", validatePostId, validateUpdatePost, updatePost);
router.delete("/:postId", validatePostId, deletePost);

router.put("/:postId/saved", validatePostId, savePost);
router.delete("/:postId/saved", validatePostId, unsavePost);

router.post("/:postId/likes", validatePostId, likePost);
router.delete("/:postId/likes", validatePostId, unlikePost);

router.get(
  "/:postId/comments",
  validatePostId,
  validatePagination,
  getComments
);
router.post(
  "/:postId/comments",
  validatePostId,
  validateComment,
  createComment
);

export default router;
