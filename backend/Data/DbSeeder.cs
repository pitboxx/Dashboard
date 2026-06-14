using Board.API.Models;
using Microsoft.EntityFrameworkCore;

namespace Board.API.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        // Проверка, есть ли уже данные
        if (await db.Users.AnyAsync())
            return;

        // --- Пользователи ---
        var admin = new User
        {
            FullName = "Администратор",
            Email = "admin@board.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin123"),
            Role = "Admin",
            CreatedAt = DateTime.UtcNow
        };

        var user = new User
        {
            FullName = "Иван Петров",
            Email = "user@board.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("User123"),
            Role = "User",
            CreatedAt = DateTime.UtcNow
        };

        var user2 = new User
        {
            FullName = "Мария Сидорова",
            Email = "maria@board.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("User123"),
            Role = "User",
            CreatedAt = DateTime.UtcNow
        };

        db.Users.AddRange(admin, user, user2);
        await db.SaveChangesAsync();

        // --- Теги ---
        var tags = new List<Tag>
        {
            new() { Name = "Frontend", Color = "#3B82F6" },
            new() { Name = "Backend", Color = "#10B981" },
            new() { Name = "Bug", Color = "#EF4444" },
            new() { Name = "Feature", Color = "#8B5CF6" },
            new() { Name = "Documentation", Color = "#F59E0B" },
            new() { Name = "Design", Color = "#EC4899" }
        };
        db.Tags.AddRange(tags);
        await db.SaveChangesAsync();

        // --- Доски ---
        var board1 = new BoardModel
        {
            Title = "Разработка платформы",
            Description = "Основная доска для разработки платформы управления задачами",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var board2 = new BoardModel
        {
            Title = "Маркетинг и продажи",
            Description = "Задачи по маркетингу и привлечению клиентов",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.Boards.AddRange(board1, board2);
        await db.SaveChangesAsync();

        // --- Участники досок ---
        db.BoardMembers.AddRange(
            new BoardMember { BoardId = board1.Id, UserId = admin.Id, JoinedAt = DateTime.UtcNow },
            new BoardMember { BoardId = board1.Id, UserId = user.Id, JoinedAt = DateTime.UtcNow },
            new BoardMember { BoardId = board1.Id, UserId = user2.Id, JoinedAt = DateTime.UtcNow },
            new BoardMember { BoardId = board2.Id, UserId = admin.Id, JoinedAt = DateTime.UtcNow },
            new BoardMember { BoardId = board2.Id, UserId = user.Id, JoinedAt = DateTime.UtcNow }
        );
        await db.SaveChangesAsync();

        // --- Колонки для доски 1 ---
        var board1Columns = new List<BoardColumn>
        {
            new() { Title = "To Do", Position = 0, BoardId = board1.Id },
            new() { Title = "In Progress", Position = 1, BoardId = board1.Id },
            new() { Title = "Review", Position = 2, BoardId = board1.Id },
            new() { Title = "Done", Position = 3, BoardId = board1.Id }
        };
        db.BoardColumns.AddRange(board1Columns);
        await db.SaveChangesAsync();

        // --- Колонки для доски 2 ---
        var board2Columns = new List<BoardColumn>
        {
            new() { Title = "Идеи", Position = 0, BoardId = board2.Id },
            new() { Title = "В работе", Position = 1, BoardId = board2.Id },
            new() { Title = "Review", Position = 2, BoardId = board2.Id },
            new() { Title = "Завершено", Position = 3, BoardId = board2.Id }
        };
        db.BoardColumns.AddRange(board2Columns);
        await db.SaveChangesAsync();

        // --- Карточки для доски 1 ---
        var cards = new List<Card>
        {
            // To Do
            new() { Title = "Разработать компонент авторизации", Description = "Создать форму логина и регистрации на Angular с валидацией", Priority = "high", Position = 0, BoardColumnId = board1Columns[0].Id, AssigneeId = user.Id },
            new() { Title = "Настроить CI/CD pipeline", Description = "Добавить GitHub Actions для автоматической сборки и тестирования", Priority = "medium", Position = 1, BoardColumnId = board1Columns[0].Id, AssigneeId = admin.Id },
            new() { Title = "Написать документацию API", Description = "Документировать все эндпоинты в Swagger", Priority = "low", Position = 2, BoardColumnId = board1Columns[0].Id },
            new() { Title = "Добавить поддержку Markdown", Description = "Реализовать рендеринг Markdown в описании карточек", Priority = "medium", Position = 3, BoardColumnId = board1Columns[0].Id, AssigneeId = user2.Id },
            new() { Title = "Создать страницу профиля", Description = "Отображение информации о пользователе и его задач", Priority = "low", Position = 4, BoardColumnId = board1Columns[0].Id, AssigneeId = user.Id },
            new() { Title = "Реализовать пагинацию", Description = "Добавить пагинацию для списков карточек и комментариев", Priority = "medium", Position = 5, BoardColumnId = board1Columns[0].Id },
            // In Progress
            new() { Title = "Интеграция SignalR", Description = "Подключить real-time уведомления для обновления досок", Priority = "high", Position = 0, BoardColumnId = board1Columns[1].Id, AssigneeId = user.Id },
            new() { Title = "Drag-and-drop карточек", Description = "Реализовать перемещение карточек между колонками с помощью Angular CDK", Priority = "high", Position = 1, BoardColumnId = board1Columns[1].Id, AssigneeId = user2.Id },
            new() { Title = "Фильтрация по приоритету", Description = "Добавить возможность фильтровать карточки по уровню приоритета", Priority = "medium", Position = 2, BoardColumnId = board1Columns[1].Id },
            // Review
            new() { Title = "Рефакторинг AuthService", Description = "Вынести логику JWT в отдельный сервис", Priority = "medium", Position = 0, BoardColumnId = board1Columns[2].Id, AssigneeId = admin.Id },
            new() { Title = "Оптимизация запросов к БД", Description = "Добавить индексы и оптимизировать Include/ThenInclude", Priority = "high", Position = 1, BoardColumnId = board1Columns[2].Id, AssigneeId = user2.Id },
            // Done
            new() { Title = "Настройка Docker Compose", Description = "Настроить запуск всех сервисов через docker compose", Priority = "high", Position = 0, BoardColumnId = board1Columns[3].Id, AssigneeId = admin.Id },
            new() { Title = "Создать базовую структуру Angular", Description = "Инициализировать проект Angular и настроить маршрутизацию", Priority = "high", Position = 1, BoardColumnId = board1Columns[3].Id, AssigneeId = user.Id },
            new() { Title = "Настроить PostgreSQL", Description = "Подключить PostgreSQL и создать начальную миграцию", Priority = "high", Position = 2, BoardColumnId = board1Columns[3].Id, AssigneeId = admin.Id }
        };
        db.Cards.AddRange(cards);
        await db.SaveChangesAsync();

        // --- Карточки для доски 2 ---
        var board2Cards = new List<Card>
        {
            new() { Title = "Запустить рекламную кампанию", Description = "Настроить таргетированную рекламу в соцсетях", Priority = "urgent", Position = 0, BoardColumnId = board2Columns[0].Id, AssigneeId = user.Id },
            new() { Title = "Подготовить презентацию", Description = "Создать презентацию продукта для потенциальных клиентов", Priority = "high", Position = 1, BoardColumnId = board2Columns[0].Id },
            new() { Title = "Собрать отзывы клиентов", Description = "Провести опрос среди первых пользователей", Priority = "medium", Position = 0, BoardColumnId = board2Columns[1].Id, AssigneeId = user.Id },
            new() { Title = "Анализ конкурентов", Description = "Исследовать конкурентные решения на рынке", Priority = "medium", Position = 1, BoardColumnId = board2Columns[1].Id },
            new() { Title = "Создать лендинг", Description = "Разработать посадочную страницу продукта", Priority = "high", Position = 2, BoardColumnId = board2Columns[1].Id, AssigneeId = user2.Id },
            new() { Title = "Проверить макеты лендинга", Description = "Согласовать дизайн с командой перед публикацией", Priority = "medium", Position = 0, BoardColumnId = board2Columns[2].Id, AssigneeId = user2.Id },
            new() { Title = "SEO оптимизация", Description = "Провести базовую SEO оптимизацию сайта", Priority = "low", Position = 0, BoardColumnId = board2Columns[3].Id },
            new() { Title = "Написать статьи для блога", Description = "Подготовить серию статей о продукте", Priority = "low", Position = 1, BoardColumnId = board2Columns[3].Id }
        };
        db.Cards.AddRange(board2Cards);
        await db.SaveChangesAsync();

        // --- Теги для карточек ---
        db.CardTags.AddRange(
            // Доска 1
            new CardTag { CardId = cards[0].Id, TagId = tags[0].Id }, // Frontend
            new CardTag { CardId = cards[0].Id, TagId = tags[3].Id }, // Feature
            new CardTag { CardId = cards[1].Id, TagId = tags[1].Id }, // Backend
            new CardTag { CardId = cards[2].Id, TagId = tags[4].Id }, // Documentation
            new CardTag { CardId = cards[3].Id, TagId = tags[1].Id }, // Backend
            new CardTag { CardId = cards[3].Id, TagId = tags[3].Id }, // Feature
            new CardTag { CardId = cards[4].Id, TagId = tags[0].Id }, // Frontend
            new CardTag { CardId = cards[5].Id, TagId = tags[1].Id }, // Backend
            new CardTag { CardId = cards[6].Id, TagId = tags[1].Id }, // Backend
            new CardTag { CardId = cards[6].Id, TagId = tags[3].Id }, // Feature
            new CardTag { CardId = cards[7].Id, TagId = tags[0].Id }, // Frontend
            new CardTag { CardId = cards[7].Id, TagId = tags[3].Id }, // Feature
            new CardTag { CardId = cards[8].Id, TagId = tags[0].Id }, // Frontend
            new CardTag { CardId = cards[9].Id, TagId = tags[1].Id }, // Backend
            new CardTag { CardId = cards[10].Id, TagId = tags[1].Id }, // Backend
            new CardTag { CardId = cards[11].Id, TagId = tags[1].Id }, // Backend
            new CardTag { CardId = cards[12].Id, TagId = tags[0].Id }, // Frontend
            new CardTag { CardId = cards[13].Id, TagId = tags[1].Id }, // Backend
            // Доска 2
            new CardTag { CardId = board2Cards[0].Id, TagId = tags[5].Id }, // Design
            new CardTag { CardId = board2Cards[2].Id, TagId = tags[4].Id }, // Documentation
            new CardTag { CardId = board2Cards[4].Id, TagId = tags[5].Id }, // Design
            new CardTag { CardId = board2Cards[6].Id, TagId = tags[0].Id }, // Frontend
            new CardTag { CardId = board2Cards[6].Id, TagId = tags[5].Id }  // Design
        );
        await db.SaveChangesAsync();

        // --- Комментарии ---
        db.Comments.AddRange(
            new Comment { Content = "Нужно обсудить дизайн формы на созвоне", CardId = cards[0].Id, UserId = user2.Id },
            new Comment { Content = "Я уже начал работу, скоро будет первый вариант", CardId = cards[0].Id, UserId = user.Id },
            new Comment { Content = "Добавил базовую конфигурацию, нужно проверить", CardId = cards[1].Id, UserId = admin.Id },
            new Comment { Content = "Отличная идея! Могу помочь с примерами", CardId = cards[2].Id, UserId = user.Id },
            new Comment { Content = "SignalR работает, осталось подключить на фронте", CardId = cards[6].Id, UserId = user.Id },
            new Comment { Content = "Проверь, пожалуйста, мой PR", CardId = cards[7].Id, UserId = user2.Id },
            new Comment { Content = "Всё работает отлично, можно мержить", CardId = cards[9].Id, UserId = user.Id },
            new Comment { Content = "Добавил индексы на внешние ключи", CardId = cards[10].Id, UserId = user2.Id },
            new Comment { Content = "Готово! Можно запускать одной командой", CardId = cards[11].Id, UserId = admin.Id },
            new Comment { Content = "Нужно добавить информацию о ценах", CardId = board2Cards[1].Id, UserId = user.Id },
            new Comment { Content = "Уже собрал первые отзывы, всё положительно", CardId = board2Cards[2].Id, UserId = user.Id },
            new Comment { Content = "Макеты выглядят хорошо, нужно только поправить цвета", CardId = board2Cards[4].Id, UserId = user.Id },
            new Comment { Content = "Лендинг готов к публикации", CardId = board2Cards[6].Id, UserId = user2.Id }
        );
        await db.SaveChangesAsync();

        // --- Логи активности ---
        db.ActivityLogs.AddRange(
            new ActivityLog { Action = "Создал доску 'Разработка платформы'", BoardId = board1.Id, UserId = admin.Id },
            new ActivityLog { Action = "Создал доску 'Маркетинг и продажи'", BoardId = board2.Id, UserId = admin.Id },
            new ActivityLog { Action = "Добавил колонки в доску 'Разработка платформы'", BoardId = board1.Id, UserId = admin.Id },
            new ActivityLog { Action = "Добавил карточку 'Разработать компонент авторизации'", BoardId = board1.Id, UserId = user.Id, CardId = cards[0].Id },
            new ActivityLog { Action = "Добавил карточку 'Интеграция SignalR'", BoardId = board1.Id, UserId = user.Id, CardId = cards[6].Id },
            new ActivityLog { Action = "Добавил комментарий к карточке 'Разработать компонент авторизации'", BoardId = board1.Id, UserId = user2.Id, CardId = cards[0].Id },
            new ActivityLog { Action = "Добавил карточку 'Запустить рекламную кампанию'", BoardId = board2.Id, UserId = user.Id, CardId = board2Cards[0].Id }
        );
        await db.SaveChangesAsync();
    }
}