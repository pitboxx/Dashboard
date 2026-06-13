namespace Board.API.Models;

/// <summary>
/// Связь многие-ко-многим между Board и User (участники доски)
/// </summary>
public class BoardMember
{
    public int BoardId { get; set; }
    public BoardModel Board { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
}