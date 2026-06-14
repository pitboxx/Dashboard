import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest, UserInfo, UserSearchResponse, UserAdminResponse, UserAdminPaginatedResponse } from '../models/models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = '/api/auth';
  private readonly tokenKey = 'board_token';
  private readonly userKey = 'board_user';

  // Сигналы для реактивного состояния
  readonly isAuthenticated = signal(false);
  readonly currentUser = signal<UserInfo | null>(null);

  constructor(private http: HttpClient) {
    this.loadUserFromStorage();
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
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.isAuthenticated.set(false);
    this.currentUser.set(null);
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
  }

  private loadUserFromStorage(): void {
    const token = localStorage.getItem(this.tokenKey);
    const userJson = localStorage.getItem(this.userKey);
    if (token && userJson) {
      this.isAuthenticated.set(true);
      this.currentUser.set(JSON.parse(userJson));
    }
  }
}