/* The checks on account fields, for the mock services. The backend makes
   the same checks in backend/app/validation.py. */

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const cleanEmail = (email) => (email || '').trim().toLowerCase();

export const emailProblem = (email) => (EMAIL_SHAPE.test((email || '').trim()) ? '' : 'Enter a valid email address, like name@uj.edu.sa.');

export function passwordProblem(password) {
  if ((password || '').length < 8) return 'Use at least 8 characters.';
  // the backend hashes with bcrypt, which takes 72 bytes at most
  return new TextEncoder().encode(password).length > 72 ? 'Use a shorter password (72 characters at most).' : '';
}

/** A new password and its repeat. */
export const newPasswordProblems = (password, repeat) => ({
  password: passwordProblem(password),
  repeat: repeat === password ? '' : 'The two passwords are not the same.',
});

/** Keeps only the fields that have a problem: { name: '', email: 'Enter…' } becomes { email: 'Enter…' }. */
export const onlyProblems = (checks) => Object.fromEntries(Object.entries(checks).filter(([, problem]) => problem));

export const hasProblems = (errors) => Object.keys(errors).length > 0;
