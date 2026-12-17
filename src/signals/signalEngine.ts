import type {
  AccountRecord,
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
 * Zero platform dependencies — shared between the Atlassian Forge backend and the standalone web app.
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
