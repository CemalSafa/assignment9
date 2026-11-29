const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

function buildUrl(path, queryParams) {
  const url = new URL(`${BASE_URL}${path}`);

  if (queryParams) {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        searchParams.set(key, String(value));
      }
    }
    const qs = searchParams.toString();
    if (qs) {
      url.search = qs;
    }
  }

  return url.toString();
}

export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

// Returns the parsed body, or { data, headers } when withHeaders is true.
export async function request(
  path,
  { method = 'GET', body, query, signal, withHeaders = false } = {}
) {
  const headers = {};
  const hasBody = body !== undefined && body !== null;

  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: hasBody ? JSON.stringify(body) : undefined,
    signal,
  });

  if (response.status === 204) {
    return withHeaders ? { data: null, headers: response.headers } : null;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const message =
      data && typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${response.status}`;
    const details = data && Array.isArray(data.details) ? data.details : [];
    throw new ApiError(message, response.status, details);
  }

  return withHeaders ? { data, headers: response.headers } : data;
}