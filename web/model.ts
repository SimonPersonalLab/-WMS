import { states, validity, onSite, usable } from '../shared/contract.ts'
import type { Stock, Snapshot, Material, Action } from '../shared/contract.ts'

export const pages = {
  home: '数字看板',
  ledger: '库存台账',
  reports: '库存报告',
  alerts: '库存预警',
  bins: '库位查询',
  inbound: '收货上架',
  outbound: '领用退库',
  transfer: '跨库调拨',
  count: '库存盘点',
  labels: '标签打印',
  events: '作业流水',
} as const
export type Page = keyof typeof pages
export type Task = Exclude<Action, 'initial'>
export type Modal = { task: Task | 'detail' | 'scan' | 'location'; id?: string }
export type Show = (task: Modal['task'], id?: string) => void
export type Row = Stock & {
  item: Material
  place: string
  target: string
  left: number
  min?: number
  low: boolean
  soon: boolean
  expired: boolean
}
export function project(data: Snapshot, scope: string) {
  const names = new Map(data.warehouses.map((w) => [w.id, w.name]))
  const items = new Map(data.materials.map((m) => [m.sku, m]))
  const totals = new Map<string, number>()
  const key = (r: { sku: string; warehouse: string }) => r.warehouse + '/' + r.sku
  for (const r of data.stock)
    if (usable(r, data.today)) totals.set(key(r), (totals.get(key(r)) ?? 0) + r.qty)
  const rules = new Map(data.policies.map((p) => [key(p), p.minimum]))
  const all: Row[] = data.stock.map((r) => {
    const left = totals.get(key(r)) ?? 0,
      min = rules.get(key(r))
    const valid = validity(r, data.today)
    return {
      ...r,
      item: items.get(r.sku)!,
      place: names.get(r.warehouse)!,
      target: names.get(r.dest ?? '') ?? '',
      left,
      min,
      low: onSite(r) && left < (min ?? 0),
      soon: onSite(r) && valid === 'soon',
      expired: onSite(r) && valid === 'expired',
    }
  })
  const rows = all.filter((r) => !scope || r.warehouse === scope || r.dest === scope)
  const onsite = rows.filter(onSite)
  const low = data.policies.filter(
    (p) => (!scope || scope === p.warehouse) && (totals.get(key(p)) ?? 0) < p.minimum,
  )
  const missing = low
    .filter((p) => !onsite.some((r) => key(r) === key(p)))
    .map((p) => ({ ...p, name: items.get(p.sku)!.name, place: names.get(p.warehouse) }))
  return {
    all,
    rows,
    onsite,
    low,
    missing,
    types: new Set(onsite.map((r) => r.sku)).size,
    soon: onsite.filter((r) => r.soon).length,
    risks: rows.filter(
      (r) => r.low || r.soon || r.expired || r.state === 'frozen' || r.state === 'held',
    ),
  }
}
export type View = ReturnType<typeof project>
export function status(r: Row) {
  if (r.state === 'available') {
    if (r.expired) return ['已过期', 'red']
    if (r.soon) return ['临近效期', 'orange']
    if (r.low) return ['低库存', 'red']
    return ['正常', 'green']
  }
  return [
    states[r.state],
    { held: 'red', issued: 'grey', transit: 'blue', pending: 'orange', ready: 'blue', frozen: 'grey' }[
      r.state
    ],
  ]
}
export function tasks(r: Row): Task[] {
  if (r.state === 'pending') return ['inspect']
  if (r.state === 'ready' && !r.expired) return ['putaway']
  if (r.state === 'transit') return ['accept']
  if (r.state === 'issued') return ['return']
  if (r.state === 'available') return r.expired ? ['count'] : ['issue', 'transfer', 'count']
  return []
}
export function matches(r: Row, q: string) {
  return [r.sku, r.ref, r.tag, r.bin, r.item.name, r.item.spec, r.item.brand, r.source, r.place].some(
    (v) => v?.toUpperCase().includes(q.trim().toUpperCase()),
  )
}
