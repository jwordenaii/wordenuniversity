/**
 * api.js — talks to the JWordenAI backend for training records.
 *
 * Design rule: the exam answer key never ships to the browser. src/courses.json
 * carries questions and options only. Grading happens server-side at
 * POST /lms/exam. If a crew member is offline the app still lets them take the
 * exam, but the result is marked PROVISIONAL and queued — it only becomes a
 * real certificate once the server has graded it. A certificate a worker can
 * award themselves by opening devtools is not a compliance record, and on an
 * OSHA-relevant course that distinction matters.
 */

const BASE = (import.meta.env?.VITE_API_BASE || 'https://jworden-api.fly.dev').replace(/\/$/, '');
const TIMEOUT_MS = 12000;

async function req(path, { method = 'GET', body, token } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { detail: text }; }
    if (!res.ok) {
      const err = new Error(data?.detail || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/** Is the training backend reachable right now? */
export async function ping() {
  try {
    const r = await req('/health');
    return r?.status === 'ok';
  } catch {
    return false;
  }
}

/** Record that a crew member finished a module. Best-effort. */
export function recordProgress(payload) {
  return req('/lms/progress', { method: 'POST', body: payload });
}

/**
 * Submit exam answers for SERVER-SIDE grading.
 * @returns {Promise<{score:number,passed:boolean,results:boolean[],
 *                    correct:number[],certificate:object|null}>}
 */
export function submitExam(payload) {
  return req('/lms/exam', { method: 'POST', body: payload });
}

/** A single crew member's training record. */
export function getRecord(email) {
  return req(`/lms/record?email=${encodeURIComponent(email)}`);
}

/** Company-wide roster. Requires the admin key. */
export function getRoster(token) {
  return req('/lms/roster', { token });
}

/** Public certificate verification — no auth, for GCs and inspectors. */
export function verifyCertificate(number) {
  return req(`/lms/verify/${encodeURIComponent(number)}`);
}

export const API_BASE = BASE;
