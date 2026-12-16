// Integrations: I4 (Forge Key-Value Store via src/data/store.js)

import { getStoreValue, setStoreValue } from '../data/store.js';

export const DEFAULT_SETTINGS = Object.freeze({
  linkTypes: ['Blocks'],
  stuckDays: 3,
  tone: 'friendly',
});

const ALLOWED_TONES = new Set(['friendly', 'direct', 'formal']);

function settingsKey(projectKey = 'global') {
  return `settings:${String(projectKey || 'global').trim() || 'global'}`;
}

/**
 * Load Unstuck settings for a project (or global fallback).
 * @param {string} [projectKey='global']
 * @param {object} [deps]
 * @returns {Promise<{linkTypes: string[], stuckDays: number, tone: string}>}
 */
export async function getSettings(projectKey = 'global', deps = {}) {
  const readStore = deps.getStoreValue || getStoreValue;
  const saved = await readStore(settingsKey(projectKey), null);
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_SETTINGS, linkTypes: [...DEFAULT_SETTINGS.linkTypes] };
  }

  return {
    linkTypes: Array.isArray(saved.linkTypes) && saved.linkTypes.length > 0
      ? saved.linkTypes.map((v) => String(v).trim()).filter(Boolean)
      : [...DEFAULT_SETTINGS.linkTypes],
    stuckDays: Number.isFinite(Number(saved.stuckDays)) && Number(saved.stuckDays) >= 1
      ? Math.floor(Number(saved.stuckDays))
      : DEFAULT_SETTINGS.stuckDays,
    tone: ALLOWED_TONES.has(saved.tone) ? saved.tone : DEFAULT_SETTINGS.tone,
  };
}

/**
 * Validate and persist Unstuck settings for a project.
 * @param {string} projectKey
 * @param {object} input
 * @param {object} [deps]
 * @returns {Promise<{linkTypes: string[], stuckDays: number, tone: string}>}
 */
export async function saveSettings(projectKey, input, deps = {}) {
  const writeStore = deps.setStoreValue || setStoreValue;
  const next = {
    linkTypes: Array.isArray(input?.linkTypes) && input.linkTypes.length > 0
      ? input.linkTypes.map((v) => String(v).trim()).filter(Boolean)
      : [...DEFAULT_SETTINGS.linkTypes],
    stuckDays: Number.isFinite(Number(input?.stuckDays)) && Number(input.stuckDays) >= 1
      ? Math.floor(Number(input.stuckDays))
      : DEFAULT_SETTINGS.stuckDays,
    tone: ALLOWED_TONES.has(input?.tone) ? input.tone : DEFAULT_SETTINGS.tone,
  };
  await writeStore(settingsKey(projectKey), next);
  return next;
}
