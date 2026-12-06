import { request } from './request.js';

export function fetchAuthors(signal) {
  return request('/api/authors', { method: 'GET', signal });
}

export function createAuthorApi(authorData) {
  return request('/api/authors', { method: 'POST', body: authorData });
}

// Admin only: the server answers 403 for other users.
export function updateAuthorApi(id, authorData) {
  return request(`/api/authors/${id}`, { method: 'PATCH', body: authorData });
}

// Admin only: the server answers 403 for other users.
export function deleteAuthorApi(id) {
  return request(`/api/authors/${id}`, { method: 'DELETE' });
}