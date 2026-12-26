import { prisma } from "../config/prisma.js";

const userSelect = { id: true, username: true, fullName: true, avatarUrl: true } as const;
const messageInclude = {
  sender: { select: userSelect },
  reactions: { select: { emoji: true, userId: true }, orderBy: { createdAt: "asc" as const } },
  replyTo: {
    select: { id: true, content: true, imageUrl: true, audioUrl: true, sender: { select: { id: true, username: true } } },
  },
};

export const chatService = {
  async getConversations(userId: string) {
    const participations = await prisma.conversationParticipant.findMany({
      where: { userId },
      include: {
        conversation: {
          include: {
            participants: {
              include: {
                user: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
              },
            },
            messages: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: {
                sender: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
              },
            },
          },
        },
      },
      orderBy: { conversation: { updatedAt: "desc" } },
    });

    const unreadCounts = await Promise.all(
      participations.map((p) =>
        prisma.message.count({
          where: { conversationId: p.conversationId, senderId: { not: userId }, createdAt: { gt: p.lastReadAt } },
        }),
      ),
    );

    return participations.map((p, index) => {
      const conv = p.conversation;
      const otherUsers = conv.participants
        .filter((cp) => cp.userId !== userId)
        .map((cp) => cp.user);
      const lastMessage = conv.messages[0] || null;

      return {
        id: conv.id,
        participants: otherUsers,
        lastMessage: lastMessage
          ? {
              id: lastMessage.id,
              content: lastMessage.content,
              imageUrl: lastMessage.imageUrl,
              sender: lastMessage.sender,
              createdAt: lastMessage.createdAt,
            }
          : null,
        updatedAt: conv.updatedAt,
        unreadCount: unreadCounts[index],
      };
    });
  },

  /** Number of conversations that have messages the user hasn't read yet. */
  async getUnreadCount(userId: string) {
    const participations = await prisma.conversationParticipant.findMany({
      where: { userId },
      select: { conversationId: true, lastReadAt: true },
    });
    const counts = await Promise.all(
      participations.map((p) =>
        prisma.message.count({
          where: { conversationId: p.conversationId, senderId: { not: userId }, createdAt: { gt: p.lastReadAt } },
          take: 1,
        }),
      ),
    );
    return counts.filter((n) => n > 0).length;
  },

  async getOrCreateConversation(userId: string, otherUserId: string) {
    // Find existing 1-on-1 conversation
    const existing = await prisma.conversation.findFirst({
      where: {
        participants: {
          every: { userId: { in: [userId, otherUserId] } },
        },
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: otherUserId } } },
        ],
      },
      include: {
        participants: {
          include: {
            user: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
          },
        },
      },
    });

    if (existing) return existing;

    return prisma.conversation.create({
      data: {
        participants: {
          create: [{ userId }, { userId: otherUserId }],
        },
      },
      include: {
        participants: {
          include: {
            user: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
          },
        },
      },
    });
  },

  async getMessages(conversationId: string, userId: string, page = 1, limit = 50) {
    // Verify user is participant
    const participant = await prisma.conversationParticipant.findUnique({
      where: { userId_conversationId: { userId, conversationId } },
    });
    if (!participant) return null;

    // Opening the chat marks it as read
    if (page === 1) {
      await prisma.conversationParticipant.update({
        where: { userId_conversationId: { userId, conversationId } },
        data: { lastReadAt: new Date() },
      });
    }

    const [messages, total] = await Promise.all([
      prisma.message.findMany({
        where: { conversationId },
        include: messageInclude,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.message.count({ where: { conversationId } }),
    ]);

    return {
      data: messages.reverse(),
      pagination: { page, limit, total, hasMore: page * limit < total },
    };
  },

  async isParticipant(conversationId: string, userId: string) {
    const p = await prisma.conversationParticipant.findUnique({
      where: { userId_conversationId: { userId, conversationId } },
      select: { userId: true },
    });
    return Boolean(p);
  },

  async sendMessage(
    conversationId: string,
    senderId: string,
    content: string,
    imageUrl?: string,
    imagePublicId?: string,
    audio?: { audioUrl: string; audioDuration: number },
    replyToId?: string,
  ) {
    // Verify sender is participant
    const participant = await prisma.conversationParticipant.findUnique({
      where: { userId_conversationId: { userId: senderId, conversationId } },
    });
    if (!participant) return null;
    // a reply must point to a message of the same chat
    if (replyToId) {
      const target = await prisma.message.findFirst({ where: { id: replyToId, conversationId }, select: { id: true } });
      if (!target) replyToId = undefined;
    }

    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: { conversationId, senderId, content, imageUrl, imagePublicId, replyToId: replyToId || undefined, ...audio },
        include: messageInclude,
      }),
      prisma.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      }),
    ]);

    return message;
  },

  /** Sets the user's reaction on a message; the same emoji again removes it (like Instagram). */
  async react(messageId: string, userId: string, emoji: string | null) {
    const message = await prisma.message.findUnique({ where: { id: messageId }, select: { conversationId: true } });
    if (!message || !(await this.isParticipant(message.conversationId, userId))) return null;
    const current = await prisma.messageReaction.findUnique({ where: { messageId_userId: { messageId, userId } } });
    if (!emoji || current?.emoji === emoji) {
      if (current) await prisma.messageReaction.delete({ where: { id: current.id } });
    } else {
      await prisma.messageReaction.upsert({
        where: { messageId_userId: { messageId, userId } },
        create: { messageId, userId, emoji },
        update: { emoji, createdAt: new Date() },
      });
    }
    return prisma.messageReaction.findMany({
      where: { messageId },
      select: { emoji: true, userId: true },
      orderBy: { createdAt: "asc" },
    });
  },

  /** Unsend: only the sender can delete their message, for everyone. */
  async deleteMessage(messageId: string, userId: string) {
    const { count } = await prisma.message.deleteMany({ where: { id: messageId, senderId: userId } });
    return count > 0;
  },
};
