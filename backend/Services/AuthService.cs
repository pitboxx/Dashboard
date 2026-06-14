using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Board.API.Data;
using Board.API.Models;
using Board.API.Models.DTOs;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace Board.API.Services;

public class AuthService
{
    private readonly AppDbContext _context;
    private readonly IConfiguration _configuration;

    public AuthService(AppDbContext context, IConfiguration configuration)
    {
        _context = context;
        _configuration = configuration;
    }

    public async Task<AuthResponse?> RegisterAsync(RegisterRequest request)
    {
        // Проверка, существует ли пользователь с таким email
        if (await _context.Users.AnyAsync(u => u.Email == request.Email))
            return null;

        var user = new User
        {
            FullName = request.FullName,
            Email = request.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            Role = "User",
            CreatedAt = DateTime.UtcNow
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        return GenerateAuthResponse(user);
    }

    public async Task<AuthResponse?> LoginAsync(LoginRequest request)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == request.Email);
        if (user == null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
            return null;

        return GenerateAuthResponse(user);
    }

    private AuthResponse GenerateAuthResponse(User user)
    {
        return new AuthResponse
        {
            Token = GenerateJwtToken(user),
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role,
            UserId = user.Id
        };
    }

    private string GenerateJwtToken(User user)
    {
        var jwtSettings = _configuration.GetSection("Jwt");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings["Key"]!));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Name, user.FullName),
            new Claim(ClaimTypes.Role, user.Role)
        };

        var token = new JwtSecurityToken(
            issuer: jwtSettings["Issuer"],
            audience: jwtSettings["Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(double.Parse(jwtSettings["ExpireMinutes"] ?? "60")),
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    /// <summary>
    /// Поиск пользователей по email (для автодополнения при добавлении участника)
    /// </summary>
    public async Task<List<UserSearchResponse>> SearchUsersAsync(string emailQuery)
    {
        if (string.IsNullOrWhiteSpace(emailQuery) || emailQuery.Length < 2)
            return new List<UserSearchResponse>();

        return await _context.Users
            .Where(u => u.Email.Contains(emailQuery))
            .OrderBy(u => u.Email)
            .Take(10)
            .Select(u => new UserSearchResponse
            {
                UserId = u.Id,
                FullName = u.FullName,
                Email = u.Email
            })
            .ToListAsync();
    }

    /// <summary>
    /// Получение списка всех пользователей (для админ-панели)
    /// </summary>
    public async Task<List<UserAdminResponse>> GetAllUsersAsync()
    {
        return await _context.Users
            .Select(u => new UserAdminResponse
            {
                Id = u.Id,
                FullName = u.FullName,
                Email = u.Email,
                Role = u.Role,
                CreatedAt = u.CreatedAt,
                BoardCount = u.BoardMemberships.Count,
                CardCount = u.AssignedCards.Count
            })
            .OrderBy(u => u.FullName)
            .ToListAsync();
    }

    /// <summary>
    /// Получение списка пользователей с пагинацией (для админ-панели)
    /// </summary>
    public async Task<UserAdminPaginatedResponse> GetUsersPaginatedAsync(int page = 1, int pageSize = 20)
    {
        var query = _context.Users
            .Select(u => new UserAdminResponse
            {
                Id = u.Id,
                FullName = u.FullName,
                Email = u.Email,
                Role = u.Role,
                CreatedAt = u.CreatedAt,
                BoardCount = u.BoardMemberships.Count,
                CardCount = u.AssignedCards.Count
            })
            .OrderBy(u => u.FullName)
            .AsQueryable();

        var totalCount = await query.CountAsync();

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        var users = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return new UserAdminPaginatedResponse
        {
            Users = users,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalPages
        };
    }

    /// <summary>
    /// Обновление роли пользователя (только для Admin)
    /// </summary>
    public async Task<bool> UpdateUserRoleAsync(int userId, string newRole)
    {
        if (newRole != "Admin" && newRole != "User")
            return false;

        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            return false;

        user.Role = newRole;
        await _context.SaveChangesAsync();
        return true;
    }

    /// <summary>
    /// Удаление пользователя (только для Admin)
    /// </summary>
    public async Task<bool> DeleteUserAsync(int userId)
    {
        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            return false;

        _context.Users.Remove(user);
        await _context.SaveChangesAsync();
        return true;
    }

    /// <summary>
    /// Обновление данных пользователя (имя, email) — только для Admin
    /// </summary>
    public async Task<(bool Success, string? Error)> UpdateUserAsync(int userId, UpdateUserRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.FullName))
            return (false, "Имя не может быть пустым");

        if (string.IsNullOrWhiteSpace(request.Email))
            return (false, "Email не может быть пустым");

        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            return (false, "Пользователь не найден");

        // Проверка уникальности email (если email изменился)
        if (user.Email != request.Email)
        {
            var emailExists = await _context.Users.AnyAsync(u => u.Email == request.Email && u.Id != userId);
            if (emailExists)
                return (false, "Пользователь с таким email уже существует");
        }

        user.FullName = request.FullName;
        user.Email = request.Email;
        await _context.SaveChangesAsync();
        return (true, null);
    }

    /// <summary>
    /// Обновление пароля пользователя (только для Admin)
    /// </summary>
    public async Task<(bool Success, string? Error)> UpdateUserPasswordAsync(int userId, string newPassword)
    {
        if (string.IsNullOrWhiteSpace(newPassword))
            return (false, "Пароль не может быть пустым");

        if (newPassword.Length < 6)
            return (false, "Пароль должен быть не менее 6 символов");

        var user = await _context.Users.FindAsync(userId);
        if (user == null)
            return (false, "Пользователь не найден");

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword);
        await _context.SaveChangesAsync();
        return (true, null);
    }

    /// <summary>
    /// Создание нового пользователя администратором
    /// </summary>
    public async Task<(bool Success, string? Error)> CreateUserAsync(CreateUserRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.FullName))
            return (false, "Имя не может быть пустым");

        if (string.IsNullOrWhiteSpace(request.Email))
            return (false, "Email не может быть пустым");

        if (string.IsNullOrWhiteSpace(request.Password))
            return (false, "Пароль не может быть пустым");

        if (request.Role != "Admin" && request.Role != "User")
            return (false, "Роль должна быть 'Admin' или 'User'");

        // Проверка уникальности email
        if (await _context.Users.AnyAsync(u => u.Email == request.Email))
            return (false, "Пользователь с таким email уже существует");

        var user = new User
        {
            FullName = request.FullName,
            Email = request.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            Role = request.Role,
            CreatedAt = DateTime.UtcNow
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();
        return (true, null);
    }
}