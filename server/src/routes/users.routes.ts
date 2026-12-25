import { Router } from "express"
import { getUsersSearch, follow, unfollow, getProfile, listProfilePosts, patchOwnProfile, listMutualFollowers, changeRestriction, getRecommendations, listConnections, changeBlock, createProfileReport } from "../controllers/users.controller.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { validateUserId } from "../validators/users.validator.js"
import { validatePagination } from "../validators/comment.validator.js"
import { uploadAvatar } from "../middlewares/upload.middleware.js"

const router = Router()

router.get("/search", authMiddleware, getUsersSearch)
router.get("/recommendations", authMiddleware, getRecommendations)
router.patch("/me", authMiddleware, (req, res, next) => {
  if (req.get("origin") !== (process.env.CLIENT_URL || "http://localhost:3000")) {
    res.status(403).json({ status: "error", message: "Untrusted request origin" })
    return
  }
  if (req.is("multipart/form-data")) {
    uploadAvatar(req, res, next)
    return
  }
  next()
}, patchOwnProfile)
router.post("/:id/follow", authMiddleware, validateUserId, follow)
router.delete("/:id/follow", authMiddleware, validateUserId, unfollow)
router.put("/:id/block", authMiddleware, validateUserId, changeBlock)
router.delete("/:id/block", authMiddleware, validateUserId, changeBlock)
router.post("/:id/reports", authMiddleware, validateUserId, createProfileReport)
router.put("/:id/restriction", authMiddleware, validateUserId, changeRestriction)
router.delete("/:id/restriction", authMiddleware, validateUserId, changeRestriction)
router.get("/:username/posts", authMiddleware, validatePagination, listProfilePosts)
router.get("/:username/followers", authMiddleware, validatePagination, listConnections("followers"))
router.get("/:username/following", authMiddleware, validatePagination, listConnections("following"))
router.get("/:username/mutual-followers", authMiddleware, validatePagination, listMutualFollowers)
router.get("/:username", authMiddleware, getProfile)

export default router
