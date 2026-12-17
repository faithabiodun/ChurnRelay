import { fetch } from '@forge/api';
import type { AppSettings, ChampionRecord } from '../types/models';
import type { ExternalProfileSnapshot } from './signalEngine';

export {
  evaluateProfileChange,
  getSeniorityScore,
  simulateChampionMove,
  type ChampionDeltaEvaluation,
  type ExternalProfileSnapshot
} from './signalEngine';

/**
 * Live BYOK people-enrichment connector supporting Monid, Apollo, or a custom webhook endpoint.
 */
export async function fetchExternalChampionProfile(
  champion: ChampionRecord,
  settings: AppSettings,
  apiKey?: string
): Promise<{ snapshot?: ExternalProfileSnapshot; warning?: string }> {
  if (settings.provider === 'SIMULATOR') {
    return {
      warning: 'Provider is set to Demo Simulator. Switch provider in Settings to run live BYOK API checks.'
    };
  }

  if (!apiKey) {
    return {
      warning: `No API key saved for provider ${settings.provider}. Configure an API key in ChurnRelay Settings.`
    };
  }

  try {
    if (settings.provider === 'MONID') {
      const response = await fetch('https://api.monid.ai/v1/people/enrich', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          name: champion.fullName,
          company: champion.companyName,
          linkedin_url: champion.linkedinUrl
        })
      });
      if (!response.ok) {
        return { warning: `Monid API returned HTTP ${response.status} for ${champion.fullName}.` };
      }
      const payload = (await response.json()) as Record<string, unknown>;
      const data = (payload.data as Record<string, unknown>) ?? payload;
      return {
        snapshot: {
          currentCompany: typeof data.company === 'string' ? data.company : undefined,
          currentTitle: typeof data.title === 'string' ? data.title : undefined,
          departed: data.status === 'departed'
        }
      };
    }

    if (settings.provider === 'APOLLO') {
      const response = await fetch('https://api.apollo.io/api/v1/people/match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Api-Key': apiKey
        },
        body: JSON.stringify({
          name: champion.fullName,
          organization_name: champion.companyName,
          linkedin_url: champion.linkedinUrl
        })
      });
      if (!response.ok) {
        return { warning: `Apollo API returned HTTP ${response.status} for ${champion.fullName}.` };
      }
      const payload = (await response.json()) as {
        person?: { title?: string; organization?: { name?: string } };
      };
      return {
        snapshot: {
          currentCompany: payload.person?.organization?.name,
          currentTitle: payload.person?.title
        }
      };
    }

    if (settings.provider === 'CUSTOM' && settings.customEndpointUrl) {
      const response = await fetch(settings.customEndpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          fullName: champion.fullName,
          roleTitle: champion.roleTitle,
          companyName: champion.companyName,
          linkedinUrl: champion.linkedinUrl
        })
      });
      if (!response.ok) {
        return { warning: `Custom webhook returned HTTP ${response.status} for ${champion.fullName}.` };
      }
      const data = (await response.json()) as ExternalProfileSnapshot;
      return { snapshot: data };
    }

    return { warning: 'Custom provider requires a valid customEndpointUrl in Settings.' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { warning: `External profile lookup failed for ${champion.fullName}: ${message}` };
  }
}
