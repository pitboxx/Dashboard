import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, NgZone, signal, inject } from '@angular/core';
import { ReactiveFormsModule, FormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { BoardService } from '../../services/board.service';
import { SignalRService } from '../../services/signalr.service';
import { AuthService } from '../../services/auth.service';
import { CardResponse, CommentResponse, CommentPaginatedResponse, TagResponse, BoardMemberResponse } from '../../models/models';
import { MarkdownPipe } from '../../pipes/markdown.pipe';

@Component({
  selector: 'app-card-modal',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, DatePipe, MarkdownPipe],
  template: `
    @if (card) {
      <div class="modal-overlay" (click)="close.emit()">
        <div class="modal-content" (click)="$event.stopPropagation()">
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

          <div class="modal-body" [formGroup]="cardForm">
            <!-- Заголовок -->
            <div class="field">
              <label>Название</label>
              <input
                type="text"
                formControlName="title"
                (blur)="saveCard()"
                placeholder="Название карточки"
                [class.invalid]="isFieldInvalid('title')"
              />
              @if (isFieldInvalid('title')) {
                <span class="field-error">Название обязательно</span>
              }
            </div>

            <!-- Описание (Markdown) -->
            <div class="field">
              <label>Описание</label>
              @if (!editingDescription) {
                <div class="description-preview" (click)="startEditDescription()">
                  @if (card.description) {
                    <div [innerHTML]="card.description | markdown"></div>
                  } @else {
                    <span class="placeholder">Добавить описание...</span>
                  }
                </div>
              } @else {
                <textarea
                  formControlName="description"
                  (blur)="saveDescription()"
                  (keydown.escape)="cancelEditDescription()"
                  rows="5"
                  placeholder="Поддерживается Markdown"
                ></textarea>
              }
            </div>

            <!-- Приоритет -->
            <div class="field">
              <label>Приоритет</label>
              <select formControlName="priority" (change)="saveCard()">
                <option value="low">Низкий</option>
                <option value="medium">Средний</option>
                <option value="high">Высокий</option>
                <option value="urgent">Срочный</option>
              </select>
            </div>

            <!-- Исполнитель -->
            <div class="field">
              <label>Исполнитель</label>
              <select [value]="card.assigneeId ?? ''" (change)="onAssigneeChange($event)">
                <option value="">— Не назначен —</option>
                @for (member of members; track member.userId) {
                  <option [value]="member.userId">{{ member.fullName }}</option>
                }
              </select>
            </div>

            <!-- Срок -->
            <div class="field">
              <label>Срок выполнения</label>
              <input
                type="date"
                [value]="editDueDate"
                (change)="onDueDateChange($event)"
              />
            </div>

            <!-- Теги: выбор существующих -->
            <div class="field">
              <label>Теги</label>
              <div class="tags-selector">
                @if (allTags().length === 0) {
                  <span class="no-tags">Нет доступных тегов</span>
                } @else {
                  <div class="tags-grid">
                    @for (tag of allTags(); track tag.id) {
                      <div
                        class="tag-chip"
                        [class.selected]="isTagSelected(tag.id)"
                        [style.border-color]="tag.color"
                        [style.background]="isTagSelected(tag.id) ? (tag.color + '20') : 'transparent'"
                        [style.color]="tag.color"
                        (click)="toggleTag(tag.id)"
                      >
                        {{ tag.name }}
                        @if (isTagSelected(tag.id)) {
                          <span class="check-mark">✓</span>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
            </div>

            <!-- Теги: создание нового -->
            <div class="field">
              <button class="btn-toggle-create-tag" (click)="showCreateTag.set(!showCreateTag())">
                {{ showCreateTag() ? '− Отмена' : '+ Новый тег' }}
              </button>
              @if (showCreateTag()) {
                <div class="create-tag-form">
                  <input
                    type="text"
                    [(ngModel)]="newTagName"
                    [ngModelOptions]="{standalone: true}"
                    placeholder="Название тега"
                    class="tag-name-input"
                  />
                  <div class="create-tag-row">
                    <div class="color-picker-row">
                      <label>Цвет:</label>
                      <input
                        type="color"
                        [(ngModel)]="newTagColor"
                        [ngModelOptions]="{standalone: true}"
                        class="color-input"
                      />
                      <span class="color-preview" [style.background]="newTagColor">
                        {{ newTagColor }}
                      </span>
                    </div>
                    <button
                      class="btn-create-tag"
                      (click)="createNewTag()"
                      [disabled]="!newTagName.trim()"
                    >
                      Создать
                    </button>
                  </div>
                  @if (createTagError()) {
                    <div class="error-msg">{{ createTagError() }}</div>
                  }
                </div>
              }
            </div>

            <!-- Информация -->
            <div class="meta-info">
              <div class="meta-row">
                <span>Создана:</span>
                <span>{{ card.createdAt | date:'dd.MM.yyyy HH:mm' }}</span>
              </div>
              <div class="meta-row">
                <span>Обновлена:</span>
                <span>{{ card.updatedAt | date:'dd.MM.yyyy HH:mm' }}</span>
              </div>
              @if (card.assigneeName) {
                <div class="meta-row">
                  <span>Исполнитель:</span>
                  <span>{{ card.assigneeName }}</span>
                </div>
              }
            </div>

            <!-- Комментарии -->
            <div class="comments-section">
              <label>Комментарии ({{ commentsTotalCount() }})</label>
              <div class="comments-list">
                @for (comment of comments(); track comment.id) {
                  <div class="comment">
                    <div class="comment-header">
                      <strong>{{ comment.userName }}</strong>
                      <span>{{ comment.createdAt | date:'dd.MM.yyyy HH:mm' }}</span>
                    </div>
                    <p>{{ comment.content }}</p>
                  </div>
                } @empty {
                  <p class="no-comments">Нет комментариев</p>
                }
              </div>

              @if (commentsTotalPages() > 1) {
                <div class="comments-pagination">
                  <button
                    class="btn-comment-page"
                    [disabled]="commentsPage() <= 1"
                    (click)="goToCommentsPage(commentsPage() - 1)"
                  >←</button>
                  <span class="comments-page-info">
                    {{ commentsPage() }} / {{ commentsTotalPages() }}
                  </span>
                  <button
                    class="btn-comment-page"
                    [disabled]="commentsPage() >= commentsTotalPages()"
                    (click)="goToCommentsPage(commentsPage() + 1)"
                  >→</button>
                </div>
              }

              <div class="comment-form">
                <input
                  type="text"
                  [(ngModel)]="newComment"
                  [ngModelOptions]="{standalone: true}"
                  (keyup.enter)="addComment()"
                  placeholder="Написать комментарий..."
                />
                <button (click)="addComment()" [disabled]="!newComment.trim()">→</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .modal-overlay {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.5);
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding: 2rem 1rem;
      z-index: 1000;
      overflow-y: auto;
    }
    .modal-content {
      background: white;
      border-radius: 16px;
      width: 100%;
      max-width: 600px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.2);
      margin-top: 2rem;
    }
    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 1.5rem;
      border-bottom: 1px solid #eee;
    }
    .priority-badge {
      padding: 0.3rem 0.75rem;
      border-radius: 20px;
      font-size: 0.8rem;
      font-weight: 600;
    }
    .priority-badge.low { background: #e8f5e9; color: #2e7d32; }
    .priority-badge.medium { background: #fff3e0; color: #e65100; }
    .priority-badge.high { background: #ffebee; color: #c62828; }
    .priority-badge.urgent { background: #fce4ec; color: #880e4f; }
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
      line-height: 1;
    }
    .btn-delete:hover {
      background: #fff0f0;
      color: #d32f2f;
    }
    .btn-close {
      background: none;
      border: none;
      font-size: 1.25rem;
      cursor: pointer;
      color: #666;
      padding: 0.25rem;
    }
    .btn-close:hover { color: #333; }
    .modal-body {
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }
    .field label {
      font-size: 0.8rem;
      font-weight: 600;
      color: #888;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .field input, .field select, .field textarea {
      padding: 0.65rem 0.75rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 0.95rem;
      outline: none;
      font-family: inherit;
    }
    .field input:focus, .field select:focus, .field textarea:focus {
      border-color: #4a3aff;
    }
    .field input.invalid {
      border-color: #d32f2f;
    }
    .field-error {
      font-size: 0.78rem;
      color: #d32f2f;
    }
    .field textarea {
      resize: vertical;
      min-height: 100px;
    }
    .description-preview {
      padding: 0.75rem;
      border: 2px dashed #e0e0e0;
      border-radius: 8px;
      cursor: pointer;
      min-height: 40px;
    }
    .description-preview:hover {
      border-color: #4a3aff;
    }
    .description-preview :deep(p) {
      margin: 0 0 0.5rem;
    }
    .placeholder {
      color: #aaa;
    }

    /* Теги: селектор */
    .tags-selector {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .tags-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .tag-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.35rem 0.75rem;
      border: 2px solid;
      border-radius: 20px;
      font-size: 0.8rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s;
      user-select: none;
    }
    .tag-chip:hover {
      transform: translateY(-1px);
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    .tag-chip.selected {
      font-weight: 600;
    }
    .check-mark {
      font-size: 0.7rem;
      font-weight: 700;
    }
    .no-tags {
      color: #aaa;
      font-size: 0.9rem;
    }

    /* Создание нового тега */
    .btn-toggle-create-tag {
      background: none;
      border: 1px dashed #ccc;
      color: #666;
      padding: 0.4rem 0.75rem;
      border-radius: 8px;
      font-size: 0.8rem;
      cursor: pointer;
      transition: all 0.15s;
      align-self: flex-start;
    }
    .btn-toggle-create-tag:hover {
      border-color: #4a3aff;
      color: #4a3aff;
    }
    .create-tag-form {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding: 0.75rem;
      background: #f8f9fa;
      border-radius: 10px;
    }
    .tag-name-input {
      padding: 0.5rem 0.65rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 0.85rem;
      outline: none;
    }
    .tag-name-input:focus {
      border-color: #4a3aff;
    }
    .create-tag-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
    }
    .color-picker-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.8rem;
      color: #666;
    }
    .color-picker-row label {
      text-transform: none;
      letter-spacing: normal;
      font-weight: 400;
    }
    .color-input {
      width: 36px;
      height: 36px;
      padding: 2px;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      cursor: pointer;
      background: none;
    }
    .color-preview {
      font-size: 0.75rem;
      color: #666;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
    }
    .btn-create-tag {
      padding: 0.45rem 1rem;
      background: #4a3aff;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn-create-tag:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .error-msg {
      color: #d32f2f;
      font-size: 0.8rem;
      background: #fff0f0;
      padding: 0.4rem 0.65rem;
      border-radius: 6px;
    }

    .meta-info {
      background: #f8f9fa;
      border-radius: 10px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      font-size: 0.85rem;
      color: #666;
    }
    .comments-section {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .comments-section > label {
      font-size: 0.8rem;
      font-weight: 600;
      color: #888;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .comments-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      max-height: 300px;
      overflow-y: auto;
    }
    .comment {
      background: #f8f9fa;
      border-radius: 10px;
      padding: 0.75rem;
    }
    .comment-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 0.4rem;
      font-size: 0.85rem;
    }
    .comment-header strong {
      color: #1a1a2e;
    }
    .comment-header span {
      color: #aaa;
    }
    .comment p {
      margin: 0;
      font-size: 0.9rem;
      color: #444;
    }
    .no-comments {
      color: #aaa;
      font-size: 0.9rem;
      text-align: center;
      padding: 1rem;
    }
    .comments-pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 0.5rem 0;
    }
    .btn-comment-page {
      width: 30px;
      height: 30px;
      border: 1px solid #ddd;
      border-radius: 6px;
      background: white;
      cursor: pointer;
      font-size: 0.8rem;
      color: #555;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }
    .btn-comment-page:hover:not(:disabled) {
      background: #f0f0f0;
    }
    .btn-comment-page:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .comments-page-info {
      font-size: 0.8rem;
      color: #888;
    }
    .comment-form {
      display: flex;
      gap: 0.5rem;
    }
    .comment-form input {
      flex: 1;
      padding: 0.65rem 0.75rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 0.9rem;
      outline: none;
    }
    .comment-form input:focus {
      border-color: #4a3aff;
    }
    .comment-form button {
      padding: 0.65rem 1rem;
      background: #4a3aff;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 1.1rem;
      cursor: pointer;
    }
    .comment-form button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Адаптация для мобильных */
    @media (max-width: 768px) {
      .modal-overlay {
        padding: 1rem 0.75rem;
      }
      .modal-content {
        margin-top: 1rem;
      }
      .modal-header {
        padding: 1rem 1.25rem;
      }
      .modal-body {
        padding: 1.25rem;
        gap: 1rem;
      }
      .comments-list {
        max-height: 250px;
      }
    }

    @media (max-width: 480px) {
      .modal-overlay {
        padding: 0.5rem;
        align-items: flex-start;
      }
      .modal-content {
        margin-top: 0.5rem;
        border-radius: 12px;
      }
      .modal-header {
        padding: 0.85rem 1rem;
      }
      .modal-body {
        padding: 1rem;
        gap: 0.85rem;
      }
      .field input, .field select, .field textarea {
        padding: 0.55rem 0.6rem;
        font-size: 16px; /* Предотвращает зум на iOS */
      }
      .field textarea {
        min-height: 80px;
      }
      .tag-chip {
        padding: 0.3rem 0.55rem;
        font-size: 0.75rem;
      }
      .create-tag-row {
        flex-direction: column;
        align-items: flex-start;
      }
      .color-picker-row {
        width: 100%;
      }
      .btn-create-tag {
        width: 100%;
        text-align: center;
      }
      .meta-info {
        padding: 0.75rem;
      }
      .meta-row {
        font-size: 0.8rem;
      }
      .comments-list {
        max-height: 200px;
      }
      .comment {
        padding: 0.6rem;
      }
      .comment-header {
        flex-direction: column;
        gap: 0.2rem;
      }
      .comment-form input {
        padding: 0.55rem 0.6rem;
        font-size: 16px;
      }
      .comment-form button {
        padding: 0.55rem 0.75rem;
        font-size: 1rem;
      }
    }
  `]
})
export class CardModalComponent implements OnInit, OnDestroy {
  @Input({ required: true }) card!: CardResponse;
  @Input({ required: true }) members: BoardMemberResponse[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() cardUpdated = new EventEmitter<CardResponse>();
  @Output() cardDeleted = new EventEmitter<number>();

  private boardService = inject(BoardService);
  private signalRService = inject(SignalRService);
  protected authService = inject(AuthService);
  private fb = inject(FormBuilder);

  cardForm: FormGroup;
  comments = signal<CommentResponse[]>([]);
  newComment = '';

  // Пагинация комментариев
  commentsPage = signal(1);
  commentsTotalCount = signal(0);
  commentsTotalPages = signal(0);
  private readonly commentsPageSize = 5;

  editDueDate = '';
  editingDescription = false;

  // Теги
  allTags = signal<TagResponse[]>([]);
  selectedTagIds = signal<Set<number>>(new Set());
  showCreateTag = signal(false);
  newTagName = '';
  newTagColor = '#3B82F6';
  createTagError = signal('');

  private signalRSubscriptions: Subscription[] = [];

  constructor() {
    this.cardForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(1)]],
      description: [''],
      priority: ['medium', Validators.required]
    });
  }

  ngOnInit(): void {
    this.cardForm.patchValue({
      title: this.card.title,
      description: this.card.description || '',
      priority: this.card.priority
    });
    this.editDueDate = this.card.dueDate ? this.card.dueDate.split('T')[0] : '';
    this.selectedTagIds.set(new Set(this.card.tags.map(t => t.id)));
    this.loadComments();
    this.loadTags();

    // Подписываемся на SignalR уведомления через Subject
    this.signalRSubscriptions.push(
      this.signalRService.onCommentAdded.subscribe(notification => {
        if (notification.cardId === this.card?.id) {
          this.loadComments();
        }
      }),
      this.signalRService.onCardUpdated.subscribe(notification => {
        if (notification.cardId === this.card?.id && notification.action === 'updated') {
          this.boardService.getCard(this.card.id).subscribe({
            next: (updated) => {
              this.card = updated;
              this.cardForm.patchValue({
                title: updated.title,
                description: updated.description || '',
                priority: updated.priority
              });
              this.editDueDate = updated.dueDate ? updated.dueDate.split('T')[0] : '';
              this.selectedTagIds.set(new Set(updated.tags.map(t => t.id)));
              this.cardUpdated.emit(updated);
            }
          });
        }
      }),
      this.signalRService.onCardAssigneeChanged.subscribe(notification => {
        if (notification.cardId === this.card?.id) {
          this.boardService.getCard(this.card.id).subscribe({
            next: (updated) => {
              this.card = updated;
              this.cardUpdated.emit(updated);
            }
          });
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.signalRSubscriptions.forEach(s => s.unsubscribe());
    this.signalRSubscriptions = [];
  }

  isFieldInvalid(field: string): boolean {
    const control = this.cardForm.get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  loadComments(): void {
    this.boardService.getCommentsPaginated(this.card.id, this.commentsPage(), this.commentsPageSize).subscribe({
      next: (result) => {
        this.comments.set(result.comments);
        this.commentsTotalCount.set(result.totalCount);
        this.commentsTotalPages.set(result.totalPages);
      }
    });
  }

  goToCommentsPage(page: number): void {
    if (page < 1 || page > this.commentsTotalPages()) return;
    this.commentsPage.set(page);
    this.loadComments();
  }

  loadTags(): void {
    this.boardService.getTags().subscribe({
      next: (tags) => this.allTags.set(tags)
    });
  }

  getPriorityLabel(): string {
    const labels: Record<string, string> = { low: 'Низкий', medium: 'Средний', high: 'Высокий', urgent: 'Срочный' };
    return labels[this.card.priority] || this.card.priority;
  }

  startEditDescription(): void {
    this.editingDescription = true;
  }

  cancelEditDescription(): void {
    this.editingDescription = false;
    this.cardForm.get('description')?.setValue(this.card.description || '');
  }

  saveDescription(): void {
    this.editingDescription = false;
    this.card.description = this.cardForm.value.description || null;
    this.saveCard();
  }

  onDueDateChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.editDueDate = input.value;
    this.saveCard();
  }

  onAssigneeChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const assigneeId = select.value ? Number(select.value) : null;
    this.boardService.updateCardAssignee(this.card.id, { assigneeId }).subscribe({
      next: (updated) => {
        this.card = updated;
        this.cardUpdated.emit(updated);
      }
    });
  }

  // ===== Теги =====

  isTagSelected(tagId: number): boolean {
    return this.selectedTagIds().has(tagId);
  }

  toggleTag(tagId: number): void {
    const set = new Set(this.selectedTagIds());
    if (set.has(tagId)) {
      set.delete(tagId);
    } else {
      set.add(tagId);
    }
    this.selectedTagIds.set(set);
    this.saveCard();
  }

  createNewTag(): void {
    const name = this.newTagName.trim();
    if (!name) return;

    this.createTagError.set('');
    this.boardService.createTag({ name, color: this.newTagColor }).subscribe({
      next: (tag) => {
        this.allTags.update(tags => [...tags, tag]);
        const set = new Set(this.selectedTagIds());
        set.add(tag.id);
        this.selectedTagIds.set(set);
        this.newTagName = '';
        this.newTagColor = '#3B82F6';
        this.showCreateTag.set(false);
        this.saveCard();
      },
      error: () => {
        this.createTagError.set('Ошибка при создании тега');
      }
    });
  }

  saveCard(): void {
    if (this.cardForm.invalid) return;
    const { title, description, priority } = this.cardForm.value;
    this.boardService.updateCard(this.card.id, {
      title,
      description: description || null,
      priority,
      dueDate: this.editDueDate ? new Date(this.editDueDate).toISOString() : null,
      position: this.card.position,
      boardColumnId: this.card.boardColumnId,
      tagIds: Array.from(this.selectedTagIds())
    }).subscribe({
      next: (updated) => {
        this.card = updated;
        this.cardUpdated.emit(updated);
      }
    });
  }

  addComment(): void {
    if (!this.newComment.trim()) return;
    this.boardService.addComment(this.card.id, { content: this.newComment.trim() }).subscribe({
      next: () => {
        this.newComment = '';
        // После добавления комментария переходим на последнюю страницу
        this.commentsPage.set(1);
        this.loadComments();
      }
    });
  }

  deleteCard(): void {
    if (!confirm(`Удалить карточку "${this.card.title}"? Это действие нельзя отменить.`)) {
      return;
    }
    this.boardService.deleteCard(this.card.id).subscribe({
      next: () => {
        this.cardDeleted.emit(this.card.id);
      }
    });
  }
}