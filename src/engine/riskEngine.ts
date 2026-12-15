import type {
  AccountRecord,
  ChampionRecord,
  OpenSupportIssue,
  RiskAssessment,
  RiskFactor,
  RiskTier
} from '../types/models';

const HIGH_PRIORITY_NAMES = new Set(['highest', 'high', 'blocker', 'critical', 'p0', 'p1']);

export function calculateDaysToRenewal(renewalDateIso: string, now: Date = new Date()): number {
  const parsed = new Date(`${renewalDateIso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return 999;
  }
  const startOfTodayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffMs = parsed.getTime() - startOfTodayUtc;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getRiskTier(score: number): RiskTier {
  if (score >= 75) return 'CRITICAL';
  if (score >= 55) return 'HIGH';
  if (score >= 30) return 'MODERATE';
  return 'HEALTHY';
}

export function isHighPriorityIssue(priority: string): boolean {
  return HIGH_PRIORITY_NAMES.has(priority.trim().toLowerCase());
}

/**
 * Transparent 0-100 Contextual Renewal Risk Scoring Engine.
 *
 * Weights (matching PRD F3):
 *  - Champion Move Severity:   max 40 pts
 *  - Renewal Urgency:          max 25 pts
 *  - Open Support/Bug Pressure: max 20 pts
 *  - Single-Threaded Exposure: max 15 pts
 */
export function computeRenewalRisk(
  account: Pick<AccountRecord, 'accountName' | 'renewalDate' | 'arrUsd'>,
  champions: ChampionRecord[],
  openSupportIssues: OpenSupportIssue[],
  now: Date = new Date()
): RiskAssessment {
  const daysToRenewal = calculateDaysToRenewal(account.renewalDate, now);

  const activeChampions = champions.filter((c) => c.status === 'ACTIVE' || c.status === 'PROMOTED');
  const departedOrMoved = champions.filter(
    (c) => c.status === 'MOVED_COMPANY' || c.status === 'DEPARTED'
  );
  const promotedChampions = champions.filter((c) => c.status === 'PROMOTED');
  const movedWithNewCompany = champions.filter(
    (c) => c.status === 'MOVED_COMPANY' && Boolean(c.newCompany)
  );

  // 1. Champion Move Severity (max 40 pts)
  let movePoints = 0;
  let moveEvidence = 'No champion departures detected.';
  const primaryDeparted = departedOrMoved.find((c) => c.influenceLevel === 'PRIMARY_CHAMPION');
  const execDeparted = departedOrMoved.find((c) => c.influenceLevel === 'EXECUTIVE_SPONSOR');
  const powerUserDeparted = departedOrMoved.find((c) => c.influenceLevel === 'POWER_USER');

  if (primaryDeparted) {
    movePoints = 40;
    const destination = primaryDeparted.newCompany
      ? ` to ${primaryDeparted.newCompany}${primaryDeparted.newTitle ? ` (${primaryDeparted.newTitle})` : ''}`
      : '';
    moveEvidence = `Primary Champion ${primaryDeparted.fullName} ${
      primaryDeparted.status === 'MOVED_COMPANY' ? `moved${destination}` : 'departed the company'
    }.`;
  } else if (execDeparted) {
    movePoints = 30;
    const destination = execDeparted.newCompany ? ` to ${execDeparted.newCompany}` : '';
    moveEvidence = `Executive Sponsor ${execDeparted.fullName} ${
      execDeparted.status === 'MOVED_COMPANY' ? `moved${destination}` : 'departed'
    }.`;
  } else if (powerUserDeparted) {
    movePoints = 15;
    moveEvidence = `Power User ${powerUserDeparted.fullName} left the account.`;
  } else if (promotedChampions.length > 0) {
    movePoints = 0;
    const promoted = promotedChampions[0];
    moveEvidence = `${promoted.fullName} was promoted to ${promoted.newTitle ?? promoted.roleTitle} (positive expansion signal).`;
  }

  // 2. Renewal Urgency (max 25 pts)
  let urgencyPoints = 4;
  let urgencyEvidence = `Renewal in ${daysToRenewal} days (> 90-day horizon).`;
  if (daysToRenewal <= 0) {
    urgencyPoints = 25;
    urgencyEvidence = `Renewal is overdue or due today (${account.renewalDate}).`;
  } else if (daysToRenewal <= 30) {
    urgencyPoints = 25;
    urgencyEvidence = `Renewal due in ${daysToRenewal} days (<= 30-day critical window).`;
  } else if (daysToRenewal <= 60) {
    urgencyPoints = 18;
    urgencyEvidence = `Renewal due in ${daysToRenewal} days (31–60 day window).`;
  } else if (daysToRenewal <= 90) {
    urgencyPoints = 10;
    urgencyEvidence = `Renewal due in ${daysToRenewal} days (61–90 day window).`;
  }

  // 3. Open Support / Bug Pressure (max 20 pts)
  const highPriorityBugs = openSupportIssues.filter((issue) => isHighPriorityIssue(issue.priority));
  let supportPoints = 0;
  let supportEvidence = 'No open support bugs or escalations linked to this account.';
  if (highPriorityBugs.length >= 2) {
    supportPoints = 20;
    supportEvidence = `${highPriorityBugs.length} open High/Highest priority Jira issues (${highPriorityBugs
      .slice(0, 3)
      .map((i) => i.key)
      .join(', ')}).`;
  } else if (highPriorityBugs.length === 1) {
    supportPoints = 12;
    supportEvidence = `1 open High/Highest priority Jira issue (${highPriorityBugs[0].key}: ${highPriorityBugs[0].summary}).`;
  } else if (openSupportIssues.length > 0) {
    supportPoints = 6;
    supportEvidence = `${openSupportIssues.length} open standard-priority support issue(s) (${openSupportIssues
      .slice(0, 3)
      .map((i) => i.key)
      .join(', ')}).`;
  }

  // 4. Single-Threaded Exposure (max 15 pts)
  const activeCount = activeChampions.length;
  let threadingPoints = 0;
  let threadingEvidence = `${activeCount} active stakeholders engaged (well multi-threaded).`;
  if (activeCount <= 1) {
    threadingPoints = 15;
    threadingEvidence =
      activeCount === 0
        ? '0 active champions remaining — account is completely unthreaded.'
        : `Single-threaded: only 1 active champion remaining (${activeChampions[0].fullName}).`;
  } else if (activeCount === 2) {
    threadingPoints = 6;
    threadingEvidence = 'Moderately threaded: 2 active champions remaining.';
  }

  const factors: RiskFactor[] = [
    {
      id: 'CHAMPION_MOVE',
      label: 'Champion Move Severity',
      points: movePoints,
      maxPoints: 40,
      evidence: moveEvidence
    },
    {
      id: 'RENEWAL_URGENCY',
      label: 'Renewal Urgency',
      points: urgencyPoints,
      maxPoints: 25,
      evidence: urgencyEvidence
    },
    {
      id: 'SUPPORT_PRESSURE',
      label: 'Open Support / Bug Pressure',
      points: supportPoints,
      maxPoints: 20,
      evidence: supportEvidence,
      relatedIssueKeys: openSupportIssues.map((i) => i.key)
    },
    {
      id: 'SINGLE_THREADED',
      label: 'Single-Threaded Exposure',
      points: threadingPoints,
      maxPoints: 15,
      evidence: threadingEvidence
    }
  ];

  const totalScore = Math.min(100, factors.reduce((sum, f) => sum + f.points, 0));
  const tier = getRiskTier(totalScore);
  const hasExpansionOpportunity = movedWithNewCompany.length > 0 || promotedChampions.length > 0;

  let recommendedAction: RiskAssessment['recommendedAction'] = 'MONITOR';
  if ((tier === 'CRITICAL' || tier === 'HIGH') && movedWithNewCompany.length > 0) {
    recommendedAction = 'SAVE_AND_EXPANSION';
  } else if (tier === 'CRITICAL' || tier === 'HIGH') {
    recommendedAction = 'SAVE_PLAYBOOK';
  } else if (promotedChampions.length > 0) {
    recommendedAction = 'PROMOTION_EXPANSION';
  } else if (activeCount <= 1 && daysToRenewal <= 90) {
    recommendedAction = 'MULTI_THREAD';
  }

  return {
    score: totalScore,
    tier,
    daysToRenewal,
    activeChampionCount: activeCount,
    departedChampionCount: departedOrMoved.length,
    promotedChampionCount: promotedChampions.length,
    hasExpansionOpportunity,
    factors,
    recommendedAction
  };
}
