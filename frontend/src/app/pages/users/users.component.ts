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
        <span class="user-count">{{ users().length }}</span>
      </header>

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
      margin-bottom: 2rem;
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
    .text-muted {
      color: #ccc;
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

  currentUserId = signal<number | null>(null);

  constructor(private authService: AuthService) {}

  ngOnInit(): void {
    this.currentUserId.set(Number(this.authService.currentUser()?.userId));
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.authService.getAllUsers().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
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
        // Если роль тоже изменилась — обновляем и её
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
      }
    });
  }
}