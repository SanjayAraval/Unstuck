// Integrations: I3 (Forge Custom UI Integrations Tab)

import React from 'react';

const INTEGRATIONS = [
  { id: 'I1', name: 'Jira REST API', use: 'Issues, links, changelog, comments', scopes: 'read:jira-work, write:jira-work', status: 'Skeleton wired' },
  { id: 'I2', name: 'Rovo Agent', use: 'Chat, comment analysis, drafting', scopes: 'Inherits Jira scopes', status: 'Skeleton wired' },
  { id: 'I3', name: 'Forge Custom UI (React)', use: 'Issue panel and project page', scopes: 'Resolver bridge', status: 'Skeleton wired' },
  { id: 'I4', name: 'Forge Key-Value Store', use: 'Settings, history, snoozes', scopes: 'storage:app', status: 'Skeleton wired' },
  { id: 'I5', name: 'GitHub & GitHub Actions', use: 'CI checks and environment deploys', scopes: 'CI secrets', status: 'Active' },
  { id: 'I6', name: 'Forge Scheduled Trigger', use: 'Daily nudge list (Stretch)', scopes: 'Post-Phase 5', status: 'Planned (Stretch)' },
  { id: 'I7', name: 'Teamwork Graph', use: 'Related pull requests (Stretch)', scopes: 'Post-Phase 5', status: 'Planned (Stretch)' },
];

export function IntegrationsTab() {
  return (
    <section className="card" aria-labelledby="integrations-heading">
      <h2 id="integrations-heading" className="card-title">Forge & Platform Integrations</h2>
      <p className="unstuck-subtitle">
        Unstuck runs 100% on Atlassian Forge with zero external servers or external AI APIs.
      </p>
      <table className="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Integration</th>
            <th>Use</th>
            <th>Scopes</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {INTEGRATIONS.map((item) => (
            <tr key={item.id}>
              <td className="mono">{item.id}</td>
              <td>{item.name}</td>
              <td>{item.use}</td>
              <td className="mono">{item.scopes}</td>
              <td><span className="badge">{item.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
