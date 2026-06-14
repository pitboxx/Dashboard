import { Component, Input, Output, EventEmitter, signal, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { BoardResponse, BoardMemberResponse } from '../../models/models';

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
            <div class="member-avatar" [title]="member.fullName">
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
          <button class="btn-icon" (click)="showAddMember.set(!showAddMember())" title="Добавить участника">
            👤
          </button>
          <button class="btn-icon btn-danger" (click)="deleteBoard.emit()" title="Удалить доску">
            🗑️
          </button>
        }
        <button class="btn-icon" (click)="toggleActivity.emit()" title="Активность">
          📋
        </button>
      </div>
    </div>

    @if (showAddMember()) {
      <div class="add-member-form" [formGroup]="memberForm">
        <input
          type="email"
          formControlName="email"
          placeholder="Email участника"
          (keyup.enter)="addMember()"
          [class.invalid]="isFieldInvalid('email')"
        />
        <button (click)="addMember()" [disabled]="memberForm.invalid">Добавить</button>
        <button class="cancel" (click)="showAddMember.set(false)">Отмена</button>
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
    .add-member-form {
      display: flex;
      gap: 0.5rem;
      margin-top: 0.75rem;
      padding: 0.75rem;
      background: #f8f9fa;
      border-radius: 10px;
      flex-wrap: wrap;
      align-items: center;
    }
    .add-member-form input {
      flex: 1;
      padding: 0.5rem 0.75rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 0.9rem;
      outline: none;
      min-width: 200px;
    }
    .add-member-form input:focus {
      border-color: #4a3aff;
    }
    .add-member-form input.invalid {
      border-color: #d32f2f;
    }
    .add-member-form button {
      padding: 0.5rem 1rem;
      background: #4a3aff;
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.85rem;
    }
    .add-member-form button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .add-member-form button.cancel {
      background: #e0e0e0;
      color: #666;
    }
    .field-error {
      font-size: 0.78rem;
      color: #d32f2f;
      width: 100%;
    }
  `]
})
export class BoardHeaderComponent {
  @Input({ required: true }) board!: BoardResponse;
  @Output() titleChanged = new EventEmitter<string>();
  @Output() memberAdded = new EventEmitter<string>();
  @Output() deleteBoard = new EventEmitter<void>();
  @Output() toggleActivity = new EventEmitter<void>();
  @Output() addColumn = new EventEmitter<void>();

  private authService = inject(AuthService);

  editingTitle = false;
  titleControl = signal<FormGroup | null>(null);
  showAddMember = signal(false);
  memberForm: FormGroup;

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

  addMember(): void {
    if (this.memberForm.invalid) return;
    this.memberAdded.emit(this.memberForm.value.email.trim());
    this.memberForm.reset();
  }

  getInitials(member: BoardMemberResponse): string {
    return member.fullName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
}