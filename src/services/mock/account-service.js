import { table, saveTables, newId, copyOf } from './mock-database.js';
import { userRecord, sessionUserId } from './records.js';
import { cleanEmail, emailProblem, passwordProblem, onlyProblems, hasProblems } from './validation.js';

/* The mock version of account-service.js, used with VITE_USE_MOCK=true.
   Staff accounts, made by an Admin (FR15.10). Staff cannot register
   themselves: the title screen only makes player-learner accounts. Every
   change is written to the account log. */

const ROLE_NAME = { admin: 'Admin', instructor: 'Instructor' };

const adminName = () => table('users').find((user) => user.userId === sessionUserId()).name;
const today = () => new Date().toISOString().slice(0, 10);

function writeLog(text) {
  table('accountLog').unshift({ text, date: today() });
}

// the last Admin who can still log in must stay active
const activeAdmins = () => table('users').filter((user) => user.role === 'admin' && user.active).length;
const canBeDisabled = (user) => !(user.role === 'admin' && user.active && activeAdmins() === 1);

/** Every Admin and Instructor account, each with whether it may be switched off. */
export async function listStaffAccounts() {
  return table('users').filter((user) => user.role !== 'player').map((user) => ({ ...userRecord(user), canBeDisabled: canBeDisabled(user) }));
}

/** Admin.createAccount(role). Answers { user } or { errors }. */
export async function createAccount({ name, email, role, password }) {
  const errors = onlyProblems({
    name: name?.trim() ? '' : 'Enter the person\'s name.',
    email: emailProblem(email) || (table('users').some((user) => user.email === cleanEmail(email)) ? 'An account already uses this email.' : ''),
    role: ROLE_NAME[role] ? '' : 'Choose Admin or Instructor.',
    password: passwordProblem(password),
  });
  if (hasProblems(errors)) return { errors };
  const user = { userId: newId('user'), name: name.trim(), email: cleanEmail(email), password, role, active: true };
  table('users').push(user);
  writeLog(`${adminName()} created the account of ${user.name} (${ROLE_NAME[role]})`);
  saveTables();
  return { user: userRecord(user) };
}

/** Switch a staff account off or on again. A disabled account cannot log in. */
export async function setAccountActive(userId, active) {
  const user = table('users').find((row) => row.userId === userId);
  if (!user || (!active && !canBeDisabled(user))) return { errors: { account: 'At least one Admin must stay active.' } };
  user.active = active;
  writeLog(`${adminName()} ${active ? 'enabled' : 'disabled'} the account of ${user.name}`);
  saveTables();
  return { user: userRecord(user) };
}

/** The account log, newest first. */
export async function listAccountLog() {
  return copyOf(table('accountLog'));
}
