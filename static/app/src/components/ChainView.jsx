// Integrations: I3 (Forge Custom UI presentational component)

import React from 'react';

export function ChainView({ chains = [], loops = [] }) {
  return (
    <section className="card" aria-labelledby="chain-heading">
      <h2 id="chain-heading" className="card-title">Blocker Chain</h2>
      {chains.length === 0 ? (
        <p className="unstuck-subtitle">No active blocker links found yet.</p>
      ) : (
        <div className="stack">
          {chains.map((chain, chainIdx) => (
            <ol key={chainIdx} className="chain-list" aria-label={`Blocker chain ${chainIdx + 1}`}>
              {chain.map((step) => (
                <li key={step.key} className="chain-step">
                  <div>
                    <strong className="mono">{step.key}</strong> — {step.summary}
                  </div>
                  <div className="row">
                    <span className="badge">{step.status}</span>
                    <span className="unstuck-subtitle">{step.assignee || 'Unassigned'}</span>
                  </div>
                </li>
              ))}
            </ol>
          ))}
        </div>
      )}
      {loops.length > 0 && (
        <p className="unstuck-subtitle" style={{ marginTop: '8px' }}>
          Cycle detected: {loops.map((cycle) => cycle.join(' -> ')).join('; ')}
        </p>
      )}
    </section>
  );
}
