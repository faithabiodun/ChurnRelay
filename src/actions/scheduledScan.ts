import { runChampionScan } from '../playbooks/portfolioService';
import { getSettings } from '../storage/kvsStore';

/**
 * Daily Forge scheduledTrigger handler.
 * Runs live BYOK API champion scans automatically when an external provider is configured.
 * Skips auto-simulation during scheduled runs so demo portfolios stay clean until triggered.
 */
export async function scheduledChampionScanHandler(): Promise<void> {
  const settings = await getSettings();
  if (settings.provider === 'SIMULATOR') {
    console.log(
      '[ChurnRelay] Daily scheduled scan skipped: active provider is Demo Simulator. Configure Monid, Apollo, or Custom Webhook in Settings for automated daily polling.'
    );
    return;
  }

  const result = await runChampionScan({ useAppAuth: true });
  console.log(
    `[ChurnRelay] Scheduled scan complete via ${result.provider}: scanned=${result.scannedChampions}, detectedEvents=${result.detectedEvents.length}, warnings=${result.warnings.length}`
  );
}
