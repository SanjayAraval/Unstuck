// Integrations: I3 (Forge Custom UI Issue Panel), I2 (Rovo Agent launcher via api.js)

import React, { useEffect, useState } from 'react';
import { draftNudge, openRovoAgent, postNudge, traceIssue } from '../api.js';
import { ChainView } from '../components/ChainView.jsx';
import { RootCard } from '../components/RootCard.jsx';
import { NudgeDraft } from '../components/NudgeDraft.jsx';
import { StateBanner } from '../components/StateBanner.jsx';

export function IssuePanelPage({ issueKey }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [traceResult, setTraceResult] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [approved, setApproved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const primaryRoot = traceResult?.roots?.[0]?.key || issueKey;

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await traceIssue(issueKey);
        if (!active) return;
        setTraceResult(result);
        const rootKey = result?.roots?.[0]?.key || issueKey;
        const draft = await draftNudge(issueKey, rootKey, {
          assigneeName: result?.roots?.[0]?.assignee,
          daysStuck: result?.roots?.[0]?.daysStuck,
        });
        if (!active) return;
        setDraftText(draft?.text || '');
      } catch (err) {
        if (active) setError(err?.message || 'Failed to load blocker details.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [issueKey]);

  async function handlePost() {
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const res = await postNudge({
        issueKey: primaryRoot,
        rootKey: primaryRoot,
        text: draftText,
        approved,
      });
      if (res?.posted) {
        setNotice(`Posted nudge comment to ${primaryRoot}.`);
        setApproved(false);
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
      {!loading && traceResult?.warnings?.length > 0 && (
        <StateBanner tone="warn">{traceResult.warnings.join(' ')}</StateBanner>
      )}

      {!loading && traceResult && (
        <>
          <ChainView chains={traceResult.chains} loops={traceResult.loops} />
          <RootCard roots={traceResult.roots} affectedCount={traceResult.affectedCount} />
          <NudgeDraft
            targetIssueKey={primaryRoot}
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
