import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  DynamicTable,
  EmptyState,
  Heading,
  Inline,
  Label,
  Link,
  LoadingButton,
  Lozenge,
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
  Toggle,
  xcss
} from '@forge/react';
import { callResolver } from './bridgeClient';
import type {
  AppSettingsView,
  ChampionScanResult,
  PortfolioOverview,
  RiskTier,
  SavePlaybookResult,
  SignalProviderType
} from '../types/models';

interface ConfluenceSpaceOption {
  id: string;
  key: string;
  name: string;
}

interface PortfolioPayload {
  overview: PortfolioOverview;
  spaces: ConfluenceSpaceOption[];
  projectKey?: string;
}

const kpiCardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  flexGrow: 1
});

const panelStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width'
});

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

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

const PROVIDER_OPTIONS: Array<{ label: string; value: SignalProviderType }> = [
  { label: 'Demo Simulator (Deterministic — Zero Keys Needed)', value: 'SIMULATOR' },
  { label: 'Monid / findpeople.so (Live BYOK API)', value: 'MONID' },
  { label: 'Apollo.io (Live BYOK API)', value: 'APOLLO' },
  { label: 'Custom Webhook Endpoint (BYOK)', value: 'CUSTOM' }
];

const RISK_FILTER_OPTIONS = [
  { label: 'All Risk Tiers', value: 'ALL' },
  { label: 'Critical (75–100)', value: 'CRITICAL' },
  { label: 'High (55–74)', value: 'HIGH' },
  { label: 'Moderate (30–54)', value: 'MODERATE' },
  { label: 'Healthy (0–29)', value: 'HEALTHY' }
];

