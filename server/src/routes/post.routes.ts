import { Router } from "express";
import {
  createPost,
  createReel,
  createVideoPost,
  getPost,
  updatePost,
  deletePost,
  changeRepost,
  updateTags,
} from "../controllers/post.controller.js";
import { likePost, unlikePost } from "../controllers/like.controller.js";
import { getDiscover, getFeed, getReels } from "../controllers/feed.controller.js";
import { getSavedPosts, savePost, unsavePost } from "../controllers/saved-post.controller.js";
import {
  getComments,
  createComment,
} from "../controllers/comment.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { uploadImage, uploadReel } from "../middlewares/upload.middleware.js";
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
router.get("/discover", validatePagination, getDiscover);
router.get("/reels", validatePagination, getReels);
router.post("/reels", uploadReel, validateCreatePost, createReel);
router.post("/videos", uploadReel, validateCreatePost, createVideoPost);
router.get("/saved", validatePagination, getSavedPosts);
router.post("/", uploadImage, validateCreatePost, createPost);
router.get("/:postId", validatePostId, getPost);
router.patch("/:postId", validatePostId, validateUpdatePost, updatePost);
router.delete("/:postId", validatePostId, deletePost);

router.put("/:postId/repost", validatePostId, changeRepost);
router.delete("/:postId/repost", validatePostId, changeRepost);
router.put("/:postId/tags", validatePostId, updateTags);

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
