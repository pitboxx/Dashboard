using Board.API.Data;
using Board.API.Hubs;
using Board.API.Models;
using Board.API.Models.DTOs;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace Board.API.Services;

public class BoardService
{
    private readonly AppDbContext _context;
    private readonly IHubContext<BoardHub> _hubContext;

    public BoardService(AppDbContext context, IHubContext<BoardHub> hubContext)
    {
        _context = context;
        _hubContext = hubContext;
    }

    /// <summary>
    /// Проверяет, имеет ли пользователь роль Admin (глобальная роль в системе)
    /// </summary>
    private async Task<bool> IsAdminAsync(int userId)
    {
        var user = await _context.Users.FindAsync(userId);
        return user?.Role == "Admin";
    }

    // ==================== Boards ====================

    public async Task<List<BoardListResponse>> GetBoardsAsync(int userId)
    {
        return await _context.Boards
            .Where(b => b.Members.Any(m => m.UserId == userId))
            .Select(b => new BoardListResponse
            {
                Id = b.Id,
                Title = b.Title,
                Description = b.Description,
                CreatedAt = b.CreatedAt,
                UpdatedAt = b.UpdatedAt,
                ColumnCount = b.Columns.Count,
                MemberCount = b.Members.Count
            })
            .OrderByDescending(b => b.UpdatedAt)
            .ToListAsync();
    }

