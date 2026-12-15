import { executeExpansionPlaybook } from '../playbooks/expansionPlaybook';
import {
  getAccountRiskContext,
  getPortfolioOverview,
  runChampionScan
} from '../playbooks/portfolioService';
import { executeSavePlaybook } from '../playbooks/savePlaybook';
import { listAccounts } from '../storage/kvsStore';
import type { SimulationPreset } from '../types/models';

interface ActionPayload {
  issueKey?: string;
  accountName?: string;
  projectKey?: string;
  minRiskScore?: number;
  simulationPreset?: SimulationPreset;
  confluenceSpaceId?: string;
  customNotes?: string;
  championName?: string;
  targetCompany?: string;
  context?: {
    jira?: { issueKey?: string; projectKey?: string };
  };
}

/**
 * Resolves a Jira issueKey from explicit issueKey, fuzzy accountName match, or Rovo page context.
 */
async function resolveTargetIssueKey(payload: ActionPayload): Promise<string | undefined> {
  if (payload.issueKey && payload.issueKey.trim()) {
    const raw = payload.issueKey.trim();
    if (/^[A-Za-z][A-Za-z0-9_]*-\d+$/.test(raw)) {
      return raw.toUpperCase();
    }
    // If LLM passed an account name into issueKey, fall through to accountName lookup
    const accounts = await listAccounts();
    const byName = accounts.find((a) =>
      a.accountName.toLowerCase().includes(raw.toLowerCase())
    );
    if (byName) return byName.issueKey;
  }

  if (payload.accountName && payload.accountName.trim()) {
    const query = payload.accountName.trim().toLowerCase();
    const accounts = await listAccounts();
    const match = accounts.find((a) => a.accountName.toLowerCase().includes(query));
    if (match) return match.issueKey;
  }

  if (payload.context?.jira?.issueKey) {
    return payload.context.jira.issueKey.toUpperCase();
  }

  return undefined;
}

/**
 * Action 1: get-account-risk-context (GET)
 * Shared by Rovo Agent (ChurnRelay Copilot) and Atlassian MCP (rovo:mcp).
 */
export async function getAccountRiskContextAction(payload: ActionPayload = {}) {
  const targetIssueKey = await resolveTargetIssueKey(payload);

  if (targetIssueKey && !payload.minRiskScore && !payload.projectKey) {
    const accountContext = await getAccountRiskContext(targetIssueKey);
    return {
      mode: 'SINGLE_ACCOUNT',
      ...accountContext
    };
  }

  const minRisk =
    typeof payload.minRiskScore === 'number' && Number.isFinite(payload.minRiskScore)
      ? payload.minRiskScore
      : undefined;

  const portfolio = await getPortfolioOverview(payload.projectKey, {
    minRiskScore: minRisk
  });

  return {
    mode: 'PORTFOLIO',
    metrics: portfolio.metrics,
    accounts: portfolio.accounts.map((ctx) => ({
      issueKey: ctx.account.issueKey,
      accountName: ctx.account.accountName,
      arrUsd: ctx.account.arrUsd,
      renewalDate: ctx.account.renewalDate,
      riskScore: ctx.risk.score,
      riskTier: ctx.risk.tier,
      daysToRenewal: ctx.risk.daysToRenewal,
      recommendedAction: ctx.risk.recommendedAction,
      factors: ctx.risk.factors,
      champions: ctx.champions.map((c) => ({
        fullName: c.fullName,
        roleTitle: c.roleTitle,
        influenceLevel: c.influenceLevel,
        status: c.status,
        newCompany: c.newCompany,
        newTitle: c.newTitle,
        signalSource: c.signalSource
      })),
      openSupportIssues: ctx.openSupportIssues.map((b) => ({
        key: b.key,
        summary: b.summary,
        priority: b.priority,
        status: b.status
      })),
      lastBriefUrl: ctx.account.lastBriefUrl,
      lastSavePlanKey: ctx.account.lastSavePlanKey,
      lastExpansionLeadKey: ctx.account.lastExpansionLeadKey
    })),
    recentEvents: portfolio.recentEvents.slice(0, 10)
  };
}

/**
 * Action 2: run-champion-scan (UPDATE)
 * Checks tracked champions for job changes via BYOK API or deterministic simulator.
 */
export async function runChampionScanAction(payload: ActionPayload = {}) {
  const targetIssueKey = await resolveTargetIssueKey(payload);
  const preset = payload.simulationPreset;
  const result = await runChampionScan({
    issueKey: targetIssueKey,
    simulationPreset: preset
  });
  return result;
}

/**
 * Action 3: execute-save-playbook (CREATE)
 * Flags Jira renewal ticket At-Risk, creates Executive Save Plan task, and publishes Confluence Handoff Brief.
 */
export async function executeSavePlaybookAction(payload: ActionPayload = {}) {
  let targetIssueKey = await resolveTargetIssueKey(payload);

  // If no issue was specified, pick the highest-risk tracked account automatically
  if (!targetIssueKey) {
    const portfolio = await getPortfolioOverview(payload.projectKey);
    targetIssueKey = portfolio.accounts[0]?.account.issueKey;
  }

  if (!targetIssueKey) {
    throw new Error(
      'No tracked renewal account found. Provide an issueKey (e.g. CS-1) or seed the ChurnRelay Demo Portfolio first.'
    );
  }

  const context = await getAccountRiskContext(targetIssueKey);
  return executeSavePlaybook({
    context,
    confluenceSpaceId: payload.confluenceSpaceId,
    customNotes: payload.customNotes
  });
}

/**
 * Action 4: execute-expansion-playbook (CREATE)
 * Creates a Warm Expansion Lead Jira ticket targeting a departed champion's new company.
 */
export async function executeExpansionPlaybookAction(payload: ActionPayload = {}) {
  let targetIssueKey = await resolveTargetIssueKey(payload);

  if (!targetIssueKey) {
    const portfolio = await getPortfolioOverview(payload.projectKey);
    const movedMatch = portfolio.accounts.find((a) =>
      a.champions.some((c) => c.status === 'MOVED_COMPANY' && Boolean(c.newCompany))
    );
    targetIssueKey = movedMatch?.account.issueKey ?? portfolio.accounts[0]?.account.issueKey;
  }

  if (!targetIssueKey) {
    throw new Error(
      'No tracked account found for expansion playbook. Provide an issueKey or seed the Demo Portfolio first.'
    );
  }

  const context = await getAccountRiskContext(targetIssueKey);
  return executeExpansionPlaybook({
    context,
    championName: payload.championName,
    targetCompany: payload.targetCompany
  });
}
