import { Router } from "express";
import { chatController } from "../controllers/chat.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { uploadVoice } from "../middlewares/upload.middleware.js";

const router = Router();

router.use(authMiddleware);

router.get("/", chatController.getConversations);
router.get("/unread-count", chatController.unreadCount);
router.post("/", chatController.getOrCreate);
router.put("/messages/:messageId/reaction", chatController.react);
router.delete("/messages/:messageId", chatController.deleteMessage);
router.get("/:conversationId/messages", chatController.getMessages);
router.post("/:conversationId/messages", chatController.sendMessage);
router.post("/:conversationId/voice", uploadVoice, chatController.sendVoice);

export default router;
