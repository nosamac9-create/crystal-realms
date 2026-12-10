/* The checks the server makes on account fields. Each message is shown
   under its field. Later the backend makes the same checks. */

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const cleanEmail = (email) => (email || '').trim().toLowerCase();

export const emailProblem = (email) => (EMAIL_SHAPE.test((email || '').trim()) ? '' : 'Enter a valid email address, like name@uj.edu.sa.');

export const passwordProblem = (password) => ((password || '').length < 8 ? 'Use at least 8 characters.' : '');

/** A new password and its repeat. */
export const newPasswordProblems = (password, repeat) => ({
  password: passwordProblem(password),
  repeat: repeat === password ? '' : 'The two passwords are not the same.',
});

/** Keeps only the fields that have a problem: { name: '', email: 'Enter…' } becomes { email: 'Enter…' }. */
export const onlyProblems = (checks) => Object.fromEntries(Object.entries(checks).filter(([, problem]) => problem));

export const hasProblems = (errors) => Object.keys(errors).length > 0;
