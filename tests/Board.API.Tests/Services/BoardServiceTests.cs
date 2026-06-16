using Board.API.Data;
using Board.API.Hubs;
using Board.API.Models;
using Board.API.Models.DTOs;
using Board.API.Services;
using Board.API.Tests.TestHelpers;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace Board.API.Tests.Services;

/// <summary>
/// Тесты для BoardService: создание досок, карточек, поиск и фильтрация
/// </summary>
public class BoardServiceTests
{
    private readonly AppDbContext _context;
    private readonly BoardService _boardService;
    private readonly Mock<IHubContext<BoardHub>> _hubContextMock;

    public BoardServiceTests()
    {
        _context = DbContextFactory.CreateInMemoryDbContext(Guid.NewGuid().ToString());

        // Мокаем SignalR HubContext, так как BoardService отправляет уведомления
        _hubContextMock = new Mock<IHubContext<BoardHub>>();
        var hubClientsMock = new Mock<IHubClients>();
        var clientProxyMock = new Mock<IClientProxy>();

        hubClientsMock
            .Setup(clients => clients.Group(It.IsAny<string>()))
            .Returns(clientProxyMock.Object);

        _hubContextMock
            .Setup(hub => hub.Clients)
            .Returns(hubClientsMock.Object);

        _boardService = new BoardService(_context, _hubContextMock.Object);
    }

    /// <summary>
    /// Вспомогательный метод для создания пользователя в БД
    /// </summary>
    private async Task<User> CreateUserAsync(string email = "user@example.com", string role = "User")
    {
        var user = new User
        {
            FullName = "Test User",
            Email = email,
            PasswordHash = "hash",
            Role = role,
            CreatedAt = DateTime.UtcNow
        };
        _context.Users.Add(user);
        await _context.SaveChangesAsync();
        return user;
    }

    // ==================== Создание доски ====================

    [Fact]
    public async Task CreateBoardAsync_ValidRequest_CreatesBoardWithDefaultColumns()
    {
        // Arrange
        var user = await CreateUserAsync();
        var request = new BoardRequest
        {
            Title = "Test Board",
            Description = "Test Description"
        };

        // Act
        var result = await _boardService.CreateBoardAsync(request, user.Id);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("Test Board", result.Title);
        Assert.Equal("Test Description", result.Description);
        Assert.Equal(3, result.Columns.Count); // To Do, In Progress, Done
        Assert.Contains(result.Columns, c => c.Title == "To Do");
        Assert.Contains(result.Columns, c => c.Title == "In Progress");
        Assert.Contains(result.Columns, c => c.Title == "Done");
        Assert.Single(result.Members);
        Assert.Equal(user.Id, result.Members[0].UserId);
    }

    // ==================== Доступ к доске ====================

