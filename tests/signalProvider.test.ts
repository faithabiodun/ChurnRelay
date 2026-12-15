import { describe, expect, it } from 'vitest';
import {
  evaluateProfileChange,
  getSeniorityScore,
  simulateChampionMove
} from '../src/signals/signalProvider';
import type { ChampionRecord } from '../src/types/models';

const NOW_ISO = '2026-12-15T12:00:00.000Z';

const BASE_ACCOUNT = {
  issueKey: 'CS-1',
  accountName: 'Acme Corp'
};

const SARAH: ChampionRecord = {
  id: 'champ-1',
  issueKey: 'CS-1',
  fullName: 'Sarah Chen',
  roleTitle: 'VP of Operations',
  companyName: 'Acme Corp',
  influenceLevel: 'PRIMARY_CHAMPION',
  status: 'ACTIVE',
  signalSource: 'MANUAL',
  lastCheckedAt: NOW_ISO
};

const MARCUS: ChampionRecord = {
  id: 'champ-2',
  issueKey: 'CS-2',
  fullName: 'Marcus Reid',
  roleTitle: 'Director of Engineering',
  companyName: 'Northstar Labs',
  influenceLevel: 'PRIMARY_CHAMPION',
  status: 'ACTIVE',
  signalSource: 'MANUAL',
  lastCheckedAt: NOW_ISO
};

describe('signalProvider', () => {
  it('detects MOVED_COMPANY when external profile reports a different employer', () => {
    const res = evaluateProfileChange(
      BASE_ACCOUNT,
      SARAH,
      { currentCompany: 'Beta Inc', currentTitle: 'SVP of Operations' },
      'LIVE_API',
      NOW_ISO
    );

    expect(res.changed).toBe(true);
    expect(res.eventType).toBe('MOVED_COMPANY');
    expect(res.updatedChampion.status).toBe('MOVED_COMPANY');
    expect(res.updatedChampion.newCompany).toBe('Beta Inc');
    expect(res.updatedChampion.newTitle).toBe('SVP of Operations');
    expect(res.event?.signalSource).toBe('LIVE_API');
    expect(res.event?.toCompany).toBe('Beta Inc');
  });

  it('detects PROMOTED when seniority increases within the same company', () => {
    const res = evaluateProfileChange(
      { issueKey: 'CS-2', accountName: 'Northstar Labs' },
      MARCUS,
      { currentCompany: 'Northstar Labs', currentTitle: 'VP of Engineering' },
      'LIVE_API',
      NOW_ISO
    );

    expect(res.changed).toBe(true);
    expect(res.eventType).toBe('PROMOTED');
    expect(res.updatedChampion.status).toBe('PROMOTED');
    expect(res.updatedChampion.roleTitle).toBe('VP of Engineering');
    expect(res.updatedChampion.previousTitle).toBe('Director of Engineering');
  });

  it('detects NO_CHANGE when company and title are unchanged (case/punctuation insensitive)', () => {
    const res = evaluateProfileChange(
      BASE_ACCOUNT,
      SARAH,
      { currentCompany: '  acme corp. ', currentTitle: 'VP of Operations' },
      'LIVE_API',
      NOW_ISO
    );

    expect(res.changed).toBe(false);
    expect(res.event).toBeUndefined();
  });

  it('simulates PRIMARY_DEPARTURE, INTERNAL_PROMOTION, and EXEC_EXIT deterministically', () => {
    const dep = simulateChampionMove(BASE_ACCOUNT, [SARAH], 'PRIMARY_DEPARTURE', undefined, NOW_ISO);
    expect(dep?.changed).toBe(true);
    expect(dep?.eventType).toBe('MOVED_COMPANY');
    expect(dep?.updatedChampion.newCompany).toBe('Beta Inc');
    expect(dep?.event?.signalSource).toBe('SIMULATED');

    const promo = simulateChampionMove(
      { issueKey: 'CS-2', accountName: 'Northstar Labs' },
      [MARCUS],
      'INTERNAL_PROMOTION',
      undefined,
      NOW_ISO
    );
    expect(promo?.changed).toBe(true);
    expect(promo?.eventType).toBe('PROMOTED');
    expect(promo?.updatedChampion.newTitle).toBe('VP of Engineering');

    const exit = simulateChampionMove(BASE_ACCOUNT, [SARAH], 'EXEC_EXIT', undefined, NOW_ISO);
    expect(exit?.changed).toBe(true);
    expect(exit?.eventType).toBe('DEPARTED');
    expect(exit?.updatedChampion.status).toBe('DEPARTED');
  });

  it('ranks executive seniority levels accurately', () => {
    expect(getSeniorityScore('Chief Operating Officer')).toBeGreaterThan(
      getSeniorityScore('SVP of Operations')
    );
    expect(getSeniorityScore('SVP of Operations')).toBeGreaterThan(
      getSeniorityScore('VP of Engineering')
    );
    expect(getSeniorityScore('VP of Engineering')).toBeGreaterThan(
      getSeniorityScore('Director of Engineering')
    );
  });
});
