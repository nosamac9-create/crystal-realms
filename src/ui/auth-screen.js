import './auth-screen.css';
import { el, ui, esc } from './dom.js';
import * as authService from '../services/auth-service.js';

/* The account panel on the title screen: log in, create an account and reset
   a forgotten password (FR1.1, FR1.2, FR1.4). Each form goes to authService.
   The reset link arrives by email. With the mock data no email is sent, so a
   button stands in for the link. Every view but the first has a Back button
   (Esc works too) that returns to the view the player came from. */

const DEMO_ACCOUNTS = authService.demoAccounts;
// the button shows a waiting label for this long, as it will when a server answers
const WAITING_LABEL_MS = 450;

function field({ name, label, type = 'text', value = '', error = '', hint = '', autocomplete = 'off' }) {
  const note = error ? `<span class="ferr" id="auth-${name}-note" role="alert">${esc(error)}</span>`
    : hint ? `<span class="small muted" id="auth-${name}-note">${esc(hint)}</span>` : '';
  return `<div class="field"><label for="auth-${name}">${label}</label>
    <input id="auth-${name}" name="${name}" class="input ${error ? 'err' : ''}" type="${type}" value="${esc(value)}"
      autocomplete="${autocomplete}" ${note ? `aria-describedby="auth-${name}-note"` : ''} ${error ? 'aria-invalid="true"' : ''}>${note}</div>`;
}

// NFR11: the player must agree before an account is made; the error shows under the box
function consentBox({ checked, error }) {
  const note = error ? `<span class="ferr" id="auth-consent-note" role="alert">${esc(error)}</span>` : '';
  return `<div class="field consent"><label class="consent-label">
    <input type="checkbox" name="consent" ${checked ? 'checked' : ''} ${note ? 'aria-describedby="auth-consent-note" aria-invalid="true"' : ''}>
    <span>I agree that my game activity is used to adapt my learning.</span></label>${note}</div>`;
}

const tabs = (active) => `<div class="tabs" role="tablist">
  <button type="button" role="tab" aria-selected="${active === 'login'}" data-go="login">Log in</button>
  <button type="button" role="tab" aria-selected="${active === 'register'}" data-go="register">Create account</button></div>`;

const TABS = ['login', 'register'];

const backButton = '<button type="button" class="btn xs paper auth-back" data-back aria-keyshortcuts="Escape">← Back</button>';

const VIEWS = {
  start: () => `<div class="stack">
    <h2>Welcome, explorer</h2>
    <p class="muted">Log in to carry on where you left off, or create an account to begin.</p>
    <button type="button" class="btn gold" data-go="login">Log in</button>
    <button type="button" class="btn paper" data-go="register">Create account</button>
  </div>`,

  login: ({ values, errors, offerReset }) => `${tabs('login')}<form class="stack" novalidate>
    ${field({ name: 'email', label: 'Email', type: 'email', value: values.email, error: errors.email, autocomplete: 'email' })}
    ${field({ name: 'password', label: 'Password', type: 'password', value: values.password, error: errors.password, autocomplete: 'current-password' })}
    ${offerReset ? '<div class="card hl auth-note">Forgot it? <button type="button" class="link" data-go="reset-request">Reset your password</button></div>' : ''}
    <button class="btn gold" type="submit" data-wait="Logging in…">Log in</button>
    <button type="button" class="link" data-go="reset-request">Forgot your password?</button>
    ${DEMO_ACCOUNTS.length ? `<div class="demo-accounts"><span class="small muted">Demo accounts</span>
      ${DEMO_ACCOUNTS.map((account, index) => `<button type="button" class="btn xs paper" data-demo="${index}">${account.label}</button>`).join('')}</div>` : ''}
  </form>`,

  register: ({ values, errors }) => `${tabs('register')}<form class="stack" novalidate>
    ${field({ name: 'name', label: 'Name', value: values.name, error: errors.name, autocomplete: 'name' })}
    ${field({ name: 'email', label: 'Email', type: 'email', value: values.email, error: errors.email, autocomplete: 'email' })}
    ${field({ name: 'password', label: 'Password', type: 'password', value: values.password, error: errors.password, hint: 'At least 8 characters.', autocomplete: 'new-password' })}
    ${errors.email?.includes('already registered') ? '<div class="card hl auth-note">Already have an account? <button type="button" class="link" data-go="login">Log in instead</button></div>' : ''}
    ${consentBox({ checked: values.consent, error: errors.consent })}
    <button class="btn gold" type="submit" data-wait="Creating your account…">Create account</button>
    <p class="small muted">This makes a player-learner account. Admin and Instructor accounts are created by an Admin.</p>
  </form>`,

  'reset-request': ({ values, errors }) => `<form class="stack" novalidate>
    <h2>Reset your password</h2>
    <p class="muted">Enter the email you registered with. We will send you a link to choose a new password.</p>
    ${field({ name: 'email', label: 'Email', type: 'email', value: values.email, error: errors.email, autocomplete: 'email' })}
    <button class="btn gold" type="submit" data-wait="Sending…">Send reset link</button>
  </form>`,

  'reset-sent': ({ values }) => `<div class="stack">
    <h2>Check your email</h2>
    <div class="card hl" role="status">If this email is registered, we've sent a link to <b>${esc(values.email)}</b>. The link works once.</div>
    ${authService.resetLinkIsEmailed ? '<p class="small muted">Open the link in the email to choose a new password. It stops working after 30 minutes. If nothing arrives in a few minutes, look in your spam folder.</p>'
    : `<p class="small muted">This is a demo, so no email is really sent. Use the button below in place of the link.</p>
    <button type="button" class="btn gold" data-go="reset-new">Open the reset link</button>`}
    <button type="button" class="link" data-go="login">Go to log in</button>
  </div>`,

  'reset-new': ({ values, errors }) => (errors.link ? `<div class="stack">
    <h2>This link does not work</h2>
    <div class="card auth-note"><span class="ferr" role="alert">${esc(errors.link)}</span></div>
    <button type="button" class="btn gold" data-go="reset-request">Ask for a new link</button>
  </div>` : `<form class="stack" novalidate>
    <h2>Choose a new password</h2>
    <p class="muted">For <b>${esc(values.email)}</b>.</p>
    ${field({ name: 'password', label: 'New password', type: 'password', error: errors.password, hint: 'At least 8 characters.', autocomplete: 'new-password' })}
    ${field({ name: 'repeat', label: 'Repeat the new password', type: 'password', error: errors.repeat, autocomplete: 'new-password' })}
    <button class="btn gold" type="submit" data-wait="Saving…">Save new password</button>
  </form>`),

  'reset-done': () => `<div class="stack">
    <h2>Password changed</h2>
    <div class="card hl" role="status">Your new password is saved. Log in with it now.</div>
    <button type="button" class="btn gold" data-go="login">Go to log in</button>
  </div>`,
};

