import { invoke } from '@forge/bridge';

export async function callResolver<T>(
  functionKey: string,
  payload?: Record<string, unknown>
): Promise<T> {
  const response = await invoke<T>(functionKey, payload);
  if (
    response &&
    typeof response === 'object' &&
    'data' in response &&
    '__metadata' in response
  ) {
    return (response as unknown as { data: T }).data;
  }
  return response as T;
}
