# Feature Registry — Instagram Clone

Версия: 2.0
Статус: Draft
Команда: 3 Full-stack разработчика

## 1. Реестр функциональности MVP

| ID | Feature | Requirements | Owner | Dependencies | Status |
|---|---|---|---|---|---|
| 000 | Project Foundation | R-001 — R-004 | Dev 1 | — | Pending |
| 001 | Authentication | R-005 — R-010 | Dev 1 | 000 | Pending |
| 002 | User Profile | R-011 — R-013 | Dev 2 | 001, 005 | Pending |
| 003 | User Search | R-014 | Dev 2 | 001 | Pending |
| 004 | Follow System | R-015 — R-017 | Dev 2 | 001 | Pending |
| 005 | Posts & Media | R-018 — R-022 | Dev 3 | 001 | Pending |
| 006 | Likes | R-023 — R-024 | Dev 3 | 005 | Pending |
| 007 | Comments | R-025 — R-027 | Dev 3 | 005 | Pending |
| 008 | News Feed | R-028 — R-030 | Dev 2 | 004, 005, 006, 007 | Pending |
| 009 | Integration & Release | R-031 — R-033 | All | 000–008 | Pending |

## 2. Описание функциональности

### 000 — Project Foundation

Owner: Dev 1

- Настройка архитектуры проекта.
- PostgreSQL и Prisma.
- Общая обработка ошибок.
- Конфигурация окружения.
- GitHub Workflow.

### 001 — Authentication

Owner: Dev 1

- Регистрация.
- Вход и выход.
- JWT Authentication.
- Получение текущего пользователя.
- Защита API-маршрутов.
- Frontend Login и Register.

### 002 — User Profile

Owner: Dev 2

- Просмотр профиля.
- Редактирование собственного профиля.
- Загрузка аватара.
- Отображение статистики.
- Сетка публикаций пользователя.
- Profile UI.

### 003 — User Search

Owner: Dev 2

- Поиск по username.
- Поиск по full name.
- Search API.
- Search UI.

### 004 — Follow System

Owner: Dev 2

- Follow.
- Unfollow.
- Счётчики подписчиков и подписок.
- Запрет повторной подписки.
- Запрет подписки на себя.
- Follow Button UI.

### 005 — Posts & Media

Owner: Dev 3

- Создание публикации.
- Загрузка изображения в Cloudinary.
- Просмотр публикации.
- Редактирование описания.
- Удаление собственной публикации.
- Post Card и Create Post UI.

### 006 — Likes

Owner: Dev 3

- Like.
- Unlike.
- Счётчик лайков.
- Запрет дублирования лайков.
- Like Button UI.

### 007 — Comments

Owner: Dev 3

- Получение комментариев.
- Создание комментария.
- Удаление собственного комментария.
- Валидация текста.
- Comments UI.

### 008 — News Feed

Owner: Dev 2

- Публикации текущего пользователя.
- Публикации пользователей,
  на которых он подписан.
- Сортировка по дате.
- Пагинация.
- Feed UI.

### 009 — Integration & Release

Owner: All Developers

- Интеграция Frontend и Backend.
- Интеграционное тестирование.
- Проверка требований ТЗ.
- Адаптивность интерфейса.
- README и подготовка к deployment.
- Финальный Code Review.

## 3. Feature Lifecycle

Каждая feature проходит следующие этапы:

1. Spec
2. Spec Review
3. Plan
4. Plan Review
5. Implementation
6. Testing
7. Verification
8. Pull Request
9. Merge
10. Archive

## 4. Feature Documentation

Для каждой feature создаётся отдельная папка:

changes/<feature-id>-<feature-name>/
  spec.md
  plan.md
  evidence.md

## 5. Definition of Done

Feature считается завершённой, если:

- Spec утверждена.
- Plan утверждён.
- Все Acceptance Criteria выполнены.
- Frontend и Backend интегрированы.
- Тесты успешно пройдены.
- Evidence содержит результаты проверок.
- Code Review пройден.
- Pull Request принят.
- Документация обновлена.