    [Fact]
    public async Task GetBoardByIdAsync_UserNotMember_ReturnsNull()
    {
        // Arrange
        var owner = await CreateUserAsync("owner@example.com");
        var stranger = await CreateUserAsync("stranger@example.com");

        var board = new BoardModel
        {
            Title = "Private Board",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        _context.Boards.Add(board);
        _context.BoardMembers.Add(new BoardMember
        {
            BoardId = board.Id,
            UserId = owner.Id,
            JoinedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        // Act
        var result = await _boardService.GetBoardByIdAsync(board.Id, stranger.Id);

        // Assert
        Assert.Null(result);
    }

    // ==================== Создание карточки ====================

    [Fact]
    public async Task CreateCardAsync_ValidRequest_CreatesCard()
    {
        // Arrange
        var user = await CreateUserAsync();
        var board = new BoardModel
        {
            Title = "Board",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        _context.Boards.Add(board);
        _context.BoardMembers.Add(new BoardMember
        {
            BoardId = board.Id,
            UserId = user.Id,
            JoinedAt = DateTime.UtcNow
        });
        var column = new BoardColumn
        {
            Title = "To Do",
            Position = 0,
            BoardId = board.Id
        };
        _context.BoardColumns.Add(column);
        await _context.SaveChangesAsync();

        var request = new CardRequest
        {
            Title = "Test Card",
            Description = "Test Description",
            Priority = "high",
            Position = 0,
            BoardColumnId = column.Id
        };

        // Act
        var result = await _boardService.CreateCardAsync(request, user.Id);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("Test Card", result.Title);
        Assert.Equal("Test Description", result.Description);
        Assert.Equal("high", result.Priority);
        Assert.Equal(column.Id, result.BoardColumnId);
    }

    [Fact]
    public async Task CreateCardAsync_InvalidColumn_ReturnsNull()
    {
        // Arrange
        var user = await CreateUserAsync();

        var request = new CardRequest
        {
            Title = "Test Card",
            Priority = "medium",
            Position = 0,
            BoardColumnId = 999 // Несуществующая колонка
        };

        // Act
        var result = await _boardService.CreateCardAsync(request, user.Id);

        // Assert
        Assert.Null(result);
    }

    // ==================== Поиск и фильтрация карточек ====================

    [Fact]
    public async Task SearchCardsAsync_FilterByPriority_ReturnsFilteredCards()
    {
        // Arrange
        var user = await CreateUserAsync();
        var board = new BoardModel
        {
            Title = "Board",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        _context.Boards.Add(board);
        _context.BoardMembers.Add(new BoardMember
        {
            BoardId = board.Id,
            UserId = user.Id,
            JoinedAt = DateTime.UtcNow
        });
        var column = new BoardColumn
        {
            Title = "To Do",
            Position = 0,
            BoardId = board.Id
        };
        _context.BoardColumns.Add(column);
        await _context.SaveChangesAsync();

        // Создаём карточки с разными приоритетами
        _context.Cards.Add(new Card
        {
            Title = "Urgent Task",
            Priority = "urgent",
            Position = 0,
            BoardColumnId = column.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });
        _context.Cards.Add(new Card
        {
            Title = "Low Priority Task",
            Priority = "low",
            Position = 1,
            BoardColumnId = column.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });
        _context.Cards.Add(new Card
        {
            Title = "Another Urgent Task",
            Priority = "urgent",
            Position = 2,
            BoardColumnId = column.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        var searchRequest = new CardSearchRequest
        {
            BoardId = board.Id,
            Priority = "urgent",
            Page = 1,
            PageSize = 20
        };

        // Act
        var result = await _boardService.SearchCardsAsync(searchRequest, user.Id);

        // Assert
        Assert.Equal(2, result.TotalCount);
        Assert.All(result.Cards, card => Assert.Equal("urgent", card.Priority));
    }

    [Fact]
    public async Task SearchCardsAsync_FilterBySearchText_ReturnsMatchingCards()
    {
        // Arrange
        var user = await CreateUserAsync();
        var board = new BoardModel
        {
            Title = "Board",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        _context.Boards.Add(board);
        _context.BoardMembers.Add(new BoardMember
        {
            BoardId = board.Id,
            UserId = user.Id,
            JoinedAt = DateTime.UtcNow
        });
        var column = new BoardColumn
        {
            Title = "To Do",
            Position = 0,
            BoardId = board.Id
        };
        _context.BoardColumns.Add(column);
        await _context.SaveChangesAsync();

        _context.Cards.Add(new Card
        {
            Title = "Fix Login Bug",
            Description = "Users cannot login with special characters",
            Priority = "high",
            Position = 0,
            BoardColumnId = column.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });
        _context.Cards.Add(new Card
        {
            Title = "Add New Feature",
            Description = "Implement dark mode",
            Priority = "medium",
            Position = 1,
            BoardColumnId = column.Id,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        var searchRequest = new CardSearchRequest
        {
            BoardId = board.Id,
            SearchText = "login",
            Page = 1,
            PageSize = 20
        };

        // Act
        var result = await _boardService.SearchCardsAsync(searchRequest, user.Id);

        // Assert
        Assert.Single(result.Cards);
        Assert.Equal("Fix Login Bug", result.Cards[0].Title);
    }

    [Fact]
    public async Task SearchCardsAsync_UserNotMember_ReturnsEmpty()
    {
        // Arrange
        var owner = await CreateUserAsync("owner@example.com");
        var stranger = await CreateUserAsync("stranger@example.com");

        var board = new BoardModel
        {
            Title = "Board",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        _context.Boards.Add(board);
        _context.BoardMembers.Add(new BoardMember
        {
            BoardId = board.Id,
            UserId = owner.Id,
            JoinedAt = DateTime.UtcNow
        });
        await _context.SaveChangesAsync();

        var searchRequest = new CardSearchRequest
        {
            BoardId = board.Id,
            Page = 1,
            PageSize = 20
        };

        // Act
        var result = await _boardService.SearchCardsAsync(searchRequest, stranger.Id);

        // Assert
        Assert.Empty(result.Cards);
        Assert.Equal(0, result.TotalCount);
    }
}