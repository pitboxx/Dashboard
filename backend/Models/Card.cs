using System.ComponentModel.DataAnnotations;

namespace Board.API.Models;

public class Card
{
    public int Id { get; set; }

    [Required, MaxLength(300)]
    public string Title { get; set; } = string.Empty;

    public string? Description { get; set; } // Markdown support

    [MaxLength(20)]
    public string Priority { get; set; } = "medium"; // low, medium, high, urgent

    public DateTime? DueDate { get; set; }

    public int Position { get; set; }

    public int BoardColumnId { get; set; }
    public BoardColumn BoardColumn { get; set; } = null!;

    public int? AssigneeId { get; set; }
    public User? Assignee { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Навигационные свойства
    public ICollection<Comment> Comments { get; set; } = new List<Comment>();
    public ICollection<CardTag> CardTags { get; set; } = new List<CardTag>();
}