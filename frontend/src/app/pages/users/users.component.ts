import { Component, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { UserAdminResponse } from '../../models/models';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="users-page">
      <header class="users-header">
        <h1>Управление пользователями</h1>
        <span class="user-count">{{ totalCount() }}</span>
        <button class="btn-create" (click)="showCreateModal.set(true)">+ Новый пользователь</button>
      </header>

      <div class="filters">
        <button
          class="btn-page-size"
          [class.active]="pageSize() === 10"
          (click)="changePageSize(10)"
        >10</button>
        <button
          class="btn-page-size"
          [class.active]="pageSize() === 20"
          (click)="changePageSize(20)"
        >20</button>
        <button
          class="btn-page-size"
          [class.active]="pageSize() === 50"
          (click)="changePageSize(50)"
        >50</button>
      </div>

      @if (loading()) {
        <div class="loading">Загрузка...</div>
      } @else {
        <div class="users-table-wrapper">
          <table class="users-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Имя</th>
                <th>Email</th>
                <th>Роль</th>
                <th>Досок</th>
                <th>Задач</th>
                <th>Дата регистрации</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              @for (user of users(); track user.id) {
                <tr [class.current-user]="user.id === currentUserId()" [class.editing]="editingUserId() === user.id">
                  <td class="cell-id">{{ user.id }}</td>

                  <!-- Имя -->
                  <td class="cell-name">
                    @if (editingUserId() === user.id) {
                      <input
                        class="edit-input"
                        [(ngModel)]="editName"
                        (keyup.enter)="saveUser(user.id)"
                        (keyup.escape)="cancelEdit()"
                        #nameInput
                      />
                    } @else {
                      {{ user.fullName }}
                    }
                  </td>

                  <!-- Email -->
                  <td class="cell-email">
                    @if (editingUserId() === user.id) {
                      <input
                        class="edit-input"
                        [(ngModel)]="editEmail"
                        (keyup.enter)="saveUser(user.id)"
                        (keyup.escape)="cancelEdit()"
                      />
                    } @else {
                      {{ user.email }}
                    }
                  </td>

                  <!-- Роль -->
                  <td>
                    @if (editingUserId() === user.id) {
                      <select
                        class="edit-select"
                        [(ngModel)]="editRole"
                      >
                        <option value="User">User</option>
                        <option value="Admin">Admin</option>
                      </select>
                    } @else {
                      <span class="role-badge" [class.admin]="user.role === 'Admin'">
                        {{ user.role }}
                      </span>
                    }
                  </td>

                  <td>{{ user.boardCount }}</td>
                  <td>{{ user.cardCount }}</td>
                  <td>{{ user.createdAt | date:'dd.MM.yyyy' }}</td>

                  <!-- Действия -->
                  <td class="cell-actions">
                    @if (editingUserId() === user.id) {
                      <button class="btn-action btn-save" (click)="saveUser(user.id)" title="Сохранить">
                        💾
                      </button>
                      <button class="btn-action" (click)="cancelEdit()" title="Отмена">
                        ❌
                      </button>
                    } @else {
                      <button class="btn-action btn-edit" (click)="startEdit(user)" title="Редактировать">
                        ✏️
                      </button>
                      <button class="btn-action btn-password" (click)="startChangePassword(user)" title="Сменить пароль">
                        🔑
                      </button>
                      @if (user.id !== currentUserId()) {
                        <button class="btn-action btn-delete" (click)="confirmDelete(user)" title="Удалить">
                          🗑️
                        </button>
                      }
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (totalPages() > 1) {
        <div class="pagination">
          <button
            class="btn-page"
            [disabled]="page() <= 1"
            (click)="goToPage(page() - 1)"
          >← Назад</button>

          <div class="page-numbers">
            @for (p of pageNumbers(); track p) {
              <button
                class="btn-page-num"
                [class.active]="p === page()"
                (click)="goToPage(p)"
              >{{ p }}</button>
            }
          </div>

          <button
            class="btn-page"
            [disabled]="page() >= totalPages()"
            (click)="goToPage(page() + 1)"
          >Вперед →</button>
        </div>
      }

      <div class="page-info" *ngIf="totalPages() > 0">
        Страница {{ page() }} из {{ totalPages() }} (всего: {{ totalCount() }})
      </div>
    </div>

    @if (showDeleteModal()) {
      <div class="modal-overlay" (click)="showDeleteModal.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <h3>Удалить пользователя</h3>
          <p>
            Вы уверены, что хотите удалить пользователя
            <strong>{{ deletingUser()?.fullName }}</strong> ({{ deletingUser()?.email }})?
          </p>
          <p class="warning">Все связанные данные (комментарии, назначения) будут удалены.</p>
          <div class="modal-actions">
            <button class="btn-cancel" (click)="showDeleteModal.set(false)">Отмена</button>
            <button class="btn-confirm-delete" (click)="deleteUser()">Удалить</button>
          </div>
        </div>
      </div>
    }

    @if (showCreateModal()) {
      <div class="modal-overlay" (click)="showCreateModal.set(false)">
        <div class="modal modal-create" (click)="$event.stopPropagation()">
          <h3>Новый пользователь</h3>
          <div class="form-group">
            <label for="createName">Имя</label>
            <input
              id="createName"
              class="edit-input"
              [class.invalid]="submitted() && createNameError()"
              [(ngModel)]="createName"
              placeholder="Введите имя"
              (keyup.enter)="createUser()"
              (input)="createNameError.set('')"
            />
            @if (submitted() && createNameError()) {
              <p class="field-error">{{ createNameError() }}</p>
            }
          </div>
          <div class="form-group">
            <label for="createEmail">Email</label>
            <input
              id="createEmail"
              class="edit-input"
              [class.invalid]="submitted() && createEmailError()"
              [(ngModel)]="createEmail"
              placeholder="Введите email"
              (keyup.enter)="createUser()"
              (input)="createEmailError.set('')"
            />
            @if (submitted() && createEmailError()) {
              <p class="field-error">{{ createEmailError() }}</p>
            }
          </div>
          <div class="form-group">
            <label for="createPassword">Пароль</label>
            <input
              id="createPassword"
              class="edit-input"
              [class.invalid]="submitted() && createPasswordError()"
              type="password"
              [(ngModel)]="createPassword"
              placeholder="Введите пароль"
              (keyup.enter)="createUser()"
              (input)="createPasswordError.set('')"
            />
            @if (submitted() && createPasswordError()) {
              <p class="field-error">{{ createPasswordError() }}</p>
            }
          </div>
          <div class="form-group">
            <label for="createRole">Роль</label>
            <select id="createRole" class="edit-select" [(ngModel)]="createRole">
              <option value="User">User</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
          @if (createError()) {
            <p class="form-error">{{ createError() }}</p>
          }
          <div class="modal-actions">
            <button class="btn-cancel" (click)="showCreateModal.set(false)">Отмена</button>
            <button class="btn-confirm-create" (click)="createUser()">Создать</button>
          </div>
        </div>
      </div>
    }

    @if (showPasswordModal()) {
      <div class="modal-overlay" (click)="showPasswordModal.set(false)">
        <div class="modal modal-create" (click)="$event.stopPropagation()">
          <h3>Смена пароля</h3>
          <p class="password-user-info">Пользователь: <strong>{{ passwordUser()?.fullName }}</strong> ({{ passwordUser()?.email }})</p>
          <div class="form-group">
            <label for="newPassword">Новый пароль</label>
            <input
              id="newPassword"
              class="edit-input"
              [class.invalid]="passwordSubmitted() && passwordError()"
              type="password"
              [(ngModel)]="newPassword"
              placeholder="Введите новый пароль"
              (keyup.enter)="changePassword()"
              (input)="passwordError.set('')"
            />
            @if (passwordSubmitted() && passwordError()) {
              <p class="field-error">{{ passwordError() }}</p>
            }
          </div>
          @if (passwordServerError()) {
            <p class="form-error">{{ passwordServerError() }}</p>
          }
          <div class="modal-actions">
            <button class="btn-cancel" (click)="showPasswordModal.set(false)">Отмена</button>
            <button class="btn-confirm-create" (click)="changePassword()">Сохранить</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .users-page {
      max-width: 1100px;
      margin: 0 auto;
      padding: 2rem;
    }
    .users-header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1rem;
      flex-wrap: wrap;
    }
    .users-header h1 {
      margin: 0;
      font-size: 1.6rem;
      color: #1a1a2e;
    }
    .user-count {
      background: #e8e8ff;
      color: #4a3aff;
      padding: 0.2rem 0.6rem;
      border-radius: 12px;
      font-size: 0.85rem;
      font-weight: 600;
    }
    .filters {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }
    .btn-page-size {
      padding: 0.35rem 0.75rem;
      border: 1px solid #ddd;
      border-radius: 6px;
      background: white;
      cursor: pointer;
      font-size: 0.8rem;
      color: #555;
      transition: all 0.2s;
    }
    .btn-page-size.active {
      background: #667eea;
      color: white;
      border-color: #667eea;
    }
    .loading {
      text-align: center;
      padding: 3rem;
      color: #888;
      font-size: 1.1rem;
    }
    .users-table-wrapper {
      overflow-x: auto;
      background: white;
      border-radius: 12px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
    }
    .users-table {
      width: 100%;
      border-collapse: collapse;
    }
    .users-table th {
      text-align: left;
      padding: 0.9rem 1rem;
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #888;
      background: #f8f9fa;
      border-bottom: 2px solid #eee;
    }
    .users-table td {
      padding: 0.8rem 1rem;
      border-bottom: 1px solid #f0f0f0;
      font-size: 0.9rem;
      color: #333;
    }
    .users-table tr:last-child td {
      border-bottom: none;
    }
    .users-table tr:hover td {
      background: #fafaff;
    }
    .users-table tr.current-user td {
      background: #f0f0ff;
    }
    .users-table tr.editing td {
      background: #fffde7;
    }
    .cell-id {
      color: #aaa;
      font-size: 0.8rem;
      width: 40px;
    }
    .cell-name {
      font-weight: 600;
      color: #1a1a2e;
    }
    .cell-email {
      color: #666;
    }
    .edit-input {
      width: 100%;
      min-width: 140px;
      padding: 0.35rem 0.5rem;
      border: 2px solid #4a3aff;
      border-radius: 6px;
      font-size: 0.85rem;
      outline: none;
      box-sizing: border-box;
    }
    .edit-select {
      padding: 0.35rem 0.5rem;
      border: 2px solid #4a3aff;
      border-radius: 6px;
      font-size: 0.85rem;
      outline: none;
      background: white;
    }
    .role-badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 6px;
      font-size: 0.8rem;
      font-weight: 600;
      background: #e8f5e9;
      color: #2e7d32;
    }
    .role-badge.admin {
      background: #fff3e0;
      color: #e65100;
    }
    .cell-actions {
      display: flex;
      gap: 0.4rem;
    }
    .btn-action {
      background: none;
      border: 1px solid #e0e0e0;
      border-radius: 6px;
      padding: 0.3rem 0.5rem;
      cursor: pointer;
      font-size: 0.9rem;
      transition: all 0.2s;
    }
    .btn-action:hover {
      background: #f5f5f5;
    }
    .btn-save:hover {
      background: #e8f5e9;
      border-color: #a5d6a7;
    }
    .btn-delete:hover {
      background: #fff0f0;
      border-color: #ffcdd2;
    }
    .btn-password:hover {
      background: #fff8e1;
      border-color: #ffe082;
    }
    .text-muted {
      color: #ccc;
    }

    /* Пагинация */
    .pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      margin-top: 1.5rem;
    }
    .btn-page {
      padding: 0.5rem 1rem;
      border: 1px solid #ddd;
      border-radius: 8px;
      background: white;
      cursor: pointer;
      font-size: 0.85rem;
      color: #555;
      transition: all 0.2s;
    }
    .btn-page:hover:not(:disabled) {
      background: #f0f0f0;
    }
    .btn-page:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .page-numbers {
      display: flex;
      gap: 0.25rem;
    }
    .btn-page-num {
      width: 36px;
      height: 36px;
      border: 1px solid #ddd;
      border-radius: 8px;
      background: white;
      cursor: pointer;
      font-size: 0.85rem;
      color: #555;
      transition: all 0.2s;
    }
    .btn-page-num:hover {
      background: #f0f0f0;
    }
    .btn-page-num.active {
      background: #667eea;
      color: white;
      border-color: #667eea;
    }
    .page-info {
      text-align: center;
      margin-top: 0.75rem;
      font-size: 0.8rem;
      color: #aaa;
    }

    /* Модальное окно */
    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0,0,0,0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
      padding: 1rem;
    }
    .modal {
      background: white;
      border-radius: 12px;
      padding: 2rem;
      max-width: 420px;
      width: 90%;
      box-shadow: 0 8px 32px rgba(0,0,0,0.2);
    }
    .modal h3 {
      margin: 0 0 1rem;
      color: #1a1a2e;
    }
    .modal p {
      margin: 0 0 0.75rem;
      color: #555;
      line-height: 1.5;
    }
    .modal .warning {
      color: #d32f2f;
      font-size: 0.85rem;
    }
    .modal-actions {
      display: flex;
      gap: 0.75rem;
      margin-top: 1.5rem;
      justify-content: flex-end;
    }
    .modal-actions button {
      padding: 0.6rem 1.2rem;
      border-radius: 8px;
      border: none;
      cursor: pointer;
      font-size: 0.9rem;
      font-weight: 500;
    }
    .btn-cancel {
      background: #e0e0e0;
      color: #666;
    }
    .btn-confirm-delete {
      background: #d32f2f;
      color: white;
    }
    .btn-confirm-delete:hover {
      background: #b71c1c;
    }

    /* Кнопка "Новый пользователь" */
    .users-header .btn-create {
      margin-left: auto;
      padding: 0.5rem 1rem;
      background: #667eea;
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 600;
      transition: background 0.2s;
      white-space: nowrap;
    }
    .users-header .btn-create:hover {
      background: #5a6fd6;
    }

    /* Модальное окно создания пользователя */
    .modal-create {
      max-width: 460px;
    }
    .form-group {
      margin-bottom: 1rem;
    }
    .form-group label {
      display: block;
      margin-bottom: 0.35rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: #444;
    }
    .password-user-info {
      margin: 0 0 1rem;
      color: #555;
      font-size: 0.9rem;
    }
    .form-group .edit-input,
    .form-group .edit-select {
      width: 100%;
      box-sizing: border-box;
    }
    .form-group .edit-input.invalid {
      border-color: #d32f2f;
      background: #fff5f5;
    }
    .field-error {
      color: #d32f2f;
      font-size: 0.8rem;
      margin: 0.25rem 0 0;
    }
    .form-error {
      color: #d32f2f;
      font-size: 0.85rem;
      margin: 0 0 0.5rem;
    }
    .btn-confirm-create {
      background: #667eea;
      color: white;
    }
    .btn-confirm-create:hover {
      background: #5a6fd6;
    }

    /* Адаптация для мобильных */
    @media (max-width: 768px) {
      .users-page {
        padding: 1.5rem 0.75rem;
      }
      .users-header h1 {
        font-size: 1.3rem;
      }
      .users-header .btn-create {
        font-size: 0.78rem;
        padding: 0.4rem 0.7rem;
      }
      .users-table th,
      .users-table td {
        padding: 0.6rem 0.6rem;
        font-size: 0.8rem;
      }
      .edit-input {
        min-width: 100px;
        font-size: 0.78rem;
      }
    }

    @media (max-width: 480px) {
      .users-page {
        padding: 1rem 0.5rem;
      }
      .users-header {
        gap: 0.5rem;
      }
      .users-header h1 {
        font-size: 1.1rem;
      }
      .users-header .btn-create {
        font-size: 0.72rem;
        padding: 0.35rem 0.5rem;
      }
      .filters {
        gap: 0.3rem;
      }
      .btn-page-size {
        padding: 0.25rem 0.5rem;
        font-size: 0.72rem;
      }
      .users-table-wrapper {
        border-radius: 8px;
      }
      .users-table th,
      .users-table td {
        padding: 0.5rem 0.4rem;
        font-size: 0.75rem;
      }
      .cell-id {
        width: 24px;
        font-size: 0.7rem;
      }
      .cell-actions {
        gap: 0.2rem;
      }
      .btn-action {
        padding: 0.2rem 0.35rem;
        font-size: 0.75rem;
      }
      .edit-input {
        min-width: 80px;
        padding: 0.25rem 0.35rem;
        font-size: 0.72rem;
      }
      .edit-select {
        padding: 0.25rem 0.35rem;
        font-size: 0.72rem;
      }
      .pagination {
        gap: 0.3rem;
        margin-top: 1rem;
      }
      .btn-page {
        padding: 0.35rem 0.6rem;
        font-size: 0.75rem;
      }
      .btn-page-num {
        width: 30px;
        height: 30px;
        font-size: 0.75rem;
      }
      .modal {
        padding: 1.25rem;
        width: 95%;
      }
      .modal-actions {
        gap: 0.5rem;
      }
      .modal-actions button {
        padding: 0.5rem 0.85rem;
        font-size: 0.8rem;
      }
    }
  `]
})
export class UsersComponent implements OnInit {
  users = signal<UserAdminResponse[]>([]);
  loading = signal(true);
  editingUserId = signal<number | null>(null);
  showDeleteModal = signal(false);
  deletingUser = signal<UserAdminResponse | null>(null);

  editName = '';
  editEmail = '';
  editRole = '';

  // Создание нового пользователя
  showCreateModal = signal(false);
  submitted = signal(false);
  createName = '';
  createEmail = '';
  createPassword = '';
  createRole = 'User';
  createError = signal('');
  createNameError = signal('');
  createEmailError = signal('');
  createPasswordError = signal('');

  // Смена пароля
  showPasswordModal = signal(false);
  passwordSubmitted = signal(false);
  passwordUser = signal<UserAdminResponse | null>(null);
  newPassword = '';
  passwordError = signal('');
  passwordServerError = signal('');

  currentUserId = signal<number | null>(null);

  // Пагинация
  page = signal(1);
  pageSize = signal(20);
  totalCount = signal(0);
  totalPages = signal(0);
  pageNumbers = signal<number[]>([]);

  constructor(private authService: AuthService) {}

  ngOnInit(): void {
    this.currentUserId.set(Number(this.authService.currentUser()?.userId));
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.authService.getUsersPaginated(this.page(), this.pageSize()).subscribe({
      next: (result) => {
        this.users.set(result.users);
        this.totalCount.set(result.totalCount);
        this.totalPages.set(result.totalPages);
        this.updatePageNumbers();
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages()) return;
    this.page.set(p);
    this.loadUsers();
  }

  changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
    this.loadUsers();
  }

  updatePageNumbers(): void {
    const total = this.totalPages();
    const current = this.page();
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    this.pageNumbers.set(pages);
  }

  startEdit(user: UserAdminResponse): void {
    this.editName = user.fullName;
    this.editEmail = user.email;
    this.editRole = user.role;
    this.editingUserId.set(user.id);
  }

  cancelEdit(): void {
    this.editingUserId.set(null);
    this.editName = '';
    this.editEmail = '';
    this.editRole = '';
  }

  saveUser(userId: number): void {
    if (!this.editName.trim() || !this.editEmail.trim()) return;

    this.authService.updateUser(userId, {
      fullName: this.editName.trim(),
      email: this.editEmail.trim()
    }).subscribe({
      next: () => {
        const user = this.users().find(u => u.id === userId);
        if (user && user.role !== this.editRole) {
          this.authService.updateUserRole(userId, this.editRole).subscribe({
            next: () => {
              this.users.update(users =>
                users.map(u => u.id === userId ? { ...u, fullName: this.editName.trim(), email: this.editEmail.trim(), role: this.editRole } : u)
              );
              this.cancelEdit();
            }
          });
        } else {
          this.users.update(users =>
            users.map(u => u.id === userId ? { ...u, fullName: this.editName.trim(), email: this.editEmail.trim() } : u)
          );
          this.cancelEdit();
        }
      },
      error: (err) => {
        alert(err.error?.message || 'Ошибка при обновлении пользователя');
      }
    });
  }

  confirmDelete(user: UserAdminResponse): void {
    this.deletingUser.set(user);
    this.showDeleteModal.set(true);
  }

  deleteUser(): void {
    const user = this.deletingUser();
    if (!user) return;

    this.authService.deleteUser(user.id).subscribe({
      next: () => {
        this.users.update(users => users.filter(u => u.id !== user.id));
        this.showDeleteModal.set(false);
        this.deletingUser.set(null);
        this.loadUsers();
      }
    });
  }

  createUser(): void {
    this.submitted.set(true);
    this.createError.set('');
    this.createNameError.set('');
    this.createEmailError.set('');
    this.createPasswordError.set('');

    let valid = true;

    if (!this.createName.trim()) {
      this.createNameError.set('Имя обязательно');
      valid = false;
    }

    if (!this.createEmail.trim()) {
      this.createEmailError.set('Email обязателен');
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.createEmail.trim())) {
      this.createEmailError.set('Некорректный email');
      valid = false;
    }

    if (!this.createPassword.trim()) {
      this.createPasswordError.set('Пароль обязателен');
      valid = false;
    } else if (this.createPassword.trim().length < 6) {
      this.createPasswordError.set('Пароль должен быть не менее 6 символов');
      valid = false;
    }

    if (!valid) return;

    this.authService.createUser({
      fullName: this.createName.trim(),
      email: this.createEmail.trim(),
      password: this.createPassword,
      role: this.createRole
    }).subscribe({
      next: () => {
        this.showCreateModal.set(false);
        this.submitted.set(false);
        this.createName = '';
        this.createEmail = '';
        this.createPassword = '';
        this.createRole = 'User';
        this.loadUsers();
      },
      error: (err) => {
        this.createError.set(err.error?.message || 'Ошибка при создании пользователя');
      }
    });
  }

  startChangePassword(user: UserAdminResponse): void {
    this.passwordUser.set(user);
    this.newPassword = '';
    this.passwordError.set('');
    this.passwordServerError.set('');
    this.passwordSubmitted.set(false);
    this.showPasswordModal.set(true);
  }

  changePassword(): void {
    this.passwordSubmitted.set(true);
    this.passwordError.set('');
    this.passwordServerError.set('');

    const user = this.passwordUser();
    if (!user) return;

    if (!this.newPassword.trim()) {
      this.passwordError.set('Введите новый пароль');
      return;
    }

    if (this.newPassword.trim().length < 6) {
      this.passwordError.set('Пароль должен быть не менее 6 символов');
      return;
    }

    this.authService.updateUserPassword(user.id, this.newPassword).subscribe({
      next: () => {
        this.showPasswordModal.set(false);
        this.passwordUser.set(null);
        this.newPassword = '';
        this.passwordSubmitted.set(false);
      },
      error: (err) => {
        this.passwordServerError.set(err.error?.message || 'Ошибка при смене пароля');
      }
    });
  }
}