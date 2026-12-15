import api, { route } from '@forge/api';
import type { OpenSupportIssue } from '../types/models';

export interface AdfDocument {
  type: 'doc';
  version: 1;
  content: Array<Record<string, unknown>>;
}

export interface JiraIssueDetails {
  key: string;
  projectKey: string;
  summary: string;
  status: string;
  labels: string[];
  url: string;
}

export interface CreatedJiraIssue {
  id: string;
  key: string;
  url: string;
}

function getRequester(useAppAuth: boolean) {
  return useAppAuth ? api.asApp() : api.asUser();
}

export function buildAdfParagraph(text: string): Record<string, unknown> {
  return {
    type: 'paragraph',
    content: [{ type: 'text', text }]
  };
}

export function buildAdfHeading(text: string, level = 3): Record<string, unknown> {
  return {
    type: 'heading',
    attrs: { level },
    content: [{ type: 'text', text }]
  };
}

export function buildAdfBulletList(items: string[]): Record<string, unknown> {
  return {
    type: 'bulletList',
    content: items.map((item) => ({
      type: 'listItem',
      content: [buildAdfParagraph(item)]
    }))
  };
}

export function buildAdfDocument(
  title: string,
  paragraphs: string[],
  bullets: string[] = []
): AdfDocument {
  const content: Array<Record<string, unknown>> = [buildAdfHeading(title, 3)];
  for (const p of paragraphs) {
    if (p.trim()) content.push(buildAdfParagraph(p));
  }
  if (bullets.length > 0) {
    content.push(buildAdfBulletList(bullets));
  }
  return {
    type: 'doc',
    version: 1,
    content
  };
}

export async function getJiraIssue(
  issueKey: string,
  useAppAuth = false
): Promise<JiraIssueDetails | undefined> {
  try {
    const res = await getRequester(useAppAuth).requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,project,status,labels`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      key: string;
      self?: string;
      fields?: {
        summary?: string;
        project?: { key?: string };
        status?: { name?: string };
        labels?: string[];
      };
    };
    const baseUrl = extractSiteOrigin(data.self);
    return {
      key: data.key,
      projectKey: data.fields?.project?.key ?? issueKey.split('-')[0],
      summary: data.fields?.summary ?? issueKey,
      status: data.fields?.status?.name ?? 'Open',
      labels: data.fields?.labels ?? [],
      url: baseUrl ? `${baseUrl}/browse/${data.key}` : `/browse/${data.key}`
    };
  } catch {
    return undefined;
  }
}

export function extractSiteOrigin(selfUrl?: string): string {
  if (!selfUrl) return '';
  try {
    const parsed = new URL(selfUrl);
    return parsed.origin;
  } catch {
    return '';
  }
}

export async function queryOpenSupportIssues(
  supportQueryTag: string,
  accountName: string,
  excludeIssueKey?: string,
  useAppAuth = false
): Promise<OpenSupportIssue[]> {
  const safeTag = supportQueryTag.replace(/["\\]/g, '').trim();
  const safeName = accountName.replace(/["\\]/g, '').trim();
  if (!safeTag && !safeName) return [];

  const clauses: string[] = [];
  if (safeTag) clauses.push(`labels = "${safeTag}"`);
  if (safeName) clauses.push(`summary ~ "${safeName}"`);

  let jql = `(${clauses.join(' OR ')}) AND statusCategory != Done`;
  if (excludeIssueKey) {
    jql += ` AND key != "${excludeIssueKey}"`;
  }
  jql += ' ORDER BY priority DESC, updated DESC';

  try {
    const res = await getRequester(useAppAuth).requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        jql,
        maxResults: 10,
        fields: ['summary', 'priority', 'status', 'issuetype']
      })
    });

    if (!res.ok) return [];
    const data = (await res.json()) as {
      issues?: Array<{
        key: string;
        self?: string;
        fields?: {
          summary?: string;
          priority?: { name?: string };
          status?: { name?: string };
        };
      }>;
    };

    return (data.issues ?? []).map((issue) => {
      const origin = extractSiteOrigin(issue.self);
      return {
        key: issue.key,
        summary: issue.fields?.summary ?? 'Untitled Issue',
        priority: issue.fields?.priority?.name ?? 'Medium',
        status: issue.fields?.status?.name ?? 'Open',
        url: origin ? `${origin}/browse/${issue.key}` : `/browse/${issue.key}`
      };
    });
  } catch {
    return [];
  }
}

async function resolveProjectIssueTypeId(
  projectKey: string,
  preferredNames: string[],
  useAppAuth = false
): Promise<{ id?: string; name: string }> {
  try {
    const res = await getRequester(useAppAuth).requestJira(
      route`/rest/api/3/project/${projectKey}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return { name: preferredNames[0] ?? 'Task' };
    const project = (await res.json()) as {
      issueTypes?: Array<{ id: string; name: string; subtask?: boolean }>;
    };
    const standardTypes = (project.issueTypes ?? []).filter((t) => !t.subtask);
    for (const pref of preferredNames) {
      const match = standardTypes.find((t) => t.name.toLowerCase() === pref.toLowerCase());
      if (match) return { id: match.id, name: match.name };
    }
    if (standardTypes[0]) {
      return { id: standardTypes[0].id, name: standardTypes[0].name };
    }
  } catch {
    // Fallback to Task name below
  }
  return { name: preferredNames[0] ?? 'Task' };
}

export async function createJiraIssue(params: {
  projectKey: string;
  summary: string;
  descriptionDoc: AdfDocument;
  labels?: string[];
  priorityName?: string;
  preferredIssueTypes?: string[];
  useAppAuth?: boolean;
}): Promise<CreatedJiraIssue> {
  const useAppAuth = params.useAppAuth ?? false;
  const issueType = await resolveProjectIssueTypeId(
    params.projectKey,
    params.preferredIssueTypes ?? ['Task', 'Story', 'Bug'],
    useAppAuth
  );

  const fields: Record<string, unknown> = {
    project: { key: params.projectKey },
    summary: params.summary,
    description: params.descriptionDoc,
    issuetype: issueType.id ? { id: issueType.id } : { name: issueType.name }
  };

  if (params.labels && params.labels.length > 0) {
    fields.labels = params.labels;
  }
  if (params.priorityName) {
    fields.priority = { name: params.priorityName };
  }

  let res = await getRequester(useAppAuth).requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ fields })
  });

  // Some Jira project templates omit the priority field from Create screen; retry cleanly without priority.
  if (!res.ok && fields.priority) {
    delete fields.priority;
    res = await getRequester(useAppAuth).requestJira(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ fields })
    });
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create Jira issue in ${params.projectKey}: HTTP ${res.status} ${errText}`);
  }

  const created = (await res.json()) as { id: string; key: string; self?: string };
  const origin = extractSiteOrigin(created.self);
  return {
    id: created.id,
    key: created.key,
    url: origin ? `${origin}/browse/${created.key}` : `/browse/${created.key}`
  };
}

export async function addIssueLabel(
  issueKey: string,
  label: string,
  useAppAuth = false
): Promise<boolean> {
  try {
    const res = await getRequester(useAppAuth).requestJira(route`/rest/api/3/issue/${issueKey}`, {
      method: 'PUT',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        update: {
          labels: [{ add: label }]
        }
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function addIssueComment(
  issueKey: string,
  bodyDoc: AdfDocument,
  useAppAuth = false
): Promise<boolean> {
  try {
    const res = await getRequester(useAppAuth).requestJira(
      route`/rest/api/3/issue/${issueKey}/comment`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ body: bodyDoc })
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}
