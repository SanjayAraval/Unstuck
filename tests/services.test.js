// Integrations: None (pure unit tests with mock dependencies)

import test from 'node:test';
import assert from 'node:assert/strict';

import { trace } from '../src/services/trace.js';
import { comments } from '../src/services/comments.js';
import { draftNudge, postNudge } from '../src/services/nudge.js';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../src/services/settings.js';
import { normalizeIssueKey } from '../src/data/jira.js';

test('normalizeIssueKey validates and uppercases Jira keys', () => {
  assert.equal(normalizeIssueKey(' proj-42 '), 'PROJ-42');
  assert.equal(normalizeIssueKey('invalid key'), '');
  assert.equal(normalizeIssueKey(null), '');
});

test('trace returns expected contract shape and rejects invalid keys', async () => {
  const result = await trace('proj-101', {
    fetchIssue: async (key) => ({
      key,
      fields: {
        summary: 'Sample issue',
        status: { name: 'To Do', statusCategory: { key: 'new' } },
        assignee: null,
        issuelinks: [],
      },
    }),
    settings: DEFAULT_SETTINGS,
  });
  assert.equal(result.issueKey, 'PROJ-101');
  assert.ok(Array.isArray(result.chains));
  assert.ok(Array.isArray(result.roots));
  assert.equal(typeof result.affectedCount, 'number');
  assert.ok(Array.isArray(result.loops));
  assert.ok(Array.isArray(result.warnings));
  assert.equal(typeof result.truncated, 'boolean');

  await assert.rejects(() => trace('bad'), /valid Jira issue key/i);
});

test('comments validates issue key and returns an array', async () => {
  const list = await comments('PROJ-101', {
    fetchIssueComments: async () => ({ comments: [], total: 0 }),
  });
  assert.deepEqual(list, []);
  await assert.rejects(() => comments('123'), /valid Jira issue key/i);
});

test('draftNudge returns target rootKey and polite text', async () => {
  const draft = await draftNudge('PROJ-101', 'PROJ-88', {
    assigneeName: 'Alex',
    daysStuck: 4,
    tone: 'friendly',
  });
  assert.equal(draft.issueKey, 'PROJ-88');
  assert.match(draft.text, /Alex/);
  assert.match(draft.text, /PROJ-88/);
});

test('postNudge refuses unless approved === true and records history when approved', async () => {
  await assert.rejects(
    () => postNudge('PROJ-88', 'Hi Alex', false),
    /explicit user approval/i
  );
  await assert.rejects(
    () => postNudge('PROJ-88', 'Hi Alex', 'true'),
    /explicit user approval/i
  );

  const memory = new Map();
  let postedArgs = null;

  const res = await postNudge('PROJ-88', 'Hi Alex, any update?', true, {
    rootKey: 'PROJ-88',
    projectKey: 'PROJ',
    actorAccountId: 'acct-1',
    addIssueComment: async (key, text) => {
      postedArgs = { key, text };
      return { id: 'comment-99' };
    },
    getStoreValue: async (k, fallback) => (memory.has(k) ? memory.get(k) : fallback),
    setStoreValue: async (k, v) => {
      memory.set(k, v);
    },
  });

  assert.equal(res.posted, true);
  assert.equal(res.commentId, 'comment-99');
  assert.deepEqual(postedArgs, { key: 'PROJ-88', text: 'Hi Alex, any update?' });
  const savedHistory = memory.get('nudge-history:PROJ');
  assert.equal(savedHistory.length, 1);
  assert.equal(savedHistory[0].issueKey, 'PROJ-88');
  assert.equal(savedHistory[0].actorAccountId, 'acct-1');
});

test('settings service returns defaults and validates saved values', async () => {
  const memory = new Map();
  const deps = {
    getStoreValue: async (k, fallback) => (memory.has(k) ? memory.get(k) : fallback),
    setStoreValue: async (k, v) => {
      memory.set(k, v);
    },
  };

  const defaults = await getSettings('PROJ', deps);
  assert.deepEqual(defaults, DEFAULT_SETTINGS);

  const saved = await saveSettings('PROJ', { linkTypes: ['Blocks', 'Relates'], stuckDays: 5, tone: 'direct' }, deps);
  assert.deepEqual(saved, { linkTypes: ['Blocks', 'Relates'], stuckDays: 5, tone: 'direct' });

  const reloaded = await getSettings('PROJ', deps);
  assert.deepEqual(reloaded, saved);
});
