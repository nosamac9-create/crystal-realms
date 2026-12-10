import { el } from '../ui/dom.js';
import * as St from '../state.js';
import { pageHeader, formField, showErrors, readForm, whileBusy } from './portal-ui.js';

/* Admin and Instructor: their own profile (FR1.5). They can change their name and password. */

const ROLE_NAME = { admin: 'Admin', instructor: 'Instructor' };

const detailsCard = (account) => `<form class="pc p-form" data-form="details" novalidate><h2>Your details</h2>
  ${formField({ id: 'profile-name', name: 'name', label: 'Full name', value: account.name, attrs: 'autocomplete="name"' })}
  ${formField({ id: 'profile-email', name: 'email', label: 'Email', value: account.email, hint: 'Your email is your log-in, so it cannot be changed here.', attrs: 'readonly' })}
  ${formField({ id: 'profile-role', name: 'role', label: 'Role', value: ROLE_NAME[account.role], hint: 'An Admin sets the role.', attrs: 'readonly' })}
  <div class="p-row"><button class="pb" type="submit" data-wait="Saving…">Save details</button></div></form>`;

const passwordCard = () => `<form class="pc p-form" data-form="password" novalidate><h2>Change password</h2>
  ${formField({ id: 'profile-current', name: 'current', label: 'Current password', type: 'password', attrs: 'autocomplete="current-password"' })}
  ${formField({ id: 'profile-password', name: 'password', label: 'New password', type: 'password', hint: 'At least 8 characters.', attrs: 'autocomplete="new-password"' })}
  ${formField({ id: 'profile-repeat', name: 'repeat', label: 'Repeat the new password', type: 'password', attrs: 'autocomplete="new-password"' })}
  <div class="p-row"><button class="pb" type="submit" data-wait="Saving…">Change password</button></div></form>`;

// Each form hands its fields to the matching function in state.js.
const SAVE = {
  details: (values) => ({ result: St.renameOwnAccount(values.name), done: 'Your details are saved.' }),
  password: (values) => ({ result: St.changeOwnPassword(values), done: 'Your password is changed. Use the new one next time you log in.' }),
};

export function staffProfilePage(main, { refresh }) {
  const page = el(`<div>${pageHeader('My profile', 'The name other staff see, and the password you log in with.')}
    <div class="pg2">${detailsCard(St.account())}${passwordCard()}</div></div>`);
  main.replaceChildren(page);

  page.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    whileBusy(event.submitter, () => {
      const { result, done } = SAVE[form.dataset.form](readForm(form));
      if (result.errs) return showErrors(form, result.errs);
      refresh(done);
    });
  });
}
