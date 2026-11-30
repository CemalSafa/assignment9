import { request } from './request.js';

export function fetchBooks(query = {}, signal) {
  return request('/api/books', { method: 'GET', query, signal, withHeaders: true });

}

export function fetchStats(signal) {
  return request('/api/stats', { method: 'GET', signal });
}

export function createBookApi(bookData) {
  return request('/api/books', { method: 'POST', body: bookData });
}

export function replaceBookApi(id, bookData) {
  return request(`/api/books/${id}`, { method: 'PUT', body: bookData });
}

export function patchBookApi(id, patchData) {
  return request(`/api/books/${id}`, { method: 'PATCH', body: patchData });
}

export function deleteBookApi(id) {
  return request(`/api/books/${id}`, { method: 'DELETE' });
}