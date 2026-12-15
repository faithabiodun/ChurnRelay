import Resolver from '@forge/resolver';
import { listConfluenceSpaces } from '../services/confluenceService';
import { executeExpansionPlaybook } from '../playbooks/expansionPlaybook';
import {
  getAccountRiskContext,
  getPortfolioOverview,
  runChampionScan,
  seedDemoPortfolio,
  triggerSimulatedMove
} from '../playbooks/portfolioService';
import { executeSavePlaybook } from '../playbooks/savePlaybook';
import {
  deleteChampion,
  getAccount,
  saveAccount,
  saveChampion,
  saveSettings
} from '../storage/kvsStore';
import type {
  ChampionRecord,
  InfluenceLevel,
  SignalProviderType,
  SimulationPreset
} from '../types/models';

const resolver = new Resolver();

function extractIssueKey(req: { payload?: Record<string, unknown>; context?: Record<string, unknown> }): string {
  const payloadKey = req.payload?.issueKey;
  if (typeof payloadKey === 'string' && payloadKey.trim()) {
    return payloadKey.trim().toUpperCase();
  }
  const ext = req.context?.extension as Record<string, unknown> | undefined;
  const issue = ext?.issue as Record<string, unknown> | undefined;
  if (typeof issue?.key === 'string' && issue.key.trim()) {
    return issue.key.trim().toUpperCase();
  }
  throw new Error('Unable to determine Jira issueKey from context.');
}

function extractProjectKey(req: { payload?: Record<string, unknown>; context?: Record<string, unknown> }): string | undefined {
  const payloadKey = req.payload?.projectKey;
  if (typeof payloadKey === 'string' && payloadKey.trim()) {
    return payloadKey.trim().toUpperCase();
  }
  const ext = req.context?.extension as Record<string, unknown> | undefined;
  const project = ext?.project as Record<string, unknown> | undefined;
  if (typeof project?.key === 'string' && project.key.trim()) {
    return project.key.trim().toUpperCase();
  }
  return undefined;
}

resolver.define('getIssueContext', async (req) => {
  const issueKey = extractIssueKey(req);
  const [context, spaces] = await Promise.all([
    getAccountRiskContext(issueKey),
    listConfluenceSpaces()
  ]);
  return { context, spaces };
});

resolver.define('saveAccountMetadata', async (req) => {
  const issueKey = extractIssueKey(req);
  const payload = (req.payload ?? {}) as Record<string, unknown>;
  const existing = await getAccount(issueKey);
  const projectKey = issueKey.split('-')[0] || existing?.projectKey || 'CS';

  const arrUsd = Number(payload.arrUsd);
  await saveAccount({
    issueKey,
    projectKey,
    accountName: String(payload.accountName || existing?.accountName || `Account ${issueKey}`).trim(),
    arrUsd: Number.isFinite(arrUsd) && arrUsd >= 0 ? arrUsd : existing?.arrUsd ?? 75000,
    renewalDate: String(payload.renewalDate || existing?.renewalDate || new Date().toISOString().slice(0, 10)),
    supportQueryTag: String(payload.supportQueryTag || existing?.supportQueryTag || issueKey.toLowerCase()).trim(),
    confluenceSpaceId:
      typeof payload.confluenceSpaceId === 'string' && payload.confluenceSpaceId.trim()
        ? payload.confluenceSpaceId.trim()
        : existing?.confluenceSpaceId,
    lastBriefUrl: existing?.lastBriefUrl,
    linkedConfluencePageId: existing?.linkedConfluencePageId,
    lastSavePlanKey: existing?.lastSavePlanKey,
    lastExpansionLeadKey: existing?.lastExpansionLeadKey,
    updatedAt: new Date().toISOString()
  });

  return getAccountRiskContext(issueKey);
});

