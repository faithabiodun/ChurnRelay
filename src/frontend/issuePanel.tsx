import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  Heading,
  Inline,
  Label,
  Link,
  LoadingButton,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Textfield,
  xcss
} from '@forge/react';
import { callResolver } from './bridgeClient';
import type {
  AccountRiskContext,
  ChampionStatus,
  InfluenceLevel,
  RiskTier,
  SavePlaybookResult,
  ExpansionPlaybookResult,
  SimulationPreset
} from '../types/models';

interface ConfluenceSpaceOption {
  id: string;
  key: string;
  name: string;
}

interface IssueContextPayload {
  context: AccountRiskContext;
  spaces: ConfluenceSpaceOption[];
}

const cardStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  padding: 'space.150',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width'
});

const factorRowStyle = xcss({
  backgroundColor: 'elevation.surface',
  padding: 'space.100',
  borderRadius: 'border.radius.100',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width'
});

function tierAppearance(tier: RiskTier): 'removed' | 'moved' | 'inprogress' | 'success' {
  switch (tier) {
    case 'CRITICAL':
      return 'removed';
    case 'HIGH':
      return 'moved';
    case 'MODERATE':
      return 'inprogress';
    default:
      return 'success';
  }
}

function statusAppearance(status: ChampionStatus): 'success' | 'new' | 'removed' | 'moved' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PROMOTED':
      return 'new';
    case 'MOVED_COMPANY':
      return 'removed';
    case 'DEPARTED':
      return 'moved';
  }
}

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

const INFLUENCE_OPTIONS: Array<{ label: string; value: InfluenceLevel }> = [
  { label: 'Primary Champion', value: 'PRIMARY_CHAMPION' },
  { label: 'Executive Sponsor', value: 'EXECUTIVE_SPONSOR' },
  { label: 'Power User', value: 'POWER_USER' }
];

const SIMULATION_OPTIONS: Array<{ label: string; value: SimulationPreset }> = [
  { label: 'Primary Champion Departure (→ Beta Inc)', value: 'PRIMARY_DEPARTURE' },
  { label: 'Internal Promotion (Director → VP Eng)', value: 'INTERNAL_PROMOTION' },
  { label: 'Executive Sponsor Exit (Single-Threaded)', value: 'EXEC_EXIT' }
];

