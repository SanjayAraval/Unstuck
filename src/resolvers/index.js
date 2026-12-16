// Integrations: I3 (Forge Custom UI Resolver via @forge/resolver)

import Resolver from '@forge/resolver';
import { trace } from '../services/trace.js';
import { commentsWithMeta } from '../services/comments.js';
import { checkRecentNudge, draftNudge, getNudgeHistory, postNudge } from '../services/nudge.js';
import { getSettings, saveSettings } from '../services/settings.js';

const resolver = new Resolver();

resolver.define('traceIssue', async ({ payload }) => {
  return trace(payload?.issueKey);
});

resolver.define('getComments', async ({ payload }) => {
  return commentsWithMeta(payload?.issueKey, {
    linkedKeys: Array.isArray(payload?.linkedKeys) ? payload.linkedKeys : [],
  });
});

resolver.define('draftNudge', async ({ payload }) => {
  const projectKey = payload?.projectKey || (payload?.issueKey?.split?.('-')?.[0] || 'global');
  const recent = await checkRecentNudge(payload?.rootKey || payload?.issueKey, projectKey);
  const draft = await draftNudge(payload?.issueKey, payload?.rootKey, payload);
  return {
    ...draft,
    recentNudge: recent,
  };
});

resolver.define('postNudge', async ({ payload, context }) => {
  return postNudge(payload?.issueKey, payload?.text, payload?.approved === true, {
    rootKey: payload?.rootKey,
    projectKey: payload?.projectKey,
    actorAccountId: context?.accountId || 'unknown',
  });
});

resolver.define('getHistory', async ({ payload }) => {
  return getNudgeHistory(payload?.projectKey || 'global');
});

resolver.define('getSettings', async ({ payload }) => {
  return getSettings(payload?.projectKey || 'global');
});

resolver.define('saveSettings', async ({ payload }) => {
  return saveSettings(payload?.projectKey || 'global', payload?.settings);
});

export const handler = resolver.getDefinitions();
