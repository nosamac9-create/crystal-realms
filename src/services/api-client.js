/* The one file that talks to the backend. Every service sends its requests
   through `api`, which adds the address of the server and the login token.
   The answers are the server's JSON: the data, or { errors: { field: message } }. */

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const TOKEN_KEY = 'crystal-realms-token';

/** With VITE_USE_MOCK=true the services use the mock data in ./mock/ and no server is needed. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

export const hasToken = () => !!localStorage.getItem(TOKEN_KEY);

/** Keeps the token after a log-in. Called with null, it forgets it. */
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// app.js listens for this and shows the message, whatever screen is open
function reportProblem(message) {
  window.dispatchEvent(new CustomEvent('api-problem', { detail: message }));
  return { errors: { server: message } };
}

async function request(method, path, body) {
  const headers = {};
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(API_URL + path, { method, headers, body: body && !isForm ? JSON.stringify(body) : body });
  } catch {
    return reportProblem('The server cannot be reached. Check that the backend is running.');
  }
  const answer = await response.json().catch(() => null);
  if (answer === null) return reportProblem('The server had a problem. Try again in a moment.');
  // the token is wrong or too old: forget it, so the next page load starts at the log-in screen
  if (response.status === 401 && answer.errors?.session) setToken(null);
  return answer;
}

// only the fields that have a value go into the form
function formOf(fields) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) if (value != null && value !== '') form.append(name, value);
  return form;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body = {}) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
  /** For a file: the fields are sent as a form, not as JSON. */
  upload: (path, fields) => request('POST', path, formOf(fields)),
  /** For an address that answers with a list: an empty list when the request is refused. */
  list: async (path) => {
    const answer = await request('GET', path);
    return Array.isArray(answer) ? answer : [];
  },
};
