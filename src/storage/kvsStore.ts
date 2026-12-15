import { kvs, WhereConditions } from '@forge/kvs';
import type {
  AccountRecord,
  AppSettings,
  AppSettingsView,
  ChampionRecord,
  MoveEvent
} from '../types/models';

const ACCOUNT_PREFIX = 'account:';
const CHAMPION_PREFIX = 'champion:';
const EVENT_PREFIX = 'event:';
const SETTINGS_KEY = 'settings:config';
const API_KEY_SECRET = 'secret:provider-api-key';

const DEFAULT_SETTINGS: AppSettings = {
  provider: 'SIMULATOR',
  autoCommentOnMove: true
};

const MAX_TS = 9999999999999;

async function listByPrefix<T>(prefix: string, maxItems = 200): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;

  do {
    const query = kvs
      .query()
      .where('key', WhereConditions.beginsWith(prefix))
      .limit(Math.min(100, maxItems - items.length));

    const page = cursor ? await query.cursor(cursor).getMany() : await query.getMany();
    for (const entry of page.results) {
      if (entry?.value !== undefined && entry?.value !== null) {
        items.push(entry.value as T);
      }
    }
    cursor = page.nextCursor;
  } while (cursor && items.length < maxItems);

  return items;
}

export function accountKey(issueKey: string): string {
  return `${ACCOUNT_PREFIX}${issueKey.toUpperCase()}`;
}

export function championKey(issueKey: string, championId: string): string {
  return `${CHAMPION_PREFIX}${issueKey.toUpperCase()}:${championId}`;
}

export function eventKey(detectedAtIso: string, eventId: string): string {
  const ts = Date.parse(detectedAtIso);
  const safeTs = Number.isNaN(ts) ? Date.now() : ts;
  const reverseTs = String(Math.max(0, MAX_TS - safeTs)).padStart(13, '0');
  return `${EVENT_PREFIX}${reverseTs}:${eventId}`;
}

export async function getAccount(issueKey: string): Promise<AccountRecord | undefined> {
  return kvs.get<AccountRecord>(accountKey(issueKey));
}

export async function saveAccount(record: AccountRecord): Promise<AccountRecord> {
  const normalized: AccountRecord = {
    ...record,
    issueKey: record.issueKey.toUpperCase(),
    projectKey: record.projectKey.toUpperCase(),
    updatedAt: new Date().toISOString()
  };
  await kvs.set(accountKey(normalized.issueKey), normalized);
  return normalized;
}

export async function deleteAccount(issueKey: string): Promise<void> {
  const normalizedKey = issueKey.toUpperCase();
  const champions = await listChampionsForAccount(normalizedKey);
  await Promise.all(champions.map((c) => kvs.delete(championKey(normalizedKey, c.id))));
  await kvs.delete(accountKey(normalizedKey));
}

export async function listAccounts(projectKey?: string): Promise<AccountRecord[]> {
  const accounts = await listByPrefix<AccountRecord>(ACCOUNT_PREFIX, 200);
  if (!projectKey) return accounts;
  const target = projectKey.toUpperCase();
  return accounts.filter((a) => a.projectKey.toUpperCase() === target);
}

export async function listChampionsForAccount(issueKey: string): Promise<ChampionRecord[]> {
  return listByPrefix<ChampionRecord>(`${CHAMPION_PREFIX}${issueKey.toUpperCase()}:`, 100);
}

export async function listAllChampions(): Promise<ChampionRecord[]> {
  return listByPrefix<ChampionRecord>(CHAMPION_PREFIX, 500);
}

export async function saveChampion(champion: ChampionRecord): Promise<ChampionRecord> {
  const normalized: ChampionRecord = {
    ...champion,
    issueKey: champion.issueKey.toUpperCase(),
    lastCheckedAt: champion.lastCheckedAt || new Date().toISOString()
  };
  await kvs.set(championKey(normalized.issueKey, normalized.id), normalized);
  return normalized;
}

export async function deleteChampion(issueKey: string, championId: string): Promise<void> {
  await kvs.delete(championKey(issueKey, championId));
}

export async function recordMoveEvent(event: MoveEvent): Promise<MoveEvent> {
  const normalized: MoveEvent = {
    ...event,
    issueKey: event.issueKey.toUpperCase(),
    detectedAt: event.detectedAt || new Date().toISOString()
  };
  await kvs.set(eventKey(normalized.detectedAt, normalized.id), normalized);
  return normalized;
}

export async function listMoveEvents(limit = 50, issueKey?: string): Promise<MoveEvent[]> {
  const all = await listByPrefix<MoveEvent>(EVENT_PREFIX, Math.max(limit * 2, 100));
  const filtered = issueKey
    ? all.filter((e) => e.issueKey.toUpperCase() === issueKey.toUpperCase())
    : all;
  return filtered.slice(0, limit);
}

export async function markAccountEventsExecuted(issueKey: string): Promise<void> {
  const events = await listByPrefix<MoveEvent>(EVENT_PREFIX, 100);
  const target = issueKey.toUpperCase();
  const matching = events.filter((e) => e.issueKey.toUpperCase() === target && !e.playbookExecuted);
  await Promise.all(
    matching.map((e) =>
      kvs.set(eventKey(e.detectedAt, e.id), {
        ...e,
        playbookExecuted: true
      })
    )
  );
}

export async function getSettings(): Promise<AppSettings> {
  const stored = await kvs.get<AppSettings>(SETTINGS_KEY);
  return {
    ...DEFAULT_SETTINGS,
    ...(stored ?? {})
  };
}

export async function getSettingsView(): Promise<AppSettingsView> {
  const [settings, secret] = await Promise.all([
    getSettings(),
    kvs.getSecret<string>(API_KEY_SECRET)
  ]);
  return {
    ...settings,
    hasApiKey: Boolean(secret && secret.trim().length > 0)
  };
}

export async function saveSettings(
  settings: Partial<AppSettings>,
  apiKey?: string
): Promise<AppSettingsView> {
  const current = await getSettings();
  const updated: AppSettings = {
    ...current,
    ...settings
  };
  await kvs.set(SETTINGS_KEY, updated);

  if (apiKey !== undefined) {
    const trimmed = apiKey.trim();
    if (trimmed.length > 0) {
      await kvs.setSecret(API_KEY_SECRET, trimmed);
    } else {
      await kvs.deleteSecret(API_KEY_SECRET);
    }
  }

  return getSettingsView();
}

export async function getProviderApiKey(): Promise<string | undefined> {
  return kvs.getSecret<string>(API_KEY_SECRET);
}