    public async Task<BoardResponse?> GetBoardByIdAsync(int boardId, int userId)
    {
        var board = await _context.Boards
            .Include(b => b.Columns.OrderBy(c => c.Position))
                .ThenInclude(col => col.Cards.OrderBy(c => c.Position))
                    .ThenInclude(c => c.Assignee)
            .Include(b => b.Columns)
                .ThenInclude(col => col.Cards)
                    .ThenInclude(c => c.CardTags)
                        .ThenInclude(ct => ct.Tag)
            .Include(b => b.Columns)
                .ThenInclude(col => col.Cards)
                    .ThenInclude(c => c.Comments)
            .Include(b => b.Members)
                .ThenInclude(m => m.User)
            .AsSplitQuery()
            .FirstOrDefaultAsync(b => b.Id == boardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
            return null;

        return MapToBoardResponse(board);
    }

    public async Task<BoardResponse?> CreateBoardAsync(BoardRequest request, int userId)
    {
        if (!await IsAdminAsync(userId))
            return null;

        var board = new BoardModel
        {
            Title = request.Title,
            Description = request.Description,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Boards.Add(board);
        await _context.SaveChangesAsync();

        // Добавляем создателя как участника
        _context.BoardMembers.Add(new BoardMember
        {
            BoardId = board.Id,
            UserId = userId,
            JoinedAt = DateTime.UtcNow
        });

        // Создаём колонки по умолчанию
        var defaultColumns = new List<BoardColumn>
        {
            new() { Title = "To Do", Position = 0, BoardId = board.Id },
            new() { Title = "In Progress", Position = 1, BoardId = board.Id },
            new() { Title = "Done", Position = 2, BoardId = board.Id }
        };
        _context.BoardColumns.AddRange(defaultColumns);

        // Логируем действие
        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Создал доску '{board.Title}'",
            BoardId = board.Id,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        return await GetBoardByIdAsync(board.Id, userId) ?? MapToBoardResponse(board, defaultColumns);
    }

    public async Task<BoardResponse?> UpdateBoardAsync(int boardId, BoardRequest request, int userId)
    {
        if (!await IsAdminAsync(userId))
            return null;

        var board = await _context.Boards
            .Include(b => b.Members)
            .FirstOrDefaultAsync(b => b.Id == boardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
            return null;

        board.Title = request.Title;
        board.Description = request.Description;
        board.UpdatedAt = DateTime.UtcNow;

        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Обновил доску '{board.Title}'",
            BoardId = board.Id,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();
        return await GetBoardByIdAsync(boardId, userId);
    }

    public async Task<bool> DeleteBoardAsync(int boardId, int userId)
    {
        if (!await IsAdminAsync(userId))
            return false;

        var board = await _context.Boards
            .Include(b => b.Members)
            .FirstOrDefaultAsync(b => b.Id == boardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
            return false;

        _context.Boards.Remove(board);
        await _context.SaveChangesAsync();
        return true;
    }

    // ==================== Columns ====================

    public async Task<BoardColumnResponse?> CreateColumnAsync(int boardId, BoardColumnRequest request, int userId)
    {
        if (!await IsAdminAsync(userId))
            return null;

        var board = await _context.Boards
            .Include(b => b.Members)
            .FirstOrDefaultAsync(b => b.Id == boardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
            return null;

        var column = new BoardColumn
        {
            Title = request.Title,
            Position = request.Position,
            BoardId = boardId
        };

        _context.BoardColumns.Add(column);

        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Добавил колонку '{column.Title}' в доску '{board.Title}'",
            BoardId = boardId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        // SignalR уведомление
        var user = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{boardId}").SendAsync("ColumnChanged", new ColumnNotification
        {
            ColumnId = column.Id,
            ColumnTitle = column.Title,
            Action = "created",
            BoardId = boardId,
            UserId = userId,
            UserName = user?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return MapToColumnResponse(column);
    }

    public async Task<BoardColumnResponse?> UpdateColumnAsync(int columnId, BoardColumnRequest request, int userId)
    {
        if (!await IsAdminAsync(userId))
            return null;

        var column = await _context.BoardColumns
            .Include(c => c.Board)
                .ThenInclude(b => b.Members)
            .FirstOrDefaultAsync(c => c.Id == columnId);

        if (column == null || !column.Board.Members.Any(m => m.UserId == userId))
            return null;

        column.Title = request.Title;
        column.Position = request.Position;

        // Логируем действие
        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Обновил колонку '{column.Title}' в доске '{column.Board.Title}'",
            BoardId = column.BoardId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        // SignalR уведомление
        var user = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{column.BoardId}").SendAsync("ColumnChanged", new ColumnNotification
        {
            ColumnId = column.Id,
            ColumnTitle = column.Title,
            Action = "updated",
            BoardId = column.BoardId,
            UserId = userId,
            UserName = user?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return MapToColumnResponse(column);
    }

    public async Task<bool> ReorderColumnsAsync(int boardId, ReorderColumnsRequest request, int userId)
    {
        if (!await IsAdminAsync(userId))
            return false;

        var board = await _context.Boards
            .Include(b => b.Members)
            .Include(b => b.Columns)
            .FirstOrDefaultAsync(b => b.Id == boardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
            return false;

        foreach (var item in request.Columns)
        {
            var column = board.Columns.FirstOrDefault(c => c.Id == item.Id);
            if (column != null)
            {
                column.Position = item.Position;
            }
        }

        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Изменил порядок колонок в доске '{board.Title}'",
            BoardId = boardId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        // SignalR уведомление
        var user = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{boardId}").SendAsync("ColumnChanged", new ColumnNotification
        {
            ColumnId = 0,
            ColumnTitle = "",
            Action = "reordered",
            BoardId = boardId,
            UserId = userId,
            UserName = user?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return true;
    }

    public async Task<bool> DeleteColumnAsync(int columnId, int userId)
    {
        if (!await IsAdminAsync(userId))
            return false;

        var column = await _context.BoardColumns
            .Include(c => c.Board)
                .ThenInclude(b => b.Members)
            .FirstOrDefaultAsync(c => c.Id == columnId);

        if (column == null || !column.Board.Members.Any(m => m.UserId == userId))
            return false;

        var boardId = column.BoardId;
        var columnTitle = column.Title;

        // Логируем действие
        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Удалил колонку '{columnTitle}' из доски '{column.Board.Title}'",
            BoardId = boardId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        });

        _context.BoardColumns.Remove(column);
        await _context.SaveChangesAsync();

        // SignalR уведомление
        var user = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{boardId}").SendAsync("ColumnChanged", new ColumnNotification
        {
            ColumnId = columnId,
            ColumnTitle = columnTitle,
            Action = "deleted",
            BoardId = boardId,
            UserId = userId,
            UserName = user?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return true;
    }

    // ==================== Cards ====================

    public async Task<CardResponse?> CreateCardAsync(CardRequest request, int userId)
    {
        var column = await _context.BoardColumns
            .Include(c => c.Board)
                .ThenInclude(b => b.Members)
            .FirstOrDefaultAsync(c => c.Id == request.BoardColumnId);

        if (column == null || !column.Board.Members.Any(m => m.UserId == userId))
            return null;

        var card = new Card
        {
            Title = request.Title,
            Description = request.Description,
            Priority = request.Priority,
            DueDate = request.DueDate,
            Position = request.Position,
            BoardColumnId = request.BoardColumnId,
            AssigneeId = request.AssigneeId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Cards.Add(card);
        await _context.SaveChangesAsync();

        // Добавляем теги
        if (request.TagIds.Count != 0)
        {
            foreach (var tagId in request.TagIds)
            {
                _context.CardTags.Add(new CardTag { CardId = card.Id, TagId = tagId });
            }
            await _context.SaveChangesAsync();
        }

        // Логируем действие
        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Добавил карточку '{card.Title}'",
            BoardId = column.BoardId,
            UserId = userId,
            CardId = card.Id,
            CreatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        // SignalR уведомление
        var user = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{column.BoardId}").SendAsync("CardUpdated", new CardUpdatedNotification
        {
            CardId = card.Id,
            CardTitle = card.Title,
            Action = "created",
            BoardId = column.BoardId,
            UserId = userId,
            UserName = user?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return await GetCardResponseAsync(card.Id);
    }

    public async Task<CardResponse?> GetCardByIdAsync(int cardId, int userId)
    {
        var card = await _context.Cards
            .Include(c => c.BoardColumn)
                .ThenInclude(col => col.Board)
                    .ThenInclude(b => b.Members)
            .Include(c => c.Assignee)
            .Include(c => c.CardTags)
                .ThenInclude(ct => ct.Tag)
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == cardId);

        if (card == null || !card.BoardColumn.Board.Members.Any(m => m.UserId == userId))
            return null;

        return MapToCardResponse(card);
    }

    public async Task<CardResponse?> UpdateCardAsync(int cardId, CardRequest request, int userId)
    {
        var card = await _context.Cards
            .Include(c => c.BoardColumn)
                .ThenInclude(col => col.Board)
                    .ThenInclude(b => b.Members)
            .Include(c => c.Assignee)
            .Include(c => c.CardTags)
                .ThenInclude(ct => ct.Tag)
            .FirstOrDefaultAsync(c => c.Id == cardId);

        if (card == null || !card.BoardColumn.Board.Members.Any(m => m.UserId == userId))
            return null;

        card.Title = request.Title;
        card.Description = request.Description;
        card.Priority = request.Priority;
        card.DueDate = request.DueDate;
        card.Position = request.Position;
        card.BoardColumnId = request.BoardColumnId;
        card.UpdatedAt = DateTime.UtcNow;

        // Обновляем теги
        _context.CardTags.RemoveRange(card.CardTags);
        if (request.TagIds.Count != 0)
        {
            foreach (var tagId in request.TagIds)
            {
                _context.CardTags.Add(new CardTag { CardId = card.Id, TagId = tagId });
            }
        }

        // Логируем действие
        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Обновил карточку '{card.Title}'",
            BoardId = card.BoardColumn.BoardId,
            UserId = userId,
            CardId = card.Id,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        // SignalR уведомление
        var user = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{card.BoardColumn.BoardId}").SendAsync("CardUpdated", new CardUpdatedNotification
        {
            CardId = card.Id,
            CardTitle = card.Title,
            Action = "updated",
            BoardId = card.BoardColumn.BoardId,
            UserId = userId,
            UserName = user?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        // Перезагружаем с обновлёнными связями
        return await GetCardResponseAsync(card.Id);
    }

    public async Task<CardResponse?> MoveCardAsync(int cardId, CardMoveRequest request, int userId)
    {
        var card = await _context.Cards
            .Include(c => c.BoardColumn)
                .ThenInclude(col => col.Board)
                    .ThenInclude(b => b.Members)
            .FirstOrDefaultAsync(c => c.Id == cardId);

        if (card == null || !card.BoardColumn.Board.Members.Any(m => m.UserId == userId))
            return null;

        var oldColumnTitle = card.BoardColumn.Title;
        var oldColumnId = card.BoardColumnId;
        var boardId = card.BoardColumn.BoardId;

        card.BoardColumnId = request.BoardColumnId;
        card.Position = request.Position;
        card.UpdatedAt = DateTime.UtcNow;

        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Переместил карточку '{card.Title}' из '{oldColumnTitle}'",
            BoardId = boardId,
            UserId = userId,
            CardId = card.Id,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        // SignalR уведомление о перемещении
        var user = await _context.Users.FindAsync(userId);
        var newColumn = await _context.BoardColumns.FindAsync(request.BoardColumnId);
        await _hubContext.Clients.Group($"board_{boardId}").SendAsync("CardMoved", new CardMovedNotification
        {
            CardId = card.Id,
            CardTitle = card.Title,
            FromColumnId = oldColumnId,
            FromColumnTitle = oldColumnTitle,
            ToColumnId = request.BoardColumnId,
            ToColumnTitle = newColumn?.Title ?? "",
            NewPosition = request.Position,
            UserId = userId,
            UserName = user?.FullName ?? "",
            BoardId = boardId,
            Timestamp = DateTime.UtcNow
        });

        return await GetCardResponseAsync(card.Id);
    }

    public async Task<CardResponse?> UpdateCardAssigneeAsync(int cardId, CardAssigneeRequest request, int userId)
    {
        var card = await _context.Cards
            .Include(c => c.BoardColumn)
                .ThenInclude(col => col.Board)
                    .ThenInclude(b => b.Members)
            .Include(c => c.Assignee)
            .Include(c => c.CardTags)
                .ThenInclude(ct => ct.Tag)
            .FirstOrDefaultAsync(c => c.Id == cardId);

        if (card == null || !card.BoardColumn.Board.Members.Any(m => m.UserId == userId))
            return null;

        var oldAssigneeId = card.AssigneeId;
        var oldAssigneeName = card.Assignee?.FullName;

        card.AssigneeId = request.AssigneeId;
        card.UpdatedAt = DateTime.UtcNow;

        // Загружаем нового исполнителя для лога
        string? newAssigneeName = null;
        if (request.AssigneeId.HasValue)
        {
            var newAssignee = await _context.Users.FindAsync(request.AssigneeId.Value);
            newAssigneeName = newAssignee?.FullName;
        }

        // Логируем действие
        var actionDescription = oldAssigneeId == null
            ? $"Назначил исполнителя '{newAssigneeName}' на карточку '{card.Title}'"
            : $"Изменил исполнителя карточки '{card.Title}' с '{oldAssigneeName}' на '{newAssigneeName}'";

        if (request.AssigneeId == null)
        {
            actionDescription = $"Снял исполнителя '{oldAssigneeName}' с карточки '{card.Title}'";
        }

        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = actionDescription,
            BoardId = card.BoardColumn.BoardId,
            UserId = userId,
            CardId = card.Id,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        // SignalR уведомление
        var user = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{card.BoardColumn.BoardId}").SendAsync("CardAssigneeChanged", new CardAssigneeChangedNotification
        {
            CardId = card.Id,
            CardTitle = card.Title,
            OldAssigneeId = oldAssigneeId,
            OldAssigneeName = oldAssigneeName,
            NewAssigneeId = request.AssigneeId,
            NewAssigneeName = newAssigneeName,
            BoardId = card.BoardColumn.BoardId,
            UserId = userId,
            UserName = user?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return await GetCardResponseAsync(card.Id);
    }

    public async Task<bool> DeleteCardAsync(int cardId, int userId)
    {
        if (!await IsAdminAsync(userId))
            return false;

        var card = await _context.Cards
            .Include(c => c.BoardColumn)
                .ThenInclude(col => col.Board)
                    .ThenInclude(b => b.Members)
            .FirstOrDefaultAsync(c => c.Id == cardId);

        if (card == null || !card.BoardColumn.Board.Members.Any(m => m.UserId == userId))
            return false;

        var boardId = card.BoardColumn.BoardId;
        var cardTitle = card.Title;

        // Логируем действие
        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Удалил карточку '{cardTitle}'",
            BoardId = boardId,
            UserId = userId,
            CardId = cardId,
            CreatedAt = DateTime.UtcNow
        });

        _context.Cards.Remove(card);
        await _context.SaveChangesAsync();

        // SignalR уведомление об удалении
        var user = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{boardId}").SendAsync("CardUpdated", new CardUpdatedNotification
        {
            CardId = cardId,
            CardTitle = cardTitle,
            Action = "deleted",
            BoardId = boardId,
            UserId = userId,
            UserName = user?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return true;
    }

    // ==================== Comments ====================

    public async Task<CommentResponse?> AddCommentAsync(int cardId, CommentRequest request, int userId)
    {
        var card = await _context.Cards
            .Include(c => c.BoardColumn)
                .ThenInclude(col => col.Board)
                    .ThenInclude(b => b.Members)
            .FirstOrDefaultAsync(c => c.Id == cardId);

        if (card == null || !card.BoardColumn.Board.Members.Any(m => m.UserId == userId))
            return null;

        var comment = new Comment
        {
            Content = request.Content,
            CardId = cardId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        };

        _context.Comments.Add(comment);

        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Добавил комментарий к карточке '{card.Title}'",
            BoardId = card.BoardColumn.BoardId,
            UserId = userId,
            CardId = cardId,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        var user = await _context.Users.FindAsync(userId);
        var commentResponse = new CommentResponse
        {
            Id = comment.Id,
            Content = comment.Content,
            CardId = comment.CardId,
            UserId = comment.UserId,
            UserName = user?.FullName ?? "",
            CreatedAt = comment.CreatedAt
        };

        // SignalR уведомление о новом комментарии
        await _hubContext.Clients.Group($"board_{card.BoardColumn.BoardId}").SendAsync("CommentAdded", new CommentAddedNotification
        {
            CommentId = comment.Id,
            Content = comment.Content,
            CardId = cardId,
            CardTitle = card.Title,
            UserId = userId,
            UserName = user?.FullName ?? "",
            BoardId = card.BoardColumn.BoardId,
            Timestamp = DateTime.UtcNow
        });

        return commentResponse;
    }

    public async Task<CommentPaginatedResponse> GetCommentsAsync(int cardId, int userId, int page = 1, int pageSize = 10)
    {
        var card = await _context.Cards
            .Include(c => c.BoardColumn)
                .ThenInclude(col => col.Board)
                    .ThenInclude(b => b.Members)
            .FirstOrDefaultAsync(c => c.Id == cardId);

        if (card == null || !card.BoardColumn.Board.Members.Any(m => m.UserId == userId))
            return new CommentPaginatedResponse
            {
                Comments = new List<CommentResponse>(),
                TotalCount = 0,
                Page = page,
                PageSize = pageSize,
                TotalPages = 0
            };

        var query = _context.Comments
            .Where(c => c.CardId == cardId)
            .Include(c => c.User)
            .OrderBy(c => c.CreatedAt)
            .AsQueryable();

        var totalCount = await query.CountAsync();

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        var comments = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(c => new CommentResponse
            {
                Id = c.Id,
                Content = c.Content,
                CardId = c.CardId,
                UserId = c.UserId,
                UserName = c.User.FullName,
                CreatedAt = c.CreatedAt
            })
            .ToListAsync();

        return new CommentPaginatedResponse
        {
            Comments = comments,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalPages
        };
    }

    public async Task<bool> DeleteCommentAsync(int commentId, int userId)
    {
        var comment = await _context.Comments
            .Include(c => c.Card)
                .ThenInclude(card => card.BoardColumn)
                    .ThenInclude(col => col.Board)
                        .ThenInclude(b => b.Members)
            .FirstOrDefaultAsync(c => c.Id == commentId);

        if (comment == null || !comment.Card.BoardColumn.Board.Members.Any(m => m.UserId == userId))
            return false;

        _context.Comments.Remove(comment);
        await _context.SaveChangesAsync();
        return true;
    }

    // ==================== Members ====================

    public async Task<BoardMemberResponse?> AddMemberAsync(int boardId, AddMemberRequest request, int userId)
    {
        if (!await IsAdminAsync(userId))
            return null;

        var board = await _context.Boards
            .Include(b => b.Members)
            .FirstOrDefaultAsync(b => b.Id == boardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
            return null;

        var userToAdd = await _context.Users.FirstOrDefaultAsync(u => u.Email == request.Email);
        if (userToAdd == null)
            return null;

        if (board.Members.Any(m => m.UserId == userToAdd.Id))
            return null;

        var member = new BoardMember
        {
            BoardId = boardId,
            UserId = userToAdd.Id,
            JoinedAt = DateTime.UtcNow
        };

        _context.BoardMembers.Add(member);

        _context.ActivityLogs.Add(new ActivityLog
        {
            Action = $"Добавил участника {userToAdd.FullName} в доску '{board.Title}'",
            BoardId = boardId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        // SignalR уведомление
        var currentUser = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{boardId}").SendAsync("MemberChanged", new MemberNotification
        {
            MemberUserId = userToAdd.Id,
            MemberName = userToAdd.FullName,
            MemberEmail = userToAdd.Email,
            Action = "added",
            BoardId = boardId,
            UserId = userId,
            UserName = currentUser?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return new BoardMemberResponse
        {
            UserId = userToAdd.Id,
            FullName = userToAdd.FullName,
            Email = userToAdd.Email,
            JoinedAt = member.JoinedAt
        };
    }

    public async Task<bool> RemoveMemberAsync(int boardId, int memberUserId, int userId)
    {
        if (!await IsAdminAsync(userId))
            return false;

        var board = await _context.Boards
            .Include(b => b.Members)
            .FirstOrDefaultAsync(b => b.Id == boardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
            return false;

        var member = board.Members.FirstOrDefault(m => m.UserId == memberUserId);
        if (member == null)
            return false;

        var removedUser = await _context.Users.FindAsync(memberUserId);
        _context.BoardMembers.Remove(member);
        await _context.SaveChangesAsync();

        // SignalR уведомление
        var currentUser = await _context.Users.FindAsync(userId);
        await _hubContext.Clients.Group($"board_{boardId}").SendAsync("MemberChanged", new MemberNotification
        {
            MemberUserId = memberUserId,
            MemberName = removedUser?.FullName ?? "",
            MemberEmail = removedUser?.Email ?? "",
            Action = "removed",
            BoardId = boardId,
            UserId = userId,
            UserName = currentUser?.FullName ?? "",
            Timestamp = DateTime.UtcNow
        });

        return true;
    }

    // ==================== Tags ====================

    public async Task<List<TagResponse>> GetTagsAsync()
    {
        return await _context.Tags
            .Select(t => new TagResponse
            {
                Id = t.Id,
                Name = t.Name,
                Color = t.Color
            })
            .ToListAsync();
    }

    public async Task<TagResponse> CreateTagAsync(TagRequest request)
    {
        var tag = new Tag
        {
            Name = request.Name,
            Color = request.Color
        };

        _context.Tags.Add(tag);
        await _context.SaveChangesAsync();

        return new TagResponse
        {
            Id = tag.Id,
            Name = tag.Name,
            Color = tag.Color
        };
    }

    public async Task<bool> DeleteTagAsync(int tagId)
    {
        var tag = await _context.Tags.FindAsync(tagId);
        if (tag == null)
            return false;

        _context.Tags.Remove(tag);
        await _context.SaveChangesAsync();
        return true;
    }

    // ==================== Activity Logs ====================

    public async Task<List<ActivityLogResponse>> GetActivityLogsAsync(int boardId, int userId)
    {
        var board = await _context.Boards
            .Include(b => b.Members)
            .FirstOrDefaultAsync(b => b.Id == boardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
            return new List<ActivityLogResponse>();

        return await _context.ActivityLogs
            .Where(al => al.BoardId == boardId)
            .Include(al => al.User)
            .OrderByDescending(al => al.CreatedAt)
            .Take(50)
            .Select(al => new ActivityLogResponse
            {
                Id = al.Id,
                Action = al.Action,
                BoardId = al.BoardId,
                UserId = al.UserId,
                UserName = al.User.FullName,
                CardId = al.CardId,
                CreatedAt = al.CreatedAt
            })
            .ToListAsync();
    }

    /// <summary>
    /// Получить все логи активности (глобально, для администратора) с пагинацией
    /// </summary>
    public async Task<ActivityLogPaginatedResponse> GetAllActivityLogsAsync(int userId, int page = 1, int pageSize = 20)
    {
        if (!await IsAdminAsync(userId))
            return new ActivityLogPaginatedResponse
            {
                Logs = new List<ActivityLogResponse>(),
                TotalCount = 0,
                Page = page,
                PageSize = pageSize,
                TotalPages = 0
            };

        var query = _context.ActivityLogs
            .Include(al => al.User)
            .Include(al => al.Board)
            .AsQueryable();

        var totalCount = await query.CountAsync();

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        var logs = await query
            .OrderByDescending(al => al.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(al => new ActivityLogResponse
            {
                Id = al.Id,
                Action = al.Action,
                BoardId = al.BoardId,
                UserId = al.UserId,
                UserName = al.User.FullName,
                CardId = al.CardId,
                CreatedAt = al.CreatedAt
            })
            .ToListAsync();

        return new ActivityLogPaginatedResponse
        {
            Logs = logs,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalPages
        };
    }

    // ==================== Поиск и фильтрация ====================

    public async Task<CardSearchResponse> SearchCardsAsync(CardSearchRequest request, int userId)
    {
        // Проверяем доступ к доске
        var board = await _context.Boards
            .Include(b => b.Members)
            .FirstOrDefaultAsync(b => b.Id == request.BoardId);

        if (board == null || !board.Members.Any(m => m.UserId == userId))
        {
            return new CardSearchResponse
            {
                Cards = new List<CardResponse>(),
                TotalCount = 0,
                Page = request.Page,
                PageSize = request.PageSize,
                TotalPages = 0
            };
        }

        // Базовый запрос: карточки, принадлежащие колонкам доски
        var query = _context.Cards
            .Include(c => c.BoardColumn)
            .Include(c => c.Assignee)
            .Include(c => c.CardTags)
                .ThenInclude(ct => ct.Tag)
            .Where(c => c.BoardColumn.BoardId == request.BoardId)
            .AsQueryable();

        // Фильтр по тексту (поиск по заголовку и описанию)
        if (!string.IsNullOrWhiteSpace(request.SearchText))
        {
            var search = request.SearchText.ToLower();
            query = query.Where(c =>
                c.Title.ToLower().Contains(search) ||
                (c.Description != null && c.Description.ToLower().Contains(search)));
        }

        // Фильтр по приоритету
        if (!string.IsNullOrWhiteSpace(request.Priority))
        {
            query = query.Where(c => c.Priority == request.Priority);
        }

        // Фильтр по исполнителю
        if (request.AssigneeId.HasValue)
        {
            query = query.Where(c => c.AssigneeId == request.AssigneeId);
        }

        // Фильтр по колонке
        if (request.ColumnId.HasValue)
        {
            query = query.Where(c => c.BoardColumnId == request.ColumnId);
        }

        // Фильтр по тегам (карточка должна содержать ВСЕ указанные теги)
        if (request.TagIds != null && request.TagIds.Count != 0)
        {
            foreach (var tagId in request.TagIds)
            {
                query = query.Where(c => c.CardTags.Any(ct => ct.TagId == tagId));
            }
        }

        // Общее количество до фильтрации
        var totalCount = await query.CountAsync();

        // Сортировка
        query = (request.SortBy?.ToLower()) switch
        {
            "created" => request.SortDirection?.ToLower() == "asc"
                ? query.OrderBy(c => c.CreatedAt)
                : query.OrderByDescending(c => c.CreatedAt),
            "updated" => request.SortDirection?.ToLower() == "asc"
                ? query.OrderBy(c => c.UpdatedAt)
                : query.OrderByDescending(c => c.UpdatedAt),
            "priority" => request.SortDirection?.ToLower() == "asc"
                ? query.OrderBy(c => c.Priority)
                : query.OrderByDescending(c => c.Priority),
            "dueDate" => request.SortDirection?.ToLower() == "asc"
                ? query.OrderBy(c => c.DueDate)
                : query.OrderByDescending(c => c.DueDate),
            _ => query.OrderByDescending(c => c.UpdatedAt)
        };

        // Пагинация
        var page = Math.Max(1, request.Page);
        var pageSize = Math.Clamp(request.PageSize, 1, 100);
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        var cards = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return new CardSearchResponse
        {
            Cards = cards.Select(MapToCardResponse).ToList(),
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalPages
        };
    }

    // ==================== Private helpers ====================

    private async Task<CardResponse?> GetCardResponseAsync(int cardId)
    {
        var card = await _context.Cards
            .Include(c => c.Assignee)
            .Include(c => c.CardTags)
                .ThenInclude(ct => ct.Tag)
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == cardId);

        return card == null ? null : MapToCardResponse(card);
    }

    private static BoardResponse MapToBoardResponse(BoardModel board, List<BoardColumn>? defaultColumns = null)
    {
        var columns = board.Columns?.Any() == true
            ? board.Columns.OrderBy(c => c.Position).Select(MapToColumnResponse).ToList()
            : defaultColumns?.Select(MapToColumnResponse).ToList() ?? new();

        return new BoardResponse
        {
            Id = board.Id,
            Title = board.Title,
            Description = board.Description,
            CreatedAt = board.CreatedAt,
            UpdatedAt = board.UpdatedAt,
            Columns = columns,
            Members = board.Members?.Select(m => new BoardMemberResponse
            {
                UserId = m.UserId,
                FullName = m.User?.FullName ?? "",
                Email = m.User?.Email ?? "",
                JoinedAt = m.JoinedAt
            }).ToList() ?? new()
        };
    }

    private static BoardColumnResponse MapToColumnResponse(BoardColumn column)
    {
        return new BoardColumnResponse
        {
            Id = column.Id,
            Title = column.Title,
            Position = column.Position,
            BoardId = column.BoardId,
            Cards = column.Cards?.OrderBy(c => c.Position).Select(MapToCardResponse).ToList() ?? new()
        };
    }

    private static CardResponse MapToCardResponse(Card card)
    {
        return new CardResponse
        {
            Id = card.Id,
            Title = card.Title,
            Description = card.Description,
            Priority = card.Priority,
            DueDate = card.DueDate,
            Position = card.Position,
            BoardColumnId = card.BoardColumnId,
            AssigneeId = card.AssigneeId,
            AssigneeName = card.Assignee?.FullName,
            CreatedAt = card.CreatedAt,
            UpdatedAt = card.UpdatedAt,
            Tags = card.CardTags?.Select(ct => new TagResponse
            {
                Id = ct.Tag.Id,
                Name = ct.Tag.Name,
                Color = ct.Tag.Color
            }).ToList() ?? new(),
            CommentCount = card.Comments?.Count ?? 0
        };
    }
}