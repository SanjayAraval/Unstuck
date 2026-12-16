// Integrations: I1 (Jira REST API via src/data/jira.js), I4 (Settings via src/services/settings.js)

import { fetchIssue, normalizeIssueKey } from '../data/jira.js';
import { getSettings } from './settings.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DEFAULT_MAX_DEPTH = 10;
const DEFAULT_MAX_ISSUES = 30;
const DONE_STATUS_NAMES = new Set(['done', 'closed', 'resolved']);

/**
 * Determine whether a Jira status object represents a completed ("done") state.
 * @param {object|null|undefined} status
 * @returns {boolean}
 */
export function isDoneStatus(status) {
  if (!status || typeof status !== 'object') {
    return false;
  }
  if (status.statusCategory?.key) {
    return String(status.statusCategory.key).toLowerCase() === 'done';
  }
  if (status.name) {
    return DONE_STATUS_NAMES.has(String(status.name).trim().toLowerCase());
  }
  return false;
}

/**
 * Check whether an issue link represents an active incoming blocker ("is blocked by").
 * @param {object} link
 * @param {string[]} configuredLinkTypes
 * @returns {boolean}
 */
function isBlockerLink(link, configuredLinkTypes) {
  if (!link?.inwardIssue?.key) {
    return false;
  }
  const typeName = String(link.type?.name || '').trim().toLowerCase();
  const inwardLabel = String(link.type?.inward || '').trim().toLowerCase();
  const allowed = configuredLinkTypes.map((t) => String(t).trim().toLowerCase());

  if (allowed.includes(typeName)) {
    return true;
  }
  return inwardLabel === 'is blocked by';
}

/**
 * Check whether an issue link represents an outgoing "blocks" link.
 * @param {object} link
 * @param {string[]} configuredLinkTypes
 * @returns {boolean}
 */
function isOutwardBlockingLink(link, configuredLinkTypes) {
  if (!link?.outwardIssue?.key) {
    return false;
  }
  const typeName = String(link.type?.name || '').trim().toLowerCase();
  const outwardLabel = String(link.type?.outward || '').trim().toLowerCase();
  const allowed = configuredLinkTypes.map((t) => String(t).trim().toLowerCase());

  if (allowed.includes(typeName)) {
    return true;
  }
  return outwardLabel === 'blocks';
}

/**
 * Compute approximate days stuck and explicitly return the calculation method.
 * @param {object} issue
 * @param {number} nowMs
 * @returns {{ daysStuck: number|null, method: string }}
 */
export function calculateDaysStuck(issue, nowMs = Date.now()) {
  const currentStatus = issue?.fields?.status?.name
    ? String(issue.fields.status.name).trim().toLowerCase()
    : '';

  const histories = Array.isArray(issue?.changelog?.histories) ? issue.changelog.histories : [];
  let latestStatusChangeMs = null;

  for (const history of histories) {
    const items = Array.isArray(history?.items) ? history.items : [];
    const hasStatusChange = items.some((item) => {
      if (item?.field !== 'status') {
        return false;
      }
      if (!currentStatus) {
        return true;
      }
      return String(item.toString || '').trim().toLowerCase() === currentStatus;
    });

    if (hasStatusChange && history?.created) {
      const parsed = Date.parse(history.created);
      if (Number.isFinite(parsed) && (latestStatusChangeMs === null || parsed > latestStatusChangeMs)) {
        latestStatusChangeMs = parsed;
      }
    }
  }

  if (latestStatusChangeMs !== null) {
    return {
      daysStuck: Math.max(0, Math.round((nowMs - latestStatusChangeMs) / MS_PER_DAY)),
      method: 'days since last status change (changelog)',
    };
  }

  const updatedMs = issue?.fields?.updated ? Date.parse(issue.fields.updated) : NaN;
  if (Number.isFinite(updatedMs)) {
    return {
      daysStuck: Math.max(0, Math.round((nowMs - updatedMs) / MS_PER_DAY)),
      method: 'days since last issue update (fields.updated)',
    };
  }

  const createdMs = issue?.fields?.created ? Date.parse(issue.fields.created) : NaN;
  if (Number.isFinite(createdMs)) {
    return {
      daysStuck: Math.max(0, Math.round((nowMs - createdMs) / MS_PER_DAY)),
      method: 'days since issue created (fields.created)',
    };
  }

  return {
    daysStuck: null,
    method: 'unknown (no timestamps available)',
  };
}

