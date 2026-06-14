import { Component, signal, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { SignalRService } from '../../services/signalr.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-container">
      <div class="auth-card">
        <div class="auth-header">
          <h1>Board</h1>
          <p class="subtitle">Создайте новую учётную запись</p>
        </div>

        <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="auth-form">
          <div class="form-group">
            <label for="fullName">Имя и фамилия</label>
            <input
              id="fullName"
              type="text"
              formControlName="fullName"
              placeholder="Иван Иванов"
              [class.invalid]="isFieldInvalid('fullName')"
            />
            @if (isFieldInvalid('fullName')) {
              <span class="field-error">
                @if (registerForm.get('fullName')?.errors?.['required']) {
                  Имя обязательно
                } @else if (registerForm.get('fullName')?.errors?.['minlength']) {
                  Минимум 2 символа
                }
              </span>
            }
          </div>

          <div class="form-group">
            <label for="email">Email</label>
            <input
              id="email"
              type="email"
              formControlName="email"
              placeholder="example@mail.com"
              autocomplete="email"
              [class.invalid]="isFieldInvalid('email')"
            />
            @if (isFieldInvalid('email')) {
              <span class="field-error">
                @if (registerForm.get('email')?.errors?.['required']) {
                  Email обязателен
                } @else if (registerForm.get('email')?.errors?.['email']) {
                  Введите корректный email
                }
              </span>
            }
          </div>

          <div class="form-group">
            <label for="password">Пароль</label>
            <input
              id="password"
              type="password"
              formControlName="password"
              placeholder="Минимум 6 символов"
              autocomplete="new-password"
              [class.invalid]="isFieldInvalid('password')"
            />
            @if (isFieldInvalid('password')) {
              <span class="field-error">
                @if (registerForm.get('password')?.errors?.['required']) {
                  Пароль обязателен
                } @else if (registerForm.get('password')?.errors?.['minlength']) {
                  Минимум 6 символов
                }
              </span>
            }
          </div>

          @if (error()) {
            <div class="error-message">{{ error() }}</div>
          }

          <button type="submit" class="btn-primary" [disabled]="loading() || registerForm.invalid">
            @if (loading()) {
              <span class="spinner"></span>
            }
            {{ loading() ? 'Регистрация...' : 'Зарегистрироваться' }}
          </button>
        </form>

        <p class="auth-footer">
          Уже есть аккаунт? <a routerLink="/login">Войти</a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .auth-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100dvh;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 1rem;
    }
    .auth-card {
      background: white;
      border-radius: 16px;
      padding: 2.5rem;
      width: 100%;
      max-width: 400px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.15);
    }
    .auth-header {
      text-align: center;
      margin-bottom: 2rem;
    }
    .auth-header h1 {
      font-size: 2rem;
      font-weight: 700;
      color: #4a3aff;
      margin: 0;
    }
    .subtitle {
      color: #666;
      margin-top: 0.5rem;
      font-size: 0.95rem;
    }
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }
    .form-group label {
      font-size: 0.85rem;
      font-weight: 600;
      color: #333;
    }
    .form-group input {
      padding: 0.75rem 1rem;
      border: 2px solid #e0e0e0;
      border-radius: 10px;
      font-size: 0.95rem;
      transition: border-color 0.2s;
      outline: none;
    }
    .form-group input:focus {
      border-color: #4a3aff;
    }
    .form-group input.invalid {
      border-color: #d32f2f;
    }
    .field-error {
      font-size: 0.78rem;
      color: #d32f2f;
      margin-top: 0.15rem;
    }
    .error-message {
      background: #fff0f0;
      color: #d32f2f;
      padding: 0.75rem;
      border-radius: 8px;
      font-size: 0.85rem;
      text-align: center;
    }
    .btn-primary {
      padding: 0.85rem;
      background: #4a3aff;
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s, transform 0.1s;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      min-height: 48px;
    }
    .btn-primary:hover:not(:disabled) {
      background: #3b2edf;
      transform: translateY(-1px);
    }
    .btn-primary:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }
    .spinner {
      width: 18px;
      height: 18px;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .auth-footer {
      text-align: center;
      margin-top: 1.5rem;
      color: #666;
      font-size: 0.9rem;
    }
    .auth-footer a {
      color: #4a3aff;
      text-decoration: none;
      font-weight: 600;
    }
    .auth-footer a:hover {
      text-decoration: underline;
    }

    /* Адаптация для мобильных */
    @media (max-width: 480px) {
      .auth-card {
        padding: 1.5rem;
      }
      .auth-header h1 {
        font-size: 1.6rem;
      }
      .auth-header {
        margin-bottom: 1.5rem;
      }
      .auth-form {
        gap: 1rem;
      }
      .form-group input {
        padding: 0.7rem 0.85rem;
        font-size: 16px; /* Предотвращает зум на iOS */
      }
      .btn-primary {
        padding: 0.75rem;
        font-size: 0.95rem;
      }
    }

    @media (max-width: 360px) {
      .auth-card {
        padding: 1.25rem;
      }
      .auth-header h1 {
        font-size: 1.4rem;
      }
    }
  `]
})
export class RegisterComponent {
  registerForm: FormGroup;
  loading = signal(false);
  error = signal('');

  private signalRService = inject(SignalRService);

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.registerForm = this.fb.group({
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  isFieldInvalid(field: string): boolean {
    const control = this.registerForm.get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  onSubmit(): void {
    if (this.registerForm.invalid) return;

    this.loading.set(true);
    this.error.set('');

    const { fullName, email, password } = this.registerForm.value;

    this.authService.register({ fullName, email, password }).subscribe({
      next: () => {
        this.signalRService.startConnection();
        this.router.navigate(['/boards']);
      },
      error: (err) => {
        this.error.set(err.error?.message || 'Ошибка регистрации');
        this.loading.set(false);
      }
    });
  }
}