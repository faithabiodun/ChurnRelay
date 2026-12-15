import { describe, expect, it } from 'vitest';
import { computeRenewalRisk } from '../src/engine/riskEngine';
import { buildWarmOutreachDraft, selectExpansionCandidate } from '../src/playbooks/expansionPlaybook';
import { buildSavePlanBullets } from '../src/playbooks/savePlaybook';
import { buildHandoffBriefStorageHtml, escapeHtml } from '../src/services/confluenceService';
import { buildAdfDocument } from '../src/services/jiraService';
import type { AccountRiskContext, ChampionRecord } from '../src/types/models';

const NOW = new Date('2026-12-15T12:00:00Z');

const SAMPLE_CHAMPIONS: ChampionRecord[] = [
  {
    id: 'c1',
    issueKey: 'CS-1',
    fullName: 'Sarah Chen',
    roleTitle: 'VP of Operations',
    companyName: 'Acme Corp',
    influenceLevel: 'PRIMARY_CHAMPION',
    status: 'MOVED_COMPANY',
    previousCompany: 'Acme Corp',
    newCompany: 'Beta Inc',
    newTitle: 'SVP of Operations',
    signalSource: 'SIMULATED',
    lastCheckedAt: NOW.toISOString()
  },
  {
    id: 'c2',
    issueKey: 'CS-1',
    fullName: 'David Park',
    roleTitle: 'Director of RevOps',
    companyName: 'Acme Corp',
    influenceLevel: 'POWER_USER',
    status: 'ACTIVE',
    signalSource: 'MANUAL',
    lastCheckedAt: NOW.toISOString()
  }
];

const SAMPLE_CONTEXT: AccountRiskContext = {
  account: {
    issueKey: 'CS-1',
    projectKey: 'CS',
    accountName: 'Acme Corp',
    arrUsd: 120000,
    renewalDate: '2027-01-29',
    supportQueryTag: 'acme-corp',
    updatedAt: NOW.toISOString()
  },
  champions: SAMPLE_CHAMPIONS,
  recentEvents: [],
  openSupportIssues: [
    {
      key: 'CS-2',
      summary: '[Acme Corp] P1: SSO SAML token refresh failing',
      priority: 'Highest',
      status: 'Open',
      url: '/browse/CS-2'
    }
  ],
  confluenceNotes: [],
  risk: computeRenewalRisk(
    { accountName: 'Acme Corp', arrUsd: 120000, renewalDate: '2027-01-29' },
    SAMPLE_CHAMPIONS,
    [
      {
        key: 'CS-2',
        summary: '[Acme Corp] P1: SSO SAML token refresh failing',
        priority: 'Highest',
        status: 'Open',
        url: '/browse/CS-2'
      }
    ],
    NOW
  )
};

describe('playbooks and content builders', () => {
  it('generates all 5 executive sections in Confluence Champion Handoff Brief XHTML', () => {
    const html = buildHandoffBriefStorageHtml(SAMPLE_CONTEXT, 'Escalate to VP CS before Friday.');
    expect(html).toContain('1. Executive Risk Summary');
    expect(html).toContain('2. Active vs. Departed Stakeholder Map');
    expect(html).toContain('3. Open Jira / JSM Escalations &amp; Blockers');
    expect(html).toContain('4. Recommended 7-Day Save Plan');
    expect(html).toContain('5. Draft Outreach Template');
    expect(html).toContain('6. CSM &amp; Executive Notes');
    expect(html).toContain('Sarah Chen');
    expect(html).toContain('Beta Inc');
    expect(html).toContain('CS-2');
    expect(html).toContain('$120,000');
  });

  it('escapes HTML special characters safely', () => {
    expect(escapeHtml('<script>"test" & \'x\'</script>')).toBe(
      '&lt;script&gt;&quot;test&quot; &amp; &#39;x&#39;&lt;/script&gt;'
    );
  });

  it('builds structured save plan bullets and ADF document', () => {
    const bullets = buildSavePlanBullets(SAMPLE_CONTEXT);
    expect(bullets.some((b) => b.includes('Renewal Risk Score'))).toBe(true);
    expect(bullets.some((b) => b.includes('Sarah Chen'))).toBe(true);
    expect(bullets.some((b) => b.includes('CS-2'))).toBe(true);

    const adf = buildAdfDocument('Save Plan', ['Intro paragraph'], bullets);
    expect(adf.type).toBe('doc');
    expect(adf.version).toBe(1);
    expect(adf.content.length).toBe(3);
  });

  it('selects moved champion and generates personalized warm outreach draft', () => {
    const candidate = selectExpansionCandidate(SAMPLE_CHAMPIONS);
    expect(candidate?.fullName).toBe('Sarah Chen');

    const draft = buildWarmOutreachDraft({
      championName: 'Sarah Chen',
      previousCompany: 'Acme Corp',
      targetCompany: 'Beta Inc',
      targetRole: 'SVP of Operations',
      arrUsd: 120000
    });
    expect(draft).toContain('Congrats on the move to Beta Inc, Sarah!');
    expect(draft).toContain('SVP of Operations');
    expect(draft).toContain('Acme Corp');
  });
});
