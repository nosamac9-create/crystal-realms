import { el } from '../ui/dom.js';
import * as authService from '../services/auth-service.js';
import { pageHeader, formField, showErrors, readForm, whileBusy } from './portal-ui.js';

/* Admin and Instructor: their own profile (FR1.5). They can change their name and password. */

const ROLE_NAME = { admin: 'Admin', instructor: 'Instructor' };

const detailsCard = (user) => `<form class="pc p-form" data-form="details" novalidate><h2>Your details</h2>
  ${formField({ id: 'profile-name', name: 'name', label: 'Full name', value: user.name, attrs: 'autocomplete="name"' })}
  ${formField({ id: 'profile-email', name: 'email', label: 'Email', value: user.email, hint: 'Your email is your log-in, so it cannot be changed here.', attrs: 'readonly' })}
  ${formField({ id: 'profile-role', name: 'role', label: 'Role', value: ROLE_NAME[user.role], hint: 'An Admin sets the role.', attrs: 'readonly' })}
  <div class="p-row"><button class="pb" type="submit" data-wait="Saving…">Save details</button></div></form>`;

const passwordCard = () => `<form class="pc p-form" data-form="password" novalidate><h2>Change password</h2>
  ${formField({ id: 'profile-current', name: 'current', label: 'Current password', type: 'password', attrs: 'autocomplete="current-password"' })}
  ${formField({ id: 'profile-password', name: 'password', label: 'New password', type: 'password', hint: 'At least 8 characters.', attrs: 'autocomplete="new-password"' })}
  ${formField({ id: 'profile-repeat', name: 'repeat', label: 'Repeat the new password', type: 'password', attrs: 'autocomplete="new-password"' })}
  <div class="p-row"><button class="pb" type="submit" data-wait="Saving…">Change password</button></div></form>`;

// the authService call for each form, and the message shown when it worked
const SAVE = {
  details: { send: (values) => authService.updateProfile({ name: values.name }), done: 'Your details are saved.' },
  password: { send: (values) => authService.changePassword(values), done: 'Your password is changed. Use the new one next time you log in.' },
};

export async function staffProfilePage(main, { user, refresh }) {
  const page = el(`<div>${pageHeader('My profile', 'The name other staff see, and the password you log in with.')}
    <div class="pg2">${detailsCard(user)}${passwordCard()}</div></div>`);
  main.replaceChildren(page);

  page.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target, save = SAVE[form.dataset.form];
    whileBusy(event.submitter, async () => {
      const answer = await save.send(readForm(form));
      if (answer.errors) return showErrors(form, answer.errors);
      return refresh(save.done);
    });
  });
}
