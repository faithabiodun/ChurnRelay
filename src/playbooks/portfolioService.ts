import { computeRenewalRisk } from '../engine/riskEngine';
import {
  addIssueComment,
  buildAdfDocument,
  createJiraIssue,
  getJiraIssue,
  queryOpenSupportIssues
} from '../services/jiraService';
import { searchAccountConfluenceNotes } from '../services/confluenceService';
import {
  DEMO_PORTFOLIO_SEEDS,
  isoDateOffset
} from '../signals/demoData';
import {
  evaluateProfileChange,
  fetchExternalChampionProfile,
  simulateChampionMove
} from '../signals/signalProvider';
import {
  getAccount,
  getProviderApiKey,
  getSettings,
  getSettingsView,
  listAccounts,
  listChampionsForAccount,
  listMoveEvents,
  recordMoveEvent,
  saveAccount,
  saveChampion
} from '../storage/kvsStore';
import type {
  AccountRecord,
  AccountRiskContext,
  ChampionRecord,
  ChampionScanResult,
  MoveEvent,
  PortfolioMetrics,
  PortfolioOverview,
  SimulationPreset
} from '../types/models';

export function createDefaultAccountRecord(issueKey: string, summary?: string): AccountRecord {
  const normalizedKey = issueKey.toUpperCase();
  const projectKey = normalizedKey.split('-')[0] || 'CS';
  const cleanedName = summary
    ? summary.replace(/^Renewal:\s*/i, '').replace(/\s*\(.*\)$/, '').trim()
    : `Account ${normalizedKey}`;
  const slugTag = cleanedName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    issueKey: normalizedKey,
    projectKey,
    accountName: cleanedName || `Account ${normalizedKey}`,
    arrUsd: 75000,
    renewalDate: isoDateOffset(60),
    supportQueryTag: slugTag || normalizedKey.toLowerCase(),
    updatedAt: new Date().toISOString()
  };
}

export async function getAccountRiskContext(
  issueKey: string,
  options: { useAppAuth?: boolean; autoInitialize?: boolean } = {}
): Promise<AccountRiskContext> {
  const { useAppAuth = false, autoInitialize = true } = options;
  const normalizedKey = issueKey.toUpperCase();

  let account = await getAccount(normalizedKey);
  if (!account) {
    if (!autoInitialize) {
      throw new Error(`Account ${normalizedKey} is not tracked in ChurnRelay yet.`);
    }
    const issue = await getJiraIssue(normalizedKey, useAppAuth);
    account = createDefaultAccountRecord(normalizedKey, issue?.summary);
  }

  const [champions, recentEvents, openSupportIssues, confluenceNotes] = await Promise.all([
    listChampionsForAccount(normalizedKey),
    listMoveEvents(10, normalizedKey),
    queryOpenSupportIssues(account.supportQueryTag, account.accountName, normalizedKey, useAppAuth),
    searchAccountConfluenceNotes(account.accountName, useAppAuth)
  ]);

  const risk = computeRenewalRisk(account, champions, openSupportIssues);

  return {
    account,
    champions,
    recentEvents,
    openSupportIssues,
    confluenceNotes,
    risk
  };
}

export async function getPortfolioOverview(
  projectKey?: string,
  options: { useAppAuth?: boolean; minRiskScore?: number } = {}
): Promise<PortfolioOverview> {
  const { useAppAuth = false, minRiskScore } = options;
  const [accounts, recentEvents, settings] = await Promise.all([
    listAccounts(projectKey),
    listMoveEvents(25),
    getSettingsView()
  ]);

  const contexts = await Promise.all(
    accounts.map((acc) => getAccountRiskContext(acc.issueKey, { useAppAuth, autoInitialize: false }))
  );

  contexts.sort((a, b) => b.risk.score - a.risk.score);

  const filteredContexts =
    typeof minRiskScore === 'number'
      ? contexts.filter((c) => c.risk.score >= minRiskScore)
      : contexts;

  const metrics: PortfolioMetrics = {
    totalTrackedAccounts: contexts.length,
    totalArrTrackedUsd: contexts.reduce((sum, c) => sum + (c.account.arrUsd || 0), 0),
    arrAtHighRiskUsd: contexts
      .filter((c) => c.risk.score >= 55)
      .reduce((sum, c) => sum + (c.account.arrUsd || 0), 0),
    activeChampionAlerts: contexts.reduce((sum, c) => sum + c.risk.departedChampionCount, 0),
    openWarmExpansionLeads: contexts.filter(
      (c) =>
        Boolean(c.account.lastExpansionLeadKey) ||
        c.champions.some((ch) => ch.status === 'MOVED_COMPANY' && Boolean(ch.newCompany))
    ).length
  };

  return {
    metrics,
    accounts: filteredContexts,
    recentEvents: projectKey
      ? recentEvents.filter((e) => e.issueKey.startsWith(`${projectKey.toUpperCase()}-`))
      : recentEvents,
    settings
  };
}

