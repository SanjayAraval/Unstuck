// Integrations: None (pure unit tests with mock Jira issues)

import test from 'node:test';
import assert from 'node:assert/strict';

import { calculateDaysStuck, isDoneStatus, trace } from '../src/services/trace.js';

const NOW = Date.parse('2026-12-16T12:00:00.000Z');

function makeIssue(key, {
  summary = `Summary for ${key}`,
  status = 'In Progress',
  statusCategory = 'indeterminate',
  assignee = 'Alice',
  links = [],
  updated = '2026-12-13T12:00:00.000Z',
  created = '2026-12-01T12:00:00.000Z',
  changelog = null,
} = {}) {
  return {
    key,
    fields: {
      summary,
      status: { name: status, statusCategory: { key: statusCategory } },
      assignee: assignee ? { displayName: assignee } : null,
      issuelinks: links,
      updated,
      created,
    },
    ...(changelog ? { changelog } : {}),
  };
}

function blockedByLink(blockerKey, blockerStatus = 'In Progress', blockerCategory = 'indeterminate') {
  return {
    type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' },
    inwardIssue: {
      key: blockerKey,
      fields: {
        status: { name: blockerStatus, statusCategory: { key: blockerCategory } },
      },
    },
  };
}

function blocksLink(targetKey, targetStatus = 'Blocked', targetCategory = 'indeterminate') {
  return {
    type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' },
    outwardIssue: {
      key: targetKey,
      fields: {
        status: { name: targetStatus, statusCategory: { key: targetCategory } },
      },
    },
  };
}

function mockReader(map) {
  return async (key) => {
    const entry = map[key];
    if (!entry) {
      const err = new Error(`Not found: ${key}`);
      err.status = 404;
      throw err;
    }
    if (entry instanceof Error) {
      throw entry;
    }
    return entry;
  };
}

test('simple 3-level chain resolves root owner, daysStuck, method, and affectedCount', async () => {
  const issues = {
    'PROJ-3': makeIssue('PROJ-3', {
      assignee: 'Dev C',
      links: [blockedByLink('PROJ-2')],
    }),
    'PROJ-2': makeIssue('PROJ-2', {
      assignee: 'Dev B',
      links: [blockedByLink('PROJ-1'), blocksLink('PROJ-3')],
    }),
    'PROJ-1': makeIssue('PROJ-1', {
      assignee: 'Root Owner',
      links: [blocksLink('PROJ-2'), blocksLink('PROJ-99')],
      changelog: {
        histories: [
          {
            created: '2026-12-11T12:00:00.000Z',
            items: [{ field: 'status', toString: 'In Progress' }],
          },
        ],
      },
    }),
  };

  const result = await trace('PROJ-3', {
    fetchIssue: mockReader(issues),
    settings: { linkTypes: ['Blocks'], stuckDays: 3, tone: 'friendly' },
    now: NOW,
  });

  assert.equal(result.chains.length, 1);
  assert.deepEqual(
    result.chains[0].map((s) => s.key),
    ['PROJ-3', 'PROJ-2', 'PROJ-1']
  );
  assert.equal(result.roots.length, 1);
  assert.equal(result.roots[0].key, 'PROJ-1');
  assert.equal(result.roots[0].assignee, 'Root Owner');
  assert.equal(result.roots[0].daysStuck, 5);
  assert.match(result.roots[0].method, /changelog/);
  assert.equal(result.affectedCount, 3);
  assert.deepEqual(result.loops, []);
  assert.equal(result.truncated, false);
});

test('branching chain returns all root blockers and merges shared counts', async () => {
  const issues = {
    'PROJ-10': makeIssue('PROJ-10', {
      links: [blockedByLink('PROJ-11'), blockedByLink('PROJ-12')],
    }),
    'PROJ-11': makeIssue('PROJ-11', {
      assignee: 'Alice',
      links: [blocksLink('PROJ-10')],
    }),
    'PROJ-12': makeIssue('PROJ-12', {
      assignee: 'Bob',
      links: [blocksLink('PROJ-10')],
    }),
  };

  const result = await trace('PROJ-10', {
    fetchIssue: mockReader(issues),
    settings: { linkTypes: ['Blocks'], stuckDays: 3, tone: 'friendly' },
    now: NOW,
  });

  assert.equal(result.chains.length, 2);
  assert.deepEqual(
    result.roots.map((r) => r.key),
    ['PROJ-11', 'PROJ-12']
  );
  assert.equal(result.affectedCount, 1);
});

