import { apiFetch } from './client';

export interface User {
  id: number;
  full_name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export function loginRequest(email: string, password: string) {
  return apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function registerRequest(fullName: string, email: string, password: string) {
  return apiFetch<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ full_name: fullName, email, password }),
  });
}

export function fetchMe() {
  return apiFetch<User>('/auth/me');
}

export interface AccountChanges {
  full_name?: string;
  email?: string;
  new_password?: string;
  current_password?: string; // required when changing email or password
}

export function updateAccountRequest(changes: AccountChanges) {
  return apiFetch<User>('/auth/me', { method: 'PATCH', body: JSON.stringify(changes) });
}

export function deleteAccountRequest(password: string) {
  return apiFetch<void>('/auth/me', { method: 'DELETE', body: JSON.stringify({ password }) });
}


export function forgotPasswordRequest(email: string) {
  return apiFetch<{ message: string }>('/auth/forgot-password', {
    method: 'POST', body: JSON.stringify({ email }),
  });
}

export function resetPasswordRequest(token: string, newPassword: string) {
  return apiFetch<{ message: string }>('/auth/reset-password', {
    method: 'POST', body: JSON.stringify({ token, new_password: newPassword }),
  });
}
