import { Injectable, signal, inject, Injector, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest, UserInfo, UserSearchResponse, UserAdminResponse, UserAdminPaginatedResponse } from '../models/models';
import { SignalRService } from './signalr.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = '/api/auth';
  private readonly tokenKey = 'board_token';
  private readonly userKey = 'board_user';
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly ngZone = inject(NgZone);
  private signalRService: SignalRService | null = null;
  private tokenExpiryTimer: ReturnType<typeof setTimeout> | null = null;

  // Сигналы для реактивного состояния
  readonly isAuthenticated = signal(false);
  readonly currentUser = signal<UserInfo | null>(null);

  constructor(private http: HttpClient) {
    try {
      this.loadUserFromStorage();
    } catch (e) {
      console.error('[Auth] Error during initialization:', e);
    }
  }

  /** Ленивое получение SignalRService для избежания циклической зависимости */
  private getSignalRService(): SignalRService {
    if (!this.signalRService) {
      this.signalRService = this.injector.get(SignalRService);
    }
    return this.signalRService;
  }

  /**
   * Декодирует JWT токен и возвращает его payload
   */
  private decodeToken(token: string): any {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        console.warn('[Auth] Token has invalid parts count:', parts.length);
        return null;
      }
      // JWT использует base64url (с '-' и '_' вместо '+' и '/')
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = atob(base64);
      const decoded = JSON.parse(payload);
      console.log('[Auth] Token decoded, exp:', new Date(decoded.exp * 1000).toISOString(), 'now:', new Date().toISOString());
      return decoded;
    } catch (e) {
      console.warn('[Auth] Failed to decode token:', e);
      return null;
    }
  }

  /**
   * Проверяет, истёк ли токен, и если да — выполняет logout
   */
  private checkTokenExpiration(): void {
    try {
      const token = localStorage.getItem(this.tokenKey);
      if (!token) return;

      const decoded = this.decodeToken(token);
      if (!decoded || !decoded.exp) return;

      const expMs = decoded.exp * 1000; // JWT exp в секундах, переводим в мс
      const nowMs = Date.now();

      console.log('[Auth] Token exp:', new Date(expMs).toISOString(), 'now:', new Date(nowMs).toISOString(), 'remaining ms:', expMs - nowMs);

      if (expMs <= nowMs) {
        console.log('[Auth] Token already expired, logging out');
        // Токен уже истёк — выходим
        this.logout();
        return;
      }

      // Токен ещё действителен — запускаем таймер на оставшееся время
      console.log('[Auth] Scheduling logout in', expMs - nowMs, 'ms');
      this.scheduleTokenExpiry(expMs - nowMs);
    } catch (e) {
      console.error('[Auth] Error in checkTokenExpiration:', e);
    }
  }

  /**
   * Запускает таймер автоматического выхода по истечении срока токена
   */
  private scheduleTokenExpiry(delayMs: number): void {
    this.clearTokenExpiryTimer();
    this.ngZone.runOutsideAngular(() => {
      this.tokenExpiryTimer = setTimeout(() => {
        this.ngZone.run(() => {
          this.logout();
        });
      }, delayMs);
    });
  }

  /**
   * Очищает таймер истечения токена
   */
  private clearTokenExpiryTimer(): void {
    if (this.tokenExpiryTimer !== null) {
      clearTimeout(this.tokenExpiryTimer);
      this.tokenExpiryTimer = null;
    }
  }

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, request).pipe(
      tap(response => this.handleAuthResponse(response))
    );
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, request).pipe(
      tap(response => this.handleAuthResponse(response))
    );
  }

  getMe(): Observable<UserInfo> {
    return this.http.get<UserInfo>(`${this.apiUrl}/me`);
  }

  searchUsers(email: string): Observable<UserSearchResponse[]> {
    return this.http.get<UserSearchResponse[]>(`${this.apiUrl}/search-users`, { params: { email } });
  }

  // --- Admin: управление пользователями ---

  getAllUsers(): Observable<UserAdminResponse[]> {
    return this.http.get<UserAdminResponse[]>(`${this.apiUrl}/users`);
  }

  getUsersPaginated(page: number = 1, pageSize: number = 20): Observable<UserAdminPaginatedResponse> {
    return this.http.get<UserAdminPaginatedResponse>(`${this.apiUrl}/users?page=${page}&pageSize=${pageSize}`);
  }

  updateUserRole(userId: number, role: string): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/users/${userId}/role`, { role });
  }

  deleteUser(userId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/users/${userId}`);
  }

  updateUser(userId: number, data: { fullName: string; email: string }): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/users/${userId}`, data);
  }

  updateUserPassword(userId: number, newPassword: string): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/users/${userId}/password`, { newPassword });
  }

  createUser(data: { fullName: string; email: string; password: string; role: string }): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/users`, data);
  }

  logout(): void {
    this.clearTokenExpiryTimer();
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.isAuthenticated.set(false);
    this.currentUser.set(null);
    this.getSignalRService().stopConnection();
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  private handleAuthResponse(response: AuthResponse): void {
    localStorage.setItem(this.tokenKey, response.token);
    const userInfo: UserInfo = {
      userId: response.userId.toString(),
      email: response.email,
      fullName: response.fullName,
      role: response.role
    };
    localStorage.setItem(this.userKey, JSON.stringify(userInfo));
    this.isAuthenticated.set(true);
    this.currentUser.set(userInfo);
    this.checkTokenExpiration();
  }

  private loadUserFromStorage(): void {
    const token = localStorage.getItem(this.tokenKey);
    const userJson = localStorage.getItem(this.userKey);
    if (token && userJson) {
      this.isAuthenticated.set(true);
      this.currentUser.set(JSON.parse(userJson));
      this.checkTokenExpiration();
    }
  }
}