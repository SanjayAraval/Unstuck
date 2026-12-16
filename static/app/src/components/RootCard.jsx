// Integrations: I3 (Forge Custom UI presentational component)

import React from 'react';

export function RootCard({ roots = [], affectedCount = 0 }) {
  return (
    <section className="card" aria-labelledby="root-heading">
      <h2 id="root-heading" className="card-title">Who to Nudge</h2>
      {roots.length === 0 ? (
        <p className="unstuck-subtitle">No active root blocker identified.</p>
      ) : (
        <div className="stack">
          {roots.map((root) => (
            <div key={root.key} className="chain-step">
              <div>
                <strong className="mono">{root.key}</strong> · Owner:{' '}
                <strong>{root.assignee || 'Unassigned'}</strong>
              </div>
              <div className="unstuck-subtitle">
                {root.daysStuck !== null && root.daysStuck !== undefined
                  ? `~${root.daysStuck}d stuck (${root.method || 'calculated'})`
                  : 'Days stuck unknown'}
              </div>
            </div>
          ))}
          <p className="unstuck-subtitle">Downstream tickets held up: {affectedCount}</p>
        </div>
      )}
    </section>
  );
}
