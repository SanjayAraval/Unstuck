// Person A: Blocker chain traversal ("is blocked by" links, cycles, days stuck, held-up count).

/**
 * Placeholder Forge action handler for tracing Jira "is blocked by" links.
 * @param {object} payload - Action input payload containing `issueKey`.
 * @returns {Promise<object>} Skeleton response until Jira REST traversal is implemented.
 */
export async function traceBlockers(payload) {
  const issueKey = typeof payload?.issueKey === 'string' ? payload.issueKey.trim().toUpperCase() : '';

  if (!issueKey) {
    return {
      status: 'invalid_input',
      message: 'A valid Jira issueKey is required.',
    };
  }

  // TODO (Person A): Use api.asUser().requestJira(...) to traverse "is blocked by" links,
  // ignore Done/completed blockers, guard against cycles, handle multiple branches and
  // unassigned issues, compute approximate days stuck, and count downstream held-up tickets.
  return {
    status: 'placeholder',
    issueKey,
    chain: [],
    rootBlockers: [],
    daysStuck: null,
    calculationMethod: null,
    heldUpCount: 0,
    note: 'Placeholder traceBlockers action; implementation pending in src/trace.js.',
  };
}