const DashboardApp: React.FC = () => {
  const [overview, setOverview] = useState<PortfolioOverview | null>(null);
  const [spaces, setSpaces] = useState<ConfluenceSpaceOption[]>([]);
  const [projectKey, setProjectKey] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [riskFilter, setRiskFilter] = useState<string>('ALL');
  const [banner, setBanner] = useState<{
    appearance: 'information' | 'success' | 'warning' | 'error';
    title: string;
    body: string;
  } | null>(null);

  // Settings form state
  const [provider, setProvider] = useState<SignalProviderType>('SIMULATOR');
  const [customEndpointUrl, setCustomEndpointUrl] = useState('');
  const [defaultSpaceId, setDefaultSpaceId] = useState('');
  const [autoCommentOnMove, setAutoCommentOnMove] = useState(true);
  const [apiKeyInput, setApiKeyInput] = useState('');

  const syncSettings = (s: AppSettingsView) => {
    setProvider(s.provider);
    setCustomEndpointUrl(s.customEndpointUrl ?? '');
    setDefaultSpaceId(s.defaultConfluenceSpaceId ?? '');
    setAutoCommentOnMove(s.autoCommentOnMove);
  };

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    try {
      const res = await callResolver<PortfolioPayload>('getPortfolio');
      setOverview(res.overview);
      setSpaces(res.spaces ?? []);
      setProjectKey(res.projectKey ?? '');
      syncSettings(res.overview.settings);
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Unable to load ChurnRelay Portfolio',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  const handleSeedDemo = async () => {
    setBusyAction('seed-demo');
    try {
      const res = await callResolver<{
        seeded: {
          createdAccounts: Array<{ issueKey: string; accountName: string }>;
          createdSupportIssueKeys: string[];
          totalChampionsSeeded: number;
        };
        overview: PortfolioOverview;
      }>('seedDemo');
      setOverview(res.overview);
      setBanner({
        appearance: 'success',
        title: 'Demo Portfolio Seeded!',
        body: `Created ${res.seeded.createdAccounts.length} Renewal issues (${res.seeded.createdAccounts
          .map((a) => `${a.issueKey} ${a.accountName}`)
          .join(', ')}), ${res.seeded.createdSupportIssueKeys.length} live support bugs, and ${
          res.seeded.totalChampionsSeeded
        } tracked champions.`
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Failed to seed demo portfolio',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunScan = async () => {
    setBusyAction('scan-all');
    try {
      const scan = await callResolver<ChampionScanResult>('runScan');
      await loadPortfolio();
      setBanner({
        appearance: scan.detectedEvents.length > 0 ? 'warning' : 'information',
        title: `Champion Scan Complete (${scan.signalSource === 'LIVE_API' ? 'Live API' : 'Simulated'})`,
        body: `Scanned ${scan.scannedChampions} champion(s). Detected ${scan.detectedEvents.length} move event(s).${
          scan.warnings.length > 0 ? ` ${scan.warnings.join(' ')}` : ''
        }`
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Champion scan failed',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleQuickSimulate = async (issueKey: string) => {
    setBusyAction(`sim-${issueKey}`);
    try {
      await callResolver('simulateMove', { issueKey, preset: 'PRIMARY_DEPARTURE' });
      await loadPortfolio();
      setBanner({
        appearance: 'warning',
        title: `Simulated Primary Champion Departure on ${issueKey}`,
        body: 'Risk score recalculated. Open the Jira ticket or trigger Save Playbook right from the dashboard.'
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: `Simulation failed for ${issueKey}`,
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleQuickSavePlaybook = async (issueKey: string) => {
    setBusyAction(`save-${issueKey}`);
    try {
      const res = await callResolver<{ result: SavePlaybookResult }>('runSavePlaybook', { issueKey });
      await loadPortfolio();
      setBanner({
        appearance: 'success',
        title: `Save Playbook Executed for ${res.result.accountName}`,
        body: `Created ${res.result.savePlanIssueKey}${
          res.result.confluenceBriefUrl ? ` and published Confluence brief (${res.result.confluenceBriefUrl}).` : '.'
        }`
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: `Save Playbook failed for ${issueKey}`,
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveSettings = async () => {
    setBusyAction('save-settings');
    try {
      const updated = await callResolver<AppSettingsView>('updateSettings', {
        provider,
        customEndpointUrl,
        defaultConfluenceSpaceId: defaultSpaceId,
        autoCommentOnMove,
        apiKey: apiKeyInput.trim() ? apiKeyInput.trim() : undefined
      });
      syncSettings(updated);
      setApiKeyInput('');
      if (overview) {
        setOverview({ ...overview, settings: updated });
      }
      setBanner({
        appearance: 'success',
        title: 'Settings saved securely',
        body: `Active signal provider: ${updated.provider}. API keys are stored encrypted inside Forge Secret KVS.`
      });
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Failed to save settings',
        body: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (loading || !overview) {
    return (
      <Box padding="space.400">
        <Inline alignBlock="center" space="space.150">
          <Spinner size="large" />
          <Text>Loading ChurnRelay Portfolio Dashboard...</Text>
        </Inline>
      </Box>
    );
  }

  const filteredAccounts =
    riskFilter === 'ALL'
      ? overview.accounts
      : overview.accounts.filter((a) => a.risk.tier === riskFilter);

  const spaceOptions = [
    { label: 'Auto-detect first available Confluence Space', value: '' },
    ...spaces.map((s) => ({ label: `${s.name} (${s.key})`, value: s.id }))
  ];

  const accountTableHead = {
    cells: [
      { key: 'account', content: 'Account & Issue' },
      { key: 'arr', content: 'ARR' },
      { key: 'renewal', content: 'Renewal' },
      { key: 'risk', content: 'Risk Score' },
      { key: 'champions', content: 'Champions' },
      { key: 'bugs', content: 'Open Bugs' },
      { key: 'actions', content: 'Quick Actions' }
    ]
  };

  const accountTableRows = filteredAccounts.map((ctx) => ({
    key: ctx.account.issueKey,
    cells: [
      {
        key: 'account',
        content: (
          <Stack space="space.025">
            <Text weight="semibold">{ctx.account.accountName}</Text>
            <Link href={`/browse/${ctx.account.issueKey}`} openNewTab>
              {ctx.account.issueKey}
            </Link>
          </Stack>
        )
      },
      { key: 'arr', content: formatUsd(ctx.account.arrUsd) },
      {
        key: 'renewal',
        content: `${ctx.account.renewalDate} (${ctx.risk.daysToRenewal}d)`
      },
      {
        key: 'risk',
        content: (
          <Lozenge appearance={tierAppearance(ctx.risk.tier)} isBold>
            {ctx.risk.tier} · {ctx.risk.score}
          </Lozenge>
        )
      },
      {
        key: 'champions',
        content: `${ctx.risk.activeChampionCount} active / ${ctx.risk.departedChampionCount} moved`
      },
      {
        key: 'bugs',
        content: `${ctx.openSupportIssues.length} open`
      },
      {
        key: 'actions',
        content: (
          <Inline space="space.050">
            <LoadingButton
              appearance="subtle"
              isLoading={busyAction === `sim-${ctx.account.issueKey}`}
              onClick={() => handleQuickSimulate(ctx.account.issueKey)}
            >
              Simulate Move
            </LoadingButton>
            <LoadingButton
              appearance="primary"
              isLoading={busyAction === `save-${ctx.account.issueKey}`}
              onClick={() => handleQuickSavePlaybook(ctx.account.issueKey)}
            >
              Save Playbook
            </LoadingButton>
          </Inline>
        )
      }
    ]
  }));

  const eventTableHead = {
    cells: [
      { key: 'time', content: 'Detected At' },
      { key: 'account', content: 'Account' },
      { key: 'champion', content: 'Champion' },
      { key: 'movement', content: 'Detected Change' },
      { key: 'source', content: 'Signal' },
      { key: 'status', content: 'Playbook' }
    ]
  };

  const eventTableRows = overview.recentEvents.map((ev) => ({
    key: ev.id,
    cells: [
      { key: 'time', content: ev.detectedAt.slice(0, 16).replace('T', ' ') },
      {
        key: 'account',
        content: (
          <Link href={`/browse/${ev.issueKey}`} openNewTab>
            {ev.accountName} ({ev.issueKey})
          </Link>
        )
      },
      { key: 'champion', content: ev.championName },
      {
        key: 'movement',
        content: `${ev.eventType.replace(/_/g, ' ')}: ${ev.fromRole} @ ${ev.fromCompany}${
          ev.toCompany ? ` → ${ev.toRole ?? ''} @ ${ev.toCompany}` : ev.toRole ? ` → ${ev.toRole}` : ''
        }`
      },
      {
        key: 'source',
        content: (
          <Lozenge appearance={ev.signalSource === 'LIVE_API' ? 'success' : 'inprogress'}>
            {ev.signalSource === 'LIVE_API' ? 'Live API' : 'Simulated'}
          </Lozenge>
        )
      },
      {
        key: 'status',
        content: (
          <Lozenge appearance={ev.playbookExecuted ? 'success' : 'moved'}>
            {ev.playbookExecuted ? 'Executed' : 'Pending'}
          </Lozenge>
        )
      }
    ]
  }));

  return (
    <Box padding="space.300">
      <Stack space="space.250">
        {/* Top Header */}
        <Inline spread="space-between" alignBlock="center">
          <Stack space="space.050">
            <Heading as="h2">ChurnRelay — Renewal &amp; Champion Move Radar</Heading>
            <Text>
              Never drop the renewal baton when a customer champion moves. Project: {projectKey || 'All Projects'}
            </Text>
          </Stack>
          <Inline space="space.100">
            <LoadingButton
              appearance="primary"
              isLoading={busyAction === 'seed-demo'}
              onClick={handleSeedDemo}
            >
              Seed Demo Portfolio
            </LoadingButton>
            <LoadingButton
              appearance="default"
              isLoading={busyAction === 'scan-all'}
              onClick={handleRunScan}
            >
              Scan Champions Now
            </LoadingButton>
            <Button appearance="subtle" onClick={() => void loadPortfolio()}>
              Refresh
            </Button>
          </Inline>
        </Inline>

        {banner && (
          <SectionMessage appearance={banner.appearance} title={banner.title}>
            <Text>{banner.body}</Text>
          </SectionMessage>
        )}

        {/* Top KPI Bar */}
        <Inline space="space.200" shouldWrap grow="fill">
          <Box xcss={kpiCardStyle}>
            <Stack space="space.050">
              <Text>Total ARR Tracked</Text>
              <Heading as="h3">{formatUsd(overview.metrics.totalArrTrackedUsd)}</Heading>
              <Text>{overview.metrics.totalTrackedAccounts} accounts monitored</Text>
            </Stack>
          </Box>
          <Box xcss={kpiCardStyle}>
            <Stack space="space.050">
              <Text>ARR at High Risk</Text>
              <Heading as="h3">{formatUsd(overview.metrics.arrAtHighRiskUsd)}</Heading>
              <Text>Risk score 55+ (High / Critical)</Text>
            </Stack>
          </Box>
          <Box xcss={kpiCardStyle}>
            <Stack space="space.050">
              <Text>Active Champion Alerts</Text>
              <Heading as="h3">{overview.metrics.activeChampionAlerts}</Heading>
              <Text>Departed or moved champions</Text>
            </Stack>
          </Box>
          <Box xcss={kpiCardStyle}>
            <Stack space="space.050">
              <Text>Open Warm Expansion Leads</Text>
              <Heading as="h3">{overview.metrics.openWarmExpansionLeads}</Heading>
              <Text>Champions at new target companies</Text>
            </Stack>
          </Box>
        </Inline>

        {/* Dashboard Tabs */}
        <Tabs id="churnrelay-dashboard-tabs">
          <TabList>
            <Tab>Portfolio Radar ({overview.accounts.length})</Tab>
            <Tab>Champion Move Feed ({overview.recentEvents.length})</Tab>
            <Tab>Settings &amp; BYOK API</Tab>
          </TabList>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              {overview.accounts.length === 0 ? (
                <EmptyState
                  header="No customer renewals tracked yet"
                  description="Click 'Seed Demo Portfolio' to populate 3 realistic renewal accounts (Acme Corp, Northstar Labs, Globex Systems), live open support bugs, and 5 customer champions in one click — or attach champions directly from any Jira issue's ChurnRelay Radar panel."
                  primaryAction={
                    <LoadingButton
                      appearance="primary"
                      isLoading={busyAction === 'seed-demo'}
                      onClick={handleSeedDemo}
                    >
                      Seed Demo Portfolio (1-Click)
                    </LoadingButton>
                  }
                />
              ) : (
                <Stack space="space.150">
                  <Inline space="space.150" alignBlock="center">
                    <Label labelFor="risk-filter">Filter by Risk Tier</Label>
                    <Box>
                      <Select
                        inputId="risk-filter"
                        options={RISK_FILTER_OPTIONS}
                        value={RISK_FILTER_OPTIONS.find((o) => o.value === riskFilter)}
                        onChange={(opt) => setRiskFilter(String(opt?.value ?? 'ALL'))}
                      />
                    </Box>
                  </Inline>
                  <DynamicTable
                    head={accountTableHead}
                    rows={accountTableRows}
                    emptyView={<Text>No accounts match the selected risk tier.</Text>}
                  />
                </Stack>
              )}
            </Box>
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              <DynamicTable
                head={eventTableHead}
                rows={eventTableRows}
                emptyView={
                  <Text>
                    No champion move signals recorded yet. Trigger a Simulated Move on any account or run a Live BYOK Champion Scan.
                  </Text>
                }
              />
            </Box>
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Box xcss={panelStyle}>
                <Stack space="space.150">
                  <Heading as="h4">Hybrid Signal Provider &amp; Automation Settings</Heading>
                  <Text>
                    External contact data and API keys are stored strictly in tenant-isolated Forge App Storage (@forge/kvs) and are never pushed to the Teamwork Graph.
                  </Text>

                  <Stack space="space.050">
                    <Label labelFor="settings-provider">People-Enrichment Signal Provider</Label>
                    <Select
                      inputId="settings-provider"
                      options={PROVIDER_OPTIONS}
                      value={PROVIDER_OPTIONS.find((o) => o.value === provider)}
                      onChange={(opt) => {
                        if (opt?.value) setProvider(opt.value as SignalProviderType);
                      }}
                    />
                  </Stack>

                  {provider === 'CUSTOM' && (
                    <Stack space="space.050">
                      <Label labelFor="settings-endpoint">Custom Enrichment Webhook URL</Label>
                      <Textfield
                        id="settings-endpoint"
                        placeholder="https://api.yourdomain.com/v1/champion-check"
                        value={customEndpointUrl}
                        onChange={(e) => setCustomEndpointUrl(e.target.value)}
                      />
                    </Stack>
                  )}

                  {provider !== 'SIMULATOR' && (
                    <Stack space="space.050">
                      <Label labelFor="settings-apikey">
                        BYOK API Key {overview.settings.hasApiKey ? '(Key Saved — leave blank to keep current)' : '(Not Configured)'}
                      </Label>
                      <Textfield
                        id="settings-apikey"
                        type="password"
                        placeholder="Enter provider API key (stored encrypted via kvs.setSecret)"
                        value={apiKeyInput}
                        onChange={(e) => setApiKeyInput(e.target.value)}
                      />
                    </Stack>
                  )}

                  <Stack space="space.050">
                    <Label labelFor="settings-space">Default Confluence Space for Handoff Briefs</Label>
                    <Select
                      inputId="settings-space"
                      options={spaceOptions}
                      value={spaceOptions.find((o) => o.value === defaultSpaceId) ?? spaceOptions[0]}
                      onChange={(opt) => setDefaultSpaceId(String(opt?.value ?? ''))}
                    />
                  </Stack>

                  <Inline space="space.100" alignBlock="center">
                    <Toggle
                      id="settings-autocomment"
                      isChecked={autoCommentOnMove}
                      onChange={(e) => setAutoCommentOnMove(Boolean(e.target.checked))}
                    />
                    <Label labelFor="settings-autocomment">
                      Automatically post Jira comment on renewal tickets when a champion move is detected
                    </Label>
                  </Inline>

                  <LoadingButton
                    appearance="primary"
                    isLoading={busyAction === 'save-settings'}
                    onClick={handleSaveSettings}
                  >
                    Save Settings
                  </LoadingButton>
                </Stack>
              </Box>
            </Box>
          </TabPanel>
        </Tabs>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <DashboardApp />
  </React.StrictMode>
);