export async function triggerSimulatedMove(params: {
  issueKey: string;
  preset: SimulationPreset;
  championId?: string;
  useAppAuth?: boolean;
}): Promise<{ context: AccountRiskContext; event?: MoveEvent; warning?: string }> {
  const { issueKey, preset, championId, useAppAuth = false } = params;
  const normalizedKey = issueKey.toUpperCase();
  const currentContext = await getAccountRiskContext(normalizedKey, { useAppAuth });

  if (currentContext.champions.length === 0) {
    return {
      context: currentContext,
      warning: `No champions are tracked on ${normalizedKey} yet. Add a champion or click Seed Demo Portfolio first.`
    };
  }

  const delta = simulateChampionMove(
    currentContext.account,
    currentContext.champions,
    preset,
    championId
  );

  if (!delta || !delta.changed || !delta.event) {
    return {
      context: currentContext,
      warning: 'Simulation produced no new state change for this champion.'
    };
  }

  await Promise.all([saveChampion(delta.updatedChampion), recordMoveEvent(delta.event)]);

  const settings = await getSettings();
  const updatedContext = await getAccountRiskContext(normalizedKey, { useAppAuth });

  if (settings.autoCommentOnMove) {
    const moveHeadline =
      delta.event.eventType === 'MOVED_COMPANY'
        ? `${delta.event.championName} moved from ${delta.event.fromCompany} to ${delta.event.toCompany} (${delta.event.toRole})`
        : delta.event.eventType === 'PROMOTED'
          ? `${delta.event.championName} promoted from ${delta.event.fromRole} to ${delta.event.toRole}`
          : `${delta.event.championName} departed ${delta.event.fromCompany}`;

    await addIssueComment(
      normalizedKey,
      buildAdfDocument(
        `ChurnRelay Signal Detected [Simulated] — Risk Score: ${updatedContext.risk.score}/100 (${updatedContext.risk.tier})`,
        [
          moveHeadline,
          `Recommended Next Action: ${updatedContext.risk.recommendedAction.replace(/_/g, ' ')}. Open the ChurnRelay Radar panel or ask ChurnRelay Copilot in Rovo to run playbooks.`
        ],
        updatedContext.risk.factors.map(
          (f) => `${f.label}: +${f.points}/${f.maxPoints} pts — ${f.evidence}`
        )
      ),
      useAppAuth
    );
  }

  return {
    context: updatedContext,
    event: delta.event
  };
}

export async function runChampionScan(params: {
  issueKey?: string;
  simulationPreset?: SimulationPreset;
  useAppAuth?: boolean;
}): Promise<ChampionScanResult> {
  const { issueKey, simulationPreset, useAppAuth = false } = params;
  const settings = await getSettings();
  const warnings: string[] = [];
  const detectedEvents: MoveEvent[] = [];

  const targetAccounts = issueKey
    ? [
        (await getAccount(issueKey.toUpperCase())) ??
          createDefaultAccountRecord(issueKey.toUpperCase())
      ]
    : await listAccounts();

  if (targetAccounts.length === 0) {
    return {
      scannedChampions: 0,
      detectedEvents: [],
      signalSource: simulationPreset || settings.provider === 'SIMULATOR' ? 'SIMULATED' : 'LIVE_API',
      provider: settings.provider,
      warnings: ['No tracked accounts found. Seed the Demo Portfolio or add champions on a Jira issue first.']
    };
  }

  // Deterministic simulation mode when requested or when provider is SIMULATOR
  if (simulationPreset || settings.provider === 'SIMULATOR') {
    const preset: SimulationPreset = simulationPreset ?? 'PRIMARY_DEPARTURE';
    let scannedChampions = 0;

    for (const acc of targetAccounts) {
      const champions = await listChampionsForAccount(acc.issueKey);
      scannedChampions += champions.length;
      if (champions.length === 0) continue;

      // Only trigger simulation on explicitly requested account, or on the first account with an active champion when scanning portfolio
      if (issueKey || detectedEvents.length === 0) {
        const res = await triggerSimulatedMove({
          issueKey: acc.issueKey,
          preset,
          useAppAuth
        });
        if (res.event) {
          detectedEvents.push(res.event);
        } else if (res.warning) {
          warnings.push(res.warning);
        }
      }
    }

    return {
      scannedChampions,
      detectedEvents,
      signalSource: 'SIMULATED',
      provider: settings.provider,
      warnings
    };
  }

  // Live BYOK API mode
  const apiKey = await getProviderApiKey();
  let scannedChampions = 0;

  for (const acc of targetAccounts) {
    const champions = await listChampionsForAccount(acc.issueKey);
    for (const champ of champions) {
      scannedChampions += 1;
      const lookup = await fetchExternalChampionProfile(champ, settings, apiKey);
      if (lookup.warning) {
        warnings.push(lookup.warning);
        continue;
      }
      if (!lookup.snapshot) continue;

      const delta = evaluateProfileChange(acc, champ, lookup.snapshot, 'LIVE_API');
      await saveChampion(delta.updatedChampion);

      if (delta.changed && delta.event) {
        await recordMoveEvent(delta.event);
        detectedEvents.push(delta.event);

        if (settings.autoCommentOnMove) {
          await addIssueComment(
            acc.issueKey,
            buildAdfDocument(
              `ChurnRelay Live Signal Detected (${settings.provider})`,
              [
                `${delta.event.championName}: ${delta.event.eventType} (${delta.event.fromRole} @ ${delta.event.fromCompany} → ${
                  delta.event.toRole ?? 'N/A'
                } @ ${delta.event.toCompany ?? delta.event.fromCompany})`
              ]
            ),
            useAppAuth
          );
        }
      }
    }
  }

  return {
    scannedChampions,
    detectedEvents,
    signalSource: 'LIVE_API',
    provider: settings.provider,
    warnings
  };
}

