import { prisma } from "../config/prisma.js";

const STORY_DURATION_HOURS = 24;

export const storyService = {
  async create(userId: string, imageUrl: string, imagePublicId: string) {
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + STORY_DURATION_HOURS);

    return prisma.story.create({
      data: { userId, imageUrl, imagePublicId, expiresAt },
      include: { user: { select: { id: true, username: true, fullName: true, avatarUrl: true } } },
    });
  },

  async getFeedStories(viewerId: string) {
    const now = new Date();

    // Get stories from people the viewer follows + own stories
    const following = await prisma.follow.findMany({
      where: { followerId: viewerId },
      select: { followingId: true },
    });

    const userIds = [viewerId, ...following.map((f) => f.followingId)];

    const stories = await prisma.story.findMany({
      where: {
        userId: { in: userIds },
        expiresAt: { gt: now },
      },
      include: {
        user: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
        views: { where: { userId: viewerId }, select: { userId: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Group by user
    const grouped = new Map<string, { user: any; stories: any[]; hasUnviewed: boolean }>();

    for (const story of stories) {
      const uid = story.userId;
      if (!grouped.has(uid)) {
        grouped.set(uid, { user: story.user, stories: [], hasUnviewed: false });
      }
      const group = grouped.get(uid)!;
      const viewed = story.views.length > 0;
      group.stories.push({
        id: story.id,
        imageUrl: story.imageUrl,
        createdAt: story.createdAt,
        expiresAt: story.expiresAt,
        viewsCount: story.viewsCount,
        viewed,
      });
      if (!viewed) group.hasUnviewed = true;
    }

    // Own stories first, then unviewed, then viewed
    const result = Array.from(grouped.values());
    result.sort((a, b) => {
      if (a.user.id === viewerId) return -1;
      if (b.user.id === viewerId) return 1;
      if (a.hasUnviewed && !b.hasUnviewed) return -1;
      if (!a.hasUnviewed && b.hasUnviewed) return 1;
      return 0;
    });

    return result;
  },

  async getArchive(userId: string) {
    return prisma.story.findMany({
      where: { userId },
      select: { id: true, imageUrl: true, createdAt: true, expiresAt: true, viewsCount: true },
      orderBy: { createdAt: "desc" },
    });
  },

  async viewStory(userId: string, storyId: string) {
    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story || story.expiresAt < new Date()) return null;

    if (story.userId === userId) return story;

    const seen = await prisma.storyView.findUnique({
      where: { userId_storyId: { userId, storyId } },
    });
    if (!seen) {
      await prisma.$transaction([
        prisma.storyView.create({ data: { userId, storyId } }),
        prisma.story.update({
          where: { id: storyId },
          data: { viewsCount: { increment: 1 } },
        }),
      ]);
    }

    return story;
  },

  async deleteStory(userId: string, storyId: string) {
    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story || story.userId !== userId) return null;

    await prisma.story.delete({ where: { id: storyId } });
    return story;
  },

  async deleteExpired() {
    return prisma.story.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  },
};
