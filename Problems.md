# Проблемы разработки

## 2026-06-14: Кнопки редактирования колонок не видны

**Описание:** Кнопки редактирования колонок (✏️, 🗑️, +) имели CSS `opacity: 0.4` и становились видимыми только при наведении на заголовок колонки. Пользователь мог их не заметить.

**Решение:** Убрано `opacity: 0.4` и правило `.column-header:hover .btn-column-action`. Теперь кнопки всегда видимы.

**Файл:** `frontend/src/app/pages/board-detail/board-detail.component.ts`

---

## 2026-06-14: Неправильный ответ CreateColumn

**Описание:** `CreateColumn` в BoardsController возвращал `new { column }` вместо прямого `column`. Фронтенд ожидал `BoardColumnResponse`, а получал `{ column: BoardColumnResponse }`.

**Решение:** Убрана лишняя обёртка — теперь возвращается `column` напрямую.

**Файл:** `backend/Controllers/BoardsController.cs`

---

## 2026-06-14: Дублирующиеся Include в GetBoardByIdAsync

**Описание:** Два отдельных `.Include(b => b.Columns)` с разными `.ThenInclude()` могли вызывать картезианское взрывание (Cartesian explosion) или некорректную загрузку связанных данных (карточки, теги, ассигни).

**Решение:** Добавлен `.AsSplitQuery()`, который разбивает запрос на несколько отдельных SQL-запросов.

**Файл:** `backend/Services/BoardService.cs`

---

## 2026-06-14: Отсутствует разграничение прав между Admin и User

**Описание:** Пользователи с ролью `User` могли редактировать структуру досок (создавать/редактировать/удалять колонки, изменять название доски, удалять доску, управлять участниками), хотя должны были только просматривать доски и работать с карточками.

**Решение:**
- Бэкенд: добавлен метод `IsAdminAsync()` в BoardService, проверка роли для всех методов изменения структуры
- Фронтенд: кнопки управления скрыты для User

**Файлы:**
- `backend/Services/BoardService.cs`
- `frontend/src/app/pages/board-detail/board-detail.component.ts`
- `frontend/src/app/pages/boards/boards.component.ts`
- `frontend/src/app/components/board-header/board-header.component.ts`

---
