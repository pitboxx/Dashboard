import { Component, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { BoardService } from '../../services/board.service';
import { AuthService } from '../../services/auth.service';
import { BoardListResponse } from '../../models/models';

@Component({
  selector: 'app-boards',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  template: `
    <div class="boards-page">
      <header class="boards-header">
        <div class="header-left">
          <h1>Мои доски</h1>
          <span class="board-count">{{ boards().length }}</span>
        </div>
        <div class="header-right">
          <button class="btn-profile" (click)="goToProfile()">
            {{ getInitials() }}
          </button>
          @if (isAdmin()) {
            <button class="btn-create" (click)="showCreateForm.set(true)">+ Новая доска</button>
          }
        </div>
      </header>

      @if (showCreateForm()) {
        <div class="create-form" [formGroup]="boardForm">
          <input
            type="text"
            formControlName="title"
            placeholder="Название доски"
            (keyup.enter)="createBoard()"
            [class.invalid]="isFieldInvalid('title')"
          />
          @if (isFieldInvalid('title')) {
            <span class="field-error">Название обязательно (минимум 2 символа)</span>
          }
          <input
            type="text"
            formControlName="description"
            placeholder="Описание (необязательно)"
            (keyup.enter)="createBoard()"
          />
          <div class="form-actions">
            <button class="btn-primary" (click)="createBoard()" [disabled]="boardForm.invalid">Создать</button>
            <button class="btn-cancel" (click)="cancelCreate()">Отмена</button>
          </div>
        </div>
      }

      @if (loading()) {
        <div class="loading">Загрузка...</div>
      } @else if (boards().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <h2>Досок пока нет</h2>
          @if (isAdmin()) {
            <p>Создайте первую доску для управления задачами</p>
            <button class="btn-primary" (click)="showCreateForm.set(true)">Создать доску</button>
          } @else {
            <p>Доски создаются администратором. Обратитесь к администратору для получения доступа.</p>
          }
        </div>
      } @else {
        <div class="boards-grid">
          @for (board of boards(); track board.id) {
            <div class="board-card">
              <div class="board-color"></div>
              <div class="board-content" (click)="openBoard(board.id)">
                <h3>{{ board.title }}</h3>
                @if (board.description) {
                  <p>{{ board.description }}</p>
                }
                <div class="board-meta">
                  <span>📋 {{ board.columnCount }} колонок</span>
                  <span>👥 {{ board.memberCount }} участников</span>
                </div>
                <div class="board-date">
                  Обновлено: {{ board.updatedAt | date:'dd.MM.yyyy' }}
                </div>
              </div>
              @if (isAdmin()) {
                <button class="btn-delete-board" (click)="deleteBoard(board.id, board.title); $event.stopPropagation()" title="Удалить доску">
                  🗑️
                </button>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .boards-page {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem 1rem;
    }
    .boards-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2rem;
      flex-wrap: wrap;
      gap: 1rem;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .header-left h1 {
      margin: 0;
      font-size: 1.8rem;
      color: #1a1a2e;
    }
    .board-count {
      background: #e8eaff;
      color: #4a3aff;
      padding: 0.25rem 0.75rem;
      border-radius: 20px;
      font-size: 0.9rem;
      font-weight: 600;
    }
    .header-right {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .btn-profile {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: linear-gradient(135deg, #667eea, #764ba2);
      color: white;
      border: none;
      font-weight: 700;
      font-size: 0.9rem;
      cursor: pointer;
      transition: transform 0.2s;
      flex-shrink: 0;
    }
    .btn-profile:hover {
      transform: scale(1.05);
    }
    .btn-create {
      padding: 0.65rem 1.25rem;
      background: #4a3aff;
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
      white-space: nowrap;
    }
    .btn-create:hover {
      background: #3b2edf;
    }
    .create-form {
      background: white;
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
      margin-bottom: 2rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .create-form input {
      padding: 0.75rem 1rem;
      border: 2px solid #e0e0e0;
      border-radius: 10px;
      font-size: 0.95rem;
      outline: none;
    }
    .create-form input:focus {
      border-color: #4a3aff;
    }
    .create-form input.invalid {
      border-color: #d32f2f;
    }
    .field-error {
      font-size: 0.78rem;
      color: #d32f2f;
      margin-top: -0.5rem;
    }
    .form-actions {
      display: flex;
      gap: 0.75rem;
    }
    .btn-primary {
      padding: 0.65rem 1.5rem;
      background: #4a3aff;
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .btn-cancel {
      padding: 0.65rem 1.5rem;
      background: #f0f0f0;
      color: #666;
      border: none;
      border-radius: 10px;
      font-size: 0.9rem;
      cursor: pointer;
    }
    .loading {
      text-align: center;
      padding: 3rem;
      color: #666;
    }
    .empty-state {
      text-align: center;
      padding: 4rem 2rem;
      background: white;
      border-radius: 16px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
    }
    .empty-icon {
      font-size: 4rem;
      margin-bottom: 1rem;
    }
    .empty-state h2 {
      color: #1a1a2e;
      margin: 0 0 0.5rem;
    }
    .empty-state p {
      color: #666;
      margin: 0 0 1.5rem;
    }
    .boards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 1.25rem;
    }
    .board-card {
      background: white;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
      transition: transform 0.2s, box-shadow 0.2s;
      position: relative;
    }
    .board-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 8px 24px rgba(0,0,0,0.1);
    }
    .board-card:hover .btn-delete-board {
      opacity: 1;
    }
    .board-color {
      height: 6px;
      background: linear-gradient(90deg, #667eea, #764ba2);
    }
    .board-content {
      padding: 1.25rem;
      cursor: pointer;
    }
    .btn-delete-board {
      position: absolute;
      top: 0.75rem;
      right: 0.75rem;
      background: rgba(255,255,255,0.9);
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      padding: 0.3rem 0.5rem;
      cursor: pointer;
      font-size: 0.9rem;
      opacity: 0;
      transition: opacity 0.2s, background 0.2s;
      line-height: 1;
    }
    .btn-delete-board:hover {
      background: #fff0f0;
      border-color: #ffcdd2;
    }
    .board-content h3 {
      margin: 0 0 0.5rem;
      color: #1a1a2e;
      font-size: 1.15rem;
    }
    .board-content p {
      color: #666;
      font-size: 0.9rem;
      margin: 0 0 1rem;
      line-height: 1.4;
    }
    .board-meta {
      display: flex;
      gap: 1rem;
      font-size: 0.85rem;
      color: #888;
      margin-bottom: 0.5rem;
    }
    .board-date {
      font-size: 0.8rem;
      color: #aaa;
    }

    /* Адаптация для мобильных */
    @media (max-width: 768px) {
      .boards-page {
        padding: 1.5rem 0.75rem;
      }
      .boards-header {
        margin-bottom: 1.25rem;
        gap: 0.75rem;
      }
      .header-left h1 {
        font-size: 1.4rem;
      }
      .boards-grid {
        grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
        gap: 1rem;
      }
    }

    @media (max-width: 480px) {
      .boards-page {
        padding: 1rem 0.6rem;
      }
      .boards-header {
        margin-bottom: 1rem;
        gap: 0.5rem;
      }
      .header-left h1 {
        font-size: 1.2rem;
      }
      .header-right {
        gap: 0.5rem;
      }
      .btn-create {
        padding: 0.5rem 0.85rem;
        font-size: 0.8rem;
      }
      .btn-profile {
        width: 36px;
        height: 36px;
        font-size: 0.8rem;
      }
      .boards-grid {
        grid-template-columns: 1fr;
        gap: 0.85rem;
      }
      .board-content {
        padding: 1rem;
      }
      .board-content h3 {
        font-size: 1rem;
      }
      .board-meta {
        flex-direction: column;
        gap: 0.3rem;
      }
      .empty-state {
        padding: 2.5rem 1rem;
      }
      .empty-icon {
        font-size: 3rem;
      }
      .create-form {
        padding: 1rem;
      }
      /* Кнопка удаления всегда видна на мобильных */
      .btn-delete-board {
        opacity: 1;
        top: 0.5rem;
        right: 0.5rem;
      }
    }
  `]
})
export class BoardsComponent implements OnInit {
  boards = signal<BoardListResponse[]>([]);
  loading = signal(true);
  showCreateForm = signal(false);
  boardForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private boardService: BoardService,
    private authService: AuthService,
    private router: Router
  ) {
    this.boardForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(2)]],
      description: ['']
    });
  }

  isAdmin(): boolean {
    return this.authService.currentUser()?.role === 'Admin';
  }

  ngOnInit(): void {
    this.loadBoards();
  }

  isFieldInvalid(field: string): boolean {
    const control = this.boardForm.get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  loadBoards(): void {
    this.loading.set(true);
    this.boardService.getBoards().subscribe({
      next: (boards) => {
        this.boards.set(boards);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  createBoard(): void {
    if (this.boardForm.invalid) return;
    const { title, description } = this.boardForm.value;
    this.boardService.createBoard({
      title: title.trim(),
      description: description.trim() || null
    }).subscribe({
      next: (board) => {
        this.router.navigate(['/boards', board.id]);
      }
    });
  }

  cancelCreate(): void {
    this.showCreateForm.set(false);
    this.boardForm.reset();
  }

  openBoard(id: number): void {
    this.router.navigate(['/boards', id]);
  }

  deleteBoard(id: number, title: string): void {
    if (confirm(`Удалить доску "${title}"? Это действие нельзя отменить.`)) {
      this.boardService.deleteBoard(id).subscribe({
        next: () => this.loadBoards()
      });
    }
  }

  getInitials(): string {
    const name = this.authService.currentUser()?.fullName || '';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  goToProfile(): void {
    this.router.navigate(['/profile']);
  }
}