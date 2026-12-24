import { useState } from 'react'
import {
  Box,
  Boxes,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Grid2X2,
  PackageCheck,
  PackageOpen,
  Truck,
  Warehouse,
} from 'lucide-react'
import type { Snapshot } from '../../shared/contract'
import { usable } from '../../shared/contract'
import type { Page, Row, Show, View } from '../model'
import { Part } from '../ui/Artwork'
import { MovementTrend } from './MovementTrend'

type Props = {
  scope: string
  data: Snapshot
  view: View
  focus: (id: string) => void
  show: Show
}
function percent(value: number, total: number) {
  return total ? Math.round((100 * value) / total) + '%' : '—'
}
function openList(page: Page, tab = '', category = '') {
  const query = new URLSearchParams()
  if (tab) query.set('tab', tab)
  if (category) query.set('category', category)
  location.hash = page + (query.size ? '?' + query : '')
}
const palette = ['#205ea7', '#10a3aa', '#f6a45b', '#78b8e2', '#16406c', '#d77459', '#619fa6']

function Categories({ rows }: { rows: Row[] }) {
  const counts = new Map<string, number>()
  for (const r of rows) counts.set(r.item.category, (counts.get(r.item.category) ?? 0) + 1)
  const entries = [...counts].sort((a, b) => b[1] - a[1])
  let start = 0
  const arcs = entries.map(([name, n], i) => {
    const from = start
    start += n
    const color = palette[i % palette.length]
    return {
      name,
      n,
      color,
      arc: color + ' ' + (from / rows.length) * 100 + '% ' + (start / rows.length) * 100 + '%',
    }
  })
  return (
    <section className="panel">
      <header>
        <h2>物资分类</h2>
        <small>按在库标签统计</small>
      </header>
      {!rows.length ? (
        <p className="empty">暂无在库物资</p>
      ) : (
        <div className="categoryChart">
          <div
            className="chartRing"
            style={{ background: 'conic-gradient(' + arcs.map((a) => a.arc).join(',') + ')' }}
          >
            <div>
              <b>{rows.length}</b>
              <small>在库标签</small>
            </div>
          </div>
          <div className="chartKey">
            {arcs.map(({ name, n, color }) => (
              <button key={name} onClick={() => openList('ledger', '', name)}>
                <i style={{ background: color }} />
                <span>{name}</span>
                <b>{n}</b>
                <small>{Number(((n * 100) / rows.length).toFixed(1))}%</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function Risks({ data, view: v, show }: Pick<Props, 'view' | 'data' | 'show'>) {
  const [chosen, set] = useState<string>()
  const onHold = v.onsite.filter((r) => r.state === 'held' || r.state === 'frozen')
  const expired = v.onsite.filter((r) => r.expired)
  const soon = v.onsite.filter((r) => r.soon).sort((a, b) => a.expiry!.localeCompare(b.expiry!))
  const groups = [
    ['低库存', v.low.length],
    ['临近效期', soon.length],
    ['已过期', expired.length],
    ['隔离与冻结', onHold.length],
  ] as const
  const active = chosen ?? groups.find(([, n]) => n > 0)?.[0] ?? '低库存'
  const current = active === '临近效期' ? soon : active === '已过期' ? expired : onHold
  const items =
    active === '低库存'
      ? v.low.map((p) => {
          const row = v.onsite.find((r) => r.warehouse === p.warehouse && r.sku === p.sku)
          const item = data.materials.find((m) => m.sku === p.sku)!
          const left = row?.left ?? 0
          return {
            key: p.warehouse + '/' + p.sku,
            tag: row?.tag,
            item,
            place: data.warehouses.find((w) => w.id === p.warehouse)?.name,
            info: '可用 ' + left + ' / 下限 ' + p.minimum + ' ' + item.unit,
            label: '缺 ' + (p.minimum - left) + ' ' + item.unit,
          }
        })
      : current.map((row) => ({
          key: row.tag,
          tag: row.tag,
          item: row.item,
          place: row.place,
          info: active === '隔离与冻结' ? row.tag : row.expiry,
          label:
            active === '隔离与冻结'
              ? row.state === 'held'
                ? '已隔离'
                : '盘点冻结'
              : row.expired
                ? '已过期'
                : row.expiry === data.today
                  ? '今日到期'
                  : '剩 ' + (Date.parse(row.expiry!) - Date.parse(data.today)) / 86400000 + ' 天',
        }))
  return (
    <section className="panel risksPanel">
      <header>
        <h2>库存预警</h2>
        <button className="link" onClick={() => openList('alerts')}>
          查看全部
          <ChevronRight size={15} />
        </button>
      </header>
      <div className="riskFilters">
        {groups.map(([name, n]) => (
          <button key={name} aria-pressed={active === name} onClick={() => set(name)}>
            {name} <b>{n}</b>
          </button>
        ))}
      </div>
      <div className="riskItems">
        {items.map(({ key, tag, item, place, info, label }) => (
          <button key={key} onClick={() => (tag ? show('detail', tag) : openList('alerts', '低库存'))}>
            <Part type={item.icon} />
            <strong>{item.name}</strong>
            <span>{place}</span>
            <span>{info}</span>
            <b className={'badge ' + (active === '临近效期' ? 'orange' : 'red')}>{label}</b>
          </button>
        ))}
        {!items.length && (
          <p className="empty">
            <CheckCircle2 size={24} />
            暂无{active}预警
          </p>
        )}
      </div>
    </section>
  )
}

function Tasks({ view: v }: { view: View }) {
  const items = [
    ['待验收', 'pending', 'inbound', PackageCheck, 'teal'],
    ['待上架', 'ready', 'inbound', PackageOpen, 'blue'],
    ['调拨在途', 'transit', 'transfer', Truck, 'violet'],
    ['盘点冻结', 'frozen', 'count', ClipboardCheck, 'orange'],
  ] as const
  return (
    <section className="panel">
      <header>
        <h2>作业跟进</h2>
        <button className="link" onClick={() => openList('events')}>
          作业流水
          <ChevronRight size={15} />
        </button>
      </header>
      <div className="followUp">
        {items.map(([name, state, page, Icon, color]) => (
          <button key={state} onClick={() => openList(page, name)} className={color}>
            <span className="metricIcon">
              <Icon size={18} />
            </span>
            {name}
            <b>{v.rows.filter((r) => r.state === state).length}</b>
            <small>枚</small>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </section>
  )
}

export function Dashboard({ data, scope, view: v, focus, show }: Props) {
  const bins = data.bins.filter((b) => !scope || b.warehouse === scope)
  const used = new Map<string, number>()
  for (const { bin } of v.onsite) if (bin) used.set(bin, (used.get(bin) ?? 0) + 1)
  const available = v.onsite.filter((r) => usable(r, data.today))
  const metrics = [
    ['在库标签', v.onsite.length, '枚', Box, 'blue', '不含在途和已领用', () => openList('ledger')],
    ['物资种类', v.types, '种', Boxes, 'violet', '按物资编码去重', () => openList('ledger')],
    [
      '可领用比例',
      percent(available.length, v.onsite.length),
      '',
      PackageCheck,
      'teal',
      available.length + ' 枚标签可领用',
      () => openList('ledger', '可用'),
    ],
    [
      '库位占用率',
      percent(used.size, bins.length),
      '',
      Grid2X2,
      'orange',
      '已占 ' + used.size + ' / ' + bins.length + ' 个库位',
      () => openList('bins'),
    ],
  ] as const
  return (
    <>
      <div className="metrics overview">
        {metrics.map(([title, n, unit, Icon, tone, hint, click]) => (
          <button key={title} className={'metric ' + tone} onClick={click}>
            <span className="metricIcon">
              <Icon size={24} />
            </span>
            <span>
              {title}
              <b>
                {n}
                <small>{unit}</small>
              </b>
              <small>{hint}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="dashboard">
        <MovementTrend data={data} scope={scope} />
        {scope ? (
          <section className="panel">
            <header>
              <h2>库位分布</h2>
              <div className="binKey">
                <i />
                已占 {used.size}
                <i />
                空闲 {bins.length - used.size}
              </div>
            </header>
            <div className="binMap">
              {bins.map(({ code }) => (
                <button
                  key={code}
                  className={used.has(code) ? 'occupied' : ''}
                  aria-label={code + '，' + (used.has(code) ? used.get(code) + ' 枚标签' : '空闲')}
                  onClick={() => show('location', code)}
                >
                  {code}
                </button>
              ))}
            </div>
            {!bins.length && <p className="empty">当前仓库尚未设置库位</p>}
          </section>
        ) : (
          <section className="panel">
            <header>
              <h2>各仓库存</h2>
              <small>共 {data.warehouses.length} 个仓库</small>
            </header>
            <div className="warehouseRows">
              <div className="warehouseLine">
                <span>仓库名称</span>
                <span>在库标签</span>
                <span>可领用</span>
                <span>库位占用</span>
              </div>
              {data.warehouses.map((w) => {
                const own = bins.filter((b) => b.warehouse === w.id)
                const taken = own.filter((b) => used.has(b.code)).length
                return (
                  <button
                    key={w.id}
                    className="warehouseLine"
                    onClick={() => focus(w.id)}
                    title={'查看' + w.name + '看板'}
                  >
                    <strong>
                      <Warehouse size={18} />
                      {w.name}
                    </strong>
                    <span>{v.onsite.filter((r) => r.warehouse === w.id).length} 枚</span>
                    <span>{available.filter((r) => r.warehouse === w.id).length} 枚</span>
                    <span className="occupancy">
                      <i>
                        <i style={{ width: own.length ? percent(taken, own.length) : '0%' }} />
                      </i>
                      {taken} / {own.length}
                    </span>
                    <ChevronRight size={16} />
                  </button>
                )
              })}
              {!data.warehouses.length && <p className="empty">暂无仓库</p>}
            </div>
          </section>
        )}
        <Categories rows={v.onsite} />
        <Risks key={scope} data={data} view={v} show={show} />
        <Tasks view={v} />
      </div>
    </>
  )
}
