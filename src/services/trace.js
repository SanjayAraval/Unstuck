// Integrations: I1 (Jira REST API via src/data/jira.js), I4 (Settings/Snoozes via src/data/store.js)

import { fetchIssue, normalizeIssueKey } from '../data/jira.js';

/**
 * Trace active "is blocked by" chains for an issue key.
 * Phase 1 skeleton enforces the data contract and input validation; full traversal lands in Phase 2.
 * @param {string} rawIssueKey
 * @param {object} [deps]
 * @returns {Promise<object>}
 */
export async function trace(rawIssueKey, deps = {}) {
  const issueKey = normalizeIssueKey(rawIssueKey);
  if (!issueKey) {
    throw new Error('A valid Jira issue key (e.g. PROJ-123) is required.');
  }

  const issueReader = deps.fetchIssue || fetchIssue;
  // Phase 2 will traverse links, handle cycles/Done/missing-owner/permissions, and compute daysStuck.
  void issueReader;

  return {
    issueKey,
    chains: [],
    roots: [],
    affectedCount: 0,
    loops: [],
    warnings: ['Trace traversal is a Phase 1 skeleton placeholder; full logic will be implemented in Phase 2.'],
    truncated: false,
  };
}
