/**
 * Demo data for the feed, Direct, moments and notes.
 *
 *   npx tsx src/scripts/seed-demo.ts <your_username>          add demo data
 *   npx tsx src/scripts/seed-demo.ts <your_username> --remove  delete it
 *
 * Touches only users whose username starts with "demo_" (and your follows of them).
 * Nothing else in the database is changed or deleted.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";

const PREFIX = "demo_";
const img = (id: number, w = 1080, h = 1080) => `https://picsum.photos/id/${id}/${w}/${h}`;

const DEMO = [
  { username: "demo_dilnoza", fullName: "Dilnoza Rahimova", bio: "Travel & coffee ☕️", avatar: 64, posts: [[1015, "Горы — лучшая терапия 🏔"], [1016, "Закат над каньоном"], [1036, "Зимнее утро ❄️"]] },
  { username: "demo_firdavs", fullName: "Firdavs Karimov", bio: "Photographer 📷", avatar: 91, posts: [[1043, "Город ночью"], [1067, "Архитектура"], [1084, "Просто вид"]] },
  { username: "demo_malika", fullName: "Malika", bio: "Food blogger 🍜", avatar: 65, posts: [[292, "Завтрак готов 🥞"], [312, "Плов по-душанбински"], [429, "Кофе и книга"]] },
  { username: "demo_rustam", fullName: "Rustam Sharipov", bio: "Cars & roads", avatar: 177, posts: [[111, "Выходные за рулём 🚗"], [133, "Ретро"], [1071, "Трасса"]] },
  { username: "demo_sitora", fullName: "Sitora", bio: "Art • Design", avatar: 237, posts: [[1025, "Новый друг 🐶"], [1062, "Мой стол сегодня"], [1080, "Клубника 🍓"]] },
  { username: "demo_bakhtiyor", fullName: "Bakhtiyor", bio: "Football ⚽️", avatar: 338, posts: [[1058, "Тренировка"], [1039, "У реки"], [1018, "Природа Таджикистана"]] },
] as const;

const COMMENTS = ["Красиво! 🔥", "Вау 😍", "Где это?", "Супер кадр", "❤️❤️❤️", "Класс!", "Хочу туда"];
const NOTES = ["Juma muborak ba hama", "Кто на футбол?", "Новый пост 👀", "Real Love — Massari 🎶"];
const CHATS = [
  ["Салом! Чӣ хел?", "Нағз, раҳмат 😊", "Фардо вохӯрем?"],
  ["Видел мой новый пост?", "Да, топ 🔥"],
];
const pick = <T,>(arr: readonly T[], i: number) => arr[i % arr.length];
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

async function remove() {
  const { count } = await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
  console.log(`Удалено демо-пользователей: ${count} (их посты, чаты и снимки удалены каскадом).`);
}

async function seed(me: { id: string; username: string }) {
  const passwordHash = await bcrypt.hash(randomBytes(24).toString("hex"), 10); // nobody can log in as demo users
  const users = [];
  for (const d of DEMO) {
    const user = await prisma.user.upsert({
      where: { username: d.username },
      update: {},
      create: {
        username: d.username,
        email: `${d.username}@demo.local`,
        passwordHash,
        fullName: d.fullName,
        bio: d.bio,
        avatarUrl: img(d.avatar, 300, 300),
      },
    });
    users.push(user);
  }

  // Posts (only if the demo user has none yet)
  let minute = 20;
  for (const [i, d] of DEMO.entries()) {
    const user = users[i];
    if (await prisma.post.count({ where: { userId: user.id } })) continue;
    for (const [photo, caption] of d.posts) {
      minute += 37;
      await prisma.post.create({
        data: { userId: user.id, imageUrl: img(photo), imagePublicId: `demo/${photo}`, caption, createdAt: minutesAgo(minute) },
      });
    }
  }

  // Likes and comments between demo users
  const posts = await prisma.post.findMany({ where: { user: { username: { startsWith: PREFIX } } }, select: { id: true, userId: true } });
  let n = 0;
  for (const post of posts) {
    for (const user of users) {
      if (user.id === post.userId || (n++ % 3 === 0)) continue;
      await prisma.like.upsert({ where: { userId_postId: { userId: user.id, postId: post.id } }, update: {}, create: { userId: user.id, postId: post.id } });
    }
    if (!(await prisma.comment.count({ where: { postId: post.id } }))) {
      const author = users.find((u) => u.id !== post.userId)!;
      await prisma.comment.create({ data: { postId: post.id, userId: author.id, content: pick(COMMENTS, n) } });
    }
  }

  // You follow all demo users, half of them follow you back; demo users follow each other
  for (const [i, user] of users.entries()) {
    await prisma.follow.upsert({ where: { followerId_followingId: { followerId: me.id, followingId: user.id } }, update: {}, create: { followerId: me.id, followingId: user.id } });
    if (i % 2 === 0) {
      await prisma.follow.upsert({ where: { followerId_followingId: { followerId: user.id, followingId: me.id } }, update: {}, create: { followerId: user.id, followingId: me.id } });
    }
    const next = users[(i + 1) % users.length];
    await prisma.follow.upsert({ where: { followerId_followingId: { followerId: user.id, followingId: next.id } }, update: {}, create: { followerId: user.id, followingId: next.id } });
  }

  // Moments (24h) and notes for the first demo users
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  for (const [i, user] of users.slice(0, 3).entries()) {
    const fresh = await prisma.story.count({ where: { userId: user.id, expiresAt: { gt: new Date() } } });
    if (!fresh) {
      for (let k = 0; k < i + 1; k++) {
        await prisma.story.create({
          data: { userId: user.id, imageUrl: img(1000 + i * 10 + k, 900, 1200), imagePublicId: `demo/story-${i}-${k}`, expiresAt, createdAt: minutesAgo(10 + k * 15) },
        });
      }
    }
  }
  for (const [i, user] of users.slice(0, 4).entries()) {
    await prisma.note.upsert({
      where: { userId: user.id },
      update: { text: NOTES[i], expiresAt },
      create: { userId: user.id, text: NOTES[i], expiresAt, createdAt: minutesAgo(30 + i * 20) },
    });
  }

  // Two Direct conversations with you
  for (const [i, lines] of CHATS.entries()) {
    const other = users[i];
    const existing = await prisma.conversation.findFirst({
      where: { AND: [{ participants: { some: { userId: me.id } } }, { participants: { some: { userId: other.id } } }] },
    });
    if (existing) continue;
    const conv = await prisma.conversation.create({ data: { participants: { create: [{ userId: me.id }, { userId: other.id }] } } });
    for (const [k, content] of lines.entries()) {
      await prisma.message.create({
        data: { conversationId: conv.id, senderId: k % 2 === 0 ? other.id : me.id, content, createdAt: minutesAgo(60 * (i + 1) - k * 5) },
      });
    }
  }

  console.log(`Готово: ${users.length} демо-пользователей, ${posts.length} постов. ${me.username} подписан на всех. Обновите ленту.`);
}

async function main() {
  const [username, flag] = process.argv.slice(2);
  if (flag === "--remove" || username === "--remove") return remove();
  if (!username) {
    console.error("Укажите свой username: npx tsx src/scripts/seed-demo.ts <username>");
    process.exitCode = 1;
    return;
  }
  const me = await prisma.user.findUnique({ where: { username: username.toLowerCase() }, select: { id: true, username: true } });
  if (!me) {
    console.error(`Пользователь "${username}" не найден.`);
    process.exitCode = 1;
    return;
  }
  await seed(me);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
