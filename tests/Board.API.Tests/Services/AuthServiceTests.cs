using Board.API.Data;
using Board.API.Models;
using Board.API.Models.DTOs;
using Board.API.Services;
using Board.API.Tests.TestHelpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Board.API.Tests.Services;

/// <summary>
/// Тесты для AuthService: регистрация, логин, поиск пользователей, управление ролями
/// </summary>
public class AuthServiceTests
{
    private readonly AppDbContext _context;
    private readonly AuthService _authService;

    public AuthServiceTests()
    {
        _context = DbContextFactory.CreateInMemoryDbContext(Guid.NewGuid().ToString());

        // Настраиваем минимальную конфигурацию JWT для генерации токена
        var configData = new Dictionary<string, string?>
        {
            { "Jwt:Key", "TestSuperSecretKeyThatIsLongEnoughForHmacSha256!" },
            { "Jwt:Issuer", "TestIssuer" },
            { "Jwt:Audience", "TestAudience" },
            { "Jwt:ExpireMinutes", "60" }
        };
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(configData)
            .Build();

        _authService = new AuthService(_context, configuration);
    }

    // ==================== Регистрация ====================

    [Fact]
    public async Task RegisterAsync_NewUser_ReturnsAuthResponse()
    {
        // Arrange
        var request = new RegisterRequest
        {
            FullName = "Test User",
            Email = "test@example.com",
            Password = "password123"
        };

        // Act
        var result = await _authService.RegisterAsync(request);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("Test User", result.FullName);
        Assert.Equal("test@example.com", result.Email);
        Assert.Equal("User", result.Role);
        Assert.NotEmpty(result.Token);
        Assert.True(result.UserId > 0);
    }

    [Fact]
    public async Task RegisterAsync_DuplicateEmail_ReturnsNull()
    {
        // Arrange
        var request = new RegisterRequest
        {
            FullName = "Test User",
            Email = "duplicate@example.com",
            Password = "password123"
        };
        await _authService.RegisterAsync(request);

        // Act
        var result = await _authService.RegisterAsync(request);

        // Assert
        Assert.Null(result);
    }

    // ==================== Логин ====================

    [Fact]
    public async Task LoginAsync_ValidCredentials_ReturnsAuthResponse()
    {
        // Arrange
        var registerRequest = new RegisterRequest
        {
            FullName = "Login User",
            Email = "login@example.com",
            Password = "password123"
        };
        await _authService.RegisterAsync(registerRequest);

        var loginRequest = new LoginRequest
        {
            Email = "login@example.com",
            Password = "password123"
        };

        // Act
        var result = await _authService.LoginAsync(loginRequest);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("Login User", result.FullName);
        Assert.Equal("login@example.com", result.Email);
        Assert.NotEmpty(result.Token);
    }

    [Fact]
    public async Task LoginAsync_InvalidPassword_ReturnsNull()
    {
        // Arrange
        var registerRequest = new RegisterRequest
        {
            FullName = "Test User",
            Email = "test@example.com",
            Password = "correctpassword"
        };
        await _authService.RegisterAsync(registerRequest);

        var loginRequest = new LoginRequest
        {
            Email = "test@example.com",
            Password = "wrongpassword"
        };

        // Act
        var result = await _authService.LoginAsync(loginRequest);

        // Assert
        Assert.Null(result);
    }

    [Fact]
    public async Task LoginAsync_NonExistentEmail_ReturnsNull()
    {
        // Arrange
        var loginRequest = new LoginRequest
        {
            Email = "nonexistent@example.com",
            Password = "password123"
        };

        // Act
        var result = await _authService.LoginAsync(loginRequest);

        // Assert
        Assert.Null(result);
    }

    // ==================== Поиск пользователей ====================

    [Fact]
    public async Task SearchUsersAsync_ValidQuery_ReturnsMatchingUsers()
    {
        // Arrange
        await _authService.RegisterAsync(new RegisterRequest
        {
            FullName = "Alice Johnson",
            Email = "alice@example.com",
            Password = "password123"
        });
        await _authService.RegisterAsync(new RegisterRequest
        {
            FullName = "Bob Smith",
            Email = "bob@example.com",
            Password = "password123"
        });

        // Act
        var result = await _authService.SearchUsersAsync("alice");

        // Assert
        Assert.Single(result);
        Assert.Equal("alice@example.com", result[0].Email);
        Assert.Equal("Alice Johnson", result[0].FullName);
    }

    [Fact]
    public async Task SearchUsersAsync_ShortQuery_ReturnsEmptyList()
    {
        // Arrange
        await _authService.RegisterAsync(new RegisterRequest
        {
            FullName = "Test User",
            Email = "test@example.com",
            Password = "password123"
        });

        // Act
        var result = await _authService.SearchUsersAsync("a");

        // Assert
        Assert.Empty(result);
    }

    // ==================== Управление ролями ====================

    [Fact]
    public async Task UpdateUserRoleAsync_ValidRole_UpdatesSuccessfully()
    {
        // Arrange
        var registerResult = await _authService.RegisterAsync(new RegisterRequest
        {
            FullName = "Role User",
            Email = "role@example.com",
            Password = "password123"
        });
        Assert.NotNull(registerResult);

        // Act
        var updateResult = await _authService.UpdateUserRoleAsync(registerResult.UserId, "Admin");

        // Assert
        Assert.True(updateResult);

        var user = await _context.Users.FindAsync(registerResult.UserId);
        Assert.NotNull(user);
        Assert.Equal("Admin", user.Role);
    }

    [Fact]
    public async Task UpdateUserRoleAsync_InvalidRole_ReturnsFalse()
    {
        // Arrange
        var registerResult = await _authService.RegisterAsync(new RegisterRequest
        {
            FullName = "Role User",
            Email = "role2@example.com",
            Password = "password123"
        });
        Assert.NotNull(registerResult);

        // Act
        var updateResult = await _authService.UpdateUserRoleAsync(registerResult.UserId, "SuperAdmin");

        // Assert
        Assert.False(updateResult);

        var user = await _context.Users.FindAsync(registerResult.UserId);
        Assert.NotNull(user);
        Assert.Equal("User", user.Role); // Роль не должна измениться
    }
}