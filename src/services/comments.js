// Integrations: I1 (Jira REST API via src/data/jira.js)

import { fetchIssueComments, normalizeIssueKey } from '../data/jira.js';

const DEFAULT_MAX_COMMENTS = 100;
const DEFAULT_PAGE_SIZE = 50;
const MAX_QUOTE_LENGTH = 280;
const BLOCKER_CUE_RE = /\b(blocked\s+by|waiting\s+(?:on|for)|depends\s+on|stuck\s+on|held\s+up\s+by|pending\s+(?:review|approval)|need(?:s)?\s+(?:review|approval)\s+from)\b/i;
const ISSUE_KEY_GLOBAL_RE = /\b([A-Z][A-Z0-9_]+-\d+)\b/g;

/**
 * Recursively convert Jira ADF (Atlassian Document Format) or string body into plain text.
 * Treats all text strictly as inert data.
 * @param {unknown} body
 * @returns {string}
 */
export function adfToPlainText(body) {
  if (typeof body === 'string') {
    return body.trim();
  }
  if (!body || typeof body !== 'object') {
    return '';
  }

  const parts = [];

  function walk(node) {
    if (!node || typeof node !== 'object') {
      return;
    }
    if (node.type === 'text' && typeof node.text === 'string') {
      parts.push(node.text);
      return;
    }
    if (node.type === 'mention' && node.attrs?.text) {
      parts.push(String(node.attrs.text));
      return;
    }
    if (node.type === 'inlineCard' && node.attrs?.url) {
      parts.push(String(node.attrs.url));
      return;
    }
    if (node.type === 'hardBreak') {
      parts.push('\n');
      return;
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child);
      }
      if (node.type === 'paragraph' || node.type === 'listItem' || node.type === 'codeBlock') {
        parts.push('\n');
      }
    }
  }

  walk(body);
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Scan normalized comments for unlinked blocker clues and return exact verbatim quotes.
 * @param {Array<{author: string, created: string, text: string}>} commentList
 * @param {string[]} [alreadyLinkedKeys=[]]
 * @returns {Array<{ author: string, created: string, quote: string, referencedKeys: string[], untrustedData: true }>}
 */
export function findUnlinkedBlockerCandidates(commentList = [], alreadyLinkedKeys = []) {
  const linkedSet = new Set(
    alreadyLinkedKeys.map((k) => normalizeIssueKey(k)).filter(Boolean)
  );
  const candidates = [];

  for (const item of Array.isArray(commentList) ? commentList : []) {
    const rawText = typeof item?.text === 'string' ? item.text.trim() : '';
    if (!rawText) {
      continue;
    }

    const keysFound = Array.from(
      new Set(
        Array.from(rawText.matchAll(ISSUE_KEY_GLOBAL_RE), (m) => m[1]).filter(
          (k) => !linkedSet.has(k)
        )
      )
    );
    const hasCue = BLOCKER_CUE_RE.test(rawText);

    if (!hasCue && keysFound.length === 0) {
      continue;
    }

    const quote = rawText.length > MAX_QUOTE_LENGTH
      ? `${rawText.slice(0, MAX_QUOTE_LENGTH - 3)}...`
      : rawText;

    candidates.push({
      author: item.author || 'Unknown author',
      created: item.created || '',
      quote,
      referencedKeys: keysFound,
      untrustedData: true,
    });
  }

  return candidates;
}

/**
 * Fetch paginated comments for a Jira issue and return items, unlinked blocker candidates, and truncation metadata.
 * @param {string} rawIssueKey
 * @param {object} [deps]
 * @returns {Promise<{ issueKey: string, comments: Array<{author: string, created: string, text: string}>, unlinkedBlockerCandidates: Array<object>, total: number, truncated: boolean }>}
 */
export async function commentsWithMeta(rawIssueKey, deps = {}) {
  const issueKey = normalizeIssueKey(rawIssueKey);
  if (!issueKey) {
    throw new Error('A valid Jira issue key (e.g. PROJ-123) is required.');
  }

  const commentReader = deps.fetchIssueComments || fetchIssueComments;
  const maxComments = Number.isFinite(deps.maxComments) && deps.maxComments >= 1
    ? deps.maxComments
    : DEFAULT_MAX_COMMENTS;
  const pageSize = Math.min(maxComments, Number.isFinite(deps.pageSize) && deps.pageSize >= 1 ? deps.pageSize : DEFAULT_PAGE_SIZE);

  const items = [];
  let startAt = 0;
  let total = 0;
  let truncated = false;

  while (items.length < maxComments) {
    const page = await commentReader(issueKey, startAt, pageSize);
    const pageComments = Array.isArray(page?.comments) ? page.comments : [];
    total = Number.isFinite(page?.total) ? page.total : items.length + pageComments.length;

    for (const c of pageComments) {
      if (items.length >= maxComments) {
        truncated = true;
        break;
      }
      items.push({
        author: c?.author?.displayName || 'Unknown author',
        created: c?.created || '',
        text: adfToPlainText(c?.body),
      });
    }

    startAt += pageComments.length;
    if (pageComments.length === 0 || startAt >= total) {
      break;
    }
    if (items.length >= maxComments && startAt < total) {
      truncated = true;
      break;
    }
  }

  const linkedKeys = Array.isArray(deps.linkedKeys) ? deps.linkedKeys : [issueKey];
  const unlinkedBlockerCandidates = findUnlinkedBlockerCandidates(items, linkedKeys);

  return {
    issueKey,
    comments: items,
    unlinkedBlockerCandidates,
    total,
    truncated,
  };
}

/**
 * Fetch normalized comments matching the Section 7 data contract.
 * @param {string} rawIssueKey
 * @param {object} [deps]
 * @returns {Promise<Array<{author: string, created: string, text: string}>>}
 */
export async function comments(rawIssueKey, deps = {}) {
  const result = await commentsWithMeta(rawIssueKey, deps);
  return result.comments;
}
