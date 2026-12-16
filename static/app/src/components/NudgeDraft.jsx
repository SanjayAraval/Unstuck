// Integrations: I3 (Forge Custom UI presentational component)

import React from 'react';

export function NudgeDraft({
  targetIssueKey,
  draftText,
  onChangeText,
  approved,
  onToggleApprove,
  onSubmit,
  submitting,
}) {
  return (
    <section className="card" aria-labelledby="nudge-heading">
      <h2 id="nudge-heading" className="card-title">
        Nudge Draft {targetIssueKey ? `(${targetIssueKey})` : ''}
      </h2>
      <div className="stack">
        <label htmlFor="nudge-textarea" className="unstuck-subtitle">
          Edit the polite nudge before posting:
        </label>
        <textarea
          id="nudge-textarea"
          className="textarea"
          value={draftText}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder="Draft a polite nudge message..."
        />
        <label className="row">
          <input
            type="checkbox"
            checked={approved}
            onChange={(e) => onToggleApprove(e.target.checked)}
          />
          <span>I approve posting this comment to {targetIssueKey || 'the target issue'}.</span>
        </label>
        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!approved || !draftText.trim() || !targetIssueKey || submitting}
            onClick={onSubmit}
          >
            {submitting ? 'Posting...' : 'Approve and post'}
          </button>
        </div>
      </div>
    </section>
  );
}
