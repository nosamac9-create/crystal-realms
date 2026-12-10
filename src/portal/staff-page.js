import { el, esc } from '../ui/dom.js';
import * as accountService from '../services/account-service.js';
import { pageHeader, formField, showErrors, readForm, whileBusy, icon } from './portal-ui.js';

/* Admin: staff accounts (FR15.10). Only an Admin can make an Admin or an
   Instructor account. Player-learners register themselves on the title screen. */

const ROLE_NAME = { admin: 'Admin', instructor: 'Instructor' };

function switchButton(account, you) {
  if (account.userId === you.userId) return '<span class="note">Your account</span>';
  if (!account.active) return `<button class="pb sec" type="button" data-enable="${esc(account.userId)}">Enable</button>`;
  if (!account.canBeDisabled) return '<span class="note">The last active Admin stays on</span>';
  return `<button class="pb bad" type="button" data-disable="${esc(account.userId)}">Disable</button>`;
}

const accountRow = (account, you) => `<tr><td><b>${esc(account.name)}</b><span class="note">${esc(account.email)}</span></td>
  <td>${ROLE_NAME[account.role]}</td>
  <td>${account.active ? '<span class="st ok">Active</span>' : '<span class="st gray">Disabled</span>'}</td>
  <td>${switchButton(account, you)}</td></tr>`;

const accountsCard = (accounts, you) => `<div class="pc"><h2>Staff accounts (${accounts.length})</h2>
  <div class="p-table"><table class="pt"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th><span class="sr-only">Action</span></th></tr></thead>
    <tbody>${accounts.map((account) => accountRow(account, you)).join('')}</tbody></table></div>
  <p class="note">A disabled account cannot log in. At least one Admin always stays active.</p></div>`;

const createCard = () => `<form class="pc p-form" data-form="create" novalidate><h2>Create a staff account</h2>
  ${formField({ id: 'staff-name', name: 'name', label: 'Full name', placeholder: 'Dr. Reem Alghamdi' })}
  ${formField({ id: 'staff-email', name: 'email', label: 'Email', type: 'email', placeholder: 'name@uj.edu.sa' })}
  ${formField({ id: 'staff-role', name: 'role', label: 'Role', options: [['instructor', 'Instructor'], ['admin', 'Admin']] })}
  ${formField({ id: 'staff-password', name: 'password', label: 'First password', type: 'password', hint: 'At least 8 characters. The person can change it on My profile.', attrs: 'autocomplete="new-password"' })}
  <div class="p-row"><button class="pb" type="submit" data-wait="Creating…">Create account</button></div>
  <p class="note">${icon('lock', 16)} Staff cannot register themselves. The title screen only makes player-learner accounts.</p></form>`;

// dates are stored as 2026-12-01 and shown as 01/12/2026
const shownDate = (date) => date.split('-').reverse().join('/');
const logCard = (log) => `<div class="pc"><h2>Account log</h2><ul class="p-list plain">${log.map((entry) => `<li>${esc(entry.text)} · ${shownDate(entry.date)}</li>`).join('')}</ul></div>`;

async function createAccount(form, refresh) {
  const answer = await accountService.createAccount(readForm(form));
  if (answer.errors) return showErrors(form, answer.errors);
  return refresh(`Account created for ${answer.user.name}. They can log in now.`);
}

async function switchAccount(userId, active, refresh) {
  const answer = await accountService.setAccountActive(userId, active);
  if (answer.errors) return;
  refresh(`${answer.user.name}'s account is ${active ? 'active again' : 'disabled'}.`);
}

export async function staffPage(main, { user, refresh }) {
  const [accounts, log] = await Promise.all([accountService.listStaffAccounts(), accountService.listAccountLog()]);
  const page = el(`<div>${pageHeader('Staff accounts', 'Create Admin and Instructor accounts, and switch an account off when someone leaves.')}
    <div class="pg-form">${createCard()}<div class="p-stack">${accountsCard(accounts, user)}${log.length ? logCard(log) : ''}</div></div></div>`);
  main.replaceChildren(page);

  page.querySelector('[data-form=create]').addEventListener('submit', (event) => {
    event.preventDefault();
    whileBusy(event.submitter, () => createAccount(event.target, refresh));
  });
  page.querySelectorAll('[data-disable]').forEach((button) => { button.onclick = () => switchAccount(button.dataset.disable, false, refresh); });
  page.querySelectorAll('[data-enable]').forEach((button) => { button.onclick = () => switchAccount(button.dataset.enable, true, refresh); });
}
