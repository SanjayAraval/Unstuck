// Integrations: I3 (Forge Custom UI Resolver via @forge/resolver)

import Resolver from '@forge/resolver';
import { trace } from '../services/trace.js';
import { comments } from '../services/comments.js';
import { draftNudge, postNudge } from '../services/nudge.js';
import { getSettings, saveSettings } from '../services/settings.js';

const resolver = new Resolver();

resolver.define('traceIssue', async ({ payload }) => {
  return trace(payload?.issueKey);
});

resolver.define('getComments', async ({ payload }) => {
  return comments(payload?.issueKey);
});

resolver.define('draftNudge', async ({ payload }) => {
  return draftNudge(payload?.issueKey, payload?.rootKey, payload);
});

resolver.define('postNudge', async ({ payload, context }) => {
  return postNudge(payload?.issueKey, payload?.text, payload?.approved === true, {
    rootKey: payload?.rootKey,
    projectKey: payload?.projectKey,
    actorAccountId: context?.accountId || 'unknown',
  });
});

resolver.define('getSettings', async ({ payload }) => {
  return getSettings(payload?.projectKey || 'global');
});

resolver.define('saveSettings', async ({ payload }) => {
  return saveSettings(payload?.projectKey || 'global', payload?.settings);
});

export const handler = resolver.getDefinitions();
