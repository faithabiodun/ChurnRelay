import type { InfluenceLevel, SimulationPreset } from '../types/models';

export interface DemoAccountSeed {
  accountName: string;
  issueSummary: string;
  issueDescription: string;
  arrUsd: number;
  daysUntilRenewal: number;
  supportQueryTag: string;
  sampleSupportBugs: Array<{
    summary: string;
    priority: 'Highest' | 'High' | 'Medium';
    description: string;
  }>;
  champions: Array<{
    fullName: string;
    roleTitle: string;
    influenceLevel: InfluenceLevel;
    linkedinUrl?: string;
  }>;
}

export interface SimulationPresetDefinition {
  id: SimulationPreset;
  label: string;
  description: string;
  eventType: 'MOVED_COMPANY' | 'PROMOTED' | 'DEPARTED';
  targetInfluencePreference: InfluenceLevel;
  newCompany?: string;
  newTitle: string;
}

export const SIMULATION_PRESETS: Record<SimulationPreset, SimulationPresetDefinition> = {
  PRIMARY_DEPARTURE: {
    id: 'PRIMARY_DEPARTURE',
    label: 'Primary Champion Departure (Acme → Beta Inc)',
    description: 'Simulates primary champion leaving for Beta Inc as SVP of Operations, creating both renewal risk and a warm expansion lead.',
    eventType: 'MOVED_COMPANY',
    targetInfluencePreference: 'PRIMARY_CHAMPION',
    newCompany: 'Beta Inc',
    newTitle: 'SVP of Operations'
  },
  INTERNAL_PROMOTION: {
    id: 'INTERNAL_PROMOTION',
    label: 'Internal Promotion (Director → VP of Engineering)',
    description: 'Simulates an internal champion promotion — lowers churn risk and opens an executive expansion conversation.',
    eventType: 'PROMOTED',
    targetInfluencePreference: 'PRIMARY_CHAMPION',
    newTitle: 'VP of Engineering'
  },
  EXEC_EXIT: {
    id: 'EXEC_EXIT',
    label: 'Executive Sponsor Exit (Single-Threaded Alert)',
    description: 'Simulates an executive sponsor departure, triggering an urgent single-threaded renewal risk alert.',
    eventType: 'DEPARTED',
    targetInfluencePreference: 'EXECUTIVE_SPONSOR',
    newTitle: 'Departed / In Transition'
  }
};

export const DEMO_PORTFOLIO_SEEDS: DemoAccountSeed[] = [
  {
    accountName: 'Acme Corp',
    issueSummary: 'Renewal: Acme Corp ($120k ARR — Enterprise Platform)',
    issueDescription:
      'Annual Enterprise Platform renewal for Acme Corp. Key workflow automation rollout delivered 38% faster incident triage across 140 seats. Tracked by ChurnRelay.',
    arrUsd: 120000,
    daysUntilRenewal: 45,
    supportQueryTag: 'acme-corp',
    sampleSupportBugs: [
      {
        summary: '[Acme Corp] P1: SSO SAML token refresh failing for EU operations workspace',
        priority: 'Highest',
        description:
          'Customer escalation affecting 45 Acme Corp operations users during peak shift handoff. Blocking QBR sign-off.'
      },
      {
        summary: '[Acme Corp] High: Webhook retry queue stalling on bulk invoice sync',
        priority: 'High',
        description:
          'Intermittent 504 timeouts during end-of-month ERP batch jobs reported by Sarah Chen and David Park.'
      }
    ],
    champions: [
      {
        fullName: 'Sarah Chen',
        roleTitle: 'VP of Operations',
        influenceLevel: 'PRIMARY_CHAMPION',
        linkedinUrl: 'https://www.linkedin.com/in/sarah-chen-ops-demo'
      },
      {
        fullName: 'David Park',
        roleTitle: 'Director of RevOps',
        influenceLevel: 'POWER_USER',
        linkedinUrl: 'https://www.linkedin.com/in/david-park-revops-demo'
      }
    ]
  },
  {
    accountName: 'Northstar Labs',
    issueSummary: 'Renewal: Northstar Labs ($85k ARR — Growth Tier)',
    issueDescription:
      'Annual Growth Tier renewal for Northstar Labs. High adoption across engineering & CS squads; strong candidate for multi-team expansion.',
    arrUsd: 85000,
    daysUntilRenewal: 78,
    supportQueryTag: 'northstar-labs',
    sampleSupportBugs: [
      {
        summary: '[Northstar Labs] Medium: CSV export timezone offset in weekly usage report',
        priority: 'Medium',
        description: 'Minor reporting display mismatch requested ahead of Q2 executive review.'
      }
    ],
    champions: [
      {
        fullName: 'Marcus Reid',
        roleTitle: 'Director of Engineering',
        influenceLevel: 'PRIMARY_CHAMPION',
        linkedinUrl: 'https://www.linkedin.com/in/marcus-reid-eng-demo'
      },
      {
        fullName: 'Elena Ortiz',
        roleTitle: 'Head of Customer Operations',
        influenceLevel: 'EXECUTIVE_SPONSOR',
        linkedinUrl: 'https://www.linkedin.com/in/elena-ortiz-cs-demo'
      }
    ]
  },
  {
    accountName: 'Globex Systems',
    issueSummary: 'Renewal: Globex Systems ($210k ARR — Global Enterprise)',
    issueDescription:
      'Strategic Global Enterprise renewal for Globex Systems covering 320 seats across North America and EMEA. Executive alignment required before procurement freeze.',
    arrUsd: 210000,
    daysUntilRenewal: 28,
    supportQueryTag: 'globex-systems',
    sampleSupportBugs: [
      {
        summary: '[Globex Systems] High: Audit log export latency spikes above 100k rows',
        priority: 'High',
        description: 'Security compliance team needs sub-10s audit export ahead of annual SOC2 renewal.'
      }
    ],
    champions: [
      {
        fullName: 'Maya Lin',
        roleTitle: 'Chief Operating Officer',
        influenceLevel: 'EXECUTIVE_SPONSOR',
        linkedinUrl: 'https://www.linkedin.com/in/maya-lin-coo-demo'
      }
    ]
  }
];

export function isoDateOffset(daysFromNow: number, baseDate: Date = new Date()): string {
  const target = new Date(baseDate.getTime() + daysFromNow * 24 * 60 * 60 * 1000);
  return target.toISOString().slice(0, 10);
}
