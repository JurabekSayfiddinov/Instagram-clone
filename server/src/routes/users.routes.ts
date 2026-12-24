import { Router } from "express"
import { getUsersSearch, follow, unfollow, getProfile } from "../controllers/users.controller.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { validateUserId } from "../validators/users.validator.js"

const router = Router()

router.get("/search", authMiddleware, getUsersSearch)
router.post("/:id/follow", authMiddleware, validateUserId, follow)
router.delete("/:id/follow", authMiddleware, validateUserId, unfollow)
router.get("/:username", authMiddleware, getProfile)

export default router
