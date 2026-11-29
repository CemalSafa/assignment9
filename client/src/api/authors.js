import { request } from './request.js';

export function fetchAuthors(signal) {
  return request('/api/authors', { method: 'GET', signal });
}

export function createAuthorApi(authorData) {
  return request('/api/authors', { method: 'POST', body: authorData });
}

export function deleteAuthorApi(id) {
  return request(`/api/authors/${id}`, { method: 'DELETE' });
}