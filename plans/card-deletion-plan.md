# Plan: Card Deletion Feature (Admin Only)

## Overview

Add the ability for administrators to delete cards. The delete button should appear:
1. On the card card itself (in the board view)
2. Inside the card modal (when viewing/editing a card)

## Backend Changes

### 1. [`backend/Services/BoardService.cs`](backend/Services/BoardService.cs:539) — Add admin check to `DeleteCardAsync`

**Current behavior:** Any board member can delete a card (only checks board membership).

**Required change:** Add `IsAdminAsync(userId)` check at the beginning of the method, similar to how `DeleteBoardAsync`, `DeleteColumnAsync`, etc. work.

```csharp
public async Task<bool> DeleteCardAsync(int cardId, int userId)
{
    if (!await IsAdminAsync(userId))
        return false;

    // ... rest of existing code
}
```

## Frontend Changes

### 2. [`frontend/src/app/components/card-modal/card-modal.component.ts`](frontend/src/app/components/card-modal/card-modal.component.ts) — Add delete button in card modal

**Changes needed:**
- Import `AuthService` and inject it
- Add `@Output() cardDeleted = new EventEmitter<number>();` event emitter
- Add `deleteCard()` method that:
  - Shows confirmation dialog (`confirm()`)
  - Calls `boardService.deleteCard(this.card.id)`
  - Emits `cardDeleted` event on success
- Add delete button in the modal header (next to the close button), visible only when `authService.currentUser()?.role === 'Admin'`

**Template changes (modal header section, lines 18-23):**
```html
<div class="modal-header">
  <div class="priority-badge" [class]="card.priority">
    {{ getPriorityLabel() }}
  </div>
  <div class="modal-header-actions">
    @if (authService.currentUser()?.role === 'Admin') {
      <button class="btn-delete" (click)="deleteCard()" title="Удалить карточку">🗑️</button>
    }
    <button class="btn-close" (click)="close.emit()">✕</button>
  </div>
</div>
```

**Style additions:**
```css
.modal-header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.btn-delete {
  background: none;
  border: none;
  font-size: 1.1rem;
  cursor: pointer;
  color: #999;
  padding: 0.25rem;
  border-radius: 6px;
  transition: all 0.2s;
}
.btn-delete:hover {
  background: #fff0f0;
  color: #d32f2f;
}
```

### 3. [`frontend/src/app/pages/board-detail/board-detail.component.ts`](frontend/src/app/pages/board-detail/board-detail.component.ts) — Add delete button on card card

**Changes needed:**
- Add `deleteCard(card: CardResponse, event: MouseEvent)` method that:
  - Stops event propagation (to prevent opening the modal)
  - Shows confirmation dialog
  - Calls `boardService.deleteCard(card.id)`
  - Reloads the board on success
- Add delete button on each card, visible only when `isAdmin()` returns true

**Template changes (card section, around line 125-160):**
Add a delete button inside the card div, positioned absolutely or at the top-right of the card.

```html
@for (card of column.cards; track card.id) {
  <div class="card" cdkDrag (click)="openCard(card)">
    @if (isAdmin()) {
      <button class="card-btn-delete" (click)="deleteCard(card, $event)" title="Удалить карточку">✕</button>
    }
    <div class="card-priority" [class]="card.priority"></div>
    <!-- rest of card content -->
  </div>
}
```

**Style additions:**
```css
.card {
  position: relative;
  /* ... existing styles */
}
.card-btn-delete {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  background: rgba(0,0,0,0.05);
  border: none;
  border-radius: 50%;
  font-size: 0.75rem;
  color: #999;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: all 0.2s;
  z-index: 1;
  line-height: 1;
}
.card:hover .card-btn-delete {
  opacity: 1;
}
.card-btn-delete:hover {
  background: #ffebee;
  color: #d32f2f;
}
```

### 4. Wire up card deletion in board-detail component

**Changes in [`board-detail.component.ts`](frontend/src/app/pages/board-detail/board-detail.component.ts):**
- Add `deleteCard` method
- Update the `app-card-modal` binding to handle `cardDeleted` event:
  ```html
  <app-card-modal
    [card]="card"
    (close)="selectedCard.set(null)"
    (cardUpdated)="onCardUpdated($event)"
    (cardDeleted)="onCardDeleted($event)"
  />
  ```
- Add `onCardDeleted(cardId: number)` method that closes the modal and reloads the board

## Data Flow

```
User clicks delete (on card or in modal)
  → confirm() dialog
  → boardService.deleteCard(cardId)  // DELETE /api/boards/cards/{cardId}
  → Backend: checks IsAdmin + board membership
  → Backend: logs activity, sends SignalR CardUpdated (action: "deleted")
  → Frontend: reloads board, closes modal if open
  → SignalR: other clients receive CardUpdated notification and reload
```

## Files to Modify

| File | Change |
|------|--------|
| `backend/Services/BoardService.cs` | Add `IsAdminAsync` check to `DeleteCardAsync` |
| `frontend/src/app/components/card-modal/card-modal.component.ts` | Add delete button + logic |
| `frontend/src/app/pages/board-detail/board-detail.component.ts` | Add delete button on card + wire up modal deletion |

## No Changes Needed

- `backend/Controllers/BoardsController.cs` — endpoint already exists
- `frontend/src/app/services/board.service.ts` — `deleteCard()` method already exists
- `frontend/src/app/models/models.ts` — no new models needed
- `frontend/src/app/services/signalr.service.ts` — already handles `CardUpdated` with `action: "deleted"`