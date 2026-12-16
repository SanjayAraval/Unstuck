// Integrations: I1 (Jira REST API via @forge/api)

import api, { route } from '@forge/api';

const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9_]+-\d+$/;
const MAX_RATE_LIMIT_RETRIES = 2;

/**
 * Validate and normalize a Jira issue key.
 * @param {unknown} rawKey
 * @returns {string}
 */
export function normalizeIssueKey(rawKey) {
  if (typeof rawKey !== 'string') {
    return '';
  }
  const key = rawKey.trim().toUpperCase();
  return ISSUE_KEY_PATTERN.test(key) ? key : '';
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute a Jira request with bounded 429 rate-limit retries.
 * @param {() => Promise<Response>} requestFn
 * @param {object} [options]
 * @returns {Promise<Response>}
 */
export async function requestWithRetry(requestFn, options = {}) {
  const maxRetries = options.maxRetries ?? MAX_RATE_LIMIT_RETRIES;
  const sleep = options.sleep || defaultSleep;

  let attempt = 0;
  while (true) {
    const response = await requestFn();
    if (response.status !== 429 || attempt >= maxRetries) {
      return response;
    }

    const retryHeader = response.headers?.get?.('retry-after');
    const parsedSeconds = Number(retryHeader);
    const delayMs = Number.isFinite(parsedSeconds) && parsedSeconds > 0
      ? Math.min(5000, parsedSeconds * 1000)
      : Math.min(2000, 300 * (attempt + 1));

    attempt += 1;
    await sleep(delayMs);
  }
}

function buildHttpError(prefix, status) {
  const error = new Error(`${prefix} (HTTP ${status})`);
  error.status = status;
  return error;
}

/**
 * Fetch a Jira issue with the minimal fields needed for blocker tracing.
 * Uses api.asUser() so Jira enforces the active user's permissions.
 * @param {string} issueKey
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function fetchIssue(issueKey, options = {}) {
  const key = normalizeIssueKey(issueKey);
  if (!key) {
    throw new Error('Invalid Jira issue key.');
  }

  const requester = options.requestJira || ((url, init) => api.asUser().requestJira(url, init));
  const response = await requestWithRetry(
    () =>
      requester(
        route`/rest/api/3/issue/${key}?fields=summary,status,assignee,issuelinks,created,updated&expand=changelog`,
        { headers: { Accept: 'application/json' } }
      ),
    options
  );

  if (!response.ok) {
    throw buildHttpError(`Jira issue lookup failed for ${key}`, response.status);
  }
  return response.json();
}

/**
 * Fetch a page of comments for a Jira issue as the current user.
 * @param {string} issueKey
 * @param {number} [startAt=0]
 * @param {number} [maxResults=50]
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function fetchIssueComments(issueKey, startAt = 0, maxResults = 50, options = {}) {
  const key = normalizeIssueKey(issueKey);
  if (!key) {
    throw new Error('Invalid Jira issue key.');
  }
  const safeStart = Math.max(0, Number(startAt) || 0);
  const safeMax = Math.min(100, Math.max(1, Number(maxResults) || 50));

  const requester = options.requestJira || ((url, init) => api.asUser().requestJira(url, init));
  const response = await requestWithRetry(
    () =>
      requester(
        route`/rest/api/3/issue/${key}/comment?startAt=${safeStart}&maxResults=${safeMax}&orderBy=-created`,
        { headers: { Accept: 'application/json' } }
      ),
    options
  );

  if (!response.ok) {
    throw buildHttpError(`Jira comments lookup failed for ${key}`, response.status);
  }
  return response.json();
}

/**
 * Search issues in Jira via POST /rest/api/3/search/jql as the current user.
 * @param {string} jql
 * @param {string} [nextPageToken='']
 * @param {number} [maxResults=50]
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function searchIssues(jql, nextPageToken = '', maxResults = 50, options = {}) {
  const safeMax = Math.min(100, Math.max(1, Number(maxResults) || 50));
  const body = {
    jql,
    maxResults: safeMax,
    fields: ['summary', 'status', 'assignee', 'issuelinks', 'created', 'updated'],
  };
  if (nextPageToken) {
    body.nextPageToken = nextPageToken;
  }

  const requester = options.requestJira || ((url, init) => api.asUser().requestJira(url, init));
  const response = await requestWithRetry(
    () =>
      requester(route`/rest/api/3/search/jql`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }),
    options
  );

  if (!response.ok) {
    throw buildHttpError('Jira issue search failed', response.status);
  }
  return response.json();
}

/**
 * Post an ADF text comment to a Jira issue as the current user.
 * @param {string} issueKey
 * @param {string} text
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function addIssueComment(issueKey, text, options = {}) {
  const key = normalizeIssueKey(issueKey);
  if (!key) {
    throw new Error('Invalid Jira issue key.');
  }
  const cleanText = typeof text === 'string' ? text.trim() : '';
  if (!cleanText) {
    throw new Error('Comment text cannot be empty.');
  }

  const body = {
    body: {
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: cleanText }],
        },
      ],
    },
  };

  const requester = options.requestJira || ((url, init) => api.asUser().requestJira(url, init));
  const response = await requestWithRetry(
    () =>
      requester(route`/rest/api/3/issue/${key}/comment`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }),
    options
  );

  if (!response.ok) {
    throw buildHttpError(`Jira comment post failed for ${key}`, response.status);
  }
  return response.json();
}
