import { request } from './request.js';

// Resolves to the new user. Registering does not log in: call loginApi afterwards.
export function registerApi(email, password) {
  return request('/api/auth/register', { method: 'POST', body: { email, password } });
}

// Resolves to { token, user }.
export function loginApi(email, password) {
  return request('/api/auth/login', { method: 'POST', body: { email, password } });
}

// The user that the current token belongs to.
export function fetchMe(signal) {
  return request('/api/me', { method: 'GET', signal });
}
