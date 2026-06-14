using Board.API.Models.DTOs;
using Board.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Board.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AuthService _authService;

    public AuthController(AuthService authService)
    {
        _authService = authService;
    }

    /// <summary>
    /// Регистрация нового пользователя
    /// </summary>
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        var result = await _authService.RegisterAsync(request);
        if (result == null)
            return BadRequest(new { message = "Пользователь с таким email уже существует" });

        return Ok(result);
    }

    /// <summary>
    /// Вход в систему
    /// </summary>
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var result = await _authService.LoginAsync(request);
        if (result == null)
            return Unauthorized(new { message = "Неверный email или пароль" });

        return Ok(result);
    }

    /// <summary>
    /// Получение информации о текущем пользователе
    /// </summary>
    [HttpGet("me")]
    [Authorize]
    public IActionResult GetMe()
    {
        var userId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
        var fullName = User.FindFirst(System.Security.Claims.ClaimTypes.Name)?.Value;
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;

        return Ok(new
        {
            UserId = userId,
            Email = email,
            FullName = fullName,
            Role = role
        });
    }

    /// <summary>
    /// Поиск пользователей по email (для автодополнения)
    /// </summary>
    [HttpGet("search-users")]
    [Authorize]
    public async Task<IActionResult> SearchUsers([FromQuery] string email)
    {
        var users = await _authService.SearchUsersAsync(email);
        return Ok(users);
    }

    /// <summary>
    /// Получение списка всех пользователей (только для Admin) с пагинацией
    /// </summary>
    [HttpGet("users")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAllUsers([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        var result = await _authService.GetUsersPaginatedAsync(page, pageSize);
        return Ok(result);
    }

    /// <summary>
    /// Обновление роли пользователя (только для Admin)
    /// </summary>
    [HttpPut("users/{userId}/role")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateUserRole(int userId, [FromBody] UpdateUserRoleRequest request)
    {
        var result = await _authService.UpdateUserRoleAsync(userId, request.Role);
        if (!result)
            return NotFound(new { message = "Пользователь не найден" });

        return Ok(new { message = "Роль обновлена" });
    }

    /// <summary>
    /// Удаление пользователя (только для Admin)
    /// </summary>
    [HttpDelete("users/{userId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteUser(int userId)
    {
        var result = await _authService.DeleteUserAsync(userId);
        if (!result)
            return NotFound(new { message = "Пользователь не найден" });

        return Ok(new { message = "Пользователь удалён" });
    }

    /// <summary>
    /// Обновление данных пользователя (имя, email) — только для Admin
    /// </summary>
    [HttpPut("users/{userId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateUser(int userId, [FromBody] UpdateUserRequest request)
    {
        var (success, error) = await _authService.UpdateUserAsync(userId, request);
        if (!success)
            return BadRequest(new { message = error });

        return Ok(new { message = "Данные пользователя обновлены" });
    }

    /// <summary>
    /// Обновление пароля пользователя (только для Admin)
    /// </summary>
    [HttpPut("users/{userId}/password")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateUserPassword(int userId, [FromBody] UpdateUserPasswordRequest request)
    {
        var (success, error) = await _authService.UpdateUserPasswordAsync(userId, request.NewPassword);
        if (!success)
            return BadRequest(new { message = error });

        return Ok(new { message = "Пароль обновлён" });
    }

    /// <summary>
    /// Создание нового пользователя (только для Admin)
    /// </summary>
    [HttpPost("users")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest request)
    {
        var (success, error) = await _authService.CreateUserAsync(request);
        if (!success)
            return BadRequest(new { message = error });

        return Ok(new { message = "Пользователь создан" });
    }
}