/**
 * @param {object} options
 * @param {(result: { role: string, accountCreated?: boolean }) => void} options.onDone  called after a log-in or a new account
 * @param {object} [options.studio]  the title scene, so the character can cheer
 * @param {string} [options.resetToken]  the code of an emailed reset link: the panel opens on "Choose a new password"
 */
export function openAuthScreen({ onDone, studio, resetToken = null }) {
  const root = el(`<div class="auth">
    <div class="auth-intro"><div class="title-art">Crystal<br><em>Realms</em></div>
      <p class="lede">Explore the College, meet the villagers, and bring every knowledge crystal back to full light.</p></div>
    <div class="panel auth-panel"></div>
  </div>`);
  ui().appendChild(root);
  const panel = root.querySelector('.auth-panel');
  let view = 'start';
  const values = {};
  // the views the player came through, for Back
  const trail = [];

  function draw(nextView, extra = {}) {
    view = nextView;
    panel.innerHTML = (view === 'start' ? '' : backButton) + VIEWS[view]({ values, errors: {}, ...extra });
    (panel.querySelector('.input.err') || panel.querySelector('.input') || panel.querySelector('.btn.gold'))?.focus();
  }

  // Going to a view already on the trail goes back to it. Switching between the two tabs does
  // not add a step, and Back never returns to a reset link's form: the link may be used up by then.
  function remember(nextView) {
    const earlier = trail.indexOf(nextView);
    if (earlier >= 0) trail.length = earlier;
    else if (!(TABS.includes(view) && TABS.includes(nextView)) && !['reset-new', 'reset-done'].includes(view)) trail.push(view);
  }

  function show(nextView, extra = {}) {
    if (nextView !== view) remember(nextView);
    draw(nextView, extra);
  }

  function goBack() {
    if (view === 'start') return;
    readFields();
    values.password = ''; values.repeat = '';
    draw(trail.pop() || 'start');
  }

  // Each view's form hands its fields to the matching authService function.
  const SUBMIT = {
    async login() {
      const answer = await authService.login(values);
      if (answer.errors) return show('login', { errors: answer.errors, offerReset: answer.offerPasswordReset });
      finish({ role: answer.user.role });
    },
    async register() {
      const answer = await authService.register(values);
      if (answer.errors) return show('register', { errors: answer.errors });
      finish({ role: 'player', accountCreated: true });
    },
    async 'reset-request'() {
      const answer = await authService.requestPasswordReset(values.email);
      show(answer.errors ? 'reset-request' : 'reset-sent', { errors: answer.errors || {} });
    },
    async 'reset-new'() {
      const answer = await authService.resetPassword({ token: resetToken, password: values.password, repeat: values.repeat });
      values.password = ''; values.repeat = '';
      show(answer.errors ? 'reset-new' : 'reset-done', { errors: answer.errors || {} });
    },
  };

  function finish(result) {
    document.removeEventListener('keydown', onKey);
    studio?.cheer();
    setTimeout(() => onDone(result), 500);
  }

  function readFields() {
    for (const input of panel.querySelectorAll('input[name]')) {
      if (input.type === 'checkbox') values[input.name] = input.checked;
      else values[input.name] = input.type === 'password' ? input.value : input.value.trim();
    }
  }

  async function openView(nextView) {
    readFields();
    values.password = ''; values.repeat = '';
    if (nextView === 'reset-new') {
      const link = await authService.checkResetLink(resetToken);
      if (link.errors) return show('reset-new', { errors: link.errors });
      values.email = link.email;
    }
    show(nextView);
  }

  function onKey(event) {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (event.key === 'Escape' && view !== 'start') { event.preventDefault(); goBack(); }
  }
  document.addEventListener('keydown', onKey);

  panel.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return goBack();
    const link = event.target.closest('[data-go]');
    if (link) return openView(link.dataset.go);
    const demo = event.target.closest('[data-demo]');
    if (demo) {
      const { email, password } = DEMO_ACCOUNTS[+demo.dataset.demo];
      Object.assign(values, { email, password });
      show('login');
    }
  });
  panel.addEventListener('submit', (event) => {
    event.preventDefault();
    readFields();
    const button = panel.querySelector('button[type=submit]');
    button.disabled = true; button.textContent = button.dataset.wait;
    setTimeout(SUBMIT[view], WAITING_LABEL_MS);
  });
  if (resetToken) openView('reset-new');
  else draw('start');
}
