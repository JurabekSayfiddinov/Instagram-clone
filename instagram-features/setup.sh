#!/bin/bash
# Скрипт установки: Чаты (Direct) + Истории (Stories)
# Запускать из корня проекта Instagram-clone

set -e

echo "=== Создание директорий ==="
mkdir -p client/src/app/\(protected\)/direct/\[conversationId\]
mkdir -p client/src/components/stories
mkdir -p client/src/types

echo "=== Копирование серверных файлов ==="
cp server-src/services/story.service.ts    server/src/services/
cp server-src/services/chat.service.ts     server/src/services/
cp server-src/controllers/story.controller.ts server/src/controllers/
cp server-src/controllers/chat.controller.ts  server/src/controllers/
cp server-src/routes/story.routes.ts       server/src/routes/
cp server-src/routes/chat.routes.ts        server/src/routes/

echo "=== Копирование клиентских файлов ==="
cp types/chat.ts client/src/types/
cp client-src/components/stories/StoriesBar.tsx  client/src/components/stories/
cp client-src/components/stories/StoryViewer.tsx client/src/components/stories/
cp client-src/app/\(protected\)/direct/page.tsx  client/src/app/\(protected\)/direct/
cp "client-src/app/(protected)/direct/[conversationId]/page.tsx" "client/src/app/(protected)/direct/[conversationId]/"
cp client-src/components/feed/Feed.tsx client/src/components/feed/Feed.tsx

echo "=== Готово! ==="
echo ""
echo "Осталось вручную:"
echo "1. Добавить модели в server/prisma/schema.prisma (см. INSTALL.md)"
echo "2. Добавить роуты в server/src/routes/index.ts"
echo "3. npx prisma migrate dev --name add-stories-and-chat"
echo "4. Перезапустить сервер и клиент"
