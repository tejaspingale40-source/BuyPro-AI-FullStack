import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../shared/api-config';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  mobile: string;
  role: 'customer' | 'admin';
  profileImage?: string | null;
}

export interface AuthSession {
  user: AuthUser;
  token: string;
}

export interface RegistrationRequest {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly rememberedEmailKey = 'shopease-remembered-email';
  private token: string | null = null;
  readonly currentUser = signal<AuthUser | null>(null);

  register(user: RegistrationRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${API_BASE_URL}/auth/register`, user);
  }

  login(email: string, password: string): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${API_BASE_URL}/auth/login`, {
      email: email.trim(),
      password
    });
  }

  setSession(session: AuthSession): void {
    this.token = session.token;
    this.currentUser.set(session.user);
  }

  logout(): void {
    this.token = null;
    this.currentUser.set(null);
  }

  getToken(): string | null {
    return this.token;
  }

  getRememberedEmail(): string {
    return localStorage.getItem(this.rememberedEmailKey) ?? '';
  }

  setRememberedEmail(email: string | null): void {
    if (email) {
      localStorage.setItem(this.rememberedEmailKey, email);
    } else {
      localStorage.removeItem(this.rememberedEmailKey);
    }
  }
}
