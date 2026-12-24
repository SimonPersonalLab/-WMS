import { useEffect, useState, useRef } from 'react'
import {
  FileSpreadsheet,
  Printer,
  Download,
  RefreshCw,
  ChevronRight,
  Search,
  X,
  Warehouse,
  CalendarDays,
  PackageOpen,
  CalendarClock,
} from 'lucide-react'
import type { Snapshot } from '../../shared/contract'
import type { View } from '../model'
import { tabs, daysThrough, reports, baseline } from './reports'
import type { Cell, Key, Period, Sheet } from './reports'
import { rate } from './summary'
import license from './InvenTree-LICENSE.txt?raw'
import zipLicense from './fflate-LICENSE.txt?raw'

type Props = {
  data: Snapshot
  scope: string
  view: View
  refresh: () => void
  busy: boolean
  notify: (text: string) => void
}
const keys = Object.keys(tabs) as Key[]
const dated = (key: Key) => ['balance', 'activity', 'count'].includes(key)
function PeriodControls({
  value,
  set,
  today,
  min,
  lot,
  setLot,
}: {
  value: Period
  set: (value: Period) => void
  today: string
  min: string
  lot: boolean
  setLot?: (v: boolean) => void
}) {
  return (
    <div className="periodControls">
      <div>
        {[7, 30, 0].map((days) => {
          const start = days ? daysThrough(today, days) : today.slice(0, 8) + '01'
          return (
            <button
              key={days}
              disabled={start < min}
              aria-pressed={value.from === start && value.to === today}
              onClick={() => set({ from: start, to: today })}
            >
              {days ? '近 ' + days + ' 天' : '本月'}
            </button>
          )
        })}
      </div>
      <div>
        <input
          aria-label="开始日期"
          type="date"
          min={min}
          max={today}
          value={value.from}
          onChange={(e) => set({ ...value, from: e.target.value })}
        />
        <span>至</span>
        <input
          aria-label="结束日期"
          type="date"
          min={value.from || min}
          max={today}
          value={value.to}
          onChange={(e) => set({ ...value, to: e.target.value })}
        />
      </div>
      {setLot && (
        <select
          aria-label="收发存汇总维度"
          value={lot ? 'lot' : 'sku'}
          onChange={(e) => setLot(e.target.value === 'lot')}
        >
          <option value="lot">按仓库、物资和批次汇总</option>
          <option value="sku">按仓库和物资汇总</option>
        </select>
      )}
    </div>
  )
}
function display(value: Cell, column: string) {
  if (value == null) return '—'
  if (typeof value === 'number' && ['差异率', '可领用比例'].includes(column)) return rate(value, 1)
  if (column === '变动量' && typeof value === 'number' && value > 0) return '+' + value
  return value
}
function ReportTable({ sheet, source }: { sheet: Sheet; source?: string }) {
  const { columns, rows, key } = sheet
  const flagged = (name: string, value: Cell) =>
    (name === '核对差额' && !!value) ||
    value === '盘亏' ||
    value === '已过期' ||
    value === '无可用库存' ||
    String(value).includes('已过期')
  if (!rows.length)
    return <p className="noRecords">{key === 'count' ? '所选期间没有盘点记录' : '当前条件下暂无记录'}</p>
  return (
    <div className="reportScroll" tabIndex={0} role="region" aria-label={sheet.title}>
      <table className={'reportTable sheet-' + key}>
        <thead>
          {source && (
            <tr className="rpPrintHeader">
              <th colSpan={columns.length}>
                {source}　/　{sheet.title}　/　{sheet.period}　/　共 {rows.length} 条
              </th>
            </tr>
          )}
          <tr>
            {columns.map((name) => (
              <th scope="col" key={name}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, j) => (
            <tr key={j}>
              {columns.map((name, i) => {
                const val = row[i]
                return (
                  <td
                    key={name}
                    className={
                      flagged(name, val)
                        ? 'rpRisk'
                        : name === '建议补货量' || val === '临期' || val === '盘盈'
                          ? 'rpWarn'
                          : ''
                    }
                  >
                    {name === '可领用比例' && typeof val === 'number' ? (
                      <div className="rpRatio">
                        <i>
                          <b style={{ width: val * 100 + '%' }} />
                        </i>
                        {display(val, name)}
                      </div>
                    ) : (
                      display(val, name)
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
type Report = ReturnType<typeof reports>
function Overview({ report, open, scope }: { report: Report; open: (key: Key) => void; scope: string }) {
  const {
    overall: r,
    shortages,
    exceptions,
    inbound,
    outbound,
    transit,
    binCount,
    warehouseCount,
  } = report.summary
  const expired = exceptions.filter((r) => r.expired).length
  const expiry = report.sheets.expiry.rows.length
  const focus = shortages.filter((r) => !r.available).length
  return (
    <>
      <div className="rpHighlights">
        <button onClick={() => open('stock')}>
          <span>
            在库物资
            <ChevronRight />
          </span>
          <strong>{r.types}</strong> 种
          <small>
            {warehouseCount} 个仓库 · {r.total} 枚标签
          </small>
        </button>
        <button onClick={() => open('stock')}>
          <span>
            可领用比例
            <ChevronRight />
          </span>
          <strong>{rate(r.available, r.total)}</strong>
          <small>
            {r.available} 枚可领用 · {r.blocked} 枚受限
          </small>
        </button>
        <button onClick={() => open('low')}>
          <span>
            需补货
            <ChevronRight />
          </span>
          <strong>{shortages.length}</strong> 项
          <small>{focus ? focus + ' 项已无可用库存' : '按各仓安全库存统计'}</small>
        </button>
        <button onClick={() => open('expiry')}>
          <span>
            效期预警
            <ChevronRight />
          </span>
          <strong>{expiry}</strong> 枚
          <small>
            {expiry - expired} 枚临期 · {expired} 枚过期
          </small>
        </button>
      </div>
      <div className="rpSection">
        <h3>{scope ? '各类物资库存' : '各仓库存分布'}</h3>
        <span>数量按在库标签统计</span>
      </div>
      <ReportTable key={scope} sheet={report.sheets.overview} />
      <div className="rpFootnote">
        <span>受限包括已过期、隔离和盘点冻结的标签，每枚只统计一次。</span>
        <span>
          已占库位 {r.occupied} / {binCount} · 在途 {transit} 枚
        </span>
      </div>
      <div className="rpFocus">
        <section>
          <div className="rpSection">
            <PackageOpen size={18} />
            <h3>补货建议</h3>
            <button className="link" onClick={() => open('low')}>
              低库存明细 <ChevronRight size={15} />
            </button>
          </div>
          {shortages.slice(0, 5).map((s) => (
            <div className="rpItem" key={s.key}>
              <strong>{s.item.name}</strong>
              <span>{s.warehouse}</span>
              <b>
                补 {s.gap} {s.item.unit}
              </b>
            </div>
          ))}
          {!shortages.length && <small>已配置安全库存的物资均达标</small>}
          <small>
            {shortages.length > 5 ? '仅列前 5 项。' : ''}
            按可领用量补至安全库存，采购前请核对待入库和在途数量。
          </small>
        </section>
        <section>
          <div className="rpSection">
            <CalendarClock size={18} />
            <h3>效期与受限物资</h3>
            <button className="link" onClick={() => open('stock')}>
              查看台账 <ChevronRight size={15} />
            </button>
          </div>
          {exceptions.slice(0, 5).map((r) => (
            <div className="rpItem" key={r.tag}>
              <strong>{r.item.name}</strong>
              <span>{r.place}</span>
              <b className={r.expired ? 'rpRisk' : ''}>
                {r.expired
                  ? '已过期'
                  : r.state === 'held'
                    ? '已隔离'
                    : r.state === 'frozen'
                      ? '盘点冻结'
                      : r.expiry + ' 到期'}
              </b>
            </div>
          ))}
          {!exceptions.length && <small>当前无临期或受限物资</small>}
          {exceptions.length > 5 && <small>仅列前 5 枚标签，全部记录见库存台账。</small>}
        </section>
      </div>
      <div className="rpFlow">
        近 7 天共入库 <b>{inbound}</b> 笔，出库 <b>{outbound}</b> 笔。调拨按发运和签收分别计入对应仓库。
      </div>
    </>
  )
}

export function ReportPage({ data, scope, view, refresh, busy, notify }: Props) {
  const [key, select] = useState<Key>('overview')
  const [query, search] = useState('')
  const [period, setPeriod] = useState(() => {
    const first = daysThrough(data.today, 30),
      min = baseline(data, scope)
    return { from: first < min ? min : first, to: data.today }
  })
  const [lot, setLot] = useState(true)
  const [bundle, setBundle] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failure, fail] = useState('')
  const modal = useRef<HTMLDialogElement>(null)
  const nav = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (bundle) modal.current?.showModal()
  }, [bundle])
  function open(k: Key) {
    search('')
    select(k)
    fail('')
    if (nav.current && nav.current.getBoundingClientRect().top < 0) window.scrollTo(0, 0)
  }
  const report = reports(data, scope, view, period, lot)
  const { sheets, source, name, firstDay, error } = report
  const sheet = sheets[key]
  const q = query.trim().toLowerCase()
  const filtered = q
    ? {
        ...sheet,
        rows: sheet.rows.filter((row) =>
          row.some((v) =>
            String(v ?? '')
              .toLowerCase()
              .includes(q),
          ),
        ),
        note: '筛选「' + query.trim() + '」 · ' + sheet.note,
      }
    : sheet
  const invalid = dated(key) && !!error
  const controls = { value: period, set: setPeriod, today: data.today, min: firstDay, lot }
  async function save(all: boolean) {
    if (saving || (all ? !!error : invalid)) return
    setSaving(true)
    fail('')
    try {
      const { download } = await import('./excel')
      const stamp = all || dated(key) ? period.from + '_' + period.to : data.today
      const title = all ? '库存报告' : sheet.title
      const meta = source + (all || dated(key) ? ' · 快照 ' + data.updated : '')
      download(
        all ? Object.values(sheets) : [filtered],
        meta,
        name + '_' + title + '_' + stamp + (data.mode === 'demo' ? '_演示' : ''),
      )
      setBundle(false)
      notify(all ? '已生成 Excel 工作簿，共 7 张表' : '已生成「' + title + '」Excel 文件')
    } catch {
      fail('生成文件失败，请刷新后重试。')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="reportPage">
      <div className="heading">
        <h1>库存报告</h1>
        <button className="sync" onClick={refresh} aria-label="刷新库存">
          <RefreshCw size={14} className={busy ? 'spin' : ''} />
          更新于 {data.updated.slice(-8)}
        </button>
        <div className="actions">
          <button disabled={invalid} onClick={() => window.print()}>
            <Printer size={17} />
            打印 / PDF
          </button>
          <button
            title="导出当前报表为 Excel"
            disabled={invalid || saving}
            onClick={() => void save(false)}
          >
            <Download size={17} />
            导出本表
          </button>
          <button
            className="primary"
            title="导出概览和六张明细表为 Excel"
            onClick={() => {
              fail('')
              setBundle(true)
            }}
          >
            <FileSpreadsheet size={17} />
            导出整套
          </button>
        </div>
      </div>
      <div className="rpTabs" role="group" aria-label="报表类型" ref={nav}>
        {keys.map((k) => (
          <button key={k} aria-pressed={key === k} onClick={() => open(k)}>
            {tabs[k]}
          </button>
        ))}
      </div>
      {dated(key) && <PeriodControls {...controls} setLot={key === 'balance' ? setLot : undefined} />}
      {!bundle && failure && <p role="alert">{failure}</p>}
      {invalid ? (
        <p role="alert">{error}</p>
      ) : (
        <article className={'reportPaper ' + (key === 'overview' ? 'rpOverview' : 'rpDetail')}>
          <header className="rpHeader">
            <div>
              <h2>{sheet.title}</h2>
              <p>
                <Warehouse size={14} />
                {source}
              </p>
            </div>
            <div>
              <span>
                <CalendarDays size={15} />
                {sheet.period}
              </span>
              {dated(key) && <small>数据截至 {data.updated}</small>}
            </div>
          </header>
          {key === 'overview' ? (
            <Overview report={report} open={open} scope={scope} />
          ) : (
            <>
              <div className="rpTools">
                <label>
                  <Search size={16} />
                  <input
                    type="search"
                    value={query}
                    maxLength={48}
                    placeholder="搜索物资、编码或其他字段"
                    aria-label="搜索当前报表"
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <span>
                  共 {filtered.rows.length} 条{q ? ' · 本表导出和打印仅含筛选结果' : ''}
                </span>
              </div>
              <p className="rpNote">{filtered.note}</p>

              <ReportTable key={key + scope} sheet={filtered} source={source} />
            </>
          )}
          <footer className="rpSign">
            制表人 __________________　　复核人 __________________　　日期 __________________
          </footer>
        </article>
      )}
      <details className="rpCredits">
        <summary>模板来源与开源许可</summary>
        <p>
          库存明细与打印版式改编自 InvenTree 库存位置报告。Excel 文件由浏览器本地生成，使用 fflate 压缩。
        </p>
        <pre>{license + '\n' + zipLicense}</pre>
      </details>
      {bundle && (
        <dialog
          ref={modal}
          className="rpDialog"
          aria-labelledby="rpExport"
          onClose={() => setBundle(false)}
        >
          <div className="modalBody">
            <header>
              <h2 id="rpExport">导出整套库存报告</h2>
              <button className="iconBtn" aria-label="关闭" onClick={() => setBundle(false)}>
                <X size={20} />
              </button>
            </header>
            <div className="modalContent">
              <strong>{source}</strong>
              <small>Excel 工作簿 · 共 7 张表 · 包含当前仓库范围内的全部记录</small>
              <h3>当前库存</h3>
              <p>概览、台账、低库存和效期预警，数据截至 {data.updated}。</p>
              <h3>统计期间</h3>
              <p>适用于收发存、作业流水和盘点报告。</p>
              <PeriodControls {...controls} setLot={setLot} />
              {q && <p>整套导出不应用本表搜索条件。</p>}
              {(error || failure) && <p role="alert">{error || failure}</p>}
              <footer>
                <button onClick={() => setBundle(false)}>取消</button>
                <button className="primary" disabled={!!error || saving} onClick={() => void save(true)}>
                  <FileSpreadsheet size={17} />
                  {saving ? '生成中…' : '下载 Excel'}
                </button>
              </footer>
            </div>
          </div>
        </dialog>
      )}
    </div>
  )
}
