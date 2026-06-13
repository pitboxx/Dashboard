using Microsoft.AspNetCore.SignalR;

namespace Board.API.Hubs;

/// <summary>
/// Хаб SignalR для уведомлений в реальном времени о событиях на досках
/// </summary>
public class BoardHub : Hub
{
    /// <summary>
    /// Подключение к группе доски для получения уведомлений
    /// </summary>
    public async Task JoinBoard(int boardId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"board_{boardId}");
    }

    /// <summary>
    /// Отключение от группы доски
    /// </summary>
    public async Task LeaveBoard(int boardId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"board_{boardId}");
    }

    public override async Task OnConnectedAsync()
    {
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        await base.OnDisconnectedAsync(exception);
    }
}