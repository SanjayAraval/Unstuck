// Integrations: I1 (Jira REST API via @forge/api)

import api, { route } from '@forge/api';

const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9_]+-\d+$/;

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

/**
 * Fetch a Jira issue with the minimal fields needed for blocker tracing.
 * Uses api.asUser() so Jira enforces the active user's permissions.
 * @param {string} issueKey
 * @returns {Promise<object>}
 */
export async function fetchIssue(issueKey) {
  const key = normalizeIssueKey(issueKey);
  if (!key) {
    throw new Error('Invalid Jira issue key.');
  }
  const response = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/issue/${key}?fields=summary,status,assignee,issuelinks,created,updated&expand=changelog`,
      { headers: { Accept: 'application/json' } }
    );

  if (!response.ok) {
    const error = new Error(`Jira request failed with status ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/**
 * Fetch paginated comments for a Jira issue as the current user.
 * @param {string} issueKey
 * @param {number} [startAt=0]
 * @param {number} [maxResults=50]
 * @returns {Promise<object>}
 */
export async function fetchIssueComments(issueKey, startAt = 0, maxResults = 50) {
  const key = normalizeIssueKey(issueKey);
  if (!key) {
    throw new Error('Invalid Jira issue key.');
  }
  const safeStart = Math.max(0, Number(startAt) || 0);
  const safeMax = Math.min(100, Math.max(1, Number(maxResults) || 50));

  const response = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/issue/${key}/comment?startAt=${safeStart}&maxResults=${safeMax}&orderBy=-created`,
      { headers: { Accept: 'application/json' } }
    );

  if (!response.ok) {
    const error = new Error(`Jira comments request failed with status ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/**
 * Search issues in a project via Jira REST API v3 JQL search as the current user.
 * @param {string} jql
 * @param {string} [nextPageToken]
 * @param {number} [maxResults=50]
 * @returns {Promise<object>}
 */
export async function searchIssues(jql, nextPageToken = '', maxResults = 50) {
  const safeMax = Math.min(100, Math.max(1, Number(maxResults) || 50));
  const body = {
    jql,
    maxResults: safeMax,
    fields: ['summary', 'status', 'assignee', 'issuelinks', 'created', 'updated'],
  };
  if (nextPageToken) {
    body.nextPageToken = nextPageToken;
  }

  const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = new Error(`Jira search failed with status ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/**
 * Post an ADF text comment to a Jira issue as the current user.
 * @param {string} issueKey
 * @param {string} text
 * @returns {Promise<object>}
 */
export async function addIssueComment(issueKey, text) {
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

  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${key}/comment`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = new Error(`Jira comment post failed with status ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}
