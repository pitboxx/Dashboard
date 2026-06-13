using System.ComponentModel.DataAnnotations;

namespace Board.API.Models;

public class BoardColumn
{
    public int Id { get; set; }

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    public int Position { get; set; }

    public int BoardId { get; set; }
    public BoardModel Board { get; set; } = null!;

    // Навигационные свойства
    public ICollection<Card> Cards { get; set; } = new List<Card>();
}