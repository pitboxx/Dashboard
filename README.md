# Board — Mini-Trello (Kanban Board)

Full-stack веб-приложение для управления проектами в формате канбан-досок. Пользователи могут создавать доски, колонки и карточки, перемещать их между этапами работы, комментировать задачи и отслеживать активность в реальном времени.

## Технологический стек

| Компонент | Технология |
|-----------|------------|
| **Backend** | .NET 10 (C#), ASP.NET Core Web API |
| **Frontend** | Angular 21, TypeScript |
| **База данных** | PostgreSQL 16 |
| **ORM** | Entity Framework Core 10 |
| **Аутентификация** | JWT (JSON Web Tokens) |
| **Real-time** | SignalR |
| **Документация API** | Swagger / OpenAPI (Swashbuckle) |
| **Тестирование** | xUnit, Moq, EF Core InMemory |
| **Контейнеризация** | Docker, Docker Compose |
| **Графики** | Chart.js |

## Функциональные возможности

- **Управление пользователями**: регистрация, авторизация через JWT, профили
- **Доски (Boards)**: создание, редактирование, удаление досок с названием и описанием
- **Колонки (Columns)**: настраиваемые колонки внутри доски (To Do, In Progress, Done и т.д.)
- **Карточки (Cards)**: заголовок, описание (Markdown), приоритет, дедлайн, метки, исполнитель
- **Drag-and-Drop**: перемещение карточек между колонками и изменение порядка
- **Комментарии**: с автоматической фиксацией времени и автора
- **Live-обновления**: SignalR — мгновенное отображение изменений у всех пользователей
- **Поиск и фильтрация**: по заголовку, описанию, приоритету, меткам, исполнителю
- **Дашборд**: визуализация статистики с графиками (Chart.js)
- **Лог активности**: отслеживание всех действий на доске
- **Адаптивный дизайн**: корректное отображение на десктопах и мобильных устройствах

## Структура проекта

```
├── backend/                        # ASP.NET Core Web API
│   ├── Controllers/                # REST API контроллеры
│   ├── Data/                       # DbContext, миграции, сидер
│   ├── Hubs/                       # SignalR Hub
│   ├── Models/                     # Entity модели и DTO
│   ├── Services/                   # Бизнес-логика
│   ├── Dockerfile                  # Docker-образ backend
│   └── appsettings*.json           # Конфигурация
├── frontend/                       # Angular SPA
│   ├── src/app/
│   │   ├── components/             # Переиспользуемые компоненты
│   │   ├── pages/                  # Страницы приложения
│   │   ├── services/               # HTTP и SignalR сервисы
│   │   ├── models/                 # TypeScript интерфейсы
│   │   ├── guards/                 # Route guards
│   │   └── interceptors/           # HTTP interceptors
│   ├── Dockerfile                  # Docker-образ frontend
│   └── nginx.conf                  # Nginx конфигурация
├── tests/                          # Тесты
│   └── Board.API.Tests/
│       ├── Services/               # Unit-тесты сервисов
│       ├── TestHelpers/            # Вспомогательные классы
│       └── Dockerfile              # Docker-образ для тестов
├── docker/
│   └── docker-compose.yml          # Docker Compose (основной)
└── database/                       # Скрипты БД (опционально)
```

## Запуск приложения

### Требования

- [Docker](https://docs.docker.com/get-docker/) (версия 24+)
- [Docker Compose](https://docs.docker.com/compose/install/) (v2+)

### Быстрый старт (рекомендуемый способ)

Запустите одной командой из корня проекта:

```bash
docker compose -f docker/docker-compose.yml up -d
```

Эта команда запустит три сервиса:

| Сервис | Назначение | Порт |
|--------|------------|------|
| `board-db` | PostgreSQL 16 | `5432` |
| `board-api` | ASP.NET Core Web API | `5000` |
| `board-frontend` | Angular SPA (Nginx) | `4200` |

После запуска:

- **Frontend**: [http://localhost:4200](http://localhost:4200)
- **Swagger UI**: [http://localhost:5000/swagger](http://localhost:5000/swagger)
- **API**: [http://localhost:5000/api](http://localhost:5000/api)

### Seed-данные

При первом запуске база данных автоматически заполняется демо-данными:

- **3 пользователя**:
  - Администратор: `admin@board.local` / `Admin123`
  - Пользователь: `user@board.local` / `User123`
  - Пользователь: `maria@board.local` / `User123`
- **2 доски** с 4 колонками на каждой
- **20+ карточек** с различными приоритетами и метками
- **10+ комментариев**

### Остановка приложения

```bash
docker compose -f docker/docker-compose.yml down
```

Чтобы удалить также том с данными PostgreSQL:

```bash
docker compose -f docker/docker-compose.yml down -v
```

### Просмотр логов

```bash
# Все сервисы
docker compose -f docker/docker-compose.yml logs -f

# Конкретный сервис
docker compose -f docker/docker-compose.yml logs -f board-api
docker compose -f docker/docker-compose.yml logs -f board-frontend
```

## Запуск тестов

### Через Docker Compose (с профилем test)

```bash
docker compose -f docker/docker-compose.yml --profile test up board-tests
```

Тесты запускаются в отдельном контейнере `board-tests`. Они используют **InMemory Database** и не требуют запущенного PostgreSQL.

Результаты тестов сохраняются в формате TRX внутри контейнера.

### Локальный запуск (без Docker)

Требуется [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0):

```bash
dotnet test tests/Board.API.Tests/Board.API.Tests.csproj
```

С флагом подробного вывода:

```bash
dotnet test tests/Board.API.Tests/Board.API.Tests.csproj -v n
```

## Локальная разработка (без Docker)

### Backend

Требуется [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) и запущенный экземпляр PostgreSQL.

1. Настройте строку подключения в [`backend/appsettings.json`](backend/appsettings.json) (по умолчанию — `localhost:5432`).
2. Запустите backend:

```bash
cd backend
dotnet run
```

API будет доступен на `http://localhost:5000`, Swagger — на `http://localhost:5000/swagger`.

### Frontend

Требуется [Node.js 22+](https://nodejs.org/) и npm.

```bash
cd frontend
npm ci
npm start
```

Приложение будет доступно на `http://localhost:4200`.

> **Примечание**: При локальном запуске frontend обращается к API на `http://localhost:5000` (CORS настроен в [`backend/Program.cs`](backend/Program.cs:77)).

## API Endpoints

### Аутентификация (`/api/auth`)

| Метод | Путь | Описание |
|-------|------|----------|
| POST | `/api/auth/register` | Регистрация нового пользователя |
| POST | `/api/auth/login` | Вход, получение JWT токена |

### Доски (`/api/boards`)

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/boards` | Список досок (с пагинацией) |
| POST | `/api/boards` | Создание новой доски |
| GET | `/api/boards/{id}` | Получение доски с колонками и карточками |
| PUT | `/api/boards/{id}` | Обновление доски |
| DELETE | `/api/boards/{id}` | Удаление доски |
| POST | `/api/boards/{boardId}/columns` | Добавление колонки |
| PUT | `/api/boards/{boardId}/columns/{columnId}` | Обновление колонки |
| DELETE | `/api/boards/{boardId}/columns/{columnId}` | Удаление колонки |
| POST | `/api/boards/{boardId}/cards` | Создание карточки |
| PUT | `/api/boards/{boardId}/cards/{cardId}` | Обновление карточки |
| DELETE | `/api/boards/{boardId}/cards/{cardId}` | Удаление карточки |
| PUT | `/api/boards/{boardId}/cards/{cardId}/move` | Перемещение карточки (drag-and-drop) |
| POST | `/api/boards/{boardId}/cards/{cardId}/comments` | Добавление комментария |
| GET | `/api/boards/{boardId}/activity` | Лог активности доски |

Полная документация доступна в Swagger UI: [http://localhost:5000/swagger](http://localhost:5000/swagger).

## Real-time (SignalR)

Хаб доступен по адресу `/hubs/board`. Поддерживаются следующие события:

- `BoardUpdated` — обновление доски
- `CardMoved` — перемещение карточки
- `CardUpdated` — обновление карточки
- `CommentAdded` — добавление комментария

JWT токен передаётся через query-параметр `access_token` при подключении WebSocket.

## CI/CD

В проекте настроен GitHub Actions pipeline (`.github/workflows/`):

- **Lint**: проверка форматирования кода
- **Тесты**: запуск xUnit тестов
- **Сборка Docker-образов** (опционально)

## Тестирование

Проект содержит **10+ unit/integration тестов** для сервисов:

- [`AuthServiceTests`](tests/Board.API.Tests/Services/AuthServiceTests.cs) — тесты регистрации, логина, дублирования email
- [`BoardServiceTests`](tests/Board.API.Tests/Services/BoardServiceTests.cs) — тесты CRUD досок, колонок, карточек, перемещения, комментариев

Тесты используют:
- **xUnit** — фреймворк тестирования
- **Moq** — мокирование зависимостей (JWT, конфигурация)
- **EF Core InMemory** — изолированная БД без PostgreSQL