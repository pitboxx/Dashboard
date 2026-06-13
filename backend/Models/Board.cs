using System.ComponentModel.DataAnnotations;

namespace Board.API.Models;

public class BoardModel
{
    public int Id { get; set; }

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Description { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Навигационные свойства
    public ICollection<BoardColumn> Columns { get; set; } = new List<BoardColumn>();
    public ICollection<BoardMember> Members { get; set; } = new List<BoardMember>();
    public ICollection<ActivityLog> ActivityLogs { get; set; } = new List<ActivityLog>();
}