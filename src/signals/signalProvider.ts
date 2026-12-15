import { fetch } from '@forge/api';
import type {
  AccountRecord,
  AppSettings,
  ChampionRecord,
  MoveEvent,
  MoveEventType,
  SimulationPreset
} from '../types/models';
import { SIMULATION_PRESETS } from './demoData';

export interface ExternalProfileSnapshot {
  currentCompany?: string;
  currentTitle?: string;
  departed?: boolean;
}

export interface ChampionDeltaEvaluation {
  changed: boolean;
  eventType?: MoveEventType;
  updatedChampion: ChampionRecord;
  event?: MoveEvent;
}

const SENIORITY_RANK: Array<[RegExp, number]> = [
  [/\b(chief|ceo|coo|cfo|cto|cro|cmo|cio|president)\b/i, 6],
  [/\b(evp|svp|senior vice president|executive vice president)\b/i, 5],
  [/\b(vp|vice president)\b/i, 4],
  [/\b(head of|senior director|sr\.?\s*director)\b/i, 3],
  [/\b(director)\b/i, 2],
  [/\b(manager|lead|principal|staff)\b/i, 1]
];

function normalizeText(value?: string): string {
  return (value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function getSeniorityScore(title?: string): number {
  if (!title) return 0;
  for (const [pattern, rank] of SENIORITY_RANK) {
    if (pattern.test(title)) return rank;
  }
  return 0;
}

function makeEventId(): string {
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Pure diff engine comparing a champion's stored baseline against an external profile snapshot.
 */
export function evaluateProfileChange(
  account: Pick<AccountRecord, 'issueKey' | 'accountName'>,
  champion: ChampionRecord,
  snapshot: ExternalProfileSnapshot,
  signalSource: 'LIVE_API' | 'SIMULATED',
  nowIso: string = new Date().toISOString()
): ChampionDeltaEvaluation {
  const checkedBase: ChampionRecord = {
    ...champion,
    lastCheckedAt: nowIso
  };

  if (snapshot.departed) {
    const updatedChampion: ChampionRecord = {
      ...checkedBase,
      status: 'DEPARTED',
      previousCompany: champion.previousCompany ?? champion.companyName,
      previousTitle: champion.previousTitle ?? champion.roleTitle,
      newTitle: snapshot.currentTitle || 'Departed / In Transition',
      signalSource
    };
    const event: MoveEvent = {
      id: makeEventId(),
      issueKey: account.issueKey,
      accountName: account.accountName,
      championId: champion.id,
      championName: champion.fullName,
      eventType: 'DEPARTED',
      fromRole: champion.roleTitle,
      fromCompany: champion.companyName,
      toRole: updatedChampion.newTitle,
      signalSource,
      detectedAt: nowIso,
      playbookExecuted: false
    };
    return { changed: true, eventType: 'DEPARTED', updatedChampion, event };
  }

  const prevCompanyNorm = normalizeText(champion.companyName);
  const nextCompanyNorm = normalizeText(snapshot.currentCompany);
  const prevTitleNorm = normalizeText(champion.roleTitle);
  const nextTitleNorm = normalizeText(snapshot.currentTitle);

  if (nextCompanyNorm && prevCompanyNorm && nextCompanyNorm !== prevCompanyNorm) {
    const updatedChampion: ChampionRecord = {
      ...checkedBase,
      status: 'MOVED_COMPANY',
      previousCompany: champion.previousCompany ?? champion.companyName,
      previousTitle: champion.previousTitle ?? champion.roleTitle,
      newCompany: snapshot.currentCompany?.trim(),
      newTitle: snapshot.currentTitle?.trim() || champion.roleTitle,
      signalSource
    };
    const event: MoveEvent = {
      id: makeEventId(),
      issueKey: account.issueKey,
      accountName: account.accountName,
      championId: champion.id,
      championName: champion.fullName,
      eventType: 'MOVED_COMPANY',
      fromRole: champion.roleTitle,
      fromCompany: champion.companyName,
      toRole: updatedChampion.newTitle,
      toCompany: updatedChampion.newCompany,
      signalSource,
      detectedAt: nowIso,
      playbookExecuted: false
    };
    return { changed: true, eventType: 'MOVED_COMPANY', updatedChampion, event };
  }

  if (nextTitleNorm && prevTitleNorm && nextTitleNorm !== prevTitleNorm) {
    const prevRank = getSeniorityScore(champion.roleTitle);
    const nextRank = getSeniorityScore(snapshot.currentTitle);
    if (nextRank >= prevRank) {
      const updatedChampion: ChampionRecord = {
        ...checkedBase,
        status: 'PROMOTED',
        previousTitle: champion.previousTitle ?? champion.roleTitle,
        newTitle: snapshot.currentTitle?.trim(),
        roleTitle: snapshot.currentTitle?.trim() || champion.roleTitle,
        signalSource
      };
      const event: MoveEvent = {
        id: makeEventId(),
        issueKey: account.issueKey,
        accountName: account.accountName,
        championId: champion.id,
        championName: champion.fullName,
        eventType: 'PROMOTED',
        fromRole: champion.roleTitle,
        fromCompany: champion.companyName,
        toRole: updatedChampion.newTitle,
        toCompany: champion.companyName,
        signalSource,
        detectedAt: nowIso,
        playbookExecuted: false
      };
      return { changed: true, eventType: 'PROMOTED', updatedChampion, event };
    }
  }

  return {
    changed: false,
    updatedChampion: checkedBase
  };
}

/**
 * Picks the most relevant active champion for a simulation preset and applies the deterministic signal.
 */
export function simulateChampionMove(
  account: Pick<AccountRecord, 'issueKey' | 'accountName'>,
  champions: ChampionRecord[],
  preset: SimulationPreset,
  championId?: string,
  nowIso: string = new Date().toISOString()
): ChampionDeltaEvaluation | undefined {
  const def = SIMULATION_PRESETS[preset];
  if (!def || champions.length === 0) return undefined;

  const target =
    (championId ? champions.find((c) => c.id === championId) : undefined) ??
    champions.find((c) => c.status === 'ACTIVE' && c.influenceLevel === def.targetInfluencePreference) ??
    champions.find((c) => c.status === 'ACTIVE') ??
    champions[0];

  if (!target) return undefined;

  if (def.eventType === 'DEPARTED') {
    return evaluateProfileChange(
      account,
      target,
      { departed: true, currentTitle: def.newTitle },
      'SIMULATED',
      nowIso
    );
  }

  if (def.eventType === 'PROMOTED') {
    return evaluateProfileChange(
      account,
      target,
      { currentCompany: target.companyName, currentTitle: def.newTitle },
      'SIMULATED',
      nowIso
    );
  }

  return evaluateProfileChange(
    account,
    target,
    {
      currentCompany: def.newCompany ?? 'Beta Inc',
      currentTitle: def.newTitle
    },
    'SIMULATED',
    nowIso
  );
}

/**
 * Live BYOK people-enrichment connector supporting Monid, Apollo, or a custom webhook endpoint.
 */
export async function fetchExternalChampionProfile(
  champion: ChampionRecord,
  settings: AppSettings,
  apiKey?: string
): Promise<{ snapshot?: ExternalProfileSnapshot; warning?: string }> {
  if (settings.provider === 'SIMULATOR') {
    return {
      warning: 'Provider is set to Demo Simulator. Switch provider in Settings to run live BYOK API checks.'
    };
  }

  if (!apiKey) {
    return {
      warning: `No API key saved for provider ${settings.provider}. Configure an API key in ChurnRelay Settings.`
    };
  }

  try {
    if (settings.provider === 'MONID') {
      const response = await fetch('https://api.monid.ai/v1/people/enrich', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          name: champion.fullName,
          company: champion.companyName,
          linkedin_url: champion.linkedinUrl
        })
      });
      if (!response.ok) {
        return { warning: `Monid API returned HTTP ${response.status} for ${champion.fullName}.` };
      }
      const payload = (await response.json()) as Record<string, unknown>;
      const data = (payload.data as Record<string, unknown>) ?? payload;
      return {
        snapshot: {
          currentCompany: typeof data.company === 'string' ? data.company : undefined,
          currentTitle: typeof data.title === 'string' ? data.title : undefined,
          departed: data.status === 'departed'
        }
      };
    }

    if (settings.provider === 'APOLLO') {
      const response = await fetch('https://api.apollo.io/api/v1/people/match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Api-Key': apiKey
        },
        body: JSON.stringify({
          name: champion.fullName,
          organization_name: champion.companyName,
          linkedin_url: champion.linkedinUrl
        })
      });
      if (!response.ok) {
        return { warning: `Apollo API returned HTTP ${response.status} for ${champion.fullName}.` };
      }
      const payload = (await response.json()) as {
        person?: { title?: string; organization?: { name?: string } };
      };
      return {
        snapshot: {
          currentCompany: payload.person?.organization?.name,
          currentTitle: payload.person?.title
        }
      };
    }

    if (settings.provider === 'CUSTOM' && settings.customEndpointUrl) {
      const response = await fetch(settings.customEndpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          fullName: champion.fullName,
          roleTitle: champion.roleTitle,
          companyName: champion.companyName,
          linkedinUrl: champion.linkedinUrl
        })
      });
      if (!response.ok) {
        return { warning: `Custom webhook returned HTTP ${response.status} for ${champion.fullName}.` };
      }
      const data = (await response.json()) as ExternalProfileSnapshot;
      return { snapshot: data };
    }

    return { warning: 'Custom provider requires a valid customEndpointUrl in Settings.' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { warning: `External profile lookup failed for ${champion.fullName}: ${message}` };
  }
}
