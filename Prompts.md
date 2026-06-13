# Промпты пользователя

## 2026-06-13: Создание структуры приложения (Этап 1 из DEVELOPMENT_PLAN.md)

Создай структуру приложения, согласно этапу Этап 1 из DEVELOPMENT_PLAN.md

### Выполнено:
- Создана структура директорий (backend, frontend, database, docker)
- Инициализирован .NET Core Web API проект (backend) с пакетами: EF Core + PostgreSQL, JWT Bearer, Swashbuckle
- Инициализирован Angular 21 проект (frontend) с установленными зависимостями
- Настроен Docker Compose (PostgreSQL 16, backend на .NET 10, frontend на Angular через nginx)
- Настроен Swagger/OpenAPI в backend
- Настроен CI/CD (GitHub Actions) для линтинга и тестов
- Созданы Dockerfile для backend и frontend
- Создан .gitignore

## 2026-06-13: База данных и Аутентификация (Этап 2 из DEVELOPMENT_PLAN.md)

Нужно выполнить этап 2 из DEVELOPMENT_PLAN.md

### Выполнено:
- Созданы модели сущностей: User, BoardModel, BoardColumn, Card, Comment, ActivityLog, Tag, CardTag, BoardMember
- Настроен AppDbContext с Fluent API конфигурацией (индексы, внешние ключи, каскадное удаление)
- Создана миграция БД InitialCreate
- Реализована JWT аутентификация (AuthService, AuthController)
- Созданы эндпоинты: POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
- Настроены роли (Admin, User)
- Создан DbSeeder с демо-данными:
  - 3 пользователя (админ + 2 обычных)
  - 6 тегов
  - 2 доски
  - 7 колонок (4 + 3)
  - 21 карточка (14 + 7)
  - 12 комментариев
  - 7 записей активности
- Установлен пакет BCrypt.Net-Next для хеширования паролей
- Сборка проекта успешна (0 ошибок, 0 предупреждений)

## 2026-06-13: Backend API Core функционал (Этап 3 из DEVELOPMENT_PLAN.md)

Нужно выполнить этап 3 из DEVELOPMENT_PLAN.md

### Выполнено:
- Созданы DTOs: BoardDTOs.cs (BoardRequest/Response, BoardColumnRequest/Response, CardRequest/MoveRequest/Response, CommentRequest/Response, TagRequest/Response, AddMemberRequest/BoardMemberResponse, ActivityLogResponse)
- Создан BoardService с полным CRUD для:
  - Досок (с проверкой членства пользователя)
  - Колонок (создание, обновление, удаление)
  - Карточек (с поддержкой Markdown в описании, назначением исполнителей, тегами, перемещением между колонками)
  - Комментариев (добавление, получение, удаление)
  - Участников (добавление по email, удаление)
  - Тегов (получение, создание, удаление)
  - Логов активности (автоматическая запись + получение последних 50)
- Создан BoardsController с эндпоинтами:
  - GET/POST/PUT/DELETE /api/boards
  - POST /api/boards/{id}/columns, PUT/DELETE /api/boards/columns/{id}
  - POST/GET/PUT/PATCH/DELETE /api/boards/cards
  - GET/POST /api/boards/cards/{id}/comments, DELETE /api/boards/comments/{id}
  - POST/DELETE /api/boards/{id}/members
  - GET/POST/DELETE /api/boards/tags
  - GET /api/boards/{id}/activity
- Зарегистрирован BoardService в DI (Program.cs)
- Все эндпоинты защищены JWT-аутентификацией
- Сборка проекта успешна (0 ошибок, 0 предупреждений)

## 2026-06-13: Real-time и Поиск (Этап 4 из DEVELOPMENT_PLAN.md)

Нужно выполнить этап 4 из DEVELOPMENT_PLAN.md

### Выполнено:
- **SignalR интеграция:**
  - Создан хаб BoardHub (Hubs/BoardHub.cs) с методами JoinBoard/LeaveBoard для групп досок
  - SignalR зарегистрирован в Program.cs (AddSignalR, MapHub /hubs/board)
  - Отправка уведомлений в реальном времени из BoardService:
    - CardMoved — при перемещении карточки между колонками
    - CommentAdded — при добавлении нового комментария
    - CardUpdated — при создании/обновлении/удалении карточки
  - Созданы DTO уведомлений: CardMovedNotification, CommentAddedNotification, CardUpdatedNotification
- **Поиск и фильтрация:**
  - Создан CardSearchRequest с параметрами: SearchText, Priority, AssigneeId, TagIds, ColumnId, BoardId, SortBy, SortDirection, Page, PageSize
  - Создан CardSearchResponse с пагинацией (TotalCount, Page, PageSize, TotalPages)
  - Реализован метод SearchCardsAsync в BoardService с поиском по тексту, фильтрацией и сортировкой
  - Добавлен эндпоинт POST /api/boards/{boardId}/cards/search в BoardsController
- Сборка проекта успешна (0 ошибок, 0 предупреждений)
