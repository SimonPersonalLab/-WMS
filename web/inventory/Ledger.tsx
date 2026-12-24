import { useState } from 'react'
import {
  Boxes,
  Box,
  TriangleAlert,
  CalendarClock,
  Search,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowUpDown,
  ChevronDown,
  MapPin,
  PackageSearch,
  QrCode,
} from 'lucide-react'
import { Badge, Identity } from '../ui/Stock'
import { download } from './export'
import { groupsFor } from './groups'
import type { View, Row, Page, Show, Task } from '../model'
import { matches, tasks } from '../model'
import { actions, states } from '../../shared/contract'
import type { Snapshot } from '../../shared/contract'

export function Ledger({
  view: v,
  initialCategory,
  initialTab,
  data,
  page,
  show,
  scope,
}: {
  view: View
  initialCategory: string
  initialTab: string
  data: Snapshot
  page: Page
  show: Show
  scope: string
}) {
  const home = page === 'ledger'
  const [query, search] = useState(''),
    [category, categorize] = useState(
      data.materials.some((m) => m.category === initialCategory) ? initialCategory : '',
    ),
    [track, setTrack] = useState(''),
    [tab, setTab] = useState(initialTab || '全部库存')
  const [idx, setIdx] = useState(0),
    [order, sort] = useState(0),
    [size, setSize] = useState(8)
  const groups = groupsFor(page, v)
  const custom: Record<string, Row[]> = {
    低库存: v.onsite.filter((r) => r.low),
    临近效期: v.onsite.filter((r) => r.soon),
  }
  const active =
    Object.hasOwn(groups, tab) || (home && Object.hasOwn(custom, tab)) ? tab : Object.keys(groups)[0]
  const rows = (groups[active] ?? custom[active]).filter(
    (r) =>
      matches(r, query) &&
      (!category || category === r.item.category) &&
      (!track || r.item.tracking === track),
  )
  if (order) rows.sort((a, b) => order * (a.expiry || '9999').localeCompare(b.expiry || '9999'))
  const last = Math.max(0, Math.ceil(rows.length / size) - 1)
  const index = Math.min(idx, last)
  function reset(next: string) {
    search('')
    categorize('')
    setTrack('')
    setTab(next)
    setIdx(0)
    sort(0)
  }
  const summary = [
    { title: '物资种类', amount: v.types, unit: '种', icon: Boxes, key: '全部库存', tone: 'blue' },
    { title: '在库标签', amount: v.onsite.length, unit: '枚', icon: Box, key: '全部库存', tone: 'teal' },
    {
      title: '低库存预警',
      amount: v.low.length,
      unit: '项',
      icon: TriangleAlert,
      key: '低库存',
      tone: 'orange',
    },
    {
      title: '临近效期',
      amount: v.soon,
      unit: '枚',
      icon: CalendarClock,
      key: '临近效期',
      tone: 'violet',
    },
  ]
  const focused: Partial<Record<Page, Task[]>> = {
    inbound: ['inspect', 'putaway'],
    transfer: ['accept', 'transfer'],
    outbound: ['issue', 'return'],
    count: ['count'],
    labels: ['print'],
  }
  return (
    <>
      {home && (
        <div className="metrics">
          {summary.map(({ title, amount, unit, icon: Icon, key, tone }) => (
            <button
              key={title}
              className={'metric ' + tone + (active === key && key !== '全部库存' ? ' selected' : '')}
              onClick={() => reset(active === key ? '全部库存' : key)}
              title={
                key === '低库存'
                  ? '每项为一个仓库内低于安全库存的物资'
                  : key === '临近效期'
                    ? '30 天内到期的在库标签'
                    : '查看全部在库实物'
              }
            >
              <span className="metricIcon">
                <Icon size={25} strokeWidth={1.8} />
              </span>
              <span>
                {title}
                <b>
                  {amount}
                  <small>{unit}</small>
                </b>
              </span>
            </button>
          ))}
        </div>
      )}
      {((page === 'alerts' && active === '全部预警') || active === '低库存') &&
        v.missing.map((p) => (
          <p className="shortage" key={p.warehouse + p.sku}>
            {p.place}的{p.name}（{p.sku}）已无在库标签，可用量为 0，安全库存为 {p.minimum}
            。请核对调拨和采购计划。
          </p>
        ))}
      <section className="panel">
        <div className="tabsLine">
          <div className="tabs">
            {Object.entries(groups).map(([k, list]) => (
              <button
                className={k === active ? 'active' : ''}
                key={k}
                onClick={() => {
                  setTab(k)
                  setIdx(0)
                }}
              >
                {k}
                <span>{list.length}</span>
              </button>
            ))}
            {!groups[active] && (
              <button className="active" onClick={() => reset('全部库存')}>
                {active} ×
              </button>
            )}
          </div>
          <button className="export" onClick={() => download(rows)} disabled={!rows.length}>
            <Download size={16} />
            导出<span>明细</span>
          </button>
        </div>
        <div className="filters">
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              aria-label="搜索物资"
              placeholder="搜索物资名称、编码、批次或序列号"
              value={query}
              onChange={(e) => {
                search(e.target.value)
                setIdx(0)
              }}
            />
          </label>
          <label className="choice">
            <select
              aria-label="物资分类"
              value={category}
              onChange={(e) => {
                categorize(e.target.value)
                setIdx(0)
              }}
            >
              <option value="">全部分类</option>
              {Array.from(new Set(data.materials.map((m) => m.category))).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <label className="choice">
            <select
              aria-label="追踪方式"
              value={track}
              onChange={(e) => {
                setTrack(e.target.value)
                setIdx(0)
              }}
            >
              <option value="">追踪方式</option>
              <option value="serial">序列号</option>
              <option value="batch">批次</option>
            </select>
            <ChevronDown />
          </label>
          <button className="link reset" onClick={() => reset(Object.keys(groups)[0])}>
            <RotateCcw size={15} />
            重置
          </button>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>物资名称 / 编码</th>
                <th>规格型号</th>
                <th>批次 / 序列号</th>
                <th>仓库 / 库位</th>
                <th className="number">数量</th>
                <th>
                  <button
                    className="sort"
                    onClick={() => {
                      sort(order === 1 ? -1 : 1)
                      setIdx(0)
                    }}
                  >
                    有效期{order === 0 ? <ArrowUpDown size={14} /> : order > 0 ? ' ↑' : ' ↓'}
                  </button>
                </th>
                <th>库存状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(index * size, (index + 1) * size).map((r) => {
                const task = focused[page]?.find(
                  (t) =>
                    (t === 'print' || tasks(r).includes(t)) &&
                    (t !== 'accept' || !scope || scope === r.dest),
                )
                return (
                  <tr key={r.tag} onClick={() => show('detail', r.tag)}>
                    <td>
                      <Identity row={r} />
                    </td>
                    <td className="spec">{r.item.spec}</td>
                    <td className="ref">
                      {r.ref}
                      <small>{r.item.tracking === 'serial' ? '序列号' : '批次'}</small>
                    </td>
                    <td className="place">
                      {r.place}
                      <small>
                        {r.bin ? (
                          <>
                            <MapPin size={12} />
                            {r.bin}
                          </>
                        ) : r.target ? (
                          '→ ' + r.target
                        ) : (
                          states[r.state]
                        )}
                      </small>
                    </td>
                    <td className="number">
                      <b>{r.qty}</b> {r.item.unit}
                    </td>
                    <td className={r.expired ? 'bad date' : r.soon ? 'warn date' : 'date'}>
                      {r.expiry || '—'}
                    </td>
                    <td>
                      <Badge row={r} />
                      {page === 'alerts' && r.low && (
                        <small>
                          可用 {r.left} / 下限 {r.min}
                        </small>
                      )}
                    </td>
                    <td>
                      <div className="rowBtns">
                        <button
                          className="link"
                          onClick={(e) => {
                            e.stopPropagation()
                            show(task ?? 'detail', r.tag)
                          }}
                        >
                          {task ? (task === 'print' ? '打印标签' : actions[task]) : '详情'}
                        </button>
                        <button
                          className="iconBtn"
                          aria-label={(task ? '查看详情 ' : '打印标签 ') + r.tag}
                          onClick={(e) => {
                            e.stopPropagation()
                            show(task ? 'detail' : 'print', r.tag)
                          }}
                        >
                          {task ? <QrCode size={17} /> : <Printer size={17} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <div className="empty">
            <PackageSearch size={35} />
            暂无匹配记录<button onClick={() => reset(Object.keys(groups)[0])}>重置筛选</button>
          </div>
        )}
        <div className="pagination">
          共 {rows.length} 条{' '}
          <label className="choice">
            <select
              value={size}
              aria-label="每页条数"
              onChange={(e) => {
                setSize(Number(e.target.value))
                setIdx(0)
              }}
            >
              {[8, 15, 30].map((n) => (
                <option value={n} key={n}>
                  {n} 条 / 页
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <span />
          <button disabled={index === 0} aria-label="上一页" onClick={() => setIdx(index - 1)}>
            <ChevronLeft size={16} />
          </button>
          {Array.from(
            { length: last + 1 },
            (_, i) =>
              Math.abs(index - i) < 3 && (
                <button key={i} className={index === i ? 'active' : ''} onClick={() => setIdx(i)}>
                  {i + 1}
                </button>
              ),
          )}
          <button disabled={index === last} aria-label="下一页" onClick={() => setIdx(index + 1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </section>
    </>
  )
}
