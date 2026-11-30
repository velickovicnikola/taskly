const TOKEN_KEY = 'taskly_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Called when the server rejects the saved token (expired or invalid)
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

// Shared by all requests: adds the token and handles errors
async function request(path, { method = 'GET', headers = {}, body } = {}) {
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { method, headers, body });

  // Ignore failed logins and late responses that belong to an older token
  if (res.status === 401 && path !== '/auth/login' && token && token === getToken()) {
    clearToken();
    onUnauthorized();
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || 'Something went wrong');
  }
  return res;
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json().catch(() => ({}));
}

// Sends one file as the request body
export async function apiUpload(path, file) {
  const res = await request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  return res.json();
}

// Downloads a file
export async function apiBlob(path) {
  const res = await request(path);
  return res.blob();
}