import { Router } from "express"
import { getUsersSearch, follow, unfollow } from "../controllers/users.controller.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { validateUserId } from "../validators/users.validator.js"

const router = Router()

router.get("/search", authMiddleware, getUsersSearch)
router.post("/:id/follow", authMiddleware, validateUserId, follow)
router.delete("/:id/follow", authMiddleware, validateUserId, unfollow)

export default router
