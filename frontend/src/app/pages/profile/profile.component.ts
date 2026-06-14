import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  template: `
    <div class="profile-page">
      <div class="profile-header">
        <button class="btn-back" (click)="goBack()">← Назад</button>
        <h1>Профиль</h1>
      </div>

      <div class="profile-card">
        <div class="avatar">
          {{ getInitials() }}
        </div>
        <div class="profile-info">
          <div class="info-row">
            <span class="label">Имя</span>
            <span class="value">{{ user()?.fullName }}</span>
          </div>
          <div class="info-row">
            <span class="label">Email</span>
            <span class="value">{{ user()?.email }}</span>
          </div>
          <div class="info-row">
            <span class="label">Роль</span>
            <span class="value role-badge">{{ user()?.role }}</span>
          </div>
        </div>
        <button class="btn-logout" (click)="logout()">Выйти из аккаунта</button>
      </div>
    </div>
  `,
  styles: [`
    .profile-page {
      max-width: 600px;
      margin: 0 auto;
      padding: 2rem 1rem;
    }
    .profile-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 2rem;
    }
    .profile-header h1 {
      margin: 0;
      font-size: 1.5rem;
      color: #1a1a2e;
    }
    .btn-back {
      background: none;
      border: none;
      color: #4a3aff;
      font-size: 1rem;
      cursor: pointer;
      padding: 0.5rem;
      border-radius: 8px;
      transition: background 0.2s;
    }
    .btn-back:hover {
      background: #f0f0ff;
    }
    .profile-card {
      background: white;
      border-radius: 16px;
      padding: 2rem;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.5rem;
    }
    .avatar {
      width: 80px;
      height: 80px;
      border-radius: 50%;
      background: linear-gradient(135deg, #667eea, #764ba2);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.8rem;
      font-weight: 700;
    }
    .profile-info {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem 1rem;
      background: #f8f9fa;
      border-radius: 10px;
    }
    .label {
      color: #666;
      font-size: 0.9rem;
    }
    .value {
      font-weight: 600;
      color: #1a1a2e;
    }
    .role-badge {
      background: #e8eaff;
      color: #4a3aff;
      padding: 0.25rem 0.75rem;
      border-radius: 20px;
      font-size: 0.85rem;
    }
    .btn-logout {
      width: 100%;
      padding: 0.85rem;
      background: #fff0f0;
      color: #d32f2f;
      border: 2px solid #ffcdd2;
      border-radius: 10px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }
    .btn-logout:hover {
      background: #ffe0e0;
    }

    /* Адаптация для мобильных */
    @media (max-width: 480px) {
      .profile-page {
        padding: 1.5rem 0.75rem;
      }
      .profile-header h1 {
        font-size: 1.2rem;
      }
      .profile-card {
        padding: 1.25rem;
        gap: 1.25rem;
      }
      .avatar {
        width: 64px;
        height: 64px;
        font-size: 1.4rem;
      }
      .info-row {
        padding: 0.6rem 0.75rem;
        flex-direction: column;
        align-items: flex-start;
        gap: 0.25rem;
      }
      .btn-logout {
        padding: 0.7rem;
        font-size: 0.9rem;
      }
    }
  `]
})
export class ProfileComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  user = this.authService.currentUser;

  getInitials(): string {
    const name = this.user()?.fullName || '';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  goBack(): void {
    this.router.navigate(['/boards']);
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}