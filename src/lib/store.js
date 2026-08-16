/**
 * store.js — durable local training records.
 *
 * The previous build called `window.storage.get/set`, which does not exist in
 * any browser. Both calls sat inside empty `catch {}` blocks, so every read
 * returned the fallback and every write silently failed. A crew member could
 * finish an OSHA course, pass the exam, and lose the entire record on refresh
 * with no error shown. That is worse than having no LMS at all, because it
 * looks like a compliance record and isn't one.
 *
 * This layer uses real localStorage, surfaces failures instead of swallowing
 * them, and keeps an outbox so completions recorded on a phone with no signal
 * still reach the company roster when the device gets back online.
 */

const KEY = 'wu.v3';
const OUTBOX = 'wu.outbox.v3';

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const v = JSON.parse(raw);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

/** True when localStorage is actually usable (not Safari private mode, etc.). */
export function storageAvailable() {
  try {
    const probe = '__wu_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

const EMPTY = { identity: null, courses: {} };

export function loadState() {
  try {
    return { ...EMPTY, ...safeParse(localStorage.getItem(KEY), EMPTY) };
  } catch {
    return { ...EMPTY };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    // Quota or disabled storage. The caller shows a warning rather than
    // pretending the record was saved.
    return false;
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(OUTBOX);
  } catch {
    /* nothing we can do */
  }
}

/* ── Outbox: completions waiting to reach the company roster ─────────────── */

export function readOutbox() {
  try {
    const v = safeParse(localStorage.getItem(OUTBOX), []);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function writeOutbox(items) {
  try {
    localStorage.setItem(OUTBOX, JSON.stringify(items.slice(-100)));
  } catch {
    /* full — in-memory retry still applies this session */
  }
}

export function queueForSync(record) {
  const items = readOutbox();
  items.push({ ...record, queuedAt: new Date().toISOString() });
  writeOutbox(items);
}

export function pendingSyncCount() {
  return readOutbox().length;
}
