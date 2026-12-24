import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Layers3,
  PackageOpen,
  PackageCheck,
  ArrowLeftRight,
  ClipboardCheck,
  Tags,
  History,
  PanelLeft,
  ChevronRight,
  ChevronDown,
  Bell,
  Warehouse,
  RefreshCw,
  ScanLine,
  Plus,
  TriangleAlert,
  MapPinned,
  Menu,
  CheckCircle2,
} from 'lucide-react'
import { actions } from '../shared/contract'
import type { Snapshot, Receipt } from '../shared/contract'
import { load } from './api'
import { project, pages } from './model'
import type { Page, Modal, Show, Task } from './model'
import { Logo, Dam } from './ui/Artwork'
import { Ledger } from './inventory/Ledger'
import { Other } from './inventory/Other'
import { Dialog } from './operations/Dialog'
import './ui/base.css'
import './inventory/ledger.css'
import './operations/dialog.css'

const icons = {
  ledger: Layers3,
  alerts: TriangleAlert,
  bins: MapPinned,
  inbound: PackageOpen,
  outbound: PackageCheck,
  transfer: ArrowLeftRight,
  count: ClipboardCheck,
  labels: Tags,
  events: History,
}
const sections: [string, Page[]][] = [
  ['库存管理', ['ledger', 'alerts', 'bins']],
  ['仓储作业', ['inbound', 'outbound', 'transfer', 'count']],
  ['追溯管理', ['labels', 'events']],
]
const current = (): Page =>
  Object.hasOwn(pages, location.hash.slice(1)) ? (location.hash.slice(1) as Page) : 'ledger'

function App() {
  const [data, setData] = useState<Snapshot>(),
    [page, setPage] = useState<Page>(current),
    [modal, setModal] = useState<Modal>()
  const [scope, setScope] = useState(''),
    [collapsed, collapse] = useState(false),
    [mobile, open] = useState(false)
  const [message, say] = useState(''),
    [error, warn] = useState(''),
    [busy, setBusy] = useState(false)
  const seq = useRef(0)
  const refresh = useCallback(async (manual = false) => {
    const ticket = ++seq.current
    if (manual) setBusy(true)
    try {
      const result = await load()
      if (ticket === seq.current) {
        setData(result)
        warn('')
        if (manual) say('库存已更新')
        return true
      }
    } catch {
      if (ticket === seq.current) warn('无法更新库存，请检查本地服务并重试。')
    } finally {
      if (ticket === seq.current) setBusy(false)
    }
  }, [])
  useEffect(() => {
    void refresh()
    const timer = setInterval(() => {
      if (!document.hidden) void refresh()
    }, 30000)
    function route() {
      setPage(current())
      setModal(undefined)
      open(false)
      window.scrollTo(0, 0)
    }
    function keys(e: KeyboardEvent) {
      if (e.key === 'F2' && !document.querySelector('dialog')) {
        e.preventDefault()
        setModal({ task: 'scan' })
      }
      if (e.key === 'Escape') open(false)
    }
    addEventListener('hashchange', route)
    addEventListener('keydown', keys)
    return () => {
      clearInterval(timer)
      removeEventListener('hashchange', route)
      removeEventListener('keydown', keys)
    }
  }, [refresh])
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => say(''), 3000)
      return () => clearTimeout(t)
    }
  }, [message])
  const show: Show = (task, id) => setModal({ task, id })
  async function done(result: Receipt, task: Task) {
    setModal(undefined)
    const loaded = await refresh()
    say(
      (result.replay ? '已核对原操作' : task === 'print' ? '已记录打印申请' : actions[task] + '成功') +
        '　' +
        result.tag,
    )
    if (loaded && task !== 'print') show('detail', result.tag)
  }
  if (!data)
    return (
      <div className="loading">
        <Logo />
        {error || '正在读取库存…'}
        {error && <button onClick={() => void refresh()}>重新连接</button>}
      </div>
    )
  const v = project(data, scope)
  const nav = (p: Page) => {
    location.hash = p
    open(false)
  }
  const title = pages[page]
  const name = data.warehouses.find((w) => w.id === scope)?.name ?? '全部仓库'
  const group = sections.find(([, list]) => list.includes(page))![0]
  return (
    <div className={'shell' + (collapsed ? ' compact' : '') + (mobile ? ' open' : '')}>
      {mobile && <button className="shade" aria-label="收起菜单" onClick={() => open(false)} />}
      <aside>
        <div className="brand">
          <Logo />
          <div>
            澜仓 <b>WMS</b>
          </div>
        </div>
        <nav>
          {sections.map(([g, list]) => (
            <div key={g}>
              <h4>{g}</h4>
              {list.map((p) => {
                const Icon = icons[p]
                const count =
                  p === 'inbound'
                    ? v.rows.filter((r) => r.state === 'pending' || r.state === 'ready').length
                    : p === 'transfer'
                      ? v.rows.filter((r) => r.state === 'transit').length
                      : 0
                return (
                  <a
                    href={'#' + p}
                    key={p}
                    title={pages[p]}
                    aria-current={page === p ? 'page' : undefined}
                    onClick={() => open(false)}
                  >
                    <Icon size={18} />
                    <span>{pages[p]}</span>
                    {count > 0 && <b>{count}</b>}
                  </a>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="site">
          <Dam />
          <div>
            <i />
            {data.mode === 'demo' ? '本地演示环境' : '接口联调环境'}
            <span>v0.1</span>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="top">
          <button
            className="iconBtn wideMenu"
            aria-label="切换侧栏"
            onClick={() => collapse(!collapsed)}
          >
            <PanelLeft size={19} />
          </button>
          <button className="iconBtn smallMenu" aria-label="导航菜单" onClick={() => open(true)}>
            <Menu size={21} />
          </button>
          <span className="crumb">
            {group}
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </span>
          <label className="scope">
            <Warehouse size={17} />
            <span>{data.warehouses[0]?.station}</span>
            <i /> {name}
            <ChevronDown size={14} />
            <select aria-label="切换仓库" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="">全部仓库</option>
              {data.warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <button className="iconBtn bell" aria-label="查看库存预警" onClick={() => nav('alerts')}>
            <Bell size={19} />
            {v.risks.length + v.missing.length > 0 && <i />}
          </button>
          <div className="user">
            <b>仓</b>
            <span>{data.actor}</span>
          </div>
        </header>
        <main>
          <div className="heading">
            <h1>{title}</h1>
            <button className="sync" onClick={() => void refresh(true)} aria-label="刷新库存">
              <RefreshCw className={busy ? 'spin' : ''} size={14} />
              更新于 {data.updated.slice(-8)}
            </button>
            <div className="actions">
              <button onClick={() => show('scan')}>
                <ScanLine size={18} />
                扫码查询<kbd>F2</kbd>
              </button>
              {['ledger', 'inbound'].includes(page) && (
                <button className="primary" onClick={() => show('receive')}>
                  <Plus size={18} />
                  收货入库
                </button>
              )}
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
          {page === 'events' || page === 'bins' ? (
            <Other
              key={page + scope}
              data={data}
              scope={scope}
              v={v}
              bins={page === 'bins'}
              show={show}
            />
          ) : (
            <Ledger key={page + scope} page={page} data={data} scope={scope} view={v} show={show} />
          )}
        </main>
      </div>
      {modal && (
        <Dialog
          key={modal.task + modal.id}
          data={data}
          modal={modal}
          view={v}
          scope={scope}
          show={show}
          close={() => setModal(undefined)}
          done={done}
        />
      )}
      {message && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} />
          {message}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
