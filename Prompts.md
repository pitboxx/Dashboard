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

## 2026-06-13: Исправление входа через веб-интерфейс

Не могу войти через веб-интерфейс как admin@board.com / Admin123

### Проблема:
Nginx в frontend/nginx.conf проксировал запросы с завершающим слешом в proxy_pass:
```
proxy_pass http://board-api:5000/;
```
Из-за этого префикс `/api` вырезался: `/api/auth/login` → `/auth/login` (404 Not Found).

### Исправление:
Убран завершающий слеш в proxy_pass:
```
proxy_pass http://board-api:5000;
```
Теперь `/api/auth/login` → `/api/auth/login` (200 OK).

### Что сделано:
1. Изменён frontend/nginx.conf — убран завершающий `/` в proxy_pass
2. Выполнена пересборка Docker-образа: docker-compose build board-frontend
3. Выполнен перезапуск контейнера: docker-compose up -d board-frontend

## 2026-06-13: Добавление управления тегами в модальном окне карточки

Как добавлять теги через webui?

### Проблема:
В модальном окне карточки теги только отображались, но не было UI для их выбора или создания.

### Реализовано:
1. **Выбор существующих тегов** — загрузка всех тегов через GET /api/boards/tags, отображение в виде кликабельных чипсов с цветом, toggle при клике
2. **Создание новых тегов** — кнопка «+ Новый тег», форма с названием и color picker, создание через POST /api/boards/tags
3. **Автосохранение** — при изменении тегов карточка сразу сохраняется через PUT /api/boards/cards/{id} с tagIds

### Файлы:
- frontend/src/app/components/card-modal/card-modal.component.ts — добавлены allTags, selectedTagIds, toggleTag(), createNewTag()

## 2026-06-13: Обновление тегов в фильтре после создания

Новые теги не выводятся в фильтре до перезагрузки страницы

### Проблема:
SearchFilterComponent загружал теги только в ngOnInit. После создания нового тега в модалке фильтр не обновлялся.

### Исправление:
1. SearchFilterComponent — вынес загрузку тегов в публичный метод loadTags()
2. BoardDetailComponent — добавлен @ViewChild(SearchFilterComponent), в onCardUpdated() вызывается searchFilter?.loadTags()

### Файлы:
- frontend/src/app/components/search-filter/search-filter.component.ts
- frontend/src/app/pages/board-detail/board-detail.component.ts

## 2026-06-13: Frontend разработка Angular (Этап 5 из DEVELOPMENT_PLAN.md)

Нужно выполнить этап 5 из DEVELOPMENT_PLAN.md

### Выполнено:
- **Установлены зависимости:** @angular/cdk, @microsoft/signalr, chart.js, marked
- **Созданы модели данных** (models.ts) — все DTO, соответствующие бэкенду
- **Созданы сервисы:**
  - AuthService — регистрация, логин, управление токеном/пользователем через сигналы
  - BoardService — все API запросы (доски, колонки, карточки, комментарии, теги, поиск)
  - SignalRService — real-time подключение, уведомления CardMoved/CommentAdded/CardUpdated
- **Создан JWT Interceptor** — автоматическая подстановка Bearer токена в запросы
- **Создан AuthGuard** — защита маршрутов от неавторизованных пользователей
- **Создан MarkdownPipe** — рендеринг Markdown в описании карточек
- **Созданы страницы (Pages):**
  - LoginComponent — страница входа с валидацией
  - RegisterComponent — страница регистрации
  - BoardsComponent — список досок с созданием новых
  - BoardDetailComponent — канбан-доска с Drag-and-Drop (Angular CDK)
  - ProfileComponent — страница профиля пользователя
  - DashboardComponent — дашборд с аналитикой (Chart.js: графики по колонкам, приоритетам, временной шкале)
- **Созданы компоненты:**
  - BoardHeaderComponent — шапка доски (редактирование названия, участники, добавление участников)
  - CardModalComponent — модальное окно карточки (просмотр/редактирование, Markdown, комментарии)
  - ActivityLogComponent — лог активности доски
  - SearchFilterComponent — поиск и фильтрация карточек
