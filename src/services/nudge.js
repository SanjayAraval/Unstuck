// Integrations: I1 (Jira REST API via src/data/jira.js), I4 (Forge Key-Value Store via src/data/store.js)

import { addIssueComment, normalizeIssueKey } from '../data/jira.js';
import { getStoreValue, setStoreValue } from '../data/store.js';
import { getSettings } from './settings.js';

const HISTORY_KEY_PREFIX = 'nudge-history:';
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_COMMENT_LENGTH = 2000;

/**
 * Draft a polite nudge message for a root blocker without calling Jira write APIs.
 * @param {string} rawIssueKey
 * @param {string} rawRootKey
 * @param {object} [options]
 * @returns {Promise<{issueKey: string, text: string}>}
 */
export async function draftNudge(rawIssueKey, rawRootKey, options = {}) {
  const issueKey = normalizeIssueKey(rawIssueKey);
  const rootKey = normalizeIssueKey(rawRootKey || rawIssueKey);
  if (!issueKey || !rootKey) {
    throw new Error('Valid issueKey and rootKey are required to draft a nudge.');
  }

  const projectKey = issueKey.split('-')[0];
  let tone = options.tone;
  if (!tone) {
    const settings = options.settings || (await getSettings(projectKey, options));
    tone = settings.tone || 'friendly';
  }

  const owner = typeof options.assigneeName === 'string' && options.assigneeName.trim()
    ? options.assigneeName.trim()
    : 'team';
  const daysPart = Number.isFinite(options.daysStuck) ? ` (stuck ~${options.daysStuck}d)` : '';
  const affectedPart = Number.isFinite(options.affectedCount) && options.affectedCount > 1
    ? ` — ${options.affectedCount} downstream tickets are waiting`
    : '';

  let text;
  if (tone === 'direct') {
    text = `Hi ${owner}, ${issueKey} is blocked by ${rootKey}${daysPart}${affectedPart}. Can you share an ETA or next step?`;
  } else if (tone === 'formal') {
    text = `Hello ${owner}, could you please provide a status update on ${rootKey}${daysPart}? It is currently blocking ${issueKey}${affectedPart}.`;
  } else {
    text = `Hi ${owner}, quick check-in on ${rootKey}${daysPart} — ${issueKey} is waiting on this${affectedPart}. Anything I can help unblock?`;
  }

  return {
    issueKey: rootKey,
    text,
  };
}

/**
 * Read saved nudge history for a project.
 * @param {string} [projectKey='global']
 * @param {object} [deps]
 * @returns {Promise<Array<{issueKey: string, rootKey: string, actorAccountId: string, createdAt: string}>>}
 */
export async function getNudgeHistory(projectKey = 'global', deps = {}) {
  const readStore = deps.getStoreValue || getStoreValue;
  const key = `${HISTORY_KEY_PREFIX}${String(projectKey || 'global').trim() || 'global'}`;
  const stored = await readStore(key, []);
  return Array.isArray(stored) ? stored : [];
}

/**
 * Check whether the same root ticket was already nudged within the last 24 hours (F10).
 * @param {string} rawRootKey
 * @param {string} [projectKey='global']
 * @param {object} [deps]
 * @returns {Promise<{ recent: boolean, lastNudgedAt: string|null, hoursAgo: number|null }>}
 */
export async function checkRecentNudge(rawRootKey, projectKey = 'global', deps = {}) {
  const rootKey = normalizeIssueKey(rawRootKey);
  if (!rootKey) {
    return { recent: false, lastNudgedAt: null, hoursAgo: null };
  }

  const nowMs = Number.isFinite(deps.now) ? deps.now : Date.now();
  const history = await getNudgeHistory(projectKey, deps);
  const match = history.find((item) => item?.rootKey === rootKey || item?.issueKey === rootKey);
  if (!match?.createdAt) {
    return { recent: false, lastNudgedAt: null, hoursAgo: null };
  }

  const createdMs = Date.parse(match.createdAt);
  if (!Number.isFinite(createdMs)) {
    return { recent: false, lastNudgedAt: null, hoursAgo: null };
  }

  const diffMs = nowMs - createdMs;
  if (diffMs >= 0 && diffMs < DAY_MS) {
    return {
      recent: true,
      lastNudgedAt: match.createdAt,
      hoursAgo: Math.max(0, Math.round(diffMs / (60 * 60 * 1000))),
    };
  }

  return { recent: false, lastNudgedAt: match.createdAt, hoursAgo: null };
}

/**
 * Post a nudge comment to Jira ONLY when approved === true.
 * @param {string} rawIssueKey
 * @param {string} text
 * @param {boolean} approved
 * @param {object} [deps]
 * @returns {Promise<object>}
 */
export async function postNudge(rawIssueKey, text, approved, deps = {}) {
  if (approved !== true) {
    throw new Error('Refusing to post nudge: explicit user approval (approved === true) is required.');
  }

  const issueKey = normalizeIssueKey(rawIssueKey);
  if (!issueKey) {
    throw new Error('A valid Jira issue key is required.');
  }

  const cleanText = typeof text === 'string' ? text.trim() : '';
  if (!cleanText) {
    throw new Error('Comment text cannot be empty.');
  }
  if (cleanText.length > MAX_COMMENT_LENGTH) {
    throw new Error(`Comment text exceeds maximum length (${MAX_COMMENT_LENGTH} characters).`);
  }

  const postComment = deps.addIssueComment || addIssueComment;
  const readStore = deps.getStoreValue || getStoreValue;
  const writeStore = deps.setStoreValue || setStoreValue;
  const nowIso = Number.isFinite(deps.now) ? new Date(deps.now).toISOString() : new Date().toISOString();

  const rootKey = normalizeIssueKey(deps.rootKey || issueKey) || issueKey;
  const projectKey = deps.projectKey || issueKey.split('-')[0] || 'global';
  const recentNudge = await checkRecentNudge(rootKey, projectKey, { getStoreValue: readStore, now: deps.now });

  const created = await postComment(issueKey, cleanText);
  const entry = {
    issueKey,
    rootKey,
    actorAccountId: deps.actorAccountId || 'unknown',
    createdAt: nowIso,
  };

  const historyKey = `${HISTORY_KEY_PREFIX}${projectKey}`;
  const existing = await readStore(historyKey, []);
  const updated = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, 100);
  await writeStore(historyKey, updated);

  return {
    posted: true,
    issueKey,
    commentId: created?.id || null,
    historyEntry: entry,
    repeatNudgeWarning: recentNudge.recent
      ? `Heads up: ${rootKey} was already nudged ${recentNudge.hoursAgo}h ago.`
      : null,
  };
}
