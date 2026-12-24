import type { Credentials, Directory, Session } from '../shared/access'
import type { Snapshot, Receipt, Command } from '../shared/contract'

export class SessionExpired extends Error {}
export class Unavailable extends Error {}
export const invalidAccount = '账号、密码或所选仓库不匹配'

async function json<T>(path: string, session?: Session, body?: unknown): Promise<T> {
  const headers = new Headers()
  if (session) headers.set('Authorization', 'Bearer ' + session.token)
  if (body) headers.set('Content-Type', 'application/json')
  const res = await fetch('/api/v1/' + path, {
    signal: AbortSignal.timeout(12000),
    method: body ? 'POST' : 'GET',
    headers,
    body: JSON.stringify(body),
  })
  if (res.status === 401) throw new SessionExpired('登录已失效，请重新登录')
  if (res.status === 404) throw new Unavailable('请检查本地服务版本')
  const result = await res.json()
  if (!res.ok) throw new Error(result.message || '服务暂不可用')
  return result
}

export const http = {
  directory: () => json<Directory>('access'),
  login: (credentials: Credentials) => json<Session>('login', undefined, credentials),
  logout: (session: Session) => json<unknown>('logout', session, {}),
  load: (session: Session) => json<Snapshot>('snapshot', session),
  submit: (session: Session, data: Command, key: string) =>
    json<Receipt>('commands', session, { key, data }),
}
