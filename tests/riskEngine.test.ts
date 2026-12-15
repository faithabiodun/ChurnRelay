import { describe, expect, it } from 'vitest';
import {
  calculateDaysToRenewal,
  computeRenewalRisk,
  getRiskTier,
  isHighPriorityIssue
} from '../src/engine/riskEngine';
import type { ChampionRecord, OpenSupportIssue } from '../src/types/models';

const NOW = new Date('2026-12-15T12:00:00Z');

function makeChampion(overrides: Partial<ChampionRecord> = {}): ChampionRecord {
  return {
    id: 'champ-1',
    issueKey: 'CS-10',
    fullName: 'Sarah Chen',
    roleTitle: 'VP of Operations',
    companyName: 'Acme Corp',
    influenceLevel: 'PRIMARY_CHAMPION',
    status: 'ACTIVE',
    signalSource: 'MANUAL',
    lastCheckedAt: NOW.toISOString(),
    ...overrides
  };
}

function makeBug(overrides: Partial<OpenSupportIssue> = {}): OpenSupportIssue {
  return {
    key: 'SUP-101',
    summary: 'SSO SAML token refresh timeout',
    priority: 'High',
    status: 'In Progress',
    url: '/browse/SUP-101',
    ...overrides
  };
}

describe('computeRenewalRisk', () => {
  it('computes CRITICAL (93/100) when primary champion leaves, renewal is within 60 days, 2 P1 bugs exist, and account is single-threaded', () => {
    const assessment = computeRenewalRisk(
      { accountName: 'Acme Corp', arrUsd: 120000, renewalDate: '2027-01-29' }, // 45 days
      [
        makeChampion({
          id: 'c1',
          fullName: 'Sarah Chen',
          influenceLevel: 'PRIMARY_CHAMPION',
          status: 'MOVED_COMPANY',
          newCompany: 'Beta Inc',
          newTitle: 'SVP Operations'
        }),
        makeChampion({
          id: 'c2',
          fullName: 'David Park',
          influenceLevel: 'POWER_USER',
          status: 'ACTIVE'
        })
      ],
      [
        makeBug({ key: 'SUP-101', priority: 'Highest' }),
        makeBug({ key: 'SUP-102', priority: 'High' })
      ],
      NOW
    );

    expect(assessment.daysToRenewal).toBe(45);
    expect(assessment.score).toBe(40 + 18 + 20 + 15);
    expect(assessment.tier).toBe('CRITICAL');
    expect(assessment.hasExpansionOpportunity).toBe(true);
    expect(assessment.recommendedAction).toBe('SAVE_AND_EXPANSION');
    expect(assessment.factors).toHaveLength(4);
  });

  it('scores HEALTHY when multi-threaded with 3+ active champions, >90 days to renewal, and no open bugs', () => {
    const assessment = computeRenewalRisk(
      { accountName: 'Northstar Labs', arrUsd: 85000, renewalDate: '2027-06-30' },
      [
        makeChampion({ id: 'c1', fullName: 'Marcus Reid', status: 'PROMOTED', newTitle: 'VP Engineering' }),
        makeChampion({ id: 'c2', fullName: 'Elena Ortiz', status: 'ACTIVE' }),
        makeChampion({ id: 'c3', fullName: 'Liam Patel', status: 'ACTIVE' })
      ],
      [],
      NOW
    );

    expect(assessment.score).toBe(4);
    expect(assessment.tier).toBe('HEALTHY');
    expect(assessment.promotedChampionCount).toBe(1);
    expect(assessment.hasExpansionOpportunity).toBe(true);
    expect(assessment.recommendedAction).toBe('PROMOTION_EXPANSION');
  });

  it('scores executive sponsor exit at +30 and single High bug at +12', () => {
    const assessment = computeRenewalRisk(
      { accountName: 'Globex Systems', arrUsd: 210000, renewalDate: '2027-01-10' }, // 26 days
      [
        makeChampion({
          id: 'c1',
          fullName: 'Maya Lin',
          influenceLevel: 'EXECUTIVE_SPONSOR',
          status: 'DEPARTED'
        }),
        makeChampion({ id: 'c2', fullName: 'Tom Grant', status: 'ACTIVE' }),
        makeChampion({ id: 'c3', fullName: 'Priya Nair', status: 'ACTIVE' })
      ],
      [makeBug({ key: 'SUP-201', priority: 'High' })],
      NOW
    );

    // 30 (exec exit) + 25 (<=30 days) + 12 (1 High bug) + 6 (2 active) = 73 -> HIGH
    expect(assessment.score).toBe(73);
    expect(assessment.tier).toBe('HIGH');
    expect(assessment.recommendedAction).toBe('SAVE_PLAYBOOK');
  });

  it('handles standard-priority open bugs (+6) and 61-90 day renewal window (+10)', () => {
    const assessment = computeRenewalRisk(
      { accountName: 'Umbrella Cloud', arrUsd: 60000, renewalDate: '2027-03-01' }, // 76 days
      [
        makeChampion({ id: 'c1', influenceLevel: 'POWER_USER', status: 'DEPARTED' }),
        makeChampion({ id: 'c2', status: 'ACTIVE' })
      ],
      [makeBug({ key: 'SUP-305', priority: 'Medium' })],
      NOW
    );

    // 15 (power user) + 10 (61-90 days) + 6 (medium bug) + 15 (1 active) = 46 -> MODERATE
    expect(assessment.score).toBe(46);
    expect(assessment.tier).toBe('MODERATE');
    expect(assessment.recommendedAction).toBe('MULTI_THREAD');
  });

  it('handles edge cases for helper utilities', () => {
    expect(calculateDaysToRenewal('invalid-date', NOW)).toBe(999);
    expect(getRiskTier(0)).toBe('HEALTHY');
    expect(getRiskTier(29)).toBe('HEALTHY');
    expect(getRiskTier(30)).toBe('MODERATE');
    expect(getRiskTier(55)).toBe('HIGH');
    expect(getRiskTier(75)).toBe('CRITICAL');
    expect(isHighPriorityIssue('P1')).toBe(true);
    expect(isHighPriorityIssue('Low')).toBe(false);
  });
});
