import { Component, Input, Output, EventEmitter, signal, inject, computed } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { BoardResponse, BoardMemberResponse, UserSearchResponse } from '../../models/models';
import { Subject, debounceTime, distinctUntilChanged, switchMap } from 'rxjs';

@Component({
  selector: 'app-board-header',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="board-header">
      <div class="board-title-section">
        @if (editingTitle) {
          <div class="title-edit" [formGroup]="titleForm!">
            <input
              type="text"
              formControlName="title"
              (blur)="saveTitle()"
              (keyup.enter)="saveTitle()"
              (keyup.escape)="cancelEditTitle()"
              #titleInput
            />
          </div>
        } @else {
          <h1 (click)="startEditTitle()">{{ board.title }}</h1>
        }
        @if (board.description) {
          <p class="board-desc">{{ board.description }}</p>
        }
      </div>

      <div class="board-actions">
        <div class="members">
          @for (member of board.members.slice(0, 5); track member.userId) {
            <div class="member-avatar" [title]="member.fullName + ' (' + member.email + ')'">
              {{ getInitials(member) }}
            </div>
          }
          @if (board.members.length > 5) {
            <div class="member-avatar more">+{{ board.members.length - 5 }}</div>
          }
        </div>

        @if (isAdmin()) {
          <button class="btn-icon" (click)="addColumn.emit()" title="Добавить колонку">
            ➕
          </button>
        }
        <button class="btn-icon btn-members" (click)="toggleMembersPanel()" title="Участники">
          👥 <span class="btn-label">Участники</span>
        </button>
        @if (isAdmin()) {
          <button class="btn-icon btn-danger" (click)="deleteBoard.emit()" title="Удалить доску">
            🗑️
          </button>
        }
        <button class="btn-icon" (click)="toggleActivity.emit()" title="Активность">
          📋
        </button>
      </div>
    </div>

    @if (showMembersPanel()) {
      <div class="members-overlay" (click)="showMembersPanel.set(false)">
        <div class="members-panel" (click)="$event.stopPropagation()">
          <div class="members-panel-header">
            <h3>Участники доски</h3>
            <button class="btn-close" (click)="showMembersPanel.set(false)">✕</button>
          </div>

          <!-- Поиск по участникам -->
          <div class="members-search">
            <input
              type="text"
              [value]="memberSearchText()"
              (input)="onMemberSearchInput($any($event.target).value)"
              placeholder="Поиск участников..."
              autocomplete="off"
            />
          </div>

          <!-- Список участников -->
          <div class="members-list">
            @for (member of filteredMembers(); track member.userId) {
              <div class="member-item" [class.is-self]="member.userId === currentUserId()">
                <div class="member-avatar-lg">{{ getInitials(member) }}</div>
                <div class="member-info">
                  <span class="member-name">{{ member.fullName }}</span>
                  <span class="member-email">{{ member.email }}</span>
                </div>
                @if (isAdmin() && member.userId !== currentUserId()) {
                  <button
                    class="btn-remove-member"
                    (click)="removeMember(member)"
                    title="Удалить участника"
                  >
                    ✕
                  </button>
                }
              </div>
            } @empty {
              <div class="members-empty">Участники не найдены</div>
            }
          </div>

          <!-- Добавление участника (только для Admin) -->
          @if (isAdmin()) {
            <div class="add-member-section" [formGroup]="memberForm">
              <div class="add-member-input-wrapper">
                <input
                  type="email"
                  formControlName="email"
                  placeholder="Email нового участника"
                  (keyup.enter)="addMember()"
                  (input)="onEmailInput()"
                  (focus)="onEmailFocus()"
                  (blur)="onEmailBlur()"
                  [class.invalid]="isFieldInvalid('email')"
                  autocomplete="off"
                />
                @if (suggestions().length > 0 && showSuggestions()) {
                  <ul class="suggestions-dropdown">
                    @for (user of suggestions(); track user.userId) {
                      <li
                        (mousedown)="selectSuggestion(user)"
                        [class.highlighted]="highlightedIndex === $index"
                      >
                        <span class="suggestion-name">{{ user.fullName }}</span>
                        <span class="suggestion-email">{{ user.email }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>
              <button (click)="addMember()" [disabled]="memberForm.invalid">Добавить</button>
              @if (isFieldInvalid('email')) {
                <span class="field-error">
                  @if (memberForm.get('email')?.errors?.['required']) {
                    Email обязателен
                  } @else if (memberForm.get('email')?.errors?.['email']) {
                    Некорректный email
                  }
                </span>
              }
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .board-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .board-title-section h1 {
      margin: 0;
      font-size: 1.6rem;
      color: #1a1a2e;
      cursor: pointer;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      transition: background 0.2s;
    }
    .board-title-section h1:hover {
      background: #f0f0ff;
    }
    .board-desc {
      color: #666;
      margin: 0.25rem 0 0;
      font-size: 0.9rem;
    }
    .title-edit input {
      font-size: 1.3rem;
      font-weight: 700;
      padding: 0.4rem 0.5rem;
      border: 2px solid #4a3aff;
      border-radius: 8px;
      outline: none;
      width: 100%;
      min-width: 250px;
    }
    .board-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .members {
      display: flex;
      align-items: center;
    }
    .member-avatar {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: linear-gradient(135deg, #667eea, #764ba2);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.75rem;
      font-weight: 700;
      margin-left: -6px;
      border: 2px solid white;
      cursor: default;
    }
    .member-avatar:first-child { margin-left: 0; }
    .member-avatar.more {
      background: #e0e0e0;
      color: #666;
      font-size: 0.7rem;
    }
    .btn-icon {
      background: none;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      padding: 0.4rem 0.6rem;
      cursor: pointer;
      font-size: 1.1rem;
      transition: background 0.2s;
    }
    .btn-icon:hover {
      background: #f5f5f5;
    }
    .btn-danger:hover {
      background: #fff0f0;
    }
    .btn-members {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.4rem 0.75rem;
    }
    .btn-label {
      font-size: 0.85rem;
      font-weight: 500;
      color: #333;
    }
    .btn-members:hover {
      background: #f0f0ff;
      border-color: #4a3aff;
    }

    /* Members Panel - Overlay */
    .members-overlay {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.3);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 100;
    }
    .members-panel {
      background: white;
      border-radius: 16px;
      width: 420px;
      max-width: 90vw;
      max-height: 80vh;
      display: flex;
      flex-direction: column;
      box-shadow: 0 8px 32px rgba(0,0,0,0.2);
      animation: panelSlideIn 0.2s ease-out;
    }
    @keyframes panelSlideIn {
      from {
        transform: translateY(-20px);
        opacity: 0;
      }
      to {
        transform: translateY(0);
        opacity: 1;
      }
    }
    .members-panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.25rem;
      border-bottom: 1px solid #eee;
    }
    .members-panel-header h3 {
      margin: 0;
      font-size: 1.1rem;
      color: #1a1a2e;
    }
    .btn-close {
      background: none;
      border: none;
      font-size: 1.2rem;
      color: #999;
      cursor: pointer;
      padding: 0.25rem;
      border-radius: 6px;
      line-height: 1;
    }
    .btn-close:hover {
      background: #f0f0f0;
      color: #333;
    }

    /* Search */
    .members-search {
      padding: 0.75rem 1.25rem;
    }
    .members-search input {
      width: 100%;
      padding: 0.5rem 0.75rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 0.9rem;
      outline: none;
      box-sizing: border-box;
      transition: border-color 0.2s;
    }
    .members-search input:focus {
      border-color: #4a3aff;
    }

    /* Members List */
    .members-list {
      flex: 1;
      overflow-y: auto;
      padding: 0 0.5rem;
      max-height: 300px;
    }
    .member-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.6rem 0.75rem;
      border-radius: 10px;
      transition: background 0.15s;
    }
    .member-item:hover {
      background: #f8f9fa;
    }
    .member-item.is-self {
      background: #f0f4ff;
    }
    .member-avatar-lg {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: linear-gradient(135deg, #667eea, #764ba2);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.8rem;
      font-weight: 700;
      flex-shrink: 0;
    }
    .member-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
    }
    .member-name {
      font-size: 0.9rem;
      font-weight: 600;
      color: #1a1a2e;
    }
    .member-email {
      font-size: 0.8rem;
      color: #888;
    }
    .btn-remove-member {
      width: 28px;
      height: 28px;
      border: none;
      background: transparent;
      border-radius: 50%;
      cursor: pointer;
      font-size: 0.8rem;
      color: #bbb;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      flex-shrink: 0;
    }
    .btn-remove-member:hover {
      background: #ffebee;
      color: #d32f2f;
    }
    .members-empty {
      text-align: center;
      padding: 2rem;
      color: #aaa;
      font-size: 0.9rem;
    }

    /* Add Member Section */
    .add-member-section {
      display: flex;
      gap: 0.5rem;
      padding: 0.75rem 1.25rem;
      border-top: 1px solid #eee;
      flex-wrap: wrap;
      align-items: center;
    }
    .add-member-input-wrapper {
      position: relative;
      flex: 1;
      min-width: 180px;
    }
    .add-member-input-wrapper input {
      width: 100%;
      padding: 0.5rem 0.75rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 0.85rem;
      outline: none;
      box-sizing: border-box;
      transition: border-color 0.2s;
    }
    .add-member-input-wrapper input:focus {
      border-color: #4a3aff;
    }
    .add-member-input-wrapper input.invalid {
      border-color: #d32f2f;
    }
    .suggestions-dropdown {
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      background: white;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.12);
      list-style: none;
      margin: 4px 0 0;
      padding: 0.25rem 0;
      z-index: 50;
      max-height: 180px;
      overflow-y: auto;
    }
    .suggestions-dropdown li {
      padding: 0.5rem 0.75rem;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      transition: background 0.15s;
    }
    .suggestions-dropdown li:hover,
    .suggestions-dropdown li.highlighted {
      background: #f0f0ff;
    }
    .suggestion-name {
      font-size: 0.85rem;
      font-weight: 600;
      color: #1a1a2e;
    }
    .suggestion-email {
      font-size: 0.78rem;
      color: #888;
    }
    .add-member-section button {
      padding: 0.5rem 1rem;
      background: #4a3aff;
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.85rem;
      white-space: nowrap;
    }
    .add-member-section button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .field-error {
      font-size: 0.78rem;
      color: #d32f2f;
      width: 100%;
    }

    /* Адаптация для мобильных */
    @media (max-width: 768px) {
      .board-title-section h1 {
        font-size: 1.3rem;
      }
      .title-edit input {
        font-size: 1.1rem;
        min-width: 180px;
      }
      .member-avatar {
        width: 30px;
        height: 30px;
        font-size: 0.65rem;
      }
      .btn-icon {
        padding: 0.35rem 0.5rem;
        font-size: 1rem;
      }
      .btn-label {
        display: none;
      }
      .members-panel {
        width: 95vw;
        max-height: 90vh;
      }
    }

    @media (max-width: 480px) {
      .board-header {
        gap: 0.5rem;
      }
      .board-title-section h1 {
        font-size: 1.1rem;
      }
      .board-desc {
        font-size: 0.8rem;
      }
      .title-edit input {
        font-size: 1rem;
        min-width: 140px;
        padding: 0.3rem 0.4rem;
      }
      .board-actions {
        gap: 0.3rem;
      }
      .member-avatar {
        width: 26px;
        height: 26px;
        font-size: 0.6rem;
        margin-left: -4px;
        border-width: 1.5px;
      }
      .btn-icon {
        padding: 0.3rem 0.4rem;
        font-size: 0.9rem;
      }
      .members-panel {
        width: 100vw;
        max-width: 100vw;
        max-height: 100vh;
        border-radius: 0;
      }
      .add-member-input-wrapper {
        min-width: 140px;
      }
      .add-member-input-wrapper input {
        padding: 0.4rem 0.5rem;
        font-size: 16px;
      }
      .add-member-section button {
        padding: 0.4rem 0.6rem;
        font-size: 0.78rem;
      }
    }
  `]
})
export class BoardHeaderComponent {
  @Input({ required: true }) set board(value: BoardResponse) {
    this._board = value;
    // Обновляем отфильтрованный список при изменении доски
    this.updateFilteredMembers();
  }
  get board(): BoardResponse {
    return this._board;
  }
  private _board!: BoardResponse;

  @Output() titleChanged = new EventEmitter<string>();
  @Output() memberAdded = new EventEmitter<string>();
  @Output() memberRemoved = new EventEmitter<number>();
  @Output() deleteBoard = new EventEmitter<void>();
  @Output() toggleActivity = new EventEmitter<void>();
  @Output() addColumn = new EventEmitter<void>();

  private authService = inject(AuthService);

  editingTitle = false;
  titleControl = signal<FormGroup | null>(null);
  showMembersPanel = signal(false);
  memberForm: FormGroup;
  memberSearchText = signal('');

  suggestions = signal<UserSearchResponse[]>([]);
  showSuggestions = signal(false);
  highlightedIndex = -1;

  private searchSubject = new Subject<string>();

  currentUserId = computed(() => Number(this.authService.currentUser()?.userId));

  filteredMembers = signal<BoardMemberResponse[]>([]);

  private updateFilteredMembers(): void {
    const search = this.memberSearchText().toLowerCase().trim();
    if (!search) {
      this.filteredMembers.set(this._board.members);
    } else {
      this.filteredMembers.set(
        this._board.members.filter(m =>
          m.fullName.toLowerCase().includes(search) ||
          m.email.toLowerCase().includes(search)
        )
      );
    }
  }

  isAdmin(): boolean {
    return this.authService.currentUser()?.role === 'Admin';
  }

  constructor(private fb: FormBuilder) {
    this.titleControl.set(this.fb.group({
      title: ['', [Validators.required, Validators.minLength(2)]]
    }));
    this.memberForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });

    // Поиск пользователей с debounce при вводе email
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(query => this.authService.searchUsers(query))
    ).subscribe(users => {
      this.suggestions.set(users);
      this.showSuggestions.set(users.length > 0);
      this.highlightedIndex = -1;
    });
  }

  get titleForm(): FormGroup | null {
    return this.titleControl();
  }

  startEditTitle(): void {
    this.editingTitle = true;
    this.titleForm?.get('title')?.setValue(this.board.title);
  }

  saveTitle(): void {
    const titleValue = this.titleForm?.get('title');
    if (titleValue?.valid && titleValue.value.trim() !== this.board.title) {
      this.titleChanged.emit(titleValue.value.trim());
    }
    this.editingTitle = false;
  }

  cancelEditTitle(): void {
    this.editingTitle = false;
  }

  isFieldInvalid(field: string): boolean {
    const control = this.memberForm.get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  toggleMembersPanel(): void {
    this.showMembersPanel.set(!this.showMembersPanel());
    if (this.showMembersPanel()) {
      this.suggestions.set([]);
      this.showSuggestions.set(false);
      this.memberSearchText.set('');
      this.updateFilteredMembers();
    }
  }

  onMemberSearchInput(value: string): void {
    this.memberSearchText.set(value);
    this.updateFilteredMembers();
  }

  onEmailInput(): void {
    const email = this.memberForm.get('email')?.value || '';
    if (email.length >= 2) {
      this.searchSubject.next(email);
    } else {
      this.suggestions.set([]);
      this.showSuggestions.set(false);
    }
  }

  onEmailFocus(): void {
    const email = this.memberForm.get('email')?.value || '';
    if (email.length >= 2 && this.suggestions().length > 0) {
      this.showSuggestions.set(true);
    }
  }

  onEmailBlur(): void {
    setTimeout(() => this.showSuggestions.set(false), 200);
  }

  selectSuggestion(user: UserSearchResponse): void {
    this.memberForm.get('email')?.setValue(user.email);
    this.suggestions.set([]);
    this.showSuggestions.set(false);
  }

  addMember(): void {
    if (this.memberForm.invalid) return;
    this.memberAdded.emit(this.memberForm.value.email.trim());
    this.memberForm.reset();
    this.suggestions.set([]);
    this.showSuggestions.set(false);
  }

  removeMember(member: BoardMemberResponse): void {
    if (!confirm(`Удалить участника "${member.fullName}" из доски?`)) return;
    this.memberRemoved.emit(member.userId);
  }

  getInitials(member: BoardMemberResponse): string {
    return member.fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
}