import { el, esc } from '../ui/dom.js';
import * as St from '../state.js';
import { portalStore, logAccountAction } from './portal-store.js';
import { pageHeader, formField, showErrors, readForm, whileBusy, icon } from './portal-ui.js';

/* Admin: staff accounts (FR15.10). Only an Admin can make an Admin or an
   Instructor account. Player-learners register themselves on the title screen. */

const ROLE_NAME = { admin: 'Admin', instructor: 'Instructor' };

function switchButton(account) {
  if (account.email === St.account().email) return '<span class="note">Your account</span>';
  if (account.disabled) return `<button class="pb sec" type="button" data-enable="${esc(account.email)}">Enable</button>`;
  if (!St.canDisable(account)) return '<span class="note">The last active Admin stays on</span>';
  return `<button class="pb bad" type="button" data-disable="${esc(account.email)}">Disable</button>`;
}

const accountRow = (account) => `<tr><td><b>${esc(account.name)}</b><span class="note">${esc(account.email)}</span></td>
  <td>${ROLE_NAME[account.role]}</td>
  <td>${account.disabled ? '<span class="st gray">Disabled</span>' : '<span class="st ok">Active</span>'}</td>
  <td>${switchButton(account)}</td></tr>`;

function accountsCard() {
  const accounts = St.staffAccounts();
  return `<div class="pc"><h2>Staff accounts (${accounts.length})</h2>
    <div class="p-table"><table class="pt"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th><span class="sr-only">Action</span></th></tr></thead>
      <tbody>${accounts.map(accountRow).join('')}</tbody></table></div>
    <p class="note">A disabled account cannot log in. At least one Admin always stays active.</p></div>`;
}

const createCard = () => `<form class="pc p-form" data-form="create" novalidate><h2>Create a staff account</h2>
  ${formField({ id: 'staff-name', name: 'name', label: 'Full name', placeholder: 'Dr. Reem Alghamdi' })}
  ${formField({ id: 'staff-email', name: 'email', label: 'Email', type: 'email', placeholder: 'name@uj.edu.sa' })}
  ${formField({ id: 'staff-role', name: 'role', label: 'Role', options: [['instructor', 'Instructor'], ['admin', 'Admin']] })}
  ${formField({ id: 'staff-password', name: 'password', label: 'First password', type: 'password', hint: 'At least 8 characters. The person can change it on My profile.', attrs: 'autocomplete="new-password"' })}
  <div class="p-row"><button class="pb" type="submit" data-wait="Creating…">Create account</button></div>
  <p class="note">${icon('lock', 16)} Staff cannot register themselves. The title screen only makes player-learner accounts.</p></form>`;

const logCard = () => `<div class="pc"><h2>Account log</h2><ul class="p-list plain">${portalStore().log.map((line) => `<li>${esc(line)}</li>`).join('')}</ul></div>`;

function createAccount(form, refresh) {
  const values = readForm(form);
  const result = St.createStaffAccount(values);
  if (result.errs) return showErrors(form, result.errs);
  logAccountAction(`${St.account().name} created the account of ${values.name.trim()} (${ROLE_NAME[values.role]})`);
  refresh(`Account created for ${values.name.trim()}. They can log in now.`);
}

function switchAccount(email, disabled, refresh) {
  const account = St.staffAccounts().find((a) => a.email === email);
  if (St.setAccountDisabled(email, disabled).errs) return;
  logAccountAction(`${St.account().name} ${disabled ? 'disabled' : 'enabled'} the account of ${account.name}`);
  refresh(`${account.name}'s account is ${disabled ? 'disabled' : 'active again'}.`);
}

export function staffPage(main, { refresh }) {
  const page = el(`<div>${pageHeader('Staff accounts', 'Create Admin and Instructor accounts, and switch an account off when someone leaves.')}
    <div class="pg-form">${createCard()}<div class="p-stack">${accountsCard()}${logCard()}</div></div></div>`);
  main.replaceChildren(page);

  page.querySelector('[data-form=create]').addEventListener('submit', (event) => {
    event.preventDefault();
    whileBusy(event.submitter, () => createAccount(event.target, refresh));
  });
  page.querySelectorAll('[data-disable]').forEach((button) => { button.onclick = () => switchAccount(button.dataset.disable, true, refresh); });
  page.querySelectorAll('[data-enable]').forEach((button) => { button.onclick = () => switchAccount(button.dataset.enable, false, refresh); });
}
