namespace Board.API.Models;

/// <summary>
/// Связь многие-ко-многим между Card и Tag
/// </summary>
public class CardTag
{
    public int CardId { get; set; }
    public Card Card { get; set; } = null!;

    public int TagId { get; set; }
    public Tag Tag { get; set; } = null!;
}