import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Tag, Fields } from './Fields'
import { Printer, ScanLine, X, ArrowRight } from 'lucide-react'
import { actions, command } from '../../shared/contract'
import type { Snapshot, Command, Receipt } from '../../shared/contract'
import { tasks, matches } from '../model'
import type { View, Show, Modal, Row, Task } from '../model'
import { Identity, Badge, History } from '../ui/Stock'
import { api } from '../api'
import { SessionExpired } from '../http'
import type { Session } from '../../shared/access'

type Props = {
  session: Session
  expired: () => void
  modal: Modal
  scope: string
  data: Snapshot
  view: View
  show: Show
  close: () => void
  done: (r: Receipt, task: Task) => Promise<void>
}
function Lookup({ v, show, data, local }: { local: boolean; v: View; show: Show; data: Snapshot }) {
  const [q, set] = useState(''),
    [err, error] = useState('')
  const rows = q.trim() ? v.all.filter((r) => matches(r, q)) : []
  function lookup(e: FormEvent) {
    e.preventDefault()
    const code = q.trim().toUpperCase()
    const tag = v.all.find((r) => r.tag === code)
    if (tag) show('detail', tag.tag)
    else if (data.bins.some((b) => b.code === code)) show('location', code)
    else if (rows.length === 1) show('detail', rows[0].tag)
    else error(rows.length ? '匹配到多件实物，请核对标签。' : '没有匹配记录，请检查编码。')
  }
  return (
    <>
      <form onSubmit={lookup}>
        <label className="field">
          {local ? '本仓查询' : '全站查询'}
          <input
            autoFocus
            required
            autoComplete="off"
            value={q}
            onChange={(e) => {
              set(e.target.value)
              error('')
            }}
            placeholder="扫描实物码、库位码，或输入物资编码"
          />
        </label>
        <p className="hint">扫描后按回车查询。{v.onsite[0] && '可试用 ' + v.onsite[0].tag + '。'}</p>
        {err && <p role="alert">{err}</p>}
        <button className="primary wide">
          <ScanLine size={17} />
          查询
        </button>
      </form>
      <div className="results">
        {rows.map((r) => (
          <button key={r.tag} onClick={() => show('detail', r.tag)}>
            <Identity row={r} />
            <span>
              {r.tag}
              <small>{r.place}</small>
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
function Detail({ r, data, show, scope }: { r: Row; data: Snapshot; show: Show; scope: string }) {
  const records = data.events.filter((e) => e.tag === r.tag || e.related === r.tag)
  const list = tasks(r).filter((t) => t !== 'accept' || !scope || scope === r.dest)
  return (
    <>
      <dl>
        {Object.entries({
          实物标签: r.tag,
          规格型号: r.item.spec,
          品牌: r.item.brand,
          追踪方式: r.item.tracking === 'serial' ? '序列号' : '批次',
          '批次 / 序列号': r.ref,
          标签数量: r.qty + ' ' + r.item.unit,
          仓库: r.place,
          库位: r.bin ?? '—',
          来源单据: r.source,
          有效期: r.expiry ?? '—',
          ...(r.dest && r.dest === scope
            ? {}
            : {
                同仓可用: r.left + ' ' + r.item.unit,
                安全库存: r.min ?? '未设置',
              }),
        }).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {r.target && <p className="hint">调入仓为{r.target}，请在调入仓核对实物并签收。</p>}
      {r.expired && <p className="warn">已过期，禁止领用及调拨。</p>}
      {r.state === 'frozen' && <p className="warn">盘点差异待复核，原型不开放直接调账。</p>}
      <div className="buttons">
        {list.map((t, i) => (
          <button className={i ? '' : 'primary'} key={t} onClick={() => show(t, r.tag)}>
            {actions[t]}
          </button>
        ))}
        <button onClick={() => show('print', r.tag)}>
          <Printer size={16} />
          打印标签
        </button>
      </div>
      <h3>作业记录</h3>
      <History events={records} show={show} />
    </>
  )
}
// Scanner suffix advances the input. Only the confirmation button can commit a stock change.
function enter(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key !== 'Enter') return
  if (e.target instanceof HTMLButtonElement) {
    e.preventDefault()
    return
  }
  if (!(e.target instanceof HTMLInputElement)) return
  e.preventDefault()
  const list = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('input,select,button'))
  list[list.indexOf(e.target) + 1]?.focus()
}
function values(form: HTMLFormElement, task: Task, r?: Row): Command {
  const fields = Object.fromEntries(new FormData(form)) as Record<string, string>
  const data: Record<string, unknown> = { action: task, ...fields }
  if (r) Object.assign(data, { tag: r.tag, version: r.version })
  if ('qty' in fields) data.qty = Number(fields.qty)
  if ('actual' in fields) data.actual = Number(fields.actual)
  if ('expiry' in fields) data.expiry = fields.expiry || null
  if ('pass' in fields) data.pass = fields.pass === 'yes'
  const parsed = command.safeParse(data)
  if (!parsed.success)
    throw new Error('请检查必填项、整件数量和日期。编码仅限 40 位字母、数字和 # . _ / -')
  return parsed.data
}
export function Dialog({
  session,
  expired,
  modal: { task, id },
  scope,
  data,
  view,
  show,
  close,
  done,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const previous = useRef({ payload: '', key: '' })
  const r = view.all.find((row) => row.tag === id)
  const version = useRef(r?.version)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  const title =
    task === 'scan'
      ? '扫码查询'
      : task === 'detail'
        ? '物资详情'
        : task === 'location'
          ? '库位详情'
          : task === 'print'
            ? '打印标签'
            : actions[task]
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || task === 'location' || task === 'detail' || task === 'scan') return
    setBusy(true)
    setError('')
    try {
      const c = values(e.currentTarget, task, r)
      if ('version' in c && version.current) c.version = version.current
      const payload = JSON.stringify(c)
      if (previous.current.payload !== payload) previous.current = { payload, key: crypto.randomUUID() }
      const result = await api.submit(session, c, previous.current.key)
      if (task === 'print') window.print()
      await done(result, task)
    } catch (err) {
      if (err instanceof SessionExpired) return expired()
      setError(
        err instanceof Error && !(err instanceof TypeError || err instanceof DOMException)
          ? err.message
          : '未收到确认，请保持数据不变重试，或先核对作业流水。',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog
      aria-label={title}
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      onClick={(e) => {
        if (!busy && e.target === dialog.current) close()
      }}
    >
      <div className="modalBody">
        <header>
          <h2>{title}</h2>
          <button aria-label="关闭" className="iconBtn" disabled={busy} onClick={close}>
            <X size={20} />
          </button>
        </header>
        <div className="modalContent">
          {r && (
            <div className="itemHead">
              <Identity row={r} />
              <Badge row={r} />
            </div>
          )}
          {task === 'scan' ? (
            <Lookup local={!!session.warehouse} v={view} data={data} show={show} />
          ) : task !== 'location' && task !== 'receive' && !r ? (
            <p className="hint">此标签已不在当前管理范围内，请核对调拨流水。</p>
          ) : task === 'detail' && r ? (
            <Detail r={r} data={data} show={show} scope={scope} />
          ) : task === 'location' ? (
            <>
              <Tag bin={id} />
              <button className="primary wide" onClick={() => window.print()}>
                <Printer size={16} />
                打印库位标签
              </button>
              <h3>库位物资</h3>
              <div className="results">
                {view.all
                  .filter((row) => row.bin === id)
                  .map((row) => (
                    <button key={row.tag} onClick={() => show('detail', row.tag)}>
                      <Identity row={row} />
                      {row.tag}
                      <ArrowRight size={16} />
                    </button>
                  ))}
                {!view.all.some((row) => row.bin === id) && <p>当前库位为空</p>}
              </div>
            </>
          ) : (
            task !== 'detail' && (
              <form onSubmit={save} onKeyDown={enter}>
                <Fields
                  data={
                    session.warehouse && task !== 'transfer'
                      ? {
                          ...data,
                          warehouses: data.warehouses.filter((w) => w.id === session.warehouse),
                        }
                      : data
                  }
                  r={r}
                  scope={scope}
                  task={task}
                />
                {error && <p role="alert">{error}</p>}
                <footer>
                  <button type="button" disabled={busy} onClick={close}>
                    取消
                  </button>
                  <button className="primary" disabled={busy}>
                    {busy ? '提交中…' : task === 'print' ? '申请并打印' : '确认' + actions[task]}
                  </button>
                </footer>
              </form>
            )
          )}
        </div>
      </div>
    </dialog>
  )
}
