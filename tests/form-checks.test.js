import { describe, test, expect } from 'vitest';
import { emailProblem, passwordProblem, newPasswordProblems } from '../src/services/mock/validation.js';
import { pdfProblem, MAX_BYTES } from '../src/services/mock/pdf-check.js';

// The form checks the mock services make before they save anything: npm test

const pdfFile = (name, size, start = '%PDF-1.4') => {
  const body = new Uint8Array(size);
  body.set(new TextEncoder().encode(start).slice(0, size));
  return new File([body], name, { type: 'application/pdf' });
};

describe('email format', () => {
  test.each(['sam@uj.edu.sa', '  Sam@UJ.edu.sa  ', 'a.b@c.de'])('accepts %s', (email) => {
    expect(emailProblem(email)).toBe('');
  });

  test.each(['', 'sam', 'sam@', 'sam@uj', '@uj.edu.sa', 'sam @uj.edu.sa', undefined])('refuses %s', (email) => {
    expect(emailProblem(email)).toBe('Enter a valid email address, like name@uj.edu.sa.');
  });
});

describe('password rules', () => {
  test.each([8, 72])('accepts %i characters', (length) => {
    expect(passwordProblem('p'.repeat(length))).toBe('');
  });

  test('refuses 7 characters and an empty password', () => {
    expect(passwordProblem('p'.repeat(7))).toBe('Use at least 8 characters.');
    expect(passwordProblem('')).toBe('Use at least 8 characters.');
  });

  test('refuses 73 characters', () => {
    expect(passwordProblem('p'.repeat(73))).toBe('Use a shorter password (72 characters at most).');
  });
});

describe('matching passwords on reset', () => {
  test('two equal passwords have no problem', () => {
    expect(newPasswordProblems('crystal-key', 'crystal-key')).toEqual({ password: '', repeat: '' });
  });

  test('two different passwords are refused', () => {
    expect(newPasswordProblems('crystal-key', 'crystal-kez').repeat).toBe('The two passwords are not the same.');
  });

  test('the new password must still follow the rules', () => {
    expect(newPasswordProblems('short', 'short')).toEqual({ password: 'Use at least 8 characters.', repeat: '' });
  });
});

describe('PDF check before upload', () => {
  test('accepts a real PDF', async () => {
    expect(await pdfProblem(pdfFile('Lecture 3.pdf', 1024))).toBe('');
  });

  test('accepts a PDF of exactly 50 MB', async () => {
    expect(await pdfProblem(pdfFile('Big.PDF', MAX_BYTES))).toBe('');
  });

  test('refuses a PDF one byte over 50 MB', async () => {
    expect(await pdfProblem(pdfFile('Big.pdf', MAX_BYTES + 1))).toBe('This file is larger than 50 MB. Upload a smaller PDF.');
  });

  test('refuses a missing file', async () => {
    expect(await pdfProblem(null)).toBe('Choose a PDF file.');
  });

  test('refuses a file that is not named .pdf', async () => {
    expect(await pdfProblem(pdfFile('notes.docx', 1024))).toBe('This is not a PDF. Save the material as a PDF and upload it again.');
  });

  test('refuses an empty file', async () => {
    expect(await pdfProblem(pdfFile('empty.pdf', 0))).toBe('This file is empty, so it cannot be read.');
  });

  test('refuses a renamed text file', async () => {
    expect(await pdfProblem(pdfFile('fake.pdf', 64, 'just some text'))).toContain('cannot be read as a PDF');
  });
});
