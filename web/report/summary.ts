import type { Snapshot } from '../../shared/contract.ts'
import { usable } from '../../shared/contract.ts'
import type { Row, View } from '../model.ts'
import { dailyMovements } from '../home/movements.ts'

function groupBy(rows: Row[], key: (row: Row) => string) {
  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    const k = key(row)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(row)
  }
  return groups
}
export function rate(count: number, total: number) {
  return total ? Number(((100 * count) / total).toFixed(1)) + '%' : '—'
}

// A physical label appears in exactly one balance column. Expiry takes precedence
// over pending inspection or shelving, while the exception list retains all flags.
function balance(rows: Row[], today: string) {
  let available = 0,
    pending = 0,
    ready = 0,
    blocked = 0
  for (const r of rows) {
    if (usable(r, today)) available++
    else if (!r.expired && r.state === 'pending') pending++
    else if (!r.expired && r.state === 'ready') ready++
    else blocked++
  }
  return {
    types: new Set(rows.map((r) => r.sku)).size,
    total: rows.length,
    available,
    pending,
    ready,
    blocked,
    occupied: new Set(rows.map((r) => r.bin).filter(Boolean)).size,
  }
}

export function inventorySummary(data: Snapshot, scope: string, view: View) {
  const warehouses = data.warehouses.filter((w) => !scope || w.id === scope)
  const bins = data.bins.filter((b) => !scope || b.warehouse === scope)
  const stock = view.onsite
    .slice()
    .sort(
      (a, b) =>
        a.warehouse.localeCompare(b.warehouse) ||
        a.sku.localeCompare(b.sku) ||
        a.tag.localeCompare(b.tag),
    )
  const overall = balance(stock, data.today)
  const groups = scope
    ? Array.from(
        groupBy(stock, (r) => r.item.category),
        ([name, rows]) => ({ name, ...balance(rows, data.today) }),
      ).sort((a, b) => b.total - a.total)
    : warehouses.map((w) => ({
        name: w.name,
        ...balance(
          stock.filter((r) => r.warehouse === w.id),
          data.today,
        ),
      }))

  const items = new Map(data.materials.map((m) => [m.sku, m]))
  const lots = groupBy(stock, (r) => r.warehouse + '/' + r.sku)
  const shortages = view.low
    .map((p) => {
      const key = p.warehouse + '/' + p.sku
      const rows = lots.get(key) ?? []
      const available = rows[0]?.left ?? 0
      return {
        key,
        item: items.get(p.sku)!,
        warehouse: warehouses.find((w) => w.id === p.warehouse)?.name,
        quantity: rows.reduce((n, r) => n + r.qty, 0),
        available,
        minimum: p.minimum,
        gap: p.minimum - available,
      }
    })
    .sort((a, b) => a.available / a.minimum - b.available / b.minimum)
  const exceptions = stock
    .filter((r) => r.expired || r.soon || r.state === 'held' || r.state === 'frozen')
    .sort(
      (a, b) =>
        Number(b.expired) - Number(a.expired) || (a.expiry ?? '9999').localeCompare(b.expiry ?? '9999'),
    )
  const activity = dailyMovements(data.events, data.today, scope, 7)
  const inbound = activity.reduce((n, d) => n + d.inbound, 0)
  const outbound = activity.reduce((n, d) => n + d.outbound, 0)
  const transit = view.rows.filter((r) => r.state === 'transit').length
  const expired = exceptions.filter((r) => r.expired).length
  const frozen = exceptions.filter((r) => r.state === 'frozen').length
  const held = exceptions.filter((r) => r.state === 'held').length
  const zero = shortages.filter((r) => !r.available)
  const concerns: string[] = []
  if (shortages.length) {
    const focus = zero.length ? '，其中' + zero.length + ' 项已无可用库存' : ''
    concerns.push(shortages.length + ' 项物资低于安全库存' + focus + '。')
  }
  if (expired || view.soon) {
    const dates = [
      expired && expired + ' 枚标签已过期',
      view.soon && view.soon + ' 枚将在 30 天内到期',
    ].filter(Boolean)
    concerns.push(dates.join('，') + '。')
  }
  if (frozen) concerns.push(frozen + ' 枚盘点冻结标签待复核。')
  if (held) concerns.push(held + ' 枚隔离标签待处理。')
  return {
    stock,
    overall,
    groups,
    shortages,
    exceptions,
    inbound,
    outbound,
    transit,
    binCount: bins.length,
    warehouseCount: warehouses.length,
    concerns: concerns.join(' '),
  }
}
