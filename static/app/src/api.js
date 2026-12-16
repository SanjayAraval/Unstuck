// Integrations: I3 (Forge Custom UI bridge via @forge/bridge), I2 (Rovo Agent rovo.open)

import { invoke, rovo, view } from '@forge/bridge';

const MOCK_DATA = {
  context: {
    moduleKey: 'unstuck-issue-panel',
    extension: {
      issue: { key: 'DEMO-101' },
      project: { key: 'DEMO' },
    },
  },
  trace: {
    issueKey: 'DEMO-101',
    chains: [
      [
        { key: 'DEMO-101', summary: 'Ship onboarding flow', status: 'Blocked', assignee: 'Maya' },
        { key: 'DEMO-95', summary: 'Finalize API contract', status: 'In Review', assignee: 'Sam' },
        { key: 'DEMO-88', summary: 'Review OAuth scopes', status: 'In Progress', assignee: 'Alex' },
      ],
    ],
    roots: [
      { key: 'DEMO-88', assignee: 'Alex', daysStuck: 4, method: 'mock fixture' },
    ],
    affectedCount: 2,
    loops: [],
    warnings: ['Running in local mock mode (outside Jira).'],
    truncated: false,
  },
  comments: {
    issueKey: 'DEMO-101',
    comments: [
      {
        author: 'Maya',
        created: '2026-12-14T09:30:00.000Z',
        text: 'Waiting on SEC-12 security sign-off before we can release.',
      },
    ],
    unlinkedBlockerCandidates: [
      {
        author: 'Maya',
        created: '2026-12-14T09:30:00.000Z',
        quote: 'Waiting on SEC-12 security sign-off before we can release.',
        referencedKeys: ['SEC-12'],
        untrustedData: true,
      },
    ],
    total: 1,
    truncated: false,
  },
  settings: {
    linkTypes: ['Blocks'],
    stuckDays: 3,
    tone: 'friendly',
  },
};

function isMockEnvironment() {
  if (typeof window === 'undefined') {
    return true;
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('mock') === '1') {
    return true;
  }
  return !window.__FORGE_BRIDGE__ && window.location.hostname === 'localhost';
}

export async function getAppContext() {
  if (isMockEnvironment()) {
    const params = new URLSearchParams(window.location.search);
    const screen = params.get('screen');
    return {
      ...MOCK_DATA.context,
      moduleKey: screen === 'project' ? 'unstuck-project-page' : 'unstuck-issue-panel',
      mock: true,
    };
  }
  const ctx = await view.getContext();
  return { ...ctx, mock: false };
}

export async function traceIssue(issueKey) {
  if (isMockEnvironment()) {
    return { ...MOCK_DATA.trace, issueKey: issueKey || MOCK_DATA.trace.issueKey };
  }
  return invoke('traceIssue', { issueKey });
}

export async function getComments(issueKey, linkedKeys = []) {
  if (isMockEnvironment()) {
    return { ...MOCK_DATA.comments, issueKey: issueKey || MOCK_DATA.comments.issueKey };
  }
  return invoke('getComments', { issueKey, linkedKeys });
}

export async function draftNudge(issueKey, rootKey, options = {}) {
  if (isMockEnvironment()) {
    return {
      issueKey: rootKey || issueKey || 'DEMO-88',
      text: `Hi ${options.assigneeName || 'Alex'}, quick check-in on ${rootKey || 'DEMO-88'} — ${issueKey || 'DEMO-101'} is waiting on this. Any update?`,
      recentNudge: { recent: false, lastNudgedAt: null, hoursAgo: null },
    };
  }
  return invoke('draftNudge', { issueKey, rootKey, ...options });
}

export async function postNudge(payload) {
  if (isMockEnvironment()) {
    if (payload?.approved !== true) {
      throw new Error('Explicit approval is required before posting.');
    }
    return {
      posted: true,
      issueKey: payload.issueKey,
      commentId: 'mock-comment-1',
      repeatNudgeWarning: null,
    };
  }
  return invoke('postNudge', payload);
}

export async function getSettings(projectKey) {
  if (isMockEnvironment()) {
    return { ...MOCK_DATA.settings };
  }
  return invoke('getSettings', { projectKey });
}

export async function saveSettings(projectKey, settings) {
  if (isMockEnvironment()) {
    return { ...settings };
  }
  return invoke('saveSettings', { projectKey, settings });
}

export async function openRovoAgent(issueKey) {
  if (isMockEnvironment()) {
    return { openedMock: true, issueKey };
  }
  await rovo.open({
    type: 'forge',
    agentName: 'Unstuck',
    agentKey: 'unstuck-agent',
    prompt: issueKey
      ? `Check ${issueKey}: trace blockers, inspect comments for unlinked blockers, and tell me who to nudge.`
      : 'Help me find who is blocking a Jira issue.',
  });
  return { openedMock: false, issueKey };
}
