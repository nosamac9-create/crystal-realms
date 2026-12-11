import * as mock from './mock/auth-service.js';
import { api, USE_MOCK, hasToken, setToken } from './api-client.js';
import { writeStored, withBrowserSettings } from './browser-store.js';

/* Accounts and sessions for every user (class User): register, log in, log
   out, reset a forgotten password and update the profile (FR1.1 to FR1.5).
   Each function asks the backend. A refused request answers { errors } with a
   message for each field. With VITE_USE_MOCK=true the mock data is used instead. */

// the user the server last told us is logged in
let loggedIn = null;

/** The sample accounts of the mock data. The real server has none. */
export const demoAccounts = USE_MOCK ? mock.DEMO_ACCOUNTS : [];
/** False with the mock data: no email is sent, so the screen offers a button in place of the link. */
export const resetLinkIsEmailed = !USE_MOCK;

// after a log-in the server answers { user, token }: keep the token for the next requests
function startSession(answer) {
  if (answer.errors) return answer;
  setToken(answer.token);
  loggedIn = answer.user;
  return { user: answer.user };
}

/** FR1.1: a player-learner makes their own account and is logged in straight away. NFR11: consent must be true. */
export async function register({ name, email, password, consent = false }) {
  if (USE_MOCK) return mock.register({ name, email, password, consent });
  return startSession(await api.post('/accounts/register', { name, email, password, consent }));
}

/** FR1.2: after a wrong password the answer also has offerPasswordReset. */
export async function login({ email, password }) {
  if (USE_MOCK) return mock.login({ email, password });
  return startSession(await api.post('/accounts/login', { email, password }));
}

// the title screen keeps showing the last player's character after they log out
async function rememberLastCharacter() {
  if (loggedIn?.role !== 'player') return;
  const { player } = await api.get('/player');
  if (player) writeStored('last-character', { characterType: player.characterType, majorId: player.majorId, look: player.look });
}

/** FR1.3: ends the session by forgetting the token. */
export async function logout() {
  if (USE_MOCK) return mock.logout();
  await rememberLastCharacter();
  await api.post('/accounts/logout');
  setToken(null);
  loggedIn = null;
  return {};
}

/** The logged-in user, or null when nobody is logged in. */
export async function currentUser() {
  if (USE_MOCK) return mock.currentUser();
  if (!hasToken()) return null;
  if (!loggedIn) loggedIn = (await api.get('/accounts/me')).user || null;
  return loggedIn;
}

/** FR1.4, part 1: the answer is the same whether the email has an account or not. */
export async function requestPasswordReset(email) {
  if (USE_MOCK) return mock.requestPasswordReset(email);
  return api.post('/accounts/forgot-password', { email });
}

/** The code at the end of an emailed reset link (…/?reset-token=…), or null. It is taken out of the address, so a reload does not use it again. */
export function takeResetToken() {
  const token = new URLSearchParams(location.search).get('reset-token');
  if (token) history.replaceState(null, '', location.pathname);
  return token;
}

/** FR1.4, part 2: opening the link from the email. token is the code at the end of that link. */
export async function checkResetLink(token) {
  if (USE_MOCK) return mock.checkResetLink();
  return api.get(`/accounts/reset-password/${encodeURIComponent(token)}`);
}

/** FR1.4, part 3: the new password, typed twice. */
export async function resetPassword({ token, password, repeat }) {
  if (USE_MOCK) return mock.resetPassword({ password, repeat });
  return api.post('/accounts/reset-password', { token, password, repeat });
}

/**
 * FR1.5: change the logged-in user's profile.
 * Staff send { name }. A player-learner sends any of { displayName, language, characterType, look }.
 * Answers { user } with the whole updated profile.
 */
export async function updateProfile(changes) {
  if (USE_MOCK) return mock.updateProfile(changes);
  const answer = await api.put('/accounts/profile', changes);
  if (answer.errors) return answer;
  loggedIn = { ...loggedIn, name: answer.user.name };
  return { user: answer.user.role === 'player' ? withBrowserSettings(answer.user) : answer.user };
}

/** The logged-in user changes their own password (staff do this on My profile). */
export async function changePassword({ current, password, repeat }) {
  if (USE_MOCK) return mock.changePassword({ current, password, repeat });
  return api.post('/accounts/change-password', { current, password, repeat });
}
