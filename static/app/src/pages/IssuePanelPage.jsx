// Integrations: I3 (Forge Custom UI Issue Panel), I2 (Rovo Agent launcher via api.js)

import React, { useEffect, useState } from 'react';
import { draftNudge, getComments, openRovoAgent, postNudge, traceIssue } from '../api.js';
import { ChainView } from '../components/ChainView.jsx';
import { CommentsPanel } from '../components/CommentsPanel.jsx';
import { RootCard } from '../components/RootCard.jsx';
import { NudgeDraft } from '../components/NudgeDraft.jsx';
import { StateBanner } from '../components/StateBanner.jsx';

export function IssuePanelPage({ issueKey }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [repeatWarning, setRepeatWarning] = useState('');
  const [traceResult, setTraceResult] = useState(null);
  const [commentMeta, setCommentMeta] = useState({ unlinkedBlockerCandidates: [], truncated: false });
  const [selectedRootKey, setSelectedRootKey] = useState('');
  const [draftText, setDraftText] = useState('');
  const [approved, setApproved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const roots = traceResult?.roots || [];
  const activeRoot = roots.find((r) => r.key === selectedRootKey) || roots[0] || null;
  const targetIssueKey = activeRoot?.key || issueKey;

  useEffect(() => {
    let active = true;
    async function load() {
      if (!issueKey) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const result = await traceIssue(issueKey);
        if (!active) return;
        setTraceResult(result);

        const linkedKeys = Array.from(
          new Set((result?.chains || []).flat().map((step) => step.key))
        );
        const commentsResult = await getComments(issueKey, linkedKeys);
        if (!active) return;
        setCommentMeta(commentsResult || { unlinkedBlockerCandidates: [], truncated: false });

        const firstRoot = result?.roots?.[0] || null;
        const rootKey = firstRoot?.key || issueKey;
        setSelectedRootKey(rootKey);

        const draft = await draftNudge(issueKey, rootKey, {
          assigneeName: firstRoot?.assignee,
          daysStuck: firstRoot?.daysStuck,
          affectedCount: result?.affectedCount,
        });
        if (!active) return;
        setDraftText(draft?.text || '');
        setRepeatWarning(
          draft?.recentNudge?.recent
            ? `Heads up: ${rootKey} was already nudged ${draft.recentNudge.hoursAgo}h ago.`
            : ''
        );
      } catch (err) {
        if (active) setError(err?.message || 'Failed to load blocker details.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [issueKey]);

  async function handleSelectRoot(nextRootKey) {
    setSelectedRootKey(nextRootKey);
    setApproved(false);
    const rootObj = roots.find((r) => r.key === nextRootKey);
    const draft = await draftNudge(issueKey, nextRootKey, {
      assigneeName: rootObj?.assignee,
      daysStuck: rootObj?.daysStuck,
      affectedCount: traceResult?.affectedCount,
    });
    setDraftText(draft?.text || '');
    setRepeatWarning(
      draft?.recentNudge?.recent
        ? `Heads up: ${nextRootKey} was already nudged ${draft.recentNudge.hoursAgo}h ago.`
        : ''
    );
  }

  async function handlePost() {
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const res = await postNudge({
        issueKey: targetIssueKey,
        rootKey: targetIssueKey,
        text: draftText,
        approved,
      });
      if (res?.posted) {
        setNotice(`Posted nudge comment to ${targetIssueKey}.`);
        setApproved(false);
        if (res.repeatNudgeWarning) {
          setRepeatWarning(res.repeatNudgeWarning);
        }
      }
    } catch (err) {
      setError(err?.message || 'Failed to post nudge comment.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAskRovo() {
    const res = await openRovoAgent(issueKey);
    if (res?.openedMock) {
      setNotice(`Mock mode: would open Rovo agent "Unstuck" for ${issueKey}.`);
    }
  }

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: '12px' }}>
        <span className="unstuck-subtitle">
          Issue: <strong className="mono">{issueKey || 'Unknown'}</strong>
        </span>
        <button type="button" className="btn" onClick={handleAskRovo}>
          Ask Unstuck
        </button>
      </div>

      {loading && <StateBanner tone="info">Tracing blockers for {issueKey}...</StateBanner>}
      {error && <StateBanner tone="error">{error}</StateBanner>}
      {notice && <StateBanner tone="success">{notice}</StateBanner>}
      {repeatWarning && <StateBanner tone="warn">{repeatWarning}</StateBanner>}
      {!loading && traceResult?.warnings?.length > 0 && (
        <StateBanner tone="warn">{traceResult.warnings.join(' ')}</StateBanner>
      )}

      {!loading && traceResult && (
        <>
          <ChainView chains={traceResult.chains} loops={traceResult.loops} />
          <RootCard roots={traceResult.roots} affectedCount={traceResult.affectedCount} />
          <CommentsPanel
            candidates={commentMeta.unlinkedBlockerCandidates}
            truncated={commentMeta.truncated}
          />
          {roots.length > 1 && (
            <div className="card">
              <label htmlFor="root-select" className="unstuck-subtitle">
                Choose root blocker to nudge:
              </label>
              <select
                id="root-select"
                className="select"
                value={targetIssueKey}
                onChange={(e) => handleSelectRoot(e.target.value)}
              >
                {roots.map((root) => (
                  <option key={root.key} value={root.key}>
                    {root.key} ({root.assignee || 'Unassigned'})
                  </option>
                ))}
              </select>
            </div>
          )}
          <NudgeDraft
            targetIssueKey={targetIssueKey}
            draftText={draftText}
            onChangeText={setDraftText}
            approved={approved}
            onToggleApprove={setApproved}
            onSubmit={handlePost}
            submitting={submitting}
          />
        </>
      )}
    </div>
  );
}
