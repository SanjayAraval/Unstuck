// Integrations: I3 (Forge Custom UI presentational component)

import React from 'react';

export function CommentsPanel({ candidates = [], truncated = false }) {
  return (
    <section className="card" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="card-title">Unlinked Blocker Clues in Comments</h2>
      {candidates.length === 0 ? (
        <p className="unstuck-subtitle">No unlinked blocker clues detected in recent comments.</p>
      ) : (
        <div className="stack">
          {candidates.map((item, idx) => (
            <blockquote key={idx} className="chain-step" style={{ margin: 0 }}>
              <div className="stack">
                <span>“{item.quote}”</span>
                <span className="unstuck-subtitle">
                  Quoted from comment by {item.author}
                  {item.referencedKeys?.length > 0 ? ` · Mentions: ${item.referencedKeys.join(', ')}` : ''}
                </span>
              </div>
            </blockquote>
          ))}
        </div>
      )}
      {truncated && (
        <p className="unstuck-subtitle" style={{ marginTop: '8px' }}>
          Comment history was truncated at the safety limit.
        </p>
      )}
    </section>
  );
}