test('loop detection records cycle without infinite recursion', async () => {
  const issues = {
    'PROJ-1': makeIssue('PROJ-1', { links: [blockedByLink('PROJ-2')] }),
    'PROJ-2': makeIssue('PROJ-2', { links: [blockedByLink('PROJ-1')] }),
  };

  const result = await trace('PROJ-1', {
    fetchIssue: mockReader(issues),
    settings: { linkTypes: ['Blocks'], stuckDays: 3, tone: 'friendly' },
    now: NOW,
  });

  assert.equal(result.loops.length, 1);
  assert.deepEqual(result.loops[0], ['PROJ-1', 'PROJ-2', 'PROJ-1']);
  assert.ok(result.warnings.some((w) => /Cycle detected/i.test(w)));
});

test('Done blocker is skipped and does not block the ticket', async () => {
  assert.equal(isDoneStatus({ name: 'Done', statusCategory: { key: 'done' } }), true);
  assert.equal(isDoneStatus({ name: 'Closed' }), true);

  const issues = {
    'PROJ-20': makeIssue('PROJ-20', {
      links: [
        blockedByLink('PROJ-21', 'Done', 'done'),
        blockedByLink('PROJ-22', 'In Progress', 'indeterminate'),
      ],
    }),
    'PROJ-22': makeIssue('PROJ-22', {
      assignee: 'Active Owner',
      links: [blocksLink('PROJ-20')],
    }),
  };

  const result = await trace('PROJ-20', {
    fetchIssue: mockReader(issues),
    settings: { linkTypes: ['Blocks'], stuckDays: 3, tone: 'friendly' },
    now: NOW,
  });

  assert.deepEqual(result.roots.map((r) => r.key), ['PROJ-22']);
});

test('missing owner returns null assignee and clear warning', async () => {
  const issues = {
    'PROJ-30': makeIssue('PROJ-30', { links: [blockedByLink('PROJ-31')] }),
    'PROJ-31': makeIssue('PROJ-31', { assignee: null }),
  };

  const result = await trace('PROJ-30', {
    fetchIssue: mockReader(issues),
    settings: { linkTypes: ['Blocks'], stuckDays: 3, tone: 'friendly' },
    now: NOW,
  });

  assert.equal(result.roots[0].assignee, null);
  assert.ok(result.warnings.some((w) => /no assignee/i.test(w)));
});

test('no permission (HTTP 403) reports warning without crashing', async () => {
  const forbidden = new Error('Forbidden');
  forbidden.status = 403;

  const issues = {
    'PROJ-40': makeIssue('PROJ-40', { links: [blockedByLink('SEC-9')] }),
    'SEC-9': forbidden,
  };

  const result = await trace('PROJ-40', {
    fetchIssue: mockReader(issues),
    settings: { linkTypes: ['Blocks'], stuckDays: 3, tone: 'friendly' },
    now: NOW,
  });

  assert.equal(result.roots[0].key, 'SEC-9');
  assert.equal(result.roots[0].assignee, null);
  assert.ok(result.warnings.some((w) => /Cannot access SEC-9 \(HTTP 403\)/i.test(w)));
});

test('depth limit truncates traversal and sets truncated=true with warning', async () => {
  const issues = {
    'PROJ-1': makeIssue('PROJ-1', { links: [blockedByLink('PROJ-2')] }),
    'PROJ-2': makeIssue('PROJ-2', { links: [blockedByLink('PROJ-3')] }),
    'PROJ-3': makeIssue('PROJ-3', { links: [blockedByLink('PROJ-4')] }),
    'PROJ-4': makeIssue('PROJ-4', {}),
  };

  const result = await trace('PROJ-1', {
    fetchIssue: mockReader(issues),
    settings: { linkTypes: ['Blocks'], stuckDays: 3, tone: 'friendly' },
    maxDepth: 2,
    now: NOW,
  });

  assert.equal(result.truncated, true);
  assert.ok(result.warnings.some((w) => /maximum traversal depth/i.test(w)));
});

test('calculateDaysStuck falls back cleanly from changelog to updated to created', () => {
  const updatedOnly = calculateDaysStuck(
    { fields: { status: { name: 'Blocked' }, updated: '2026-12-10T12:00:00.000Z' } },
    NOW
  );
  assert.equal(updatedOnly.daysStuck, 6);
  assert.match(updatedOnly.method, /fields\.updated/);

  const createdOnly = calculateDaysStuck(
    { fields: { status: { name: 'Blocked' }, created: '2026-12-06T12:00:00.000Z' } },
    NOW
  );
  assert.equal(createdOnly.daysStuck, 10);
  assert.match(createdOnly.method, /fields\.created/);

  const missing = calculateDaysStuck({ fields: {} }, NOW);
  assert.equal(missing.daysStuck, null);
  assert.match(missing.method, /unknown/);
});
