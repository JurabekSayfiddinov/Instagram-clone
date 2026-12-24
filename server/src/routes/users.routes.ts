import { Router } from "express"
import { getUsersSearch } from "../controllers/users.controller.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"

const router = Router()

router.get("/search", authMiddleware, getUsersSearch)

export default router
