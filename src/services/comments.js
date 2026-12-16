// Integrations: I1 (Jira REST API via src/data/jira.js)

import { fetchIssueComments, normalizeIssueKey } from '../data/jira.js';

/**
 * Fetch and normalize comments for a Jira issue as plain data.
 * Phase 1 skeleton enforces input validation and output contract; full ADF parsing lands in Phase 2/3.
 * @param {string} rawIssueKey
 * @param {object} [deps]
 * @returns {Promise<Array<{author: string, created: string, text: string}>>}
 */
export async function comments(rawIssueKey, deps = {}) {
  const issueKey = normalizeIssueKey(rawIssueKey);
  if (!issueKey) {
    throw new Error('A valid Jira issue key (e.g. PROJ-123) is required.');
  }

  const commentReader = deps.fetchIssueComments || fetchIssueComments;
  void commentReader;

  return [];
}
