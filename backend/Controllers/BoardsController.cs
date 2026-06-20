using System.Security.Claims;
using Board.API.Models.DTOs;
using Board.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Board.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class BoardsController : ControllerBase
{
    private readonly BoardService _boardService;

    public BoardsController(BoardService boardService)
    {
        _boardService = boardService;
    }

    private int GetUserId() =>
        int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "0");

    // ==================== Boards ====================

    /// <summary>
    /// Получить все доски текущего пользователя
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetBoards()
    {
        var boards = await _boardService.GetBoardsAsync(GetUserId());
        return Ok(boards);
    }

    /// <summary>
    /// Получить доску по ID с колонками и карточками
    /// </summary>
    [HttpGet("{boardId}")]
    public async Task<IActionResult> GetBoard(int boardId)
    {
        var board = await _boardService.GetBoardByIdAsync(boardId, GetUserId());
        if (board == null)
            return NotFound(new { message = "Доска не найдена" });
        return Ok(board);
    }

    /// <summary>
    /// Создать новую доску (только для Admin)
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateBoard([FromBody] BoardRequest request)
    {
        var board = await _boardService.CreateBoardAsync(request, GetUserId());
        if (board == null)
            return Forbid();
        return CreatedAtAction(nameof(GetBoard), new { boardId = board.Id }, board);
    }

    /// <summary>
    /// Обновить доску
    /// </summary>
    [HttpPut("{boardId}")]
    public async Task<IActionResult> UpdateBoard(int boardId, [FromBody] BoardRequest request)
    {
        var board = await _boardService.UpdateBoardAsync(boardId, request, GetUserId());
        if (board == null)
            return NotFound(new { message = "Доска не найдена" });
        return Ok(board);
    }

    /// <summary>
    /// Удалить доску
    /// </summary>
    [HttpDelete("{boardId}")]
    public async Task<IActionResult> DeleteBoard(int boardId)
    {
        var result = await _boardService.DeleteBoardAsync(boardId, GetUserId());
        if (!result)
            return NotFound(new { message = "Доска не найдена" });
        return NoContent();
    }

    // ==================== Columns ====================

    /// <summary>
    /// Создать колонку в доске
    /// </summary>
    [HttpPost("{boardId}/columns")]
    public async Task<IActionResult> CreateColumn(int boardId, [FromBody] BoardColumnRequest request)
    {
        var column = await _boardService.CreateColumnAsync(boardId, request, GetUserId());
        if (column == null)
            return NotFound(new { message = "Доска не найдена" });
        return CreatedAtAction(nameof(GetBoard), new { boardId }, column);
    }

    /// <summary>
    /// Обновить колонку
    /// </summary>
    [HttpPut("columns/{columnId}")]
    public async Task<IActionResult> UpdateColumn(int columnId, [FromBody] BoardColumnRequest request)
    {
        var column = await _boardService.UpdateColumnAsync(columnId, request, GetUserId());
        if (column == null)
            return NotFound(new { message = "Колонка не найдена" });
        return Ok(column);
    }

    /// <summary>
    /// Изменить порядок колонок в доске
    /// </summary>
    [HttpPut("{boardId}/columns/reorder")]
    public async Task<IActionResult> ReorderColumns(int boardId, [FromBody] ReorderColumnsRequest request)
    {
        var result = await _boardService.ReorderColumnsAsync(boardId, request, GetUserId());
        if (!result)
            return NotFound(new { message = "Доска не найдена" });
        return Ok(new { message = "Порядок колонок изменён" });
    }

    /// <summary>
    /// Удалить колонку
    /// </summary>
    [HttpDelete("columns/{columnId}")]
    public async Task<IActionResult> DeleteColumn(int columnId)
    {
        var result = await _boardService.DeleteColumnAsync(columnId, GetUserId());
        if (!result)
            return NotFound(new { message = "Колонка не найдена" });
        return NoContent();
    }

    // ==================== Cards ====================

    /// <summary>
    /// Создать карточку
    /// </summary>
    [HttpPost("cards")]
    public async Task<IActionResult> CreateCard([FromBody] CardRequest request)
    {
        var card = await _boardService.CreateCardAsync(request, GetUserId());
        if (card == null)
            return NotFound(new { message = "Колонка не найдена или доступ запрещён" });
        return CreatedAtAction(nameof(GetCard), new { cardId = card.Id }, card);
    }

    /// <summary>
    /// Получить карточку по ID
    /// </summary>
    [HttpGet("cards/{cardId}")]
    public async Task<IActionResult> GetCard(int cardId)
    {
        var card = await _boardService.GetCardByIdAsync(cardId, GetUserId());
        if (card == null)
            return NotFound(new { message = "Карточка не найдена" });
        return Ok(card);
    }

    /// <summary>
    /// Обновить карточку
    /// </summary>
    [HttpPut("cards/{cardId}")]
    public async Task<IActionResult> UpdateCard(int cardId, [FromBody] CardRequest request)
    {
        var card = await _boardService.UpdateCardAsync(cardId, request, GetUserId());
        if (card == null)
            return NotFound(new { message = "Карточка не найдена" });
        return Ok(card);
    }

    /// <summary>
    /// Переместить карточку в другую колонку
    /// </summary>
    [HttpPatch("cards/{cardId}/move")]
    public async Task<IActionResult> MoveCard(int cardId, [FromBody] CardMoveRequest request)
    {
        var card = await _boardService.MoveCardAsync(cardId, request, GetUserId());
        if (card == null)
            return NotFound(new { message = "Карточка не найдена" });
        return Ok(card);
    }

    /// <summary>
    /// Изменить исполнителя карточки
    /// </summary>
    [HttpPatch("cards/{cardId}/assignee")]
    public async Task<IActionResult> UpdateCardAssignee(int cardId, [FromBody] CardAssigneeRequest request)
    {
        var card = await _boardService.UpdateCardAssigneeAsync(cardId, request, GetUserId());
        if (card == null)
            return NotFound(new { message = "Карточка не найдена" });
        return Ok(card);
    }

    /// <summary>
    /// Удалить карточку
    /// </summary>
    [HttpDelete("cards/{cardId}")]
    public async Task<IActionResult> DeleteCard(int cardId)
    {
        var result = await _boardService.DeleteCardAsync(cardId, GetUserId());
        if (!result)
            return NotFound(new { message = "Карточка не найдена" });
        return NoContent();
    }

    // ==================== Comments ====================

    /// <summary>
    /// Получить комментарии карточки с пагинацией
    /// </summary>
    [HttpGet("cards/{cardId}/comments")]
    public async Task<IActionResult> GetComments(int cardId, [FromQuery] int page = 1, [FromQuery] int pageSize = 10)
    {
        var comments = await _boardService.GetCommentsAsync(cardId, GetUserId(), page, pageSize);
        return Ok(comments);
    }

    /// <summary>
    /// Добавить комментарий к карточке
    /// </summary>
    [HttpPost("cards/{cardId}/comments")]
    public async Task<IActionResult> AddComment(int cardId, [FromBody] CommentRequest request)
    {
        var comment = await _boardService.AddCommentAsync(cardId, request, GetUserId());
        if (comment == null)
            return NotFound(new { message = "Карточка не найдена" });
        return CreatedAtAction(nameof(GetComments), new { cardId }, comment);
    }

    /// <summary>
    /// Удалить комментарий
    /// </summary>
    [HttpDelete("comments/{commentId}")]
    public async Task<IActionResult> DeleteComment(int commentId)
    {
        var result = await _boardService.DeleteCommentAsync(commentId, GetUserId());
        if (!result)
            return NotFound(new { message = "Комментарий не найден" });
        return NoContent();
    }

    // ==================== Members ====================

    /// <summary>
    /// Добавить участника в доску по email
    /// </summary>
    [HttpPost("{boardId}/members")]
    public async Task<IActionResult> AddMember(int boardId, [FromBody] AddMemberRequest request)
    {
        var member = await _boardService.AddMemberAsync(boardId, request, GetUserId());
        if (member == null)
            return BadRequest(new { message = "Не удалось добавить участника. Проверьте email или доступ" });
        return Ok(member);
    }

    /// <summary>
    /// Удалить участника из доски
    /// </summary>
    [HttpDelete("{boardId}/members/{memberUserId}")]
    public async Task<IActionResult> RemoveMember(int boardId, int memberUserId)
    {
        var result = await _boardService.RemoveMemberAsync(boardId, memberUserId, GetUserId());
        if (!result)
            return NotFound(new { message = "Участник не найден" });
        return NoContent();
    }

    // ==================== Tags ====================

    /// <summary>
    /// Получить все теги
    /// </summary>
    [HttpGet("tags")]
    public async Task<IActionResult> GetTags()
    {
        var tags = await _boardService.GetTagsAsync();
        return Ok(tags);
    }

    /// <summary>
    /// Создать новый тег
    /// </summary>
    [HttpPost("tags")]
    public async Task<IActionResult> CreateTag([FromBody] TagRequest request)
    {
        var tag = await _boardService.CreateTagAsync(request);
        return CreatedAtAction(nameof(GetTags), tag);
    }

    /// <summary>
    /// Удалить тег
    /// </summary>
    [HttpDelete("tags/{tagId}")]
    public async Task<IActionResult> DeleteTag(int tagId)
    {
        var result = await _boardService.DeleteTagAsync(tagId);
        if (!result)
            return NotFound(new { message = "Тег не найден" });
        return NoContent();
    }

    // ==================== Activity Logs ====================

    /// <summary>
    /// Получить логи активности доски
    /// </summary>
    [HttpGet("{boardId}/activity")]
    public async Task<IActionResult> GetActivityLogs(int boardId)
    {
        var logs = await _boardService.GetActivityLogsAsync(boardId, GetUserId());
        return Ok(logs);
    }

    /// <summary>
    /// Получить все логи активности (глобально, для администратора) с пагинацией
    /// </summary>
    [HttpGet("activity/all")]
    public async Task<IActionResult> GetAllActivityLogs([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        var result = await _boardService.GetAllActivityLogsAsync(GetUserId(), page, pageSize);
        return Ok(result);
    }

    // ==================== Поиск и фильтрация ====================

    /// <summary>
    /// Поиск и фильтрация карточек в доске
    /// </summary>
    [HttpPost("{boardId}/cards/search")]
    public async Task<IActionResult> SearchCards(int boardId, [FromBody] CardSearchRequest request)
    {
        request.BoardId = boardId;
        var result = await _boardService.SearchCardsAsync(request, GetUserId());
        return Ok(result);
    }
}