function toChainStep(issue, fallbackKey) {
  const key = issue?.key || fallbackKey;
  const assignee = issue?.fields?.assignee?.displayName || null;
  return {
    key,
    summary: issue?.fields?.summary || 'No summary',
    status: issue?.fields?.status?.name || 'Unknown',
    assignee,
  };
}

/**
 * Trace active "is blocked by" links from an issue key to every root blocker.
 * Handles Done blockers, cycles, branching chains, missing assignees, permission errors, and depth/issue limits.
 * @param {string} rawIssueKey
 * @param {object} [deps]
 * @returns {Promise<object>}
 */
export async function trace(rawIssueKey, deps = {}) {
  const issueKey = normalizeIssueKey(rawIssueKey);
  if (!issueKey) {
    throw new Error('A valid Jira issue key (e.g. PROJ-123) is required.');
  }

  const issueReader = deps.fetchIssue || fetchIssue;
  const maxDepth = Number.isFinite(deps.maxDepth) && deps.maxDepth >= 1 ? deps.maxDepth : DEFAULT_MAX_DEPTH;
  const maxIssues = Number.isFinite(deps.maxIssues) && deps.maxIssues >= 1 ? deps.maxIssues : DEFAULT_MAX_ISSUES;
  const nowMs = Number.isFinite(deps.now) ? deps.now : Date.now();
  const projectKey = issueKey.split('-')[0];

  const settings = deps.settings || (await getSettings(projectKey, deps));
  const linkTypes = Array.isArray(settings?.linkTypes) && settings.linkTypes.length > 0
    ? settings.linkTypes
    : ['Blocks'];
  const snoozedSet = new Set(
    Array.isArray(deps.snoozedKeys) ? deps.snoozedKeys.map((k) => normalizeIssueKey(k)).filter(Boolean) : []
  );

  const issueCache = new Map();
  const warnings = [];
  const warningSet = new Set();
  const loops = [];
  const loopSet = new Set();
  let truncated = false;

  function addWarning(msg) {
    if (!warningSet.has(msg)) {
      warningSet.add(msg);
      warnings.push(msg);
    }
  }

  async function loadIssue(key) {
    if (issueCache.has(key)) {
      return issueCache.get(key);
    }
    if (issueCache.size >= maxIssues) {
      truncated = true;
      addWarning(`Result truncated: reached maximum issue fetch limit (${maxIssues}).`);
      return { issue: null, truncated: true };
    }
    try {
      const issue = await issueReader(key);
      const record = { issue, errorStatus: null };
      issueCache.set(key, record);
      return record;
    } catch (err) {
      const status = err?.status || 500;
      const record = { issue: null, errorStatus: status };
      issueCache.set(key, record);
      if (status === 401 || status === 403 || status === 404) {
        addWarning(`Cannot access ${key} (HTTP ${status}); check Jira permissions.`);
      } else {
        addWarning(`Failed to load ${key} (HTTP ${status}).`);
      }
      return record;
    }
  }

  const rootRecord = await loadIssue(issueKey);
  if (!rootRecord.issue) {
    return {
      issueKey,
      chains: [],
      roots: [],
      affectedCount: 0,
      loops: [],
      warnings,
      truncated,
    };
  }

  const chains = [];
  const rootMap = new Map();

  function recordRoot(key, issueOrNull, inaccessibleStatus = null) {
    if (rootMap.has(key)) {
      return;
    }
    if (!issueOrNull) {
      rootMap.set(key, {
        key,
        assignee: null,
        daysStuck: null,
        method: `inaccessible (HTTP ${inaccessibleStatus || 'unknown'})`,
      });
      return;
    }
    const assignee = issueOrNull.fields?.assignee?.displayName || null;
    if (!assignee) {
      addWarning(`Root blocker ${key} has no assignee.`);
    }
    const { daysStuck, method } = calculateDaysStuck(issueOrNull, nowMs);
    rootMap.set(key, {
      key,
      assignee,
      daysStuck,
      method,
    });
  }

  async function walk(currentKey, currentIssue, pathKeys, pathSteps, depth) {
    const links = Array.isArray(currentIssue.fields?.issuelinks) ? currentIssue.fields.issuelinks : [];
    const candidateLinks = links.filter((link) => isBlockerLink(link, linkTypes));

    if (depth >= maxDepth) {
      if (candidateLinks.length > 0) {
        truncated = true;
        addWarning(`Result truncated: reached maximum traversal depth (${maxDepth}).`);
      }
      chains.push(pathSteps);
      if (currentKey !== issueKey) {
        recordRoot(currentKey, currentIssue);
      }
      return;
    }

    let expandedActiveBranch = false;

    for (const link of candidateLinks) {
      const blockerKey = normalizeIssueKey(link.inwardIssue?.key);
      if (!blockerKey) {
        continue;
      }

      if (snoozedSet.has(blockerKey)) {
        addWarning(`Skipped snoozed blocker ${blockerKey}.`);
        continue;
      }

      if (link.inwardIssue?.fields?.status && isDoneStatus(link.inwardIssue.fields.status)) {
        continue;
      }

      if (pathKeys.includes(blockerKey)) {
        const cycle = [...pathKeys, blockerKey];
        const cycleId = cycle.join('->');
        if (!loopSet.has(cycleId)) {
          loopSet.add(cycleId);
          loops.push(cycle);
          addWarning(`Cycle detected: ${cycle.join(' -> ')}.`);
        }
        continue;
      }

      const nextRecord = await loadIssue(blockerKey);
      if (nextRecord.truncated) {
        // Cutoff reached; keep current reachable node as root if not starting issue
        continue;
      }

      if (!nextRecord.issue) {
        expandedActiveBranch = true;
        const unavailableStep = {
          key: blockerKey,
          summary: 'Restricted or unavailable issue',
          status: 'Unavailable',
          assignee: null,
        };
        chains.push([...pathSteps, unavailableStep]);
        recordRoot(blockerKey, null, nextRecord.errorStatus);
        continue;
      }

      if (isDoneStatus(nextRecord.issue.fields?.status)) {
        continue;
      }

      expandedActiveBranch = true;
      const nextStep = toChainStep(nextRecord.issue, blockerKey);
      await walk(
        blockerKey,
        nextRecord.issue,
        [...pathKeys, blockerKey],
        [...pathSteps, nextStep],
        depth + 1
      );
    }

    if (!expandedActiveBranch && currentKey !== issueKey) {
      chains.push(pathSteps);
      recordRoot(currentKey, currentIssue);
    }
  }

  const startStep = toChainStep(rootRecord.issue, issueKey);
  await walk(issueKey, rootRecord.issue, [issueKey], [startStep], 0);

  if (chains.length === 0 && loops.length === 0) {
    addWarning(`No active "is blocked by" blockers found for ${issueKey}.`);
  }

  // Count unique non-Done downstream issues held up across the discovered graph & outward links.
  const downstreamSet = new Set();
  for (const chain of chains) {
    for (let i = 0; i < chain.length - 1; i += 1) {
      downstreamSet.add(chain[i].key);
    }
  }
  for (const root of rootMap.values()) {
    const cached = issueCache.get(root.key)?.issue;
    const links = Array.isArray(cached?.fields?.issuelinks) ? cached.fields.issuelinks : [];
    for (const link of links) {
      if (isOutwardBlockingLink(link, linkTypes)) {
        const targetKey = normalizeIssueKey(link.outwardIssue?.key);
        const targetDone = link.outwardIssue?.fields?.status && isDoneStatus(link.outwardIssue.fields.status);
        if (targetKey && !targetDone) {
          downstreamSet.add(targetKey);
        }
      }
    }
  }

  return {
    issueKey,
    chains,
    roots: Array.from(rootMap.values()),
    affectedCount: downstreamSet.size,
    loops,
    warnings,
    truncated,
  };
}
