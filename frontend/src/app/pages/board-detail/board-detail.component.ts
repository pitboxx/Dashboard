import { Component, OnInit, OnDestroy, NgZone, signal, inject, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DatePipe, SlicePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CdkDragDrop, CdkDropList, CdkDrag, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { Subscription } from 'rxjs';
import { BoardService } from '../../services/board.service';
import { SignalRService } from '../../services/signalr.service';
import { AuthService } from '../../services/auth.service';
import { BoardResponse, BoardColumnResponse, CardResponse, CardSearchRequest, ToastMessage } from '../../models/models';
import { BoardHeaderComponent } from '../../components/board-header/board-header.component';
import { ActivityLogComponent } from '../../components/activity-log/activity-log.component';
import { SearchFilterComponent } from '../../components/search-filter/search-filter.component';
import { CardModalComponent } from '../../components/card-modal/card-modal.component';

@Component({
  selector: 'app-board-detail',
  standalone: true,
  imports: [
    BoardHeaderComponent,
    ActivityLogComponent,
    SearchFilterComponent,
    CardModalComponent,
    CdkDropList,
    CdkDrag,
    ReactiveFormsModule,
    DatePipe,
    SlicePipe
  ],
  template: `
    <div class="board-detail">
      <div class="board-top-bar">
        <button class="btn-back" (click)="router.navigate(['/boards'])">← Все доски</button>
        <button class="btn-dashboard" (click)="router.navigate(['/boards', boardId, 'dashboard'])">
          📊 Аналитика
        </button>
      </div>

      @if (board(); as b) {
        <app-board-header
          [board]="b"
          (titleChanged)="updateTitle($event)"
          (memberAdded)="addMember($event)"
          (memberRemoved)="removeMember($event)"
          (deleteBoard)="deleteBoard()"
          (toggleActivity)="showActivity.set(!showActivity())"
          (addColumn)="showAddColumnForm()"
        />

        <app-search-filter
          [boardId]="boardId"
          [columns]="b.columns"
          (search)="onSearch($event)"
        />
      }

      @if (loading()) {
        <div class="loading">Загрузка доски...</div>
      } @else if (board(); as b) {
        <div
          class="board-columns"
          cdkDropList
          cdkDropListOrientation="horizontal"
          [cdkDropListData]="b.columns"
          (cdkDropListDropped)="onColumnDrop($event)"
        >
          @if (showAddColumn) {
            <div class="column column-add-form">
              <div class="add-column-form" [formGroup]="columnForm">
                <div class="add-column-header">Новая колонка</div>
                <input
                  type="text"
                  formControlName="title"
                  placeholder="Название колонки"
                  (keyup.enter)="createColumn()"
                  (keyup.escape)="cancelAddColumn()"
                  [class.invalid]="isColumnFieldInvalid()"
                  #columnInput
                />
                @if (isColumnFieldInvalid()) {
                  <span class="field-error">Введите название</span>
                }
                <div class="add-column-actions">
                  <button class="btn-add" (click)="createColumn()" [disabled]="columnForm.invalid">Добавить</button>
                  <button class="btn-cancel" (click)="cancelAddColumn()">Отмена</button>
                </div>
              </div>
            </div>
          }
          @for (column of b.columns; track column.id) {
            <div class="column" [class.cdkDrag]="isAdmin()" cdkDrag [cdkDragData]="column" [cdkDragDisabled]="!isAdmin()">
              <div class="column-header">
                @if (isAdmin()) {
                  <div class="column-drag-handle" cdkDragHandle>⠿</div>
                }
                @if (editingColumnId === column.id) {
                  <div class="column-title-edit" [formGroup]="columnEditControl()!">
                    <input
                      type="text"
                      formControlName="title"
                      (keyup.enter)="saveColumnTitle(column.id)"
                      (keyup.escape)="cancelColumnEdit()"
                      (blur)="saveColumnTitle(column.id)"
                      #columnTitleInput
                    />
                  </div>
                } @else {
                  <h3 [class.editable]="isAdmin()" (dblclick)="isAdmin() && startColumnEdit(column)">{{ column.title }}</h3>
                }
                <span class="card-count">{{ column.cards.length }}</span>
                <button class="btn-column-action" (click)="showAddCardForm(column.id)" title="Добавить карточку">+</button>
                @if (isAdmin()) {
                  <button class="btn-column-action btn-column-edit" (click)="startColumnEdit(column)" title="Редактировать колонку">✏️</button>
                  <button class="btn-column-action btn-column-delete" (click)="deleteColumn(column)" title="Удалить колонку">🗑️</button>
                }
              </div>

              <div
                cdkDropList
                [cdkDropListData]="column.cards"
                [cdkDropListConnectedTo]="connectedLists"
                class="card-list"
                (cdkDropListDropped)="onDrop($event)"
                [id]="'col-' + column.id"
              >
                @for (card of column.cards; track card.id) {
                  <div
                    class="card"
                    cdkDrag
                    (cdkDragStarted)="onDragStarted()"
                    (cdkDragEnded)="onDragEnded()"
                    (click)="openCard(card)"
                  >
                    @if (isAdmin()) {
                      <button class="card-btn-delete" (click)="deleteCard(card, $event)" title="Удалить карточку">✕</button>
                    }
                    <div class="card-priority" [class]="card.priority"></div>
                    <div class="card-body">
                      <h4>{{ card.title }}</h4>
                      @if (card.description) {
                        <p>{{ card.description | slice:100 }}</p>
                      }
                      <div class="card-footer">
                        <div class="card-tags">
                          @for (tag of card.tags.slice(0, 3); track tag.id) {
                            <span class="card-tag" [style.background]="tag.color + '20'" [style.color]="tag.color">
                              {{ tag.name }}
                            </span>
                          }
                        </div>
                        <div class="card-meta">
                          @if (card.priority === 'high' || card.priority === 'urgent') {
                            <span class="priority-icon">❗</span>
                          }
                          @if (card.commentCount > 0) {
                            <span class="comment-icon">💬 {{ card.commentCount }}</span>
                          }
                          @if (card.dueDate) {
                            <span class="due-date" [class.overdue]="isOverdue(card.dueDate)">
                              {{ card.dueDate | date:'dd.MM' }}
                            </span>
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                } @empty {
                  <div class="empty-column">Нет карточек</div>
                }

                @if (addingInColumn === column.id) {
                  <div class="quick-add-form" [formGroup]="quickCardForm">
                    <input
                      type="text"
                      formControlName="title"
                      placeholder="Название карточки"
                      (keyup.enter)="createCard(column.id)"
                      (keyup.escape)="cancelAddCard()"
                      [class.invalid]="isQuickCardInvalid()"
                      #cardInput
                    />
                    @if (isQuickCardInvalid()) {
                      <span class="field-error">Введите название</span>
                    }
                    <div class="quick-add-actions">
                      <button class="btn-add" (click)="createCard(column.id)" [disabled]="quickCardForm.invalid">Добавить</button>
                      <button class="btn-cancel" (click)="cancelAddCard()">Отмена</button>
                    </div>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      }

      @if (showActivity()) {
        <div class="activity-overlay" (click)="showActivity.set(false)">
          <div class="activity-container" (click)="$event.stopPropagation()">
            <app-activity-log [boardId]="boardId" (close)="showActivity.set(false)" />
          </div>
        </div>
      }

      @if (selectedCard(); as card) {
        <app-card-modal
          [card]="card"
          [members]="board()?.members ?? []"
          (close)="selectedCard.set(null)"
          (cardUpdated)="onCardUpdated($event)"
          (cardDeleted)="onCardDeleted($event)"
        />
      }

      <!-- Toast уведомления -->
      @if (signalRService.toasts().length > 0) {
        <div class="toast-container">
          @for (toast of signalRService.toasts(); track toast.id) {
            <div class="toast" [class]="toast.type">
              <span class="toast-text">{{ toast.text }}</span>
              <button class="toast-close" (click)="dismissToast(toast.id)">✕</button>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .board-detail {
      padding: 1rem 1.5rem;
      height: 100dvh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .board-top-bar {
      display: flex;
      justify-content: space-between;
      margin-bottom: 0.75rem;
    }
    .btn-back {
      background: none;
      border: none;
      color: #4a3aff;
      font-size: 0.95rem;
      cursor: pointer;
      padding: 0.4rem 0.75rem;
      border-radius: 8px;
      transition: background 0.2s;
    }
    .btn-back:hover {
      background: #f0f0ff;
    }
    .btn-dashboard {
      padding: 0.4rem 0.75rem;
      background: #f0f0ff;
      color: #4a3aff;
      border: 1px solid #d0d0ff;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.85rem;
    }
    .loading {
      text-align: center;
      padding: 3rem;
      color: #666;
    }
    .board-columns {
      display: flex;
      gap: 1rem;
      flex: 1;
      overflow-x: auto;
      padding: 0.5rem 0;
    }
    .column {
      width: 300px;
      min-width: 300px;
      max-width: 300px;
      flex: 0 0 auto;
      background: #f4f5f7;
      border-radius: 12px;
      display: flex;
      flex-direction: column;
      max-height: 100%;
      transition: opacity 0.2s, box-shadow 0.2s;
    }
    .column.cdk-drag-preview {
      box-shadow: 0 8px 24px rgba(0,0,0,0.2);
      transform: rotate(2deg);
      opacity: 0.95;
    }
    .column.cdk-drag-placeholder {
      opacity: 0.3;
      border: 2px dashed #4a3aff;
    }
    .column.cdk-drag-animating {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }
    .board-columns.cdk-drop-list-dragging .column:not(.cdk-drag-placeholder) {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }
    .column-header {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.85rem 1rem;
    }
    .column-drag-handle {
      cursor: grab;
      color: #bbb;
      font-size: 1.1rem;
      line-height: 1;
      padding: 0.1rem 0.2rem;
      border-radius: 4px;
      transition: color 0.2s, background 0.2s;
      user-select: none;
    }
    .column-drag-handle:hover {
      color: #666;
      background: #e0e0e0;
    }
    .column-drag-handle:active {
      cursor: grabbing;
    }
    .column-header h3 {
      margin: 0;
      font-size: 0.95rem;
      color: #1a1a2e;
      flex: 1;
      cursor: pointer;
      padding: 0.15rem 0.3rem;
      border-radius: 4px;
      transition: background 0.2s;
    }
    .column-header h3:hover {
      background: #e8e8e8;
    }
    .column-title-edit {
      flex: 1;
    }
    .column-title-edit input {
      width: 100%;
      padding: 0.3rem 0.5rem;
      border: 2px solid #4a3aff;
      border-radius: 6px;
      font-size: 0.9rem;
      font-weight: 600;
      outline: none;
      box-sizing: border-box;
    }
    .card-count {
      background: #e0e0e0;
      color: #666;
      padding: 0.15rem 0.5rem;
      border-radius: 12px;
      font-size: 0.8rem;
      font-weight: 600;
    }
    .btn-column-action {
      background: none;
      border: none;
      font-size: 1rem;
      color: #999;
      cursor: pointer;
      padding: 0.15rem 0.3rem;
      border-radius: 6px;
      transition: background 0.2s, color 0.2s;
      line-height: 1;
    }
    .btn-column-action:hover {
      background: #e0e0e0;
      color: #666;
    }
    .btn-column-edit:hover {
      background: #e8f0ff;
      color: #4a3aff;
    }
    .btn-column-delete:hover {
      background: #fff0f0;
      color: #d32f2f;
    }
    .column-add-form {
      width: 300px;
      min-width: 300px;
      max-width: 300px;
      flex: 0 0 auto;
      background: #f0f4ff;
      border: 2px dashed #4a3aff;
      border-radius: 12px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      max-height: 100%;
    }
    .add-column-form {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .add-column-header {
      font-size: 0.95rem;
      font-weight: 600;
      color: #4a3aff;
    }
    .add-column-form input {
      padding: 0.5rem 0.75rem;
      border: 2px solid #4a3aff;
      border-radius: 8px;
      font-size: 0.9rem;
      outline: none;
    }
    .add-column-form input.invalid {
      border-color: #d32f2f;
    }
    .add-column-actions {
      display: flex;
      gap: 0.5rem;
    }
    .card-list {
      flex: 1;
      overflow-y: auto;
      padding: 0 0.5rem 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      min-height: 60px;
    }
    .card {
      background: white;
      border-radius: 10px;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
      cursor: pointer;
      transition: box-shadow 0.2s, transform 0.15s;
      overflow: hidden;
      display: flex;
      position: relative;
    }
    .card:hover {
      box-shadow: 0 4px 12px rgba(0,0,0,0.12);
    }
    .card.cdk-drag-preview {
      box-shadow: 0 8px 24px rgba(0,0,0,0.2);
      transform: rotate(3deg);
    }
    .card.cdk-drag-placeholder {
      opacity: 0.3;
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
      font-size: 0.7rem;
      color: #999;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: all 0.2s;
      z-index: 1;
      line-height: 1;
      padding: 0;
    }
    .card:hover .card-btn-delete {
      opacity: 1;
    }
    .card-btn-delete:hover {
      background: #ffebee;
      color: #d32f2f;
    }
    .card-priority {
      width: 4px;
      flex-shrink: 0;
    }
    .card-priority.low { background: #4caf50; }
    .card-priority.medium { background: #ff9800; }
    .card-priority.high { background: #f44336; }
    .card-priority.urgent { background: #9c27b0; }
    .card-body {
      padding: 0.65rem 0.75rem;
      flex: 1;
      min-width: 0;
    }
    .card-body h4 {
      margin: 0 0 0.3rem;
      font-size: 0.9rem;
      color: #1a1a2e;
    }
    .card-body p {
      margin: 0 0 0.5rem;
      font-size: 0.8rem;
      color: #888;
      line-height: 1.3;
    }
    .card-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .card-tags {
      display: flex;
      gap: 0.3rem;
      flex-wrap: wrap;
    }
    .card-tag {
      padding: 0.15rem 0.4rem;
      border-radius: 10px;
      font-size: 0.7rem;
      font-weight: 500;
    }
    .card-meta {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.75rem;
      color: #888;
    }
    .due-date.overdue {
      color: #f44336;
      font-weight: 600;
    }
    .empty-column {
      text-align: center;
      padding: 1.5rem;
      color: #aaa;
      font-size: 0.85rem;
    }
    .quick-add-form {
      padding: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      flex-shrink: 0;
    }
    .quick-add-form input {
      padding: 0.5rem 0.65rem;
      border: 2px solid #4a3aff;
      border-radius: 8px;
      font-size: 0.85rem;
      outline: none;
    }
    .quick-add-form input.invalid {
      border-color: #d32f2f;
    }
    .field-error {
      font-size: 0.78rem;
      color: #d32f2f;
    }
    .quick-add-actions {
      display: flex;
      gap: 0.5rem;
    }
    .btn-add {
      padding: 0.4rem 0.75rem;
      background: #4a3aff;
      color: white;
      border: none;
      border-radius: 6px;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .btn-cancel {
      padding: 0.4rem 0.75rem;
      background: #e0e0e0;
      color: #666;
      border: none;
      border-radius: 6px;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .activity-overlay {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.3);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 100;
    }
    .activity-container {
      width: 400px;
      max-width: 90vw;
    }

    /* Toast уведомления */
    .toast-container {
      position: fixed;
      bottom: 1.5rem;
      right: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      z-index: 2000;
      max-width: 380px;
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1rem;
      border-radius: 10px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.15);
      font-size: 0.85rem;
      animation: slideIn 0.3s ease-out;
      color: white;
    }
    .toast.info {
      background: #4a3aff;
    }
    .toast.success {
      background: #2e7d32;
    }
    .toast.warning {
      background: #e65100;
    }
    .toast-text {
      flex: 1;
      line-height: 1.3;
    }
    .toast-close {
      background: none;
      border: none;
      color: rgba(255,255,255,0.8);
      cursor: pointer;
      font-size: 0.9rem;
      padding: 0.1rem;
      line-height: 1;
    }
    .toast-close:hover {
      color: white;
    }
    @keyframes slideIn {
      from {
        transform: translateX(100%);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    /* Адаптация для мобильных */
    @media (max-width: 768px) {
      .board-detail {
        padding: 0.75rem 0.75rem;
      }
      .board-top-bar {
        margin-bottom: 0.5rem;
      }
      .btn-back, .btn-dashboard {
        font-size: 0.8rem;
        padding: 0.35rem 0.5rem;
      }
      .column {
        width: 260px;
        min-width: 260px;
        max-width: 260px;
      }
      .column-add-form {
        width: 260px;
        min-width: 260px;
        max-width: 260px;
      }
      .activity-container {
        width: 90vw;
        max-width: 400px;
      }
    }

    @media (max-width: 480px) {
      .board-detail {
        padding: 0.5rem 0.5rem;
      }
      .board-top-bar {
        margin-bottom: 0.4rem;
      }
      .btn-back, .btn-dashboard {
        font-size: 0.75rem;
        padding: 0.3rem 0.4rem;
      }
      .board-columns {
        gap: 0.75rem;
        padding: 0.3rem 0;
      }
      .column {
        width: 85vw;
        min-width: 85vw;
        max-width: 85vw;
      }
      .column-add-form {
        width: 85vw;
        min-width: 85vw;
        max-width: 85vw;
      }
      .column-header {
        padding: 0.65rem 0.75rem;
      }
      .column-header h3 {
        font-size: 0.85rem;
      }
      .card-body {
        padding: 0.5rem 0.6rem;
      }
      .card-body h4 {
        font-size: 0.85rem;
      }
      .toast-container {
        bottom: 0.75rem;
        right: 0.75rem;
        left: 0.75rem;
        max-width: none;
      }
      .activity-container {
        width: 95vw;
        max-width: 95vw;
      }
    }
  `]
})
export class BoardDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private boardService = inject(BoardService);
  protected signalRService = inject(SignalRService);
  protected authService = inject(AuthService);
  protected router = inject(Router);
  private ngZone = inject(NgZone);

  /** Флаг для предотвращения открытия карточки после drag (Firefox fix) */
  private dragOccurred = false;

  isAdmin(): boolean {
    return this.authService.currentUser()?.role === 'Admin';
  }

  @ViewChild(SearchFilterComponent) searchFilter!: SearchFilterComponent;

  private fb = inject(FormBuilder);

  quickCardForm: FormGroup;
  columnForm: FormGroup;
  boardId = 0;
  board = signal<BoardResponse | null>(null);
  loading = signal(true);
  showActivity = signal(false);
  selectedCard = signal<CardResponse | null>(null);
  addingInColumn: number | null = null;
  editingColumnId: number | null = null;
  columnEditControl = signal<FormGroup | null>(null);
  showAddColumn = false;

  private signalRSubscriptions: Subscription[] = [];

  constructor() {
    this.quickCardForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(1)]]
    });
    this.columnForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(1)]]
    });
  }

  get connectedLists(): string[] {
    const b = this.board();
    if (!b) return [];
    return b.columns.map(c => `col-${c.id}`);
  }

  ngOnInit(): void {
    this.boardId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadBoard();

    // Присоединяемся к группе доски для получения SignalR уведомлений.
    // Метод joinBoard сам дождётся установки соединения, если оно ещё не готово.
    this.signalRService.joinBoard(this.boardId);

    // Подписываемся на SignalR уведомления через Subject (работает надёжнее effect)
    let pendingReload: ReturnType<typeof setTimeout> | null = null;

    const scheduleReload = () => {
      if (pendingReload) clearTimeout(pendingReload);
      pendingReload = setTimeout(() => {
        pendingReload = null;
        this.ngZone.run(() => this.loadBoard());
      }, 300);
    };

    this.signalRSubscriptions.push(
      this.signalRService.onCardMoved.subscribe(() => scheduleReload()),
      this.signalRService.onCardUpdated.subscribe(() => scheduleReload()),
      this.signalRService.onCardAssigneeChanged.subscribe(() => scheduleReload()),
      this.signalRService.onCommentAdded.subscribe(() => scheduleReload()),
      this.signalRService.onColumnChanged.subscribe(() => scheduleReload()),
      this.signalRService.onMemberChanged.subscribe(() => scheduleReload())
    );
  }

  ngOnDestroy(): void {
    this.signalRService.leaveBoard(this.boardId);
    // Отписываемся от всех подписок
    this.signalRSubscriptions.forEach(s => s.unsubscribe());
    this.signalRSubscriptions = [];
  }

  dismissToast(toastId: number): void {
    this.signalRService.toasts.update(t => t.filter(toast => toast.id !== toastId));
  }

  loadBoard(): void {
    this.boardService.getBoard(this.boardId).subscribe({
      next: (board) => {
        this.board.set(board);
        this.loading.set(false);
        this.signalRService.joinBoard(this.boardId);
      },
      error: () => this.loading.set(false)
    });
  }

  onDrop(event: CdkDragDrop<CardResponse[]>): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }

    const columnId = Number(event.container.id.replace('col-', ''));
    const card = event.container.data[event.currentIndex];

    this.boardService.moveCard(card.id, {
      boardColumnId: columnId,
      position: event.currentIndex
    }).subscribe();
  }

  onColumnDrop(event: CdkDragDrop<BoardColumnResponse[]>): void {
    moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);

    const columns = event.container.data.map((col, index) => ({
      id: col.id,
      position: index
    }));

    this.boardService.reorderColumns(this.boardId, { columns }).subscribe();
  }

  showAddCardForm(columnId: number): void {
    this.addingInColumn = columnId;
    this.quickCardForm.reset();
    setTimeout(() => {
      const input = document.querySelector('.quick-add-form input') as HTMLInputElement;
      input?.focus();
    }, 50);
  }

  isQuickCardInvalid(): boolean {
    const control = this.quickCardForm.get('title');
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  cancelAddCard(): void {
    this.addingInColumn = null;
    this.quickCardForm.reset();
  }

  createCard(columnId: number): void {
    if (this.quickCardForm.invalid) return;
    const title = this.quickCardForm.value.title.trim();
    this.boardService.createCard({
      title,
      description: null,
      priority: 'medium',
      dueDate: null,
      position: 0,
      boardColumnId: columnId,
      assigneeId: null,
      tagIds: []
    }).subscribe({
      next: () => {
        this.cancelAddCard();
        this.loadBoard();
      }
    });
  }

  onDragStarted(): void {
    this.dragOccurred = true;
  }

  onDragEnded(): void {
    // Сбрасываем флаг через микротаск, чтобы click обработался после
    setTimeout(() => { this.dragOccurred = false; }, 0);
  }

  openCard(card: CardResponse): void {
    if (this.dragOccurred) {
      return;
    }
    // Запрашиваем свежие данные карточки с сервера
    this.boardService.getCard(card.id).subscribe({
      next: (freshCard) => {
        this.selectedCard.set(freshCard);
      },
      error: () => {
        // Если не удалось получить свежие данные, используем те, что есть
        this.selectedCard.set(card);
      }
    });
  }

  onCardUpdated(_updated: CardResponse): void {
    this.loadBoard();
    // Обновляем список тегов в фильтре, если был создан новый тег
    this.searchFilter?.loadTags();
  }

  onCardDeleted(_cardId: number): void {
    this.selectedCard.set(null);
    this.loadBoard();
  }

  deleteCard(card: CardResponse, event: MouseEvent): void {
    event.stopPropagation();
    if (!confirm(`Удалить карточку "${card.title}"? Это действие нельзя отменить.`)) {
      return;
    }
    this.boardService.deleteCard(card.id).subscribe({
      next: () => this.loadBoard()
    });
  }

  updateTitle(title: string): void {
    const b = this.board();
    if (!b) return;
    this.boardService.updateBoard(this.boardId, { title, description: b.description }).subscribe({
      next: () => this.loadBoard()
    });
  }

  addMember(email: string): void {
    this.boardService.addMember(this.boardId, { email }).subscribe({
      next: () => this.loadBoard()
    });
  }

  removeMember(memberUserId: number): void {
    this.boardService.removeMember(this.boardId, memberUserId).subscribe({
      next: () => this.loadBoard()
    });
  }

  deleteBoard(): void {
    if (confirm('Удалить доску? Это действие нельзя отменить.')) {
      this.boardService.deleteBoard(this.boardId).subscribe({
        next: () => this.router.navigate(['/boards'])
      });
    }
  }

  onSearch(request: CardSearchRequest): void {
    this.boardService.searchCards(this.boardId, request).subscribe({
      next: (result) => {
        const b = this.board();
        if (!b) return;
        const updatedColumns = b.columns.map(col => ({
          ...col,
          cards: result.cards.filter(c => c.boardColumnId === col.id)
        }));
        this.board.set({ ...b, columns: updatedColumns });
      }
    });
  }

  isOverdue(dueDate: string): boolean {
    return new Date(dueDate) < new Date();
  }

  // ==================== Column Management ====================

  startColumnEdit(column: { id: number; title: string }): void {
    this.editingColumnId = column.id;
    const group = this.fb.group({
      title: [column.title, [Validators.required, Validators.minLength(1)]]
    });
    this.columnEditControl.set(group);
    setTimeout(() => {
      const input = document.querySelector('.column-title-edit input') as HTMLInputElement;
      input?.focus();
      input?.select();
    }, 50);
  }

  saveColumnTitle(columnId: number): void {
    const control = this.columnEditControl();
    if (!control || control.invalid) {
      this.cancelColumnEdit();
      return;
    }
    const newTitle = control.value.title.trim();
    if (!newTitle) {
      this.cancelColumnEdit();
      return;
    }
    this.boardService.updateColumn(columnId, { title: newTitle, position: 0 }).subscribe({
      next: () => {
        this.editingColumnId = null;
        this.columnEditControl.set(null);
        this.loadBoard();
      },
      error: () => {
        this.editingColumnId = null;
        this.columnEditControl.set(null);
      }
    });
  }

  cancelColumnEdit(): void {
    this.editingColumnId = null;
    this.columnEditControl.set(null);
  }

  deleteColumn(column: BoardColumnResponse): void {
    if (column.cards.length > 0) {
      if (!confirm(`Колонка "${column.title}" содержит ${column.cards.length} карточек. Удалить колонку вместе с карточками?`)) {
        return;
      }
    } else {
      if (!confirm(`Удалить колонку "${column.title}"?`)) {
        return;
      }
    }
    this.boardService.deleteColumn(column.id).subscribe({
      next: () => this.loadBoard()
    });
  }

  showAddColumnForm(): void {
    this.showAddColumn = true;
    this.columnForm.reset();
    setTimeout(() => {
      const input = document.querySelector('.add-column-form input') as HTMLInputElement;
      input?.focus();
    }, 50);
  }

  isColumnFieldInvalid(): boolean {
    const control = this.columnForm.get('title');
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  cancelAddColumn(): void {
    this.showAddColumn = false;
    this.columnForm.reset();
  }

  createColumn(): void {
    if (this.columnForm.invalid) return;
    const title = this.columnForm.value.title.trim();
    const b = this.board();
    if (!b) return;
    const maxPosition = b.columns.length > 0
      ? Math.max(...b.columns.map(c => c.position))
      : -1;
    this.boardService.createColumn(this.boardId, { title, position: maxPosition + 1 }).subscribe({
      next: () => {
        this.cancelAddColumn();
        this.loadBoard();
      }
    });
  }
}