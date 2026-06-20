namespace Board.API.Models.DTOs;

// --- Board DTOs ---
public class BoardRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class BoardResponse
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<BoardColumnResponse> Columns { get; set; } = new();
    public List<BoardMemberResponse> Members { get; set; } = new();
}

public class BoardListResponse
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public int ColumnCount { get; set; }
    public int MemberCount { get; set; }
}

// --- Column DTOs ---
public class BoardColumnRequest
{
    public string Title { get; set; } = string.Empty;
    public int Position { get; set; }
}

public class ReorderColumnsRequest
{
    public List<ColumnOrderItem> Columns { get; set; } = new();
}

public class ColumnOrderItem
{
    public int Id { get; set; }
    public int Position { get; set; }
}

public class BoardColumnResponse
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public int Position { get; set; }
    public int BoardId { get; set; }
    public List<CardResponse> Cards { get; set; } = new();
}

// --- Card DTOs ---
public class CardRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Priority { get; set; } = "medium";
    public DateTime? DueDate { get; set; }
    public int Position { get; set; }
    public int BoardColumnId { get; set; }
    public int? AssigneeId { get; set; }
    public List<int> TagIds { get; set; } = new();
}

public class CardMoveRequest
{
    public int BoardColumnId { get; set; }
    public int Position { get; set; }
}

public class CardResponse
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Priority { get; set; } = string.Empty;
    public DateTime? DueDate { get; set; }
    public int Position { get; set; }
    public int BoardColumnId { get; set; }
    public int? AssigneeId { get; set; }
    public string? AssigneeName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<TagResponse> Tags { get; set; } = new();
    public int CommentCount { get; set; }
}

// --- Comment DTOs ---
public class CommentRequest
{
    public string Content { get; set; } = string.Empty;
}

public class CommentResponse
{
    public int Id { get; set; }
    public string Content { get; set; } = string.Empty;
    public int CardId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

// --- Tag DTOs ---
public class TagRequest
{
    public string Name { get; set; } = string.Empty;
    public string Color { get; set; } = "#3B82F6";
}

public class TagResponse
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Color { get; set; } = string.Empty;
}

// --- BoardMember DTOs ---
public class AddMemberRequest
{
    public string Email { get; set; } = string.Empty;
}

public class BoardMemberResponse
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public DateTime JoinedAt { get; set; }
}

// --- ActivityLog DTOs ---
public class ActivityLogResponse
{
    public int Id { get; set; }
    public string Action { get; set; } = string.Empty;
    public int BoardId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public int? CardId { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>
/// Запрос на изменение исполнителя карточки
/// </summary>
public class CardAssigneeRequest
{
    public int? AssigneeId { get; set; }
}

// ==================== SignalR Уведомления ====================

/// <summary>
/// Уведомление о перемещении карточки
/// </summary>
public class CardMovedNotification
{
    public int CardId { get; set; }
    public string CardTitle { get; set; } = string.Empty;
    public int FromColumnId { get; set; }
    public string FromColumnTitle { get; set; } = string.Empty;
    public int ToColumnId { get; set; }
    public string ToColumnTitle { get; set; } = string.Empty;
    public int NewPosition { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public int BoardId { get; set; }
    public DateTime Timestamp { get; set; }
}

/// <summary>
/// Уведомление о новом комментарии
/// </summary>
public class CommentAddedNotification
{
    public int CommentId { get; set; }
    public string Content { get; set; } = string.Empty;
    public int CardId { get; set; }
    public string CardTitle { get; set; } = string.Empty;
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public int BoardId { get; set; }
    public DateTime Timestamp { get; set; }
}

/// <summary>
/// Уведомление о создании/обновлении карточки
/// </summary>
public class CardUpdatedNotification
{
    public int CardId { get; set; }
    public string CardTitle { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty; // "created", "updated", "deleted"
    public int BoardId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; }
}

/// <summary>
/// Уведомление об изменении исполнителя карточки
/// </summary>
public class CardAssigneeChangedNotification
{
    public int CardId { get; set; }
    public string CardTitle { get; set; } = string.Empty;
    public int? OldAssigneeId { get; set; }
    public string? OldAssigneeName { get; set; }
    public int? NewAssigneeId { get; set; }
    public string? NewAssigneeName { get; set; }
    public int BoardId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; }
}

/// <summary>
/// Уведомление об изменении колонки
/// </summary>
public class ColumnNotification
{
    public int ColumnId { get; set; }
    public string ColumnTitle { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty; // "created", "updated", "deleted", "reordered"
    public int BoardId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; }
}

/// <summary>
/// Уведомление об изменении участников доски
/// </summary>
public class MemberNotification
{
    public int MemberUserId { get; set; }
    public string MemberName { get; set; } = string.Empty;
    public string MemberEmail { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty; // "added", "removed"
    public int BoardId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; }
}

// ==================== Comment (с пагинацией) ====================

/// <summary>
/// Ответ со списком комментариев с пагинацией
/// </summary>
public class CommentPaginatedResponse
{
    public List<CommentResponse> Comments { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages { get; set; }
}

// ==================== Activity Log (глобальный, с пагинацией) ====================

/// <summary>
/// Ответ со списком логов активности с пагинацией (для администратора)
/// </summary>
public class ActivityLogPaginatedResponse
{
    public List<ActivityLogResponse> Logs { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages { get; set; }
}

// ==================== Поиск и фильтрация ====================

/// <summary>
/// Запрос на поиск и фильтрацию карточек
/// </summary>
public class CardSearchRequest
{
    /// <summary>Текст для поиска по заголовку и описанию</summary>
    public string? SearchText { get; set; }

    /// <summary>Фильтр по приоритету: low, medium, high, urgent</summary>
    public string? Priority { get; set; }

    /// <summary>Фильтр по ID исполнителя</summary>
    public int? AssigneeId { get; set; }

    /// <summary>Фильтр по ID тегов</summary>
    public List<int>? TagIds { get; set; }

    /// <summary>Фильтр по ID колонки</summary>
    public int? ColumnId { get; set; }

    /// <summary>Фильтр по ID доски (обязательный)</summary>
    public int BoardId { get; set; }

    /// <summary>Сортировка: "created", "updated", "priority", "dueDate"</summary>
    public string? SortBy { get; set; }

    /// <summary>Направление сортировки: "asc" или "desc"</summary>
    public string? SortDirection { get; set; } = "desc";

    /// <summary>Страница (начиная с 1)</summary>
    public int Page { get; set; } = 1;

    /// <summary>Размер страницы</summary>
    public int PageSize { get; set; } = 20;
}

/// <summary>
/// Результат поиска карточек с пагинацией
/// </summary>
public class CardSearchResponse
{
    public List<CardResponse> Cards { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages { get; set; }
}