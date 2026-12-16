// Integrations: I3 (Forge Custom UI Project Page), I4 (Forge KVS settings via api.js)

import React, { useEffect, useState } from 'react';
import { getSettings, saveSettings } from '../api.js';
import { StateBanner } from '../components/StateBanner.jsx';
import { IntegrationsTab } from './IntegrationsTab.jsx';

const TABS = [
  { id: 'stuck', label: 'Stuck tickets' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
  { id: 'integrations', label: 'Integrations' },
];

export function ProjectPage({ projectKey }) {
  const [activeTab, setActiveTab] = useState('stuck');
  const [settings, setSettings] = useState({ linkTypes: ['Blocks'], stuckDays: 3, tone: 'friendly' });
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    let active = true;
    getSettings(projectKey).then((loaded) => {
      if (active && loaded) setSettings(loaded);
    });
    return () => { active = false; };
  }, [projectKey]);

  async function handleSaveSettings(e) {
    e.preventDefault();
    const saved = await saveSettings(projectKey, settings);
    setSettings(saved);
    setStatusMsg('Settings saved.');
  }

  return (
    <div>
      <div className="tabs" role="tablist" aria-label="Unstuck project views">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'stuck' && (
        <section className="card">
          <h2 className="card-title">Stuck Tickets ({projectKey || 'Project'})</h2>
          <p className="unstuck-subtitle">
            Project-wide stuck ticket scanning will be populated in Phase 4.
          </p>
        </section>
      )}

      {activeTab === 'history' && (
        <section className="card">
          <h2 className="card-title">Nudge History</h2>
          <p className="unstuck-subtitle">
            Nudge history and 24-hour repeat-nudge warnings will appear here in Phase 4.
          </p>
        </section>
      )}

      {activeTab === 'settings' && (
        <section className="card">
          <h2 className="card-title">Settings</h2>
          {statusMsg && <StateBanner tone="success">{statusMsg}</StateBanner>}
          <form className="stack" onSubmit={handleSaveSettings}>
            <label className="stack">
              <span>Link types (comma-separated)</span>
              <input
                className="input"
                value={settings.linkTypes.join(', ')}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    linkTypes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
              />
            </label>
            <label className="stack">
              <span>Stuck threshold (days)</span>
              <input
                type="number"
                min="1"
                className="input"
                value={settings.stuckDays}
                onChange={(e) => setSettings({ ...settings, stuckDays: Number(e.target.value) || 3 })}
              />
            </label>
            <label className="stack">
              <span>Default nudge tone</span>
              <select
                className="select"
                value={settings.tone}
                onChange={(e) => setSettings({ ...settings, tone: e.target.value })}
              >
                <option value="friendly">Friendly</option>
                <option value="direct">Direct</option>
                <option value="formal">Formal</option>
              </select>
            </label>
            <div className="row">
              <button type="submit" className="btn btn-primary">Save settings</button>
            </div>
          </form>
        </section>
      )}

      {activeTab === 'integrations' && <IntegrationsTab />}
    </div>
  );
}
