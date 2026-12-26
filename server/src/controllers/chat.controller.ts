import type { Request, Response, NextFunction } from "express";
import { chatService } from "../services/chat.service.js";
import { AppError } from "../utils/app-error.js";
import { uploadMedia } from "../services/media.service.js";

export const chatController = {
  async getConversations(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const conversations = await chatService.getConversations(userId);
      res.json({ status: "success", data: { conversations } });
    } catch (err) {
      next(err);
    }
  },

  async unreadCount(req: Request, res: Response, next: NextFunction) {
    try {
      const count = await chatService.getUnreadCount(req.userId!);
      res.json({ status: "success", data: { count } });
    } catch (err) {
      next(err);
    }
  },

  async getOrCreate(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const { userId: otherUserId } = req.body;

      if (!otherUserId) throw new AppError(400, "userId is required");
      if (otherUserId === userId) throw new AppError(400, "Cannot message yourself");

      const conversation = await chatService.getOrCreateConversation(userId, otherUserId);
      res.json({ status: "success", data: { conversation } });
    } catch (err) {
      next(err);
    }
  },

  async getMessages(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const conversationId = String(req.params.conversationId);
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;

      const result = await chatService.getMessages(conversationId, userId, page, limit);
      if (!result) throw new AppError(404, "Conversation not found");

      res.json({ status: "success", ...result });
    } catch (err) {
      next(err);
    }
  },

  async sendMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const conversationId = String(req.params.conversationId);
      const { content, imageUrl, imagePublicId, replyToId } = req.body;

      if (!content && !imageUrl) throw new AppError(400, "content or imageUrl required");

      const message = await chatService.sendMessage(
        conversationId,
        userId,
        content || "",
        imageUrl,
        imagePublicId,
        undefined,
        typeof replyToId === "string" ? replyToId : undefined,
      );
      if (!message) throw new AppError(403, "Not a participant");

      res.status(201).json({ status: "success", data: { message } });
    } catch (err) {
      next(err);
    }
  },

  async sendVoice(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!;
      const conversationId = String(req.params.conversationId);
      const duration = Math.max(1, Math.min(300, Math.round(Number(req.body.duration) || 1)));
      if (!(await chatService.isParticipant(conversationId, userId))) throw new AppError(403, "Not a participant");

      // Cloudinary stores audio as resource_type "video"
      const media = await uploadMedia(req.file!.buffer, "instagram-clone/voice", true);
      const message = await chatService.sendMessage(conversationId, userId, "🎤 Голосовое сообщение", undefined, media.imagePublicId, {
        audioUrl: media.videoUrl!,
        audioDuration: duration,
      });
      res.status(201).json({ status: "success", data: { message } });
    } catch (err) {
      next(err);
    }
  },

  async react(req: Request, res: Response, next: NextFunction) {
    try {
      const raw = req.body?.emoji;
      const emoji = typeof raw === "string" && raw.trim() ? raw.trim() : null;
      // one emoji (may be several code points, e.g. ❤️ or 👍🏽)
      if (emoji && (emoji.length > 16 || !/\p{Extended_Pictographic}/u.test(emoji))) throw new AppError(400, "Invalid emoji");
      const reactions = await chatService.react(String(req.params.messageId), req.userId!, emoji);
      if (!reactions) throw new AppError(404, "Message not found");
      res.json({ status: "success", data: { reactions } });
    } catch (err) {
      next(err);
    }
  },

  async deleteMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const ok = await chatService.deleteMessage(String(req.params.messageId), req.userId!);
      if (!ok) throw new AppError(404, "Message not found");
      res.json({ status: "success", data: { ok: true } });
    } catch (err) {
      next(err);
    }
  },
};
