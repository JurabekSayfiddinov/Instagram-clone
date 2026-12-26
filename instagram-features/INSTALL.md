# Установка: Чаты (Direct) + Истории (Stories)

## Шаг 1 — Prisma-схема

Откройте `server/prisma/schema.prisma`.

**В model User** перед закрывающей `}` добавьте 4 строки:

```
  stories       Story[]
  storyViews    StoryView[]
  conversations ConversationParticipant[]
  sentMessages  Message[]
```

**В конец файла** вставьте содержимое `prisma/schema-additions.prisma` (модели Story, StoryView, Conversation, ConversationParticipant, Message).

## Шаг 2 — Серверные файлы

Скопируйте файлы из `server-src/` в `server/src/`:
- controllers/story.controller.ts
- controllers/chat.controller.ts
- services/story.service.ts
- services/chat.service.ts
- routes/story.routes.ts
- routes/chat.routes.ts

В `server/src/routes/index.ts` добавьте импорты и маршруты:

```ts
import storyRoutes from "./story.routes.js";
import chatRoutes from "./chat.routes.js";

// после остальных router.use(...)
router.use("/stories", storyRoutes);
router.use("/chat", chatRoutes);
```

## Шаг 3 — Клиентские файлы

Скопируйте из `types/` в `client/src/types/`:
- chat.ts

Скопируйте из `client-src/components/` в `client/src/components/`:
- stories/StoriesBar.tsx
- stories/StoryViewer.tsx

Скопируйте из `client-src/app/(protected)/` в `client/src/app/(protected)/`:
- direct/page.tsx
- direct/[conversationId]/page.tsx

## Шаг 4 — Навигация

В `client/src/components/feed/Feed.tsx`:
1. Добавьте импорт: `import { MessageCircle } from "lucide-react"`
2. Добавьте импорт: `import StoriesBar from "@/components/stories/StoriesBar"`
3. В header (mobile) добавьте кнопку чата
4. В nav добавьте ссылку на /direct
5. В main перед FeedPosts добавьте `<StoriesBar />`

## Шаг 5 — Миграция БД

```bash
cd server
npx prisma migrate dev --name add-stories-and-chat
npm run build
```

## Шаг 6 — Перезапуск

```bash
# В папке server
npm run dev

# В папке client
npm run dev
```
