import {
  addIssueComment,
  addIssueLabel,
  buildAdfDocument,
  createJiraIssue
} from '../services/jiraService';
import { publishChampionHandoffBrief } from '../services/confluenceService';
import {
  getSettings,
  markAccountEventsExecuted,
  saveAccount
} from '../storage/kvsStore';
import type { AccountRiskContext, SavePlaybookResult } from '../types/models';

export function buildSavePlanBullets(context: AccountRiskContext): string[] {
  const { account, champions, openSupportIssues, risk } = context;
  const departed = champions
    .filter((c) => c.status === 'MOVED_COMPANY' || c.status === 'DEPARTED')
    .map((c) => `${c.fullName} (${c.roleTitle}${c.newCompany ? ` → ${c.newCompany}` : ''})`);

  const bullets: string[] = [
    `Renewal Risk Score: ${risk.score}/100 (${risk.tier}) — ARR at stake: $${Math.round(
      account.arrUsd
    ).toLocaleString('en-US')} — Renewal Date: ${account.renewalDate} (${risk.daysToRenewal} days remaining)`,
    `Departed / Moved Champions: ${departed.length > 0 ? departed.join(', ') : 'None recorded'}`,
    `Active Stakeholders Remaining: ${risk.activeChampionCount}`
  ];

  for (const factor of risk.factors) {
    bullets.push(`${factor.label} (+${factor.points}/${factor.maxPoints} pts): ${factor.evidence}`);
  }

  if (openSupportIssues.length > 0) {
    bullets.push(
      `Open Escalations to Resolve: ${openSupportIssues
        .slice(0, 5)
        .map((b) => `${b.key} [${b.priority}] ${b.summary}`)
        .join(' | ')}`
    );
  }

  return bullets;
}

export async function executeSavePlaybook(params: {
  context: AccountRiskContext;
  confluenceSpaceId?: string;
  customNotes?: string;
  useAppAuth?: boolean;
}): Promise<SavePlaybookResult> {
  const { context, customNotes, useAppAuth = false } = params;
  const { account, risk } = context;
  const warnings: string[] = [];
  const settings = await getSettings();

  // 1. Flag the renewal issue with `churn-at-risk`
  const labeledAtRisk = await addIssueLabel(account.issueKey, 'churn-at-risk', useAppAuth);
  if (!labeledAtRisk) {
    warnings.push(`Could not add label "churn-at-risk" to ${account.issueKey}.`);
  }

  // 2. Publish Confluence Champion Handoff Brief (graceful degradation if Confluence is unavailable)
  let confluenceBriefUrl: string | undefined;
  let confluenceBriefPageId: string | undefined;
  let confluenceBriefTitle = `Champion Handoff Brief — ${account.accountName}`;

  try {
    const brief = await publishChampionHandoffBrief({
      context,
      preferredSpaceId: params.confluenceSpaceId || settings.defaultConfluenceSpaceId,
      customNotes,
      useAppAuth
    });
    confluenceBriefUrl = brief.url;
    confluenceBriefPageId = brief.id;
    confluenceBriefTitle = brief.title;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnings.push(`Confluence Handoff Brief skipped: ${message}`);
  }

  // 3. Create High-priority "Executive Save Plan" Jira task
  const bullets = buildSavePlanBullets(context);
  const savePlanParagraphs = [
    `Triggered automatically by ChurnRelay Save Playbook for ${account.accountName} (linked renewal issue: ${account.issueKey}).`,
    confluenceBriefUrl
      ? `Confluence Champion Handoff Brief published at: ${confluenceBriefUrl}`
      : 'Confluence Handoff Brief could not be auto-published; review warnings on the renewal issue.'
  ];
  if (customNotes?.trim()) {
    savePlanParagraphs.push(`Additional Context: ${customNotes.trim()}`);
  }

  const savePlanTask = await createJiraIssue({
    projectKey: account.projectKey,
    summary: `Executive Save Plan: ${account.accountName} (${account.issueKey} — Risk ${risk.score}/100)`,
    descriptionDoc: buildAdfDocument(
      `Executive Save Plan — ${account.accountName}`,
      savePlanParagraphs,
      bullets
    ),
    labels: ['churn-save-plan', 'churnrelay', account.supportQueryTag].filter(Boolean),
    priorityName: 'High',
    useAppAuth
  });

  // 4. Post summary comment onto the original renewal Jira ticket
  const commentParagraphs = [
    `ChurnRelay executed the Renewal Save Playbook for ${account.accountName}.`,
    `Executive Save Plan created: ${savePlanTask.key} (${savePlanTask.url})`,
    confluenceBriefUrl
      ? `Confluence Champion Handoff Brief: ${confluenceBriefUrl}`
      : 'Confluence Handoff Brief: not published (check Confluence permissions or space settings).'
  ];
  const commentPosted = await addIssueComment(
    account.issueKey,
    buildAdfDocument(
      `ChurnRelay Save Playbook Executed — Risk ${risk.score}/100 (${risk.tier})`,
      commentParagraphs,
      bullets
    ),
    useAppAuth
  );
  if (!commentPosted) {
    warnings.push(`Could not post summary comment to ${account.issueKey}.`);
  }

  // 5. Persist references back to KVS & mark move events as handled
  await Promise.all([
    saveAccount({
      ...account,
      lastBriefUrl: confluenceBriefUrl ?? account.lastBriefUrl,
      linkedConfluencePageId: confluenceBriefPageId ?? account.linkedConfluencePageId,
      lastSavePlanKey: savePlanTask.key
    }),
    markAccountEventsExecuted(account.issueKey)
  ]);

  return {
    issueKey: account.issueKey,
    accountName: account.accountName,
    labeledAtRisk,
    commentPosted,
    savePlanIssueKey: savePlanTask.key,
    savePlanIssueUrl: savePlanTask.url,
    confluenceBriefTitle,
    confluenceBriefUrl,
    confluenceBriefPageId,
    riskScore: risk.score,
    riskTier: risk.tier,
    warnings
  };
}
