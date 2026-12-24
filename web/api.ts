import type { Snapshot, Command, Receipt } from '../shared/contract.ts'
async function json<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch('/api/v1/' + path, { signal: AbortSignal.timeout(12000), ...options })
  const body = await res.json()
  if (!res.ok) throw new Error(body.message || '服务暂不可用')
  return body
}
const useApi = import.meta.env.VITE_USE_API === 'true'
export const load = async (): Promise<Snapshot> =>
  useApi ? json<Snapshot>('snapshot') : (await import('./demo')).loadDemo()
export const submit = async (data: Command, key: string): Promise<Receipt> =>
  !useApi
    ? (await import('./demo')).submitDemo(data, key)
    : json<Receipt>('commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, data }),
      })
