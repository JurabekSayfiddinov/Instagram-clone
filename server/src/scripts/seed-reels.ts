/**
 * Demo Reels for the demo_ accounts (run seed-demo.ts first).
 *
 *   npx tsx src/scripts/seed-reels.ts            add 6 demo reels (or fix the video links of existing ones)
 *   npx tsx src/scripts/seed-reels.ts --remove   delete them
 *
 * Videos are short public sample clips; nothing is uploaded to Cloudinary.
 * Before using a link the script checks from THIS computer that it really returns an MP4.
 * Touches only posts whose imagePublicId starts with "demo/reel-".
 */
import "dotenv/config";
import { prisma } from "../config/prisma.js";

// Several public sample sources: some networks block one or another, so we keep the ones that answer.
const CANDIDATES = [
  "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
  "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4",
  "https://test-videos.co.uk/vids/jellyfish/mp4/h264/360/Jellyfish_360_10s_1MB.mp4",
  "https://test-videos.co.uk/vids/sintel/mp4/h264/360/Sintel_360_10s_1MB.mp4",
  "https://www.w3schools.com/html/mov_bbb.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
];

const REELS = [
  { user: "demo_dilnoza", thumb: 1015, caption: "Огонь 🔥 #reels" },
  { user: "demo_firdavs", thumb: 1043, caption: "Побег от будней 🏞" },
  { user: "demo_malika", thumb: 292, caption: "Просто весело 😄" },
  { user: "demo_rustam", thumb: 111, caption: "Покатушки 🚗" },
  { user: "demo_sitora", thumb: 1025, caption: "Когда всё пошло не так 😅" },
  { user: "demo_bakhtiyor", thumb: 1058, caption: "Тренировка в стиле кино 🎬" },
] as const;

async function playable(url: string) {
  try {
    const res = await fetch(url, { headers: { Range: "bytes=0-1023" }, signal: AbortSignal.timeout(10_000) });
    const type = res.headers.get("content-type") ?? "";
    const ok = (res.status === 200 || res.status === 206) && type.includes("video/mp4");
    await res.body?.cancel();
    return ok;
  } catch {
    return false;
  }
}

async function main() {
  if (process.argv.includes("--remove")) {
    const { count } = await prisma.post.deleteMany({ where: { imagePublicId: { startsWith: "demo/reel-" } } });
    console.log(`Удалено демо-Reels: ${count}`);
    return;
  }

  console.log("Проверяю источники видео…");
  const working: string[] = [];
  for (const url of CANDIDATES) {
    const ok = await playable(url);
    console.log(`${ok ? "✔" : "✘"} ${url}`);
    if (ok) working.push(url);
  }
  if (!working.length) {
    console.log("Ни один источник не доступен из вашей сети. Загрузите свой Reels через /create?mode=reel.");
    return;
  }

  let created = 0;
  let fixed = 0;
  for (const [i, reel] of REELS.entries()) {
    const videoUrl = working[i % working.length];
    const publicId = `demo/reel-${i}`;
    const existing = await prisma.post.findFirst({ where: { imagePublicId: publicId }, select: { id: true } });
    if (existing) {
      await prisma.post.update({ where: { id: existing.id }, data: { videoUrl } });
      fixed++;
      continue;
    }
    const user = await prisma.user.findUnique({ where: { username: reel.user }, select: { id: true } });
    if (!user) {
      console.log(`Нет пользователя ${reel.user} — сначала запустите seed-demo.ts`);
      continue;
    }
    await prisma.post.create({
      data: {
        userId: user.id,
        imageUrl: `https://picsum.photos/id/${reel.thumb}/720/1280`,
        imagePublicId: publicId,
        videoUrl,
        isReel: true,
        caption: reel.caption,
        createdAt: new Date(Date.now() - (i + 1) * 47 * 60_000),
      },
    });
    created++;
  }
  console.log(`Готово: добавлено ${created}, обновлены ссылки у ${fixed} Reels. Обновите /reels.`);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
