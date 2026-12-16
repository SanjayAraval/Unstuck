// Integrations: I3 (Forge Custom UI root shell)

import React, { useEffect, useState } from 'react';
import { getAppContext } from './api.js';
import { StateBanner } from './components/StateBanner.jsx';
import { IssuePanelPage } from './pages/IssuePanelPage.jsx';
import { ProjectPage } from './pages/ProjectPage.jsx';

export function App() {
  const [context, setContext] = useState(null);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'auto';
    return new URLSearchParams(window.location.search).get('theme') || 'auto';
  });

  useEffect(() => {
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.setAttribute('data-theme', theme);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [theme]);

  useEffect(() => {
    getAppContext()
      .then(setContext)
      .catch((err) => setError(err?.message || 'Unable to load Forge context.'));
  }, []);

  if (error) {
    return (
      <main className="unstuck-shell">
        <StateBanner tone="error">{error}</StateBanner>
      </main>
    );
  }

  if (!context) {
    return (
      <main className="unstuck-shell">
        <StateBanner tone="info">Loading Unstuck...</StateBanner>
      </main>
    );
  }

  const isProjectPage = context.moduleKey === 'unstuck-project-page';
  const issueKey = context.extension?.issue?.key || '';
  const projectKey = context.extension?.project?.key || 'global';

  return (
    <main className="unstuck-shell">
      <header className="unstuck-header">
        <div>
          <h1 className="unstuck-title">Unstuck</h1>
          <p className="unstuck-subtitle">Find the root blocker and who to nudge</p>
        </div>
        {context.mock && (
          <div className="row">
            <span className="badge badge-warn">Mock Mode</span>
            <button
              type="button"
              className="btn"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            >
              Theme: {theme}
            </button>
          </div>
        )}
      </header>

      {isProjectPage ? (
        <ProjectPage projectKey={projectKey} />
      ) : (
        <IssuePanelPage issueKey={issueKey} />
      )}
    </main>
  );
}