/**
 * 1-click "Seed Demo Portfolio" onboarding flow (PRD F1 + Persona D).
 * Creates 3 realistic Jira Renewal tickets, linked open support bugs, and 5 tracked champions.
 */
export async function seedDemoPortfolio(
  projectKey: string,
  useAppAuth = false
): Promise<{
  createdAccounts: AccountRecord[];
  createdSupportIssueKeys: string[];
  totalChampionsSeeded: number;
}> {
  const normalizedProject = projectKey.toUpperCase();
  const createdAccounts: AccountRecord[] = [];
  const createdSupportIssueKeys: string[] = [];
  let totalChampionsSeeded = 0;

  for (const seed of DEMO_PORTFOLIO_SEEDS) {
    const renewalIssue = await createJiraIssue({
      projectKey: normalizedProject,
      summary: seed.issueSummary,
      descriptionDoc: buildAdfDocument(seed.accountName, [
        seed.issueDescription,
        `Tracked ARR: $${seed.arrUsd.toLocaleString('en-US')} | Target Renewal Date: ${isoDateOffset(
          seed.daysUntilRenewal
        )}`
      ]),
      labels: ['churnrelay-renewal', seed.supportQueryTag],
      priorityName: 'Medium',
      useAppAuth
    });

    const accountRecord = await saveAccount({
      issueKey: renewalIssue.key,
      projectKey: normalizedProject,
      accountName: seed.accountName,
      arrUsd: seed.arrUsd,
      renewalDate: isoDateOffset(seed.daysUntilRenewal),
      supportQueryTag: seed.supportQueryTag,
      updatedAt: new Date().toISOString()
    });
    createdAccounts.push(accountRecord);

    for (const bug of seed.sampleSupportBugs) {
      const bugIssue = await createJiraIssue({
        projectKey: normalizedProject,
        summary: bug.summary,
        descriptionDoc: buildAdfDocument(bug.summary, [bug.description]),
        labels: [seed.supportQueryTag, 'customer-escalation'],
        priorityName: bug.priority,
        preferredIssueTypes: ['Bug', 'Task', 'Story'],
        useAppAuth
      });
      createdSupportIssueKeys.push(bugIssue.key);
    }

    for (let i = 0; i < seed.champions.length; i += 1) {
      const ch = seed.champions[i];
      const championRecord: ChampionRecord = {
        id: `champ-${renewalIssue.key.toLowerCase()}-${i + 1}`,
        issueKey: renewalIssue.key,
        fullName: ch.fullName,
        roleTitle: ch.roleTitle,
        companyName: seed.accountName,
        influenceLevel: ch.influenceLevel,
        status: 'ACTIVE',
        linkedinUrl: ch.linkedinUrl,
        signalSource: 'MANUAL',
        lastCheckedAt: new Date().toISOString()
      };
      await saveChampion(championRecord);
      totalChampionsSeeded += 1;
    }
  }

  return {
    createdAccounts,
    createdSupportIssueKeys,
    totalChampionsSeeded
  };
}
