// Integrations: I1 (Jira REST API via src/data/jira.js), I4 (Forge Key-Value Store via src/data/store.js)

import { addIssueComment, normalizeIssueKey } from '../data/jira.js';
import { getStoreValue, setStoreValue } from '../data/store.js';

const HISTORY_KEY_PREFIX = 'nudge-history:';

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

  const owner = typeof options.assigneeName === 'string' && options.assigneeName.trim()
    ? options.assigneeName.trim()
    : 'team';
  const days = Number.isFinite(options.daysStuck) ? ` (waiting ~${options.daysStuck}d)` : '';

  return {
    issueKey: rootKey,
    text: `Hi ${owner}, quick check-in on ${rootKey}${days} — ${issueKey} is waiting on this. Any update or anything I can help unblock?`,
  };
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

  const postComment = deps.addIssueComment || addIssueComment;
  const readStore = deps.getStoreValue || getStoreValue;
  const writeStore = deps.setStoreValue || setStoreValue;

  const created = await postComment(issueKey, cleanText);
  const entry = {
    issueKey,
    rootKey: normalizeIssueKey(deps.rootKey || issueKey) || issueKey,
    actorAccountId: deps.actorAccountId || 'unknown',
    createdAt: new Date().toISOString(),
  };

  const historyKey = `${HISTORY_KEY_PREFIX}${deps.projectKey || 'global'}`;
  const existing = await readStore(historyKey, []);
  const updated = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, 100);
  await writeStore(historyKey, updated);

  return {
    posted: true,
    issueKey,
    commentId: created?.id || null,
    historyEntry: entry,
  };
}