resolver.define('upsertChampion', async (req) => {
  const issueKey = extractIssueKey(req);
  const payload = (req.payload ?? {}) as Record<string, unknown>;
  const currentContext = await getAccountRiskContext(issueKey);

  // Ensure account record is persisted once a champion is attached
  await saveAccount(currentContext.account);

  const id =
    typeof payload.id === 'string' && payload.id.trim()
      ? payload.id.trim()
      : `champ-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const champion: ChampionRecord = {
    id,
    issueKey,
    fullName: String(payload.fullName || '').trim(),
    roleTitle: String(payload.roleTitle || 'Stakeholder').trim(),
    companyName: String(payload.companyName || currentContext.account.accountName).trim(),
    influenceLevel: (payload.influenceLevel as InfluenceLevel) || 'PRIMARY_CHAMPION',
    status: 'ACTIVE',
    linkedinUrl:
      typeof payload.linkedinUrl === 'string' && payload.linkedinUrl.trim()
        ? payload.linkedinUrl.trim()
        : undefined,
    signalSource: 'MANUAL',
    lastCheckedAt: new Date().toISOString()
  };

  if (!champion.fullName) {
    throw new Error('Champion full name is required.');
  }

  await saveChampion(champion);
  return getAccountRiskContext(issueKey);
});

resolver.define('removeChampion', async (req) => {
  const issueKey = extractIssueKey(req);
  const championId = String(req.payload?.championId || '').trim();
  if (!championId) {
    throw new Error('championId is required.');
  }
  await deleteChampion(issueKey, championId);
  return getAccountRiskContext(issueKey);
});

resolver.define('simulateMove', async (req) => {
  const issueKey = extractIssueKey(req);
  const preset = (req.payload?.preset as SimulationPreset) || 'PRIMARY_DEPARTURE';
  const championId =
    typeof req.payload?.championId === 'string' ? req.payload.championId : undefined;
  return triggerSimulatedMove({ issueKey, preset, championId });
});

resolver.define('runScan', async (req) => {
  const issueKey =
    typeof req.payload?.issueKey === 'string' && req.payload.issueKey.trim()
      ? req.payload.issueKey.trim().toUpperCase()
      : undefined;
  const simulationPreset = req.payload?.simulationPreset as SimulationPreset | undefined;
  return runChampionScan({ issueKey, simulationPreset });
});

resolver.define('runSavePlaybook', async (req) => {
  const issueKey = extractIssueKey(req);
  const context = await getAccountRiskContext(issueKey);
  const confluenceSpaceId =
    typeof req.payload?.confluenceSpaceId === 'string' ? req.payload.confluenceSpaceId : undefined;
  const customNotes =
    typeof req.payload?.customNotes === 'string' ? req.payload.customNotes : undefined;
  const result = await executeSavePlaybook({ context, confluenceSpaceId, customNotes });
  const updatedContext = await getAccountRiskContext(issueKey);
  return { result, context: updatedContext };
});

resolver.define('runExpansionPlaybook', async (req) => {
  const issueKey = extractIssueKey(req);
  const context = await getAccountRiskContext(issueKey);
  const championName =
    typeof req.payload?.championName === 'string' ? req.payload.championName : undefined;
  const targetCompany =
    typeof req.payload?.targetCompany === 'string' ? req.payload.targetCompany : undefined;
  const result = await executeExpansionPlaybook({ context, championName, targetCompany });
  const updatedContext = await getAccountRiskContext(issueKey);
  return { result, context: updatedContext };
});

resolver.define('getPortfolio', async (req) => {
  const projectKey = extractProjectKey(req);
  const [overview, spaces] = await Promise.all([
    getPortfolioOverview(projectKey),
    listConfluenceSpaces()
  ]);
  return { overview, spaces, projectKey };
});

resolver.define('seedDemo', async (req) => {
  const projectKey = extractProjectKey(req);
  if (!projectKey) {
    throw new Error('Could not determine Jira project key for seeding demo accounts.');
  }
  const seeded = await seedDemoPortfolio(projectKey);
  const overview = await getPortfolioOverview(projectKey);
  return { seeded, overview };
});

resolver.define('updateSettings', async (req) => {
  const payload = (req.payload ?? {}) as Record<string, unknown>;
  const apiKey = typeof payload.apiKey === 'string' ? payload.apiKey : undefined;
  return saveSettings(
    {
      provider: (payload.provider as SignalProviderType) || 'SIMULATOR',
      customEndpointUrl:
        typeof payload.customEndpointUrl === 'string'
          ? payload.customEndpointUrl.trim() || undefined
          : undefined,
      defaultConfluenceSpaceId:
        typeof payload.defaultConfluenceSpaceId === 'string'
          ? payload.defaultConfluenceSpaceId.trim() || undefined
          : undefined,
      autoCommentOnMove: Boolean(payload.autoCommentOnMove)
    },
    apiKey
  );
});

export const uiResolverHandler = resolver.getDefinitions();
