// Person B: Comment inspection for unlinked blockers and verbatim quote extraction.

/**
 * Placeholder Forge action handler for reading Jira issue comments to find unlinked blockers.
 * @param {object} payload - Action input payload containing `issueKey`.
 * @returns {Promise<object>} Skeleton response until Jira comment reading is implemented.
 */
export async function readBlockerComments(payload) {
  const issueKey = typeof payload?.issueKey === 'string' ? payload.issueKey.trim().toUpperCase() : '';

  if (!issueKey) {
    return {
      status: 'invalid_input',
      message: 'A valid Jira issueKey is required.',
    };
  }

  // TODO (Person B): Use api.asUser().requestJira(...) to fetch issue comments,
  // convert ADF bodies to plain text safely, and return verbatim quotes marked as untrusted data.
  return {
    status: 'placeholder',
    issueKey,
    quotedComments: [],
    note: 'Placeholder readBlockerComments action; implementation pending in src/comments.js.',
  };
}
