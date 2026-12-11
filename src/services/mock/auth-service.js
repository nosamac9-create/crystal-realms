import { table, saveTables, newId } from './mock-database.js';
import { blankPlayer, blankProgress } from './mock-seed.js';
import { userRecord, playerRecord, sessionUserId } from './records.js';
import { cleanEmail, emailProblem, passwordProblem, newPasswordProblems, onlyProblems, hasProblems } from './validation.js';

/* The mock version of auth-service.js, used with VITE_USE_MOCK=true: the
   same functions and answers, with the accounts kept in the browser. */

/** The sample accounts, for the buttons on the log-in form. */
export const DEMO_ACCOUNTS = [
  { label: 'Player', email: 'sam@uj.edu.sa', password: 'crystal1' },
  { label: 'Admin', email: 'admin@uj.edu.sa', password: 'admin123' },
  { label: 'Instructor', email: 'instructor@uj.edu.sa', password: 'teach123' },
];

const findByEmail = (email) => table('users').find((user) => user.email === cleanEmail(email));
const findById = (userId) => table('users').find((user) => user.userId === userId);

function startSession(user) {
  table('session').userId = user.userId;
  saveTables();
}

/** FR1.1: a player-learner makes their own account and is logged in straight away. NFR11: consent must be true. */
export async function register({ name, email, password, consent }) {
  const errors = onlyProblems({
    name: name?.trim() ? '' : 'Enter your name.',
    email: emailProblem(email) || (findByEmail(email) ? 'This email is already registered. Log in instead.' : ''),
    password: passwordProblem(password),
    consent: consent ? '' : 'Tick the box to agree before you create an account.',
  });
  if (hasProblems(errors)) return { errors };
  const user = { userId: newId('user'), name: name.trim(), email: cleanEmail(email), password, role: 'player', active: true };
  table('users').push(user);
  table('players').push(blankPlayer(user));
  table('progress').push(blankProgress(user.userId));
  startSession(user);
  return { user: userRecord(user) };
}

/** FR1.2: after a wrong password the answer also offers a password reset. */
export async function login({ email, password }) {
  const errors = onlyProblems({ email: email ? '' : 'Enter your email address.', password: password ? '' : 'Enter your password.' });
  if (hasProblems(errors)) return { errors };
  const user = findByEmail(email);
  if (!user) return { errors: { email: 'No account uses this email. Check it or create an account.' } };
  if (user.password !== password) return { errors: { password: 'That password is not right.' }, offerPasswordReset: true };
  if (!user.active) return { errors: { email: 'This account has been disabled. Ask an Admin for help.' } };
  startSession(user);
  return { user: userRecord(user) };
}

/** FR1.3: ends the session. The title screen keeps showing the last player's character. */
export async function logout() {
  const user = findById(sessionUserId());
  if (user?.role === 'player') {
    const { characterType, majorId, look } = playerRecord(user.userId);
    table('device').lastCharacter = { characterType, majorId, look };
  }
  table('session').userId = null;
  saveTables();
  return {};
}

/** The logged-in user, or null when nobody is logged in. */
export async function currentUser() {
  const user = findById(sessionUserId());
  return user ? userRecord(user) : null;
}

/** FR1.4, part 1: the answer is the same whether the email has an account or not. */
export async function requestPasswordReset(email) {
  const problem = emailProblem(email);
  if (problem) return { errors: { email: problem } };
  Object.assign(table('passwordReset'), { email: cleanEmail(email), used: false });
  saveTables();
  return { sent: true };
}

/** FR1.4, part 2: opening the link from the email. No email is sent in the mock, so the link is the last request. */
export async function checkResetLink() {
  const { email, used } = table('passwordReset');
  if (!email || used || !findByEmail(email)) {
    return { errors: { link: 'This reset link is not valid. No account uses that email, or the link was already used.' } };
  }
  return { email };
}

/** FR1.4, part 3: the new password, typed twice. */
export async function resetPassword({ password, repeat }) {
  const link = await checkResetLink();
  if (link.errors) return { errors: { link: 'This reset link is not valid any more. Ask for a new one.' } };
  const errors = onlyProblems(newPasswordProblems(password, repeat));
  if (hasProblems(errors)) return { errors };
  findByEmail(link.email).password = password;
  table('passwordReset').used = true;
  saveTables();
  return { email: link.email };
}

// a player-learner's profile holds their choices; a staff member's holds their name
function profileProblems(user, changes) {
  if (user.role !== 'player') return onlyProblems({ name: changes.name?.trim() ? '' : 'Enter your name.' });
  if (!('displayName' in changes)) return {};
  return onlyProblems({ displayName: changes.displayName?.trim() ? '' : 'Display name cannot be empty.' });
}

/**
 * FR1.5: change the logged-in user's profile.
 * Staff send { name }. A player-learner sends any of { displayName, language, characterType, look }.
 * Answers { user } with the whole updated profile.
 */
export async function updateProfile(changes) {
  const user = findById(sessionUserId());
  const errors = profileProblems(user, changes);
  if (hasProblems(errors)) return { errors };
  if (user.role !== 'player') {
    user.name = changes.name.trim();
    saveTables();
    return { user: userRecord(user) };
  }
  const player = table('players').find((row) => row.userId === user.userId);
  const { displayName, language, characterType, look } = changes;
  const sent = Object.entries({ displayName: displayName?.trim(), language, characterType, look }).filter(([, value]) => value !== undefined);
  Object.assign(player, Object.fromEntries(sent));
  saveTables();
  return { user: playerRecord(user.userId) };
}

/** The logged-in user changes their own password (staff do this on My profile). */
export async function changePassword({ current, password, repeat }) {
  const user = findById(sessionUserId());
  const errors = onlyProblems({ ...newPasswordProblems(password, repeat), current: user.password === current ? '' : 'That is not your current password.' });
  if (hasProblems(errors)) return { errors };
  user.password = password;
  saveTables();
  return { changed: true };
}
