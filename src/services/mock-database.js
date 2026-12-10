import { seedTables } from './mock-seed.js';

/* The pretend database behind the services. It is kept in the browser's
   localStorage, so it survives a reload. Only the files in src/services/ use
   it. When the backend arrives, the services call the API instead, and this
   file and the two seed files are deleted. */

const STORAGE_KEY = 'crystal-realms-database';
const VERSION = 1;

let tables = loadTables();

function loadTables() {
  // the save format used before the services existed
  localStorage.removeItem('crystal-realms-v1');
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.version === VERSION) return saved;
  } catch {
    // a broken save starts again from the sample data
  }
  return { version: VERSION, ...seedTables() };
}

/** One table: a list of rows, or one object for single values such as the session. */
export const table = (name) => tables[name];

export function saveTables() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tables));
  } catch {
    // storage is full or blocked: the game keeps going with the data in memory
  }
}

/** Back to the sample data (the ?reset address flag). */
export function resetDatabase() {
  tables = { version: VERSION, ...seedTables() };
  saveTables();
}

/** Services hand out copies, like data from a server, so a screen cannot change a stored row by accident. */
export const copyOf = (value) => structuredClone(value);

export const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
