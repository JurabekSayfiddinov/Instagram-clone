import { Router } from "express"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { getNotifications } from "../services/notifications.service.js"

const router = Router()

router.get("/", authMiddleware, async (req, res) => {
  const data = await getNotifications(req.userId!)
  res.set("Cache-Control", "private, no-store").json({ data })
})

export default router