const IssuePanelApp: React.FC = () => {
  const [data, setData] = useState<AccountRiskContext | null>(null);
  const [spaces, setSpaces] = useState<ConfluenceSpaceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    appearance: 'information' | 'success' | 'warning' | 'error';
    title: string;
    body: string;
    linkUrl?: string;
    linkLabel?: string;
  } | null>(null);

  // Add Champion form
  const [champName, setChampName] = useState('');
  const [champRole, setChampRole] = useState('');
  const [champInfluence, setChampInfluence] = useState<InfluenceLevel>('PRIMARY_CHAMPION');
  const [champLinkedin, setChampLinkedin] = useState('');

  // Simulation preset
  const [simPreset, setSimPreset] = useState<SimulationPreset>('PRIMARY_DEPARTURE');

  // Account metadata form
  const [accountName, setAccountName] = useState('');
  const [arrUsd, setArrUsd] = useState('75000');
  const [renewalDate, setRenewalDate] = useState('');
  const [supportTag, setSupportTag] = useState('');
  const [confluenceSpaceId, setConfluenceSpaceId] = useState('');

  const syncAccountFields = (ctx: AccountRiskContext) => {
    setAccountName(ctx.account.accountName);
    setArrUsd(String(ctx.account.arrUsd));
    setRenewalDate(ctx.account.renewalDate);
    setSupportTag(ctx.account.supportQueryTag);
    setConfluenceSpaceId(ctx.account.confluenceSpaceId ?? '');
  };

  const loadContext = useCallback(async () => {
    setLoading(true);
    try {
      const res = await callResolver<IssueContextPayload>('getIssueContext');
      setData(res.context);
      setSpaces(res.spaces ?? []);
      syncAccountFields(res.context);
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Failed to load ChurnRelay context',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  const handleAddChampion = async () => {
    if (!champName.trim()) {
      setBanner({
        appearance: 'warning',
        title: 'Champion name required',
        body: 'Enter a full name before adding a champion to this account.'
      });
      return;
    }
    setBusyAction('add-champion');
    try {
      const updated = await callResolver<AccountRiskContext>('upsertChampion', {
        fullName: champName.trim(),
        roleTitle: champRole.trim() || 'VP of Operations',
        companyName: data?.account.accountName,
        influenceLevel: champInfluence,
        linkedinUrl: champLinkedin.trim() || undefined
      });
      setData(updated);
      setChampName('');
      setChampRole('');
      setChampLinkedin('');
      setBanner({
        appearance: 'success',
        title: 'Champion tracked',
        body: `Added ${champName.trim()} to ${updated.account.accountName}.`
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Could not add champion',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveChampion = async (championId: string, fullName: string) => {
    setBusyAction(`remove-${championId}`);
    try {
      const updated = await callResolver<AccountRiskContext>('removeChampion', { championId });
      setData(updated);
      setBanner({
        appearance: 'information',
        title: 'Champion removed',
        body: `Stopped tracking ${fullName} on this account.`
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Failed to remove champion',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSimulateMove = async () => {
    setBusyAction('simulate');
    try {
      const res = await callResolver<{
        context: AccountRiskContext;
        warning?: string;
      }>('simulateMove', { preset: simPreset });
      setData(res.context);
      setBanner(
        res.warning
          ? {
              appearance: 'warning',
              title: 'Simulation Notice',
              body: res.warning
            }
          : {
              appearance: 'warning',
              title: `Simulated Signal Triggered — Risk ${res.context.risk.score}/100 (${res.context.risk.tier})`,
              body: 'Champion status updated, renewal risk recalculated, and timeline logged.'
            }
      );
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Simulation failed',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunSavePlaybook = async () => {
    setBusyAction('save-playbook');
    try {
      const res = await callResolver<{
        result: SavePlaybookResult;
        context: AccountRiskContext;
      }>('runSavePlaybook', {
        confluenceSpaceId: confluenceSpaceId || undefined
      });
      setData(res.context);
      const warnSuffix =
        res.result.warnings.length > 0 ? ` Notes: ${res.result.warnings.join(' ')}` : '';
      setBanner({
        appearance: 'success',
        title: `Save Playbook Executed (${res.result.savePlanIssueKey})`,
        body: `Flagged renewal At-Risk, created Executive Save Plan ${res.result.savePlanIssueKey}.${warnSuffix}`,
        linkUrl: res.result.confluenceBriefUrl,
        linkLabel: res.result.confluenceBriefUrl ? 'Open Confluence Handoff Brief' : undefined
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Save Playbook failed',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunExpansionPlaybook = async () => {
    setBusyAction('expansion-playbook');
    try {
      const res = await callResolver<{
        result: ExpansionPlaybookResult;
        context: AccountRiskContext;
      }>('runExpansionPlaybook');
      setData(res.context);
      setBanner({
        appearance: 'success',
        title: `Warm Expansion Lead Created (${res.result.expansionIssueKey})`,
        body: `Created expansion ticket for ${res.result.championName} at ${res.result.targetCompany} (${res.result.targetRole}) with tailored outreach draft.`,
        linkUrl: res.result.expansionIssueUrl,
        linkLabel: `View ${res.result.expansionIssueKey}`
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Warm Expansion Playbook failed',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveMetadata = async () => {
    setBusyAction('save-meta');
    try {
      const updated = await callResolver<AccountRiskContext>('saveAccountMetadata', {
        accountName,
        arrUsd: Number(arrUsd),
        renewalDate,
        supportQueryTag: supportTag,
        confluenceSpaceId
      });
      setData(updated);
      syncAccountFields(updated);
      setBanner({
        appearance: 'success',
        title: 'Account settings saved',
        body: `Updated ${updated.account.accountName} renewal tracking metadata.`
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Failed to save account settings',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (loading || !data) {
    return (
      <Inline alignBlock="center" space="space.100">
        <Spinner size="medium" />
        <Text>Loading ChurnRelay Renewal Radar...</Text>
      </Inline>
    );
  }

  const { account, champions, openSupportIssues, confluenceNotes, risk } = data;
  const spaceOptions = [
    { label: 'Auto-detect first Confluence Space', value: '' },
    ...spaces.map((s) => ({ label: `${s.name} (${s.key})`, value: s.id }))
  ];

  return (
    <Stack space="space.200">
      {banner && (
        <SectionMessage appearance={banner.appearance} title={banner.title}>
          <Text>{banner.body}</Text>
          {banner.linkUrl && banner.linkLabel && (
            <Text>
              <Link href={banner.linkUrl} openNewTab>
                {banner.linkLabel}
              </Link>
            </Text>
          )}
        </SectionMessage>
      )}

      {/* Executive Risk Summary Header */}
      <Box xcss={cardStyle}>
        <Stack space="space.150">
          <Inline spread="space-between" alignBlock="center">
            <Stack space="space.050">
              <Heading as="h3">{account.accountName} — Renewal Radar</Heading>
              <Text>
                ARR: {formatUsd(account.arrUsd)} · Renewal: {account.renewalDate} ({risk.daysToRenewal}d) · Active Champions: {risk.activeChampionCount}
              </Text>
            </Stack>
            <Inline space="space.100" alignBlock="center">
              <Lozenge appearance={tierAppearance(risk.tier)} isBold>
                {risk.tier} · {risk.score}/100
              </Lozenge>
            </Inline>
          </Inline>
          <ProgressBar
            ariaLabel="Renewal Risk Score"
            value={Math.max(0.02, Math.min(1, risk.score / 100))}
            appearance={risk.score >= 55 ? 'default' : 'success'}
          />
          <Inline space="space.100" alignBlock="center">
            <LoadingButton
              appearance="primary"
              isLoading={busyAction === 'save-playbook'}
              onClick={handleRunSavePlaybook}
            >
              Execute Save Playbook + Brief
            </LoadingButton>
            <LoadingButton
              appearance="default"
              isLoading={busyAction === 'expansion-playbook'}
              onClick={handleRunExpansionPlaybook}
            >
              Create Warm Expansion Lead
            </LoadingButton>
            {account.lastBriefUrl && (
              <Link href={account.lastBriefUrl} openNewTab>
                Latest Confluence Brief
              </Link>
            )}
          </Inline>
        </Stack>
      </Box>

      <Tabs id="churnrelay-issue-tabs">
        <TabList>
          <Tab>Risk &amp; Evidence</Tab>
          <Tab>Champions ({champions.length})</Tab>
          <Tab>Simulate Signal</Tab>
          <Tab>Account Config</Tab>
        </TabList>

        {/* Tab 1: Risk Factor Breakdown + Live Evidence */}
        <TabPanel>
          <Box paddingBlockStart="space.150">
            <Stack space="space.150">
              {risk.factors.map((factor) => (
                <Box key={factor.id} xcss={factorRowStyle}>
                  <Stack space="space.050">
                    <Inline spread="space-between" alignBlock="center">
                      <Text weight="semibold">{factor.label}</Text>
                      <Badge appearance={factor.points > 0 ? 'important' : 'added'}>
                        +{factor.points} / {factor.maxPoints}
                      </Badge>
                    </Inline>
                    <Text>{factor.evidence}</Text>
                  </Stack>
                </Box>
              ))}

              {openSupportIssues.length > 0 && (
                <Box xcss={cardStyle}>
                  <Stack space="space.100">
                    <Text weight="semibold">Live Open Jira / JSM Escalations ({openSupportIssues.length})</Text>
                    {openSupportIssues.map((issue) => (
                      <Inline key={issue.key} space="space.100" alignBlock="center">
                        <Lozenge appearance={issue.priority === 'Highest' || issue.priority === 'High' ? 'removed' : 'default'}>
                          {issue.priority}
                        </Lozenge>
                        <Link href={issue.url} openNewTab>
                          {issue.key}
                        </Link>
                        <Text>{issue.summary}</Text>
                      </Inline>
                    ))}
                  </Stack>
                </Box>
              )}

              {confluenceNotes.length > 0 && (
                <Box xcss={cardStyle}>
                  <Stack space="space.075">
                    <Text weight="semibold">Linked Confluence Context ({confluenceNotes.length})</Text>
                    {confluenceNotes.map((note) => (
                      <Text key={note.id}>
                        <Link href={note.url} openNewTab>
                          {note.title}
                        </Link>
                      </Text>
                    ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          </Box>
        </TabPanel>

        {/* Tab 2: Champion Roster + Add Form */}
        <TabPanel>
          <Box paddingBlockStart="space.150">
            <Stack space="space.150">
              {champions.length === 0 ? (
                <SectionMessage appearance="information" title="No champions tracked yet">
                  <Text>Add your primary champion or executive sponsor below to activate move detection and risk scoring.</Text>
                </SectionMessage>
              ) : (
                champions.map((champ) => (
                  <Box key={champ.id} xcss={factorRowStyle}>
                    <Inline spread="space-between" alignBlock="center">
                      <Stack space="space.050">
                        <Inline space="space.100" alignBlock="center">
                          <Text weight="semibold">{champ.fullName}</Text>
                          <Lozenge appearance={statusAppearance(champ.status)}>
                            {champ.status.replace(/_/g, ' ')}
                          </Lozenge>
                          <Lozenge appearance="default">
                            {champ.influenceLevel.replace(/_/g, ' ')}
                          </Lozenge>
                          {champ.signalSource !== 'MANUAL' && (
                            <Lozenge appearance={champ.signalSource === 'LIVE_API' ? 'success' : 'inprogress'}>
                              {champ.signalSource === 'LIVE_API' ? 'Live API Signal' : 'Simulated Signal'}
                            </Lozenge>
                          )}
                        </Inline>
                        <Text>
                          {champ.roleTitle} @ {champ.companyName}
                          {champ.newCompany
                            ? ` → Moved to ${champ.newCompany}${champ.newTitle ? ` (${champ.newTitle})` : ''}`
                            : champ.newTitle && champ.status === 'PROMOTED'
                              ? ` → Promoted to ${champ.newTitle}`
                              : ''}
                        </Text>
                      </Stack>
                      <Button
                        appearance="subtle"
                        onClick={() => handleRemoveChampion(champ.id, champ.fullName)}
                      >
                        Remove
                      </Button>
                    </Inline>
                  </Box>
                ))
              )}

              <Box xcss={cardStyle}>
                <Stack space="space.100">
                  <Heading as="h4">Track New Champion</Heading>
                  <Stack space="space.050">
                    <Label labelFor="champ-name">Full Name</Label>
                    <Textfield
                      id="champ-name"
                      placeholder="e.g. Sarah Chen"
                      value={champName}
                      onChange={(e) => setChampName(e.target.value)}
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="champ-role">Role / Title</Label>
                    <Textfield
                      id="champ-role"
                      placeholder="e.g. VP of Operations"
                      value={champRole}
                      onChange={(e) => setChampRole(e.target.value)}
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="champ-influence">Influence Level</Label>
                    <Select
                      inputId="champ-influence"
                      options={INFLUENCE_OPTIONS}
                      value={INFLUENCE_OPTIONS.find((o) => o.value === champInfluence)}
                      onChange={(opt) => {
                        if (opt?.value) setChampInfluence(opt.value as InfluenceLevel);
                      }}
                    />
                  </Stack>
                  <Stack space="space.050">
                    <Label labelFor="champ-linkedin">LinkedIn URL (Optional — stored in Forge KVS only)</Label>
                    <Textfield
                      id="champ-linkedin"
                      placeholder="https://www.linkedin.com/in/..."
                      value={champLinkedin}
                      onChange={(e) => setChampLinkedin(e.target.value)}
                    />
                  </Stack>
                  <LoadingButton
                    appearance="primary"
                    isLoading={busyAction === 'add-champion'}
                    onClick={handleAddChampion}
                  >
                    Add Champion
                  </LoadingButton>
                </Stack>
              </Box>
            </Stack>
          </Box>
        </TabPanel>

        {/* Tab 3: Deterministic Demo Simulator */}
        <TabPanel>
          <Box paddingBlockStart="space.150">
            <Box xcss={cardStyle}>
              <Stack space="space.150">
                <Heading as="h4">Simulate Champion Job-Change Signal</Heading>
                <Text>
                  Trigger a deterministic move event through the exact same risk scoring, Jira comment, Rovo, and Confluence pipeline used by live BYOK People APIs.
                </Text>
                <Stack space="space.050">
                  <Label labelFor="sim-preset">Simulation Preset</Label>
                  <Select
                    inputId="sim-preset"
                    options={SIMULATION_OPTIONS}
                    value={SIMULATION_OPTIONS.find((o) => o.value === simPreset)}
                    onChange={(opt) => {
                      if (opt?.value) setSimPreset(opt.value as SimulationPreset);
                    }}
                  />
                </Stack>
                <LoadingButton
                  appearance="warning"
                  isLoading={busyAction === 'simulate'}
                  onClick={handleSimulateMove}
                >
                  Trigger Simulated Champion Move
                </LoadingButton>
              </Stack>
            </Box>
          </Box>
        </TabPanel>

        {/* Tab 4: Account Metadata */}
        <TabPanel>
          <Box paddingBlockStart="space.150">
            <Box xcss={cardStyle}>
              <Stack space="space.100">
                <Heading as="h4">Renewal &amp; Tracking Metadata</Heading>
                <Stack space="space.050">
                  <Label labelFor="acc-name">Account Name</Label>
                  <Textfield
                    id="acc-name"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                  />
                </Stack>
                <Stack space="space.050">
                  <Label labelFor="acc-arr">Annual Recurring Revenue (USD)</Label>
                  <Textfield
                    id="acc-arr"
                    value={arrUsd}
                    onChange={(e) => setArrUsd(e.target.value)}
                  />
                </Stack>
                <Stack space="space.050">
                  <Label labelFor="acc-renewal">Renewal Date (YYYY-MM-DD)</Label>
                  <Textfield
                    id="acc-renewal"
                    value={renewalDate}
                    onChange={(e) => setRenewalDate(e.target.value)}
                  />
                </Stack>
                <Stack space="space.050">
                  <Label labelFor="acc-tag">Jira / JSM Support Label Tag</Label>
                  <Textfield
                    id="acc-tag"
                    value={supportTag}
                    onChange={(e) => setSupportTag(e.target.value)}
                  />
                </Stack>
                <Stack space="space.050">
                  <Label labelFor="acc-space">Target Confluence Space for Handoff Briefs</Label>
                  <Select
                    inputId="acc-space"
                    options={spaceOptions}
                    value={spaceOptions.find((o) => o.value === confluenceSpaceId) ?? spaceOptions[0]}
                    onChange={(opt) => setConfluenceSpaceId(String(opt?.value ?? ''))}
                  />
                </Stack>
                <LoadingButton
                  appearance="primary"
                  isLoading={busyAction === 'save-meta'}
                  onClick={handleSaveMetadata}
                >
                  Save Account Metadata
                </LoadingButton>
              </Stack>
            </Box>
          </Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <IssuePanelApp />
  </React.StrictMode>
);