- **Настроен роутинг** с guards для защищённых маршрутов
- **Обновлён app.config** — добавлен HttpClient с interceptor
- **Обновлён app.html** — навбар с навигацией
- **Обновлены глобальные стили** (styles.css)
- **Исправлена проблема с логином** — пароль админа изменён с Admin123! на Admin123, Docker образ пересобран
- **Исправлены URL сервисов** — заменены абсолютные URL (http://localhost:5000) на относительные (/api) для работы через nginx proxy
- Сборка проекта успешна (0 ошибок, 0 предупреждений)

## 2026-06-14: Доработка функционала колонок и разграничение прав (Этап 5 из DEVELOPMENT_PLAN.md)

Проверь функционал редактирования названий колонок и добавления колонок. Не видно в браузере от имени Администратор

### Проблемы и исправления:

1. **Не видно кнопок редактирования колонок**
   - Кнопки (✏️, 🗑️, +) имели CSS `opacity: 0.4` и были видны только при наведении на заголовок колонки
   - Исправлено: убрана opacity, кнопки всегда видимы

2. **Не работало добавление колонки из-за неправильного ответа API**
   - `CreateColumn` в BoardsController возвращал `new { column }` вместо прямого `column`
   - Исправлено: убрана лишняя обёртка

3. **Дублирующиеся Include в GetBoardByIdAsync**
   - Два отдельных `.Include(b => b.Columns)` вызывали картезианское взрывание
   - Исправлено: добавлен `.AsSplitQuery()`

4. **Добавлена возможность менять порядок колонок drag-and-drop**
   - Новый эндпоинт: `PUT /api/boards/{boardId}/columns/reorder`
   - Новый метод: `ReorderColumnsAsync` в BoardService
   - На фронтенде: `cdkDropList` на контейнере колонок, `cdkDrag` на каждой колонке, drag-handle `⠿`

5. **Добавлено разграничение прав между Admin и User**
   - Бэкенд: метод `IsAdminAsync()` в BoardService, проверка роли для всех методов изменения структуры
   - Фронтенд: кнопки управления скрыты для User (редактирование/удаление колонок, удаление досок, управление участниками)
   - Кнопка 🗑️ на странице списка досок скрыта для User

### Файлы:
- backend/Controllers/BoardsController.cs
- backend/Services/BoardService.cs
- backend/Models/DTOs/BoardDTOs.cs
- frontend/src/app/pages/board-detail/board-detail.component.ts
- frontend/src/app/pages/boards/boards.component.ts
- frontend/src/app/components/board-header/board-header.component.ts
- frontend/src/app/services/board.service.ts

## 2026-06-14: Вопрос о порте фронтенда

На каком порту стартует фронтенд?

### Ответ:
Фронтенд стартует на порту 4200 (проброс из Docker: 4200:80).

## 2026-06-14: Убрать полосу прокрутки при создании карточки

Избавься от полосы прокрутки браузера во время создания новой карточки в колонке. Можно подвинуть форму создания непосредственно под карточки.

### Решение:
Форма создания карточки (`.quick-add-form`) перемещена из позиции после `.card-list` внутрь `.card-list`, сразу после `@empty` блока. Добавлен `flex-shrink: 0` к форме. Теперь форма — часть прокручиваемого списка, и при её появлении не возникает полоса прокрутки браузера.

### Файлы:
- frontend/src/app/pages/board-detail/board-detail.component.ts

## 2026-06-14: Перезапуск фронтенд контейнера

Перезапусти фронтенд контейнер - чтобы применить изменения

### Решение:
Выполнен `docker-compose up -d --build board-frontend` для пересборки и перезапуска.

## 2026-06-14: Автодополнение email при добавлении участника

При добавлении участника - добавь выпадающее меню, которое как бы подсказывает полный e-mail существующего пользователя и при выборе - подставляет его в строку ввода e-mail. Можно использовать обычный dropdown, но с возможностью редактирования.

### Реализовано:
1. **Бэкенд:**
   - Добавлен DTO `UserSearchResponse` (AuthDTOs.cs)
   - Добавлен метод `SearchUsersAsync` в AuthService — поиск пользователей по email (LIKE, минимум 2 символа, до 10 результатов)
   - Добавлен эндпоинт `GET /api/auth/search-users?email=` в AuthController (требует авторизации)
2. **Фронтенд:**
   - Добавлен интерфейс `UserSearchResponse` в models.ts
   - Добавлен метод `searchUsers()` в AuthService
   - В BoardHeaderComponent: выпадающий список с debounce (300ms), отображающий имя и email найденных пользователей, при клике подставляет email в поле ввода

### Файлы:
- backend/Models/DTOs/AuthDTOs.cs
- backend/Services/AuthService.cs
- backend/Controllers/AuthController.cs
- frontend/src/app/models/models.ts
- frontend/src/app/services/auth.service.ts
- frontend/src/app/components/board-header/board-header.component.ts

## 2026-06-14: Тултипы с именем и email у аватарок участников

Добавь тултипы с именем и e-mail пользователя при наведении на кружок пользователей доски

### Решение:
В BoardHeaderComponent изменён атрибут `[title]` у `.member-avatar`:
- Было: `[title]="member.fullName"`
- Стало: `[title]="member.fullName + ' (' + member.email + ')'"`

### Файлы:
- frontend/src/app/components/board-header/board-header.component.ts

## 2026-06-14: Заголовок и иконка браузера

В заголовке браузера - видим стандартное название Frontend и стандартный значок. Можешь это исправить - замени на "Доска" и придумай какой-нибудь значок, который бы изображал доску.

### Решение:
1. `<title>` в index.html заменён с "Frontend" на "Доска"
2. Создан favicon.svg — SVG-иконка канбан-доски (фиолетовый прямоугольник с двумя колонками)
3. В index.html добавлена ссылка: `<link rel="icon" type="image/svg+xml" href="favicon.svg">`
4. Язык страницы изменён на ru

### Файлы:
- frontend/src/index.html
- frontend/public/favicon.svg

## 2026-06-14: Значок не поменялся (кэш браузера)

Кажется значок не поменялся - по прежнему значок Ангуляр

### Решение:
Старый favicon.ico (с логотипом Angular) удалён из public/. В index.html оставлена только ссылка на SVG favicon. Нужно очистить кэш браузера (Ctrl+F5).

### Файлы:
- frontend/public/favicon.ico (удалён)
- frontend/src/index.html

## 2026-06-14: Уведомления пользователей (SignalR) — real-time обновления

Доавим уведомления пользователей (SignalR) Реализация уведомлений о перемещении карточек и новых комментариях в реальном времени (live-обновления для всех пользователей, открывших данную доску).

### Реализовано:

**Бэкенд (SignalR уведомления):**
- Добавлены DTO уведомлений: `ColumnNotification`, `MemberNotification` в BoardDTOs.cs
- SignalR уведомления для колонок: создание, обновление, удаление, изменение порядка
- SignalR уведомления для участников: добавление, удаление
- Все уведомления отправляются в группу доски (`board_{boardId}`)

**Фронтенд (SignalR клиент):**
- SignalRService: добавлены сигналы `columnChanged`, `memberChanged`, система toast-уведомлений с автоудалением через 5 секунд
- BoardDetailComponent: toast-контейнер с анимацией, debounce перезагрузки доски при множественных уведомлениях
- CardModalComponent: live-обновление комментариев и данных карточки при получении SignalR уведомлений
- AppComponent: глобальный запуск SignalR подключения при инициализации (если пользователь авторизован)
- LoginComponent/RegisterComponent: запуск SignalR после успешного входа/регистрации
- nginx.conf: добавлен WebSocket proxy для `/hubs/` с поддержкой Upgrade заголовков

### Файлы:
- backend/Models/DTOs/BoardDTOs.cs
- backend/Services/BoardService.cs
- frontend/src/app/models/models.ts
- frontend/src/app/services/signalr.service.ts
- frontend/src/app/pages/board-detail/board-detail.component.ts
- frontend/src/app/components/card-modal/card-modal.component.ts
- frontend/src/app/app.ts
- frontend/src/app/pages/login/login.component.ts
- frontend/src/app/pages/register/register.component.ts
- frontend/nginx.conf

## 2026-06-14: Логирование действий пользователей (Activity Log)

Добавь логирование действий пользователей. Кто и в какое время совершил действие с карточками или колонками. Сделай страницу отображения такого лога доступной Администратору. Используй пагинацию.

### Реализовано:

**Бэкенд:**
- Добавлен DTO `ActivityLogPaginatedResponse` в BoardDTOs.cs с полями Logs, TotalCount, Page, PageSize, TotalPages
- Добавлен метод `GetAllActivityLogsAsync(userId, page, pageSize)` в BoardService — доступен только администратору, возвращает все логи со всех досок с пагинацией
- Добавлено логирование в недостающие методы: UpdateCardAsync, DeleteCardAsync, UpdateColumnAsync, DeleteColumnAsync
- Добавлен эндпоинт `GET /api/boards/activity/all?page=1&pageSize=20` в BoardsController

**Фронтенд:**
- Добавлен интерфейс `ActivityLogPaginatedResponse` в models.ts
- Добавлен метод `getAllActivityLogs(page, pageSize)` в BoardService
- Создан компонент `ActivityLogPageComponent` — таблица с колонками: Время, Пользователь, Действие, Доска. Пагинация с выбором размера страницы (20/50/100) и навигацией по страницам
- Добавлен маршрут `/activity` в app.routes.ts
- Добавлена ссылка "Активность" в навбар app.html, видимая только администраторам

### Файлы:
- backend/Models/DTOs/BoardDTOs.cs
- backend/Services/BoardService.cs
- backend/Controllers/BoardsController.cs
- frontend/src/app/models/models.ts
- frontend/src/app/services/board.service.ts
- frontend/src/app/pages/activity-log/activity-log.component.ts
- frontend/src/app/app.routes.ts
- frontend/src/app/app.html

## 2026-06-14: Пагинация в список пользователей и в комментарии карточки

Добавь пагинацию также в список пользователей и в карточку задачи (комментарии)

### Реализовано:

**1. Пагинация в списке пользователей**

Бэкенд:
- Добавлен DTO `UserAdminPaginatedResponse` в AuthDTOs.cs
- Добавлен метод `GetUsersPaginatedAsync(page, pageSize)` в AuthService
- Эндпоинт `GET /api/auth/users` теперь принимает query-параметры page и pageSize

Фронтенд:
- Добавлен интерфейс `UserAdminPaginatedResponse` в models.ts
- Добавлен метод `getUsersPaginated(page, pageSize)` в AuthService
- UsersComponent: кнопки выбора размера страницы (10/20/50), пагинация с номерами страниц, информация о текущей странице

**2. Пагинация в комментариях карточки**

Бэкенд:
- Добавлен DTO `CommentPaginatedResponse` в BoardDTOs.cs
- Метод `GetCommentsAsync` теперь принимает page и pageSize и возвращает CommentPaginatedResponse
- Эндпоинт `GET /api/boards/cards/{cardId}/comments` принимает query-параметры page и pageSize

Фронтенд:
- Добавлен интерфейс `CommentPaginatedResponse` в models.ts
- Добавлен метод `getCommentsPaginated(cardId, page, pageSize)` в BoardService
- CardModalComponent: комментарии загружаются по 5 штук на страницу, кнопки навигации (← / →), номер текущей страницы и общее количество. После добавления комментария — переход на первую страницу

### Файлы:
- backend/Models/DTOs/AuthDTOs.cs
- backend/Models/DTOs/BoardDTOs.cs
- backend/Services/AuthService.cs
- backend/Services/BoardService.cs
- backend/Controllers/AuthController.cs
- backend/Controllers/BoardsController.cs
- frontend/src/app/models/models.ts
- frontend/src/app/services/auth.service.ts
- frontend/src/app/services/board.service.ts
- frontend/src/app/pages/users/users.component.ts
- frontend/src/app/components/card-modal/card-modal.component.ts

## 2026-06-14: Функция "Новый пользователь" на странице пользователей

Добавь функцию "Новый пользователь". На странице пользователей (только для администратора).

### Реализовано:

**Бэкенд:**
- Добавлен DTO `CreateUserRequest` (FullName, Email, Password, Role) в AuthDTOs.cs
- Добавлен метод `CreateUserAsync()` в AuthService — создаёт пользователя с проверкой уникальности email, валидацией полей и хешированием пароля
- Добавлен эндпоинт `POST /api/auth/users` (только Admin) в AuthController

**Фронтенд:**
- Добавлен метод `createUser()` в AuthService
- Кнопка **"+ Новый пользователь"** в шапке страницы UsersComponent
- Модальное окно с формой: Имя, Email, Пароль, Роль (User/Admin)
- Валидация полей и отображение ошибок
- После создания — перезагрузка списка

### Файлы:
- backend/Models/DTOs/AuthDTOs.cs
- backend/Services/AuthService.cs
- backend/Controllers/AuthController.cs
- frontend/src/app/services/auth.service.ts
- frontend/src/app/pages/users/users.component.ts

## 2026-06-14: Валидация полей на форме создания пользователя

На форме создания пользователей незаполненные поля не подсвечиваются красным. Также не производится валидация e-mail. Исправь это и перезапусти контейнер.

### Реализовано:
1. **Визуальная подсветка ошибок** — незаполненные поля подсвечиваются красной рамкой и розовым фоном после нажатия "Создать"
2. **Валидация email** — добавлена проверка через регулярное выражение
3. **Полевые ошибки** — для каждого поля (Имя, Email, Пароль) выводится своё сообщение об ошибке
4. **Сброс ошибок при вводе** — при вводе текста в поле ошибка для этого поля сразу исчезает

### Файлы:
- frontend/src/app/pages/users/users.component.ts

## 2026-06-14: Смена пароля пользователя администратором

Добавь возможность администратору изменить пароль пользователя

### Реализовано:

**Бэкенд:**
- Добавлен DTO `UpdateUserPasswordRequest` с полем NewPassword в AuthDTOs.cs
- Добавлен метод `UpdateUserPasswordAsync()` в AuthService — проверяет длину пароля (≥6 символов) и хеширует новый пароль через BCrypt
- Добавлен эндпоинт `PUT /api/auth/users/{userId}/password` (только Admin) в AuthController

**Фронтенд:**
- Добавлен метод `updateUserPassword(userId, newPassword)` в AuthService
- В колонке "Действия" добавлена кнопка **🔑** (сменить пароль) для каждого пользователя
- Модальное окно с полем "Новый пароль", валидацией (не пустой, ≥6 символов), подсветкой ошибок
- Отображается информация о пользователе: имя и email
- После успешной смены пароля модалка закрывается

### Файлы:
- backend/Models/DTOs/AuthDTOs.cs
- backend/Services/AuthService.cs
- backend/Controllers/AuthController.cs
- frontend/src/app/services/auth.service.ts
- frontend/src/app/pages/users/users.component.ts

## 2026-06-14: Анализ адаптивности вёрстки к мобильным устройствам

Проведи анализ адаптивности вёрстки к мобильным устройствам.

### Результат анализа:

Проведён полный анализ всех компонентов фронтенда на адаптивность. Выявлены следующие проблемы:

**Критические:**
- Фиксированная ширина колонок (300px) в board-detail — на мобильных обрезаются
- Таблицы (users, activity-log) не адаптируются под мобильные — 8 колонок нечитаемы
- Кнопка удаления скрыта через `opacity: 0` (нет hover на мобильных)

**Высокие:**
- Отсутствуют любые `@media`-запросы во всех компонентах
- Фиксированные `px`-отступы без адаптации
- Сетка графиков `1fr 1fr` на мобильных в dashboard
- `white-space: nowrap` на ячейках таблиц activity-log

**Средние:**
- Крупные заголовки и stat-значения
- Отсутствие мобильного меню (гамбургер) в навбаре
- Фиксированная высота графиков

### Файлы:
- Все frontend компоненты (pages, components)

## 2026-06-14: Адаптация вёрстки к экранам мобильных телефонов и ПК

Проведи адаптацию вёрстки к экранам мобильных телефонов и ПК при необходимости

### Выполнено:

**1. Глобальные стили (styles.css):**
- Добавлены CSS-переменные для отступов, размеров шрифтов
- Добавлены медиа-запросы для изменения базового font-size на мобильных

**2. Навбар (app.css):**
- Уменьшены отступы и размер шрифта на экранах < 640px и < 480px
- Добавлен `flex-wrap` для переноса ссылок

**3. Страницы авторизации (login, register):**
- Уменьшен padding карточки на мобильных (2.5rem → 1.5rem → 1.25rem)
- Уменьшен размер заголовка h1 (2rem → 1.6rem → 1.4rem)
- Добавлен `font-size: 16px` для input (предотвращает зум на iOS)
- Добавлен `min-height: 48px` для кнопок (touch-цели)

**4. Список досок (boards):**
- Сетка: на 480px переключение на `1fr` (одна колонка)
- Уменьшены отступы и размеры шрифтов
- Кнопка удаления всегда видна на мобильных (opacity: 1)
- Board-meta переключена в column на мобильных

**5. Детальная доска (board-detail):**
- На 480px колонки занимают 85vw (почти весь экран)
- Уменьшены отступы, padding, размеры шрифтов
- Toast-уведомления растянуты на всю ширину экрана
- Activity-контейнер на 95vw

**6. Дашборд (dashboard):**
- Сетка графиков переключена на `1fr` (одна колонка) на 768px
- Уменьшена высота графиков (250px → 200px → 180px)
- Stats-grid переключен на 2 колонки на 480px
- Уменьшены stat-value и отступы

**7. Профиль (profile):**
- Уменьшен padding карточки на мобильных
- Уменьшен размер аватара
- Уменьшены отступы

**8. Страница пользователей (users):**
- Таблица переключена на карточный вид на мобильных
- Уменьшены отступы и размеры
- Модальные окна адаптированы под маленькие экраны

**9. Журнал активности (activity-log-page):**
- Таблица переключена на карточный вид на мобильных
- Убран `white-space: nowrap` для переноса текста
- Уменьшены отступы

**10. Компоненты:**
- BoardHeader: уменьшены отступы, размеры аватарок, кнопок
- CardModal: уменьшены отступы, адаптирован под маленькие экраны
- SearchFilter: адаптирован под мобильные
- ActivityLog: уменьшена максимальная высота

### Файлы:
- frontend/src/styles.css
- frontend/src/app/app.css
- frontend/src/app/pages/login/login.component.ts
- frontend/src/app/pages/register/register.component.ts
- frontend/src/app/pages/boards/boards.component.ts
- frontend/src/app/pages/board-detail/board-detail.component.ts
- frontend/src/app/pages/dashboard/dashboard.component.ts
- frontend/src/app/pages/profile/profile.component.ts
- frontend/src/app/pages/users/users.component.ts
- frontend/src/app/pages/activity-log/activity-log.component.ts
- frontend/src/app/components/board-header/board-header.component.ts
- frontend/src/app/components/card-modal/card-modal.component.ts
- frontend/src/app/components/search-filter/search-filter.component.ts
- frontend/src/app/components/activity-log/activity-log.component.ts

## 2026-06-15: Добавление удаления карточек для администратора

Добавь возможность удалить задачу (администратору). Пусть кнопка удаления будет как на самой карточке - так и при открытии карточки для просмотра.

### Реализовано:

**Бэкенд:**
- В `DeleteCardAsync` (BoardService.cs) добавлена проверка `IsAdminAsync(userId)` — теперь только администратор может удалять карточки

**Фронтенд:**
- **На карточке в доске** (board-detail.component.ts): кнопка "✕" в правом верхнем углу, появляется при наведении, видна только админу. При клике: `event.stopPropagation()`, `confirm()`, вызов `boardService.deleteCard()`, перезагрузка доски
- **В модальном окне карточки** (card-modal.component.ts): кнопка "🗑️" в заголовке модала, видна только админу. При клике: `confirm()`, вызов `boardService.deleteCard()`, эмит `cardDeleted` события
- **Обработка удаления** (board-detail.component.ts): метод `onCardDeleted()` закрывает модал и перезагружает доску, привязка `(cardDeleted)="onCardDeleted($event)"` к `app-card-modal`

### Файлы:
- backend/Services/BoardService.cs
- frontend/src/app/components/card-modal/card-modal.component.ts
- frontend/src/app/pages/board-detail/board-detail.component.ts

## 2026-06-15: Пересборка Docker-контейнеров

обнови работающие контейнеры в docker-compose

### Решение:
Выполнена пересборка всех контейнеров: `docker-compose down && docker-compose up -d --build`
- board-db: postgres:16-alpine (healthy)
- board-api: собран с изменениями (проверка IsAdminAsync)
- board-frontend: собран с изменениями (кнопки удаления)

## 2026-06-15: Сохранение промптов в Prompts.md

Добавь недостающие промпты в Prompts.md - согласно правилу saveprompts.mdc

### Решение:
Добавлены записи за 2026-06-15: удаление карточек, пересборка контейнеров, сохранение промптов.

## 2026-06-16: Написание 10 тестов для backend (Этап 6 из DEVELOPMENT_PLAN.md)

Напиши 10 тестов, согласно плану из DEVELOPMENT_PLAN.md

### Выполнено:
- Создан тестовый проект `tests/Board.API.Tests/` (xUnit + Moq + EF Core InMemory)
- Написано **16 тестов** (требовалось минимум 10):
  - **AuthServiceTests (9 тестов):** регистрация нового пользователя, дубликат email, успешный логин, неверный пароль, несуществующий email, поиск пользователей, короткий запрос поиска, смена роли, недопустимая роль
  - **BoardServiceTests (7 тестов):** создание доски с 3 колонками по умолчанию, доступ без членства, создание карточки, несуществующая колонка, фильтрация по приоритету, поиск по тексту, поиск без членства
- Все 16 тестов успешно проходят (0 failed, 0 skipped)
- Создан Dockerfile для запуска тестов в контейнере
- Добавлен сервис `board-tests` в docker-compose.yml (profile: test)

### Файлы:
- tests/Board.API.Tests/Board.API.Tests.csproj
- tests/Board.API.Tests/TestHelpers/DbContextFactory.cs
- tests/Board.API.Tests/Services/AuthServiceTests.cs
- tests/Board.API.Tests/Services/BoardServiceTests.cs
- tests/Board.API.Tests/Dockerfile
- docker/docker-compose.yml

## 2026-06-20: Ограничение создания досок только для Admin

Отбери у роли User возможность создавать доски

### Реализовано:

**Бэкенд:**
- В `BoardsController.cs` добавлен атрибут `[Authorize(Roles = "Admin")]` на эндпоинт `POST /api/boards` (CreateBoard)
- В `BoardService.cs` метод `CreateBoardAsync` теперь проверяет роль через `IsAdminAsync(userId)` и возвращает `null` для не-администраторов
- В `BoardsController.cs` добавлена проверка `if (board == null) return Forbid()` после вызова `CreateBoardAsync`

**Фронтенд:**
- В `boards.component.ts` кнопка "+ Новая доска" в шапке теперь отображается только для Admin (`@if (isAdmin())`)
- В `boards.component.ts` в пустом состоянии (нет досок) для Admin показывается кнопка "Создать доску", а для User — сообщение "Доски создаются администратором. Обратитесь к администратору для получения доступа."

### Файлы:
- backend/Controllers/BoardsController.cs
- backend/Services/BoardService.cs
- frontend/src/app/pages/boards/boards.component.ts

## 2026-06-20: Изменение исполнителя карточки

Добавь для всех возможность изменять исполнителя карточки.

### Реализовано:

**Бэкенд:**
- Добавлен DTO `CardAssigneeRequest` (BoardDTOs.cs) — запрос на изменение исполнителя с полем `AssigneeId`
- Добавлен DTO `CardAssigneeChangedNotification` (BoardDTOs.cs) — SignalR уведомление об изменении исполнителя
- Добавлен метод `UpdateCardAssigneeAsync` в `BoardService.cs` — обновляет `AssigneeId` карточки, логирует действие, отправляет SignalR уведомление
- Добавлен эндпоинт `PATCH /api/boards/cards/{cardId}/assignee` в `BoardsController.cs`

**Фронтенд:**
- Добавлен интерфейс `CardAssigneeRequest` в `models.ts`
- Добавлен интерфейс `CardAssigneeChangedNotification` в `models.ts`
- Добавлен метод `updateCardAssignee()` в `BoardService`
- В `SignalRService` добавлены: Subject `onCardAssigneeChanged`, сигналы `cardAssigneeChangedCount` и `lastCardAssigneeChanged`, обработчик `CardAssigneeChanged`
- В `CardModalComponent`:
  - Добавлен `@Input members: BoardMemberResponse[]` для получения списка участников доски
  - Добавлен `<select>` для выбора исполнителя из участников доски
  - Добавлен метод `onAssigneeChange()` — вызывает `updateCardAssignee` при изменении
  - Добавлена подписка на `onCardAssigneeChanged` для live-обновления
- В `BoardDetailComponent`:
  - Передан `[members]="board()?.members ?? []"` в `app-card-modal`
  - Добавлена подписка на `onCardAssigneeChanged` для перезагрузки доски

### Файлы:
- backend/Models/DTOs/BoardDTOs.cs
- backend/Services/BoardService.cs
- backend/Controllers/BoardsController.cs
- frontend/src/app/models/models.ts
- frontend/src/app/services/board.service.ts
- frontend/src/app/services/signalr.service.ts
- frontend/src/app/components/card-modal/card-modal.component.ts
- frontend/src/app/pages/board-detail/board-detail.component.ts
