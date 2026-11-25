import { normalizeSnapshot } from '../viewSnapshot.js';

/**
 * Saved filter views and the "last used" view, kept in this browser per user.
 *
 * Browser storage on purpose: it needs no server change and a view is a convenience, not data. The cost is that views do not
 * follow the user to another browser; a shared link (the URL carries the filters) covers sharing. Storage can be missing or full
 * (private windows), so every call here swallows the failure and behaves as "nothing saved".
 */
const MAX_VIEWS = 20;
const keyFor = (userId, what) => `spurly.leads.${what}.${userId || 'anon'}`;

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** The audience is left out of what is remembered between visits: the list may be gone by next time and would show an empty table. */
const forRemembering = (snapshot) => ({ ...normalizeSnapshot(snapshot), searchId: null });

export function listSavedViews(userId) {
  const views = read(keyFor(userId, 'views'), []);
  return Array.isArray(views) ? views.filter((v) => v && v.id && v.name).map((v) => ({ ...v, snapshot: normalizeSnapshot(v.snapshot) })) : [];
}

export function saveView(userId, name, snapshot) {
  const trimmed = String(name || '').trim().slice(0, 60);
  if (!trimmed) return { ok: false, views: listSavedViews(userId) };
  const existing = listSavedViews(userId);
  // The same name replaces that view, so "Warm founders" saved twice is one entry.
  const rest = existing.filter((v) => v.name.toLowerCase() !== trimmed.toLowerCase());
  const view = { id: `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: trimmed, snapshot: forRemembering(snapshot) };
  const views = [view, ...rest].slice(0, MAX_VIEWS);
  return { ok: write(keyFor(userId, 'views'), views), views };
}

export function deleteView(userId, id) {
  const views = listSavedViews(userId).filter((v) => v.id !== id);
  write(keyFor(userId, 'views'), views);
  return views;
}

/** The filters the user last had on, restored when they open Leads with none in the URL. null when none. */
export function loadLastUsed(userId) {
  const raw = read(keyFor(userId, 'last'), null);
  return raw ? normalizeSnapshot(raw) : null;
}

export function rememberLastUsed(userId, snapshot) {
  write(keyFor(userId, 'last'), forRemembering(snapshot));
}
