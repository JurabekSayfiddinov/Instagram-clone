import { prisma } from "../config/prisma.js";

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
        include: {
          sender: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
        },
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
  ) {
    // Verify sender is participant
    const participant = await prisma.conversationParticipant.findUnique({
      where: { userId_conversationId: { userId: senderId, conversationId } },
    });
    if (!participant) return null;

    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: { conversationId, senderId, content, imageUrl, imagePublicId, ...audio },
        include: {
          sender: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
        },
      }),
      prisma.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      }),
    ]);

    return message;
  },
};
