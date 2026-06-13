using System.ComponentModel.DataAnnotations;

namespace Board.API.Models;

public class ActivityLog
{
    public int Id { get; set; }

    [Required, MaxLength(500)]
    public string Action { get; set; } = string.Empty; // e.g., "created card", "moved card", "added comment"

    public int BoardId { get; set; }
    public BoardModel Board { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public int? CardId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}