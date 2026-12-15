export type InfluenceLevel = 'PRIMARY_CHAMPION' | 'EXECUTIVE_SPONSOR' | 'POWER_USER';

export type ChampionStatus = 'ACTIVE' | 'PROMOTED' | 'MOVED_COMPANY' | 'DEPARTED';

export type SignalSource = 'MANUAL' | 'LIVE_API' | 'SIMULATED';

export type MoveEventType = 'MOVED_COMPANY' | 'PROMOTED' | 'DEPARTED';

export type SignalProviderType = 'SIMULATOR' | 'MONID' | 'APOLLO' | 'CUSTOM';

export type SimulationPreset = 'PRIMARY_DEPARTURE' | 'INTERNAL_PROMOTION' | 'EXEC_EXIT';

export type RiskTier = 'HEALTHY' | 'MODERATE' | 'HIGH' | 'CRITICAL';

// Key: account:<issueKey>
export interface AccountRecord {
  issueKey: string;
  projectKey: string;
  accountName: string;
  arrUsd: number;
  renewalDate: string; // ISO YYYY-MM-DD
  supportQueryTag: string;
  confluenceSpaceId?: string;
  confluenceSpaceKey?: string;
  linkedConfluencePageId?: string;
  lastBriefUrl?: string;
  lastSavePlanKey?: string;
  lastExpansionLeadKey?: string;
  updatedAt: string;
}

// Key: champion:<issueKey>:<championId>
export interface ChampionRecord {
  id: string;
  issueKey: string;
  fullName: string;
  roleTitle: string;
  companyName: string;
  influenceLevel: InfluenceLevel;
  status: ChampionStatus;
  linkedinUrl?: string;
  previousTitle?: string;
  previousCompany?: string;
  newCompany?: string;
  newTitle?: string;
  signalSource: SignalSource;
  lastCheckedAt: string;
}

// Key: event:<reverseTimestamp>:<eventId>
export interface MoveEvent {
  id: string;
  issueKey: string;
  accountName: string;
  championId: string;
  championName: string;
  eventType: MoveEventType;
  fromRole: string;
  fromCompany: string;
  toRole?: string;
  toCompany?: string;
  signalSource: 'LIVE_API' | 'SIMULATED';
  detectedAt: string;
  playbookExecuted: boolean;
}

// Key: settings:config (API key stored separately via kvs.setSecret)
export interface AppSettings {
  provider: SignalProviderType;
  customEndpointUrl?: string;
  defaultConfluenceSpaceId?: string;
  autoCommentOnMove: boolean;
}

export interface AppSettingsView extends AppSettings {
  hasApiKey: boolean;
}

export interface OpenSupportIssue {
  key: string;
  summary: string;
  priority: string;
  status: string;
  url: string;
}

export interface ConfluenceReference {
  id: string;
  title: string;
  url: string;
  excerpt?: string;
}

export interface RiskFactor {
  id: 'CHAMPION_MOVE' | 'RENEWAL_URGENCY' | 'SUPPORT_PRESSURE' | 'SINGLE_THREADED';
  label: string;
  points: number;
  maxPoints: number;
  evidence: string;
  relatedIssueKeys?: string[];
}

export interface RiskAssessment {
  score: number;
  tier: RiskTier;
  daysToRenewal: number;
  activeChampionCount: number;
  departedChampionCount: number;
  promotedChampionCount: number;
  hasExpansionOpportunity: boolean;
  factors: RiskFactor[];
  recommendedAction: 'SAVE_AND_EXPANSION' | 'SAVE_PLAYBOOK' | 'PROMOTION_EXPANSION' | 'MULTI_THREAD' | 'MONITOR';
}

export interface AccountRiskContext {
  account: AccountRecord;
  champions: ChampionRecord[];
  recentEvents: MoveEvent[];
  openSupportIssues: OpenSupportIssue[];
  confluenceNotes: ConfluenceReference[];
  risk: RiskAssessment;
}

export interface PortfolioMetrics {
  totalTrackedAccounts: number;
  totalArrTrackedUsd: number;
  arrAtHighRiskUsd: number;
  activeChampionAlerts: number;
  openWarmExpansionLeads: number;
}

export interface PortfolioOverview {
  metrics: PortfolioMetrics;
  accounts: AccountRiskContext[];
  recentEvents: MoveEvent[];
  settings: AppSettingsView;
}

export interface SavePlaybookResult {
  issueKey: string;
  accountName: string;
  labeledAtRisk: boolean;
  commentPosted: boolean;
  savePlanIssueKey: string;
  savePlanIssueUrl: string;
  confluenceBriefTitle: string;
  confluenceBriefUrl?: string;
  confluenceBriefPageId?: string;
  riskScore: number;
  riskTier: RiskTier;
  warnings: string[];
}

export interface ExpansionPlaybookResult {
  sourceIssueKey: string;
  sourceAccountName: string;
  championName: string;
  targetCompany: string;
  targetRole: string;
  expansionIssueKey: string;
  expansionIssueUrl: string;
  outreachDraft: string;
}

export interface ChampionScanResult {
  scannedChampions: number;
  detectedEvents: MoveEvent[];
  signalSource: 'LIVE_API' | 'SIMULATED';
  provider: SignalProviderType;
  warnings: string[];
}
