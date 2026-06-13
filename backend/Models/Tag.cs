using System.ComponentModel.DataAnnotations;

namespace Board.API.Models;

public class Tag
{
    public int Id { get; set; }

    [Required, MaxLength(50)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(7)]
    public string Color { get; set; } = "#3B82F6"; // Hex color

    // Навигационные свойства
    public ICollection<CardTag> CardTags { get; set; } = new List<CardTag>();
}