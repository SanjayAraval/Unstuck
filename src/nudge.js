// Person B: Polite nudge formatting helpers and user-approved Jira comment posting.

/**
 * Placeholder helper to format a polite nudge draft from blocker context.
 * @param {object} context - Blocker summary details.
 * @returns {string} Draft nudge message.
 */
export function buildNudgeDraft(context = {}) {
  const target = context.issueKey || 'this ticket';
  const person = context.assigneeName || 'there';
  return `Hi ${person}, quick check-in on ${target} — could you share an update when you have a moment?`;
}

/**
 * Placeholder Forge action handler for posting a user-approved nudge comment to Jira.
 * @param {object} payload - Action input payload containing `issueKey` and `commentText`.
 * @returns {Promise<object>} Skeleton response until Jira comment creation is implemented.
 */
export async function postNudgeComment(payload) {
  const issueKey = typeof payload?.issueKey === 'string' ? payload.issueKey.trim().toUpperCase() : '';
  const commentText = typeof payload?.commentText === 'string' ? payload.commentText.trim() : '';

  if (!issueKey || !commentText) {
    return {
      status: 'invalid_input',
      message: 'Both issueKey and commentText are required.',
    };
  }

  // TODO (Person B): Use api.asUser().requestJira(...) to POST an ADF comment
  // to /rest/api/3/issue/{issueKey}/comment only after explicit user approval.
  return {
    status: 'placeholder',
    posted: false,
    issueKey,
    commentText,
    note: 'Placeholder postNudgeComment action; implementation pending in src/nudge.js.',
  };
}
