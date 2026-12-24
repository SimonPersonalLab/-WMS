import { actions, states } from '../../shared/contract.ts'
import type { Snapshot } from '../../shared/contract.ts'
import { eventWarehouse, withFacts } from '../../shared/eventFacts.ts'
import type { View } from '../model.ts'
import { inventorySummary } from './summary.ts'

export const tabs = {
  overview: '库存概览',
  stock: '库存台账',
  balance: '收发存',
  activity: '作业流水',
  count: '盘点差异',
  low: '低库存',
  expiry: '效期预警',
}
export type Key = keyof typeof tabs
export type Cell = string | number | null | undefined
export type Sheet = {
  key: Key
  title: string
  columns: string[]
  rows: Cell[][]
  note: string
  period: string
}
export type Period = { from: string; to: string }

export function daysThrough(today: string, days: number) {
  return new Date(Date.parse(today) - (days - 1) * 86400000).toISOString().slice(0, 10)
}

export function baseline(data: Snapshot, scope: string) {
  // Opening loads are not purchase receipts. Never imply an earlier complete ledger.
  return data.events.reduce(
    (date, e) =>
      e.action === 'initial' && (!scope || scope === e.warehouse) && e.at.slice(0, 10) > date
        ? e.at.slice(0, 10)
        : date,
    '',
  )
}

export function reports(data: Snapshot, scope: string, view: View, { from, to }: Period, byLot = true) {
  const summary = inventorySummary(data, scope, view)
  const { overall, groups, stock, shortages, exceptions, inbound, outbound } = summary
  const places = new Map(data.warehouses.map((w) => [w.id, w.name]))
  const items = new Map(data.materials.map((m) => [m.sku, m]))
  const period = from + ' 至 ' + to
  const current = '截至 ' + data.updated
  const name = places.get(scope) ?? '全部仓库'
  const source = [data.warehouses[0]?.station, name, data.mode === 'demo' ? '演示数据' : '']
    .filter(Boolean)
    .join(' · ')
  const overview: Sheet = {
    key: 'overview',
    title: '库存概览',
    period: current,
    columns: [
      scope ? '物资分类' : '仓库',
      '物资种类',
      '在库标签',
      '可领用',
      '待验收',
      '待上架',
      '受限',
      '可领用比例',
    ],
    rows: [...groups, { name: '合计（物资去重）', ...overall }].map((r) => [
      r.name,
      r.types,
      r.total,
      r.available,
      r.pending,
      r.ready,
      r.blocked,
      r.total ? r.available / r.total : null,
    ]),
    note:
      '按在库标签统计，受限含冻结、隔离及过期。近 7 天入库 ' +
      inbound +
      ' 笔，出库 ' +
      outbound +
      ' 笔。' +
      summary.concerns,
  }
  // Adapted from InvenTree's stock location template (MIT). Part / IPN /
  // Quantity / Note map to the item, SKU, book quantity and stock status.
  const ledger: Sheet = {
    key: 'stock',
    title: '库存台账明细表',
    period: current,
    columns: [
      '物资名称',
      '物资编码',
      '数量',
      '单位',
      '库存状态',
      '仓库',
      '库位',
      '批次 / 序列号',
      '实物标签',
      '有效期',
      '规格型号',
      '来源单据',
    ],
    rows: stock.map((r) => [
      r.item.name,
      r.sku,
      r.qty,
      r.item.unit,
      [
        r.state === 'available' ? (r.expired ? '' : '正常') : states[r.state],
        r.expired ? '已过期' : r.soon ? '临期' : '',
        r.low ? '低库存' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      r.place,
      r.bin,
      r.ref,
      r.tag,
      r.expiry,
      r.item.spec,
      r.source,
    ]),
    note: '每枚在库标签一行，数量为账面数。待验收、待上架及受限物资在账，不计入可领用量。已领用和调拨在途不在本表内。',
  }
  const low: Sheet = {
    key: 'low',
    title: '低库存预警表',
    period: current,
    columns: [
      '物资名称',
      '仓库',
      '账面库存',
      '可领用',
      '安全库存',
      '建议补货量',
      '单位',
      '状态',
      '物资编码',
      '规格型号',
    ],
    rows: shortages.map((s) => [
      s.item.name,
      s.warehouse,
      s.quantity,
      s.available,
      s.minimum,
      s.gap,
      s.item.unit,
      !s.available ? '无可用库存' : '低于安全库存',
      s.item.sku,
      s.item.spec,
    ]),
    note: '仅统计已设安全库存的仓库和物资。建议补货量 = 安全库存 − 可领用量。采购前请核对待验收、待上架、调拨在途及未到货订单。',
  }
  const expiry: Sheet = {
    key: 'expiry',
    title: '效期预警与过期报告',
    period: current,
    columns: [
      '物资名称',
      '仓库',
      '库位',
      '到期日',
      '剩余天数',
      '状态',
      '数量',
      '单位',
      '批次 / 序列号',
      '实物标签',
      '物资编码',
    ],
    rows: exceptions
      .filter((r) => r.soon || r.expired)
      .map((r) => [
        r.item.name,
        r.place,
        r.bin,
        r.expiry,
        (Date.parse(r.expiry!) - Date.parse(data.today)) / 86400000,
        r.expired ? '已过期' : '临期',
        r.qty,
        r.item.unit,
        r.ref,
        r.tag,
        r.sku,
      ]),
    note: '仅统计有到期日且剩余不超过 30 天的在库标签。0 表示今天到期，负数表示已过期天数。过期物资禁止领用。',
  }
  const activity: Sheet = {
    key: 'activity',
    title: '作业流水与出入库明细表',
    period,
    columns: [
      '操作时间',
      '业务类型',
      '仓库',
      '物资名称',
      '变动前',
      '变动量',
      '变动后',
      '单位',
      '操作人',
      '单据号',
      '物资编码',
      '批次 / 序列号',
      '实物标签',
      '拆分标签',
      '流水号',
    ],
    rows: [],
    note: '按单枚标签的在库数量记录。验收、上架、盘点不改变账面数。未关联业务单据的作业可按流水号追溯。期初登记及打印申请不计入作业。',
  }
  const count: Sheet = {
    key: 'count',
    title: '盘点报告（盘盈盘亏表）',
    period,
    columns: [
      '仓库',
      '物资名称',
      '账面数',
      '实盘数',
      '差异数量',
      '单位',
      '差异率',
      '结果',
      '原因',
      '盘点人',
      '复核人',
      '成本单价（元）',
      '差异金额（元）',
      '盘点时间',
      '实物标签',
      '物资编码',
      '批次 / 序列号',
    ],
    rows: [],
    note: '仅列实际盘点记录。差异率 =（实盘数 − 账面数）÷ 账面数。差异冻结待复核，未自动调账。系统未记录复核人和成本单价，可在 Excel 补录，差异金额自动计算。',
  }
  type Line = {
    warehouse: string
    sku: string
    ref: string
    opening: number
    incoming: number
    outgoing: number
    closing: number
  }
  const balances = new Map<string, Line>()
  function line(warehouse: string, sku: string, ref: string) {
    const key = JSON.stringify([warehouse, sku, byLot ? ref : ''])
    if (!balances.has(key))
      balances.set(key, { warehouse, sku, ref, opening: 0, incoming: 0, outgoing: 0, closing: 0 })
    return balances.get(key)!
  }
  for (const r of stock) line(r.warehouse, r.sku, r.ref).closing += r.qty
  const firstDay = baseline(data, scope)
  let incomplete = false
  for (const event of data.events) {
    const warehouse = eventWarehouse(event)
    if (!warehouse || (scope && scope !== warehouse) || event.action === 'print') continue
    const { facts: f, action, at, actor, tag, related, id } = withFacts(event)
    if (!f) {
      incomplete = true
      continue
    }
    const day = at.slice(0, 10)
    const item = items.get(f.sku)!
    const delta = f.after - f.before
    const row = line(warehouse, f.sku, f.ref)
    // Reconstruct opening forward from the initial load and closing backward
    // from the live book. The check is independent of the in-period totals.
    if (action === 'initial' || day < from) {
      row.opening += delta
      continue
    }
    if (day > to) {
      row.closing -= delta
      continue
    }
    if (delta > 0) row.incoming += delta
    if (delta < 0) row.outgoing -= delta
    activity.rows.push([
      at.slice(0, 19),
      actions[action],
      places.get(warehouse),
      item.name,
      f.before,
      delta,
      f.after,
      item.unit,
      actor,
      f.document,
      f.sku,
      f.ref,
      tag,
      related,
      id,
    ])
    if (action === 'count') {
      const diff = f.actual === undefined ? null : f.actual - f.before
      count.rows.push([
        places.get(warehouse),
        item.name,
        f.before,
        f.actual,
        diff,
        item.unit,
        diff === null || !f.before ? null : diff / f.before,
        diff === null ? '待核实' : diff > 0 ? '盘盈' : diff < 0 ? '盘亏' : '相符',
        f.reason,
        actor,
        null,
        null,
        null,
        at.slice(0, 19),
        tag,
        f.sku,
        f.ref,
      ])
    }
  }
  const balance: Sheet = {
    key: 'balance',
    title: '收发存汇总表',
    period,
    columns: [
      '仓库',
      '物资名称',
      '物资编码',
      ...(byLot ? ['批次 / 序列号'] : []),
      '单位',
      '期初库存',
      '本期入库',
      '本期出库',
      '期末库存',
      '核对差额',
    ],
    rows: [...balances.values()]
      .filter((r) => r.opening || r.incoming || r.outgoing || r.closing)
      .sort(
        (a, b) =>
          a.warehouse.localeCompare(b.warehouse) ||
          a.sku.localeCompare(b.sku) ||
          a.ref.localeCompare(b.ref),
      )
      .map((r) => {
        const item = items.get(r.sku)!
        return [
          places.get(r.warehouse),
          item.name,
          r.sku,
          ...(byLot ? [r.ref] : []),
          item.unit,
          r.opening,
          r.incoming,
          r.outgoing,
          r.closing,
          r.closing - (r.opening + r.incoming - r.outgoing),
        ]
      }),
    note: '核对差额 = 期末 −（期初 + 入库 − 出库）。收货、退库、调拨签收计入库，领用、调拨发运计出库。调拨在途不计入任一仓在库数。',
  }
  if (balance.rows.some((row) => row.at(-1) !== 0))
    balance.note = '存在非零核对差额，请核实期初数据与作业流水后再结账。' + balance.note
  const error = incomplete
    ? '部分流水缺少变动明细，请更新服务并刷新库存后再导出。'
    : !from || !to || from > to || to > data.today
      ? '请选择有效起止日期，结束日期不能晚于今天。'
      : from < firstDay
        ? '期初数据不完整，请选择 ' + firstDay + ' 或之后的日期。'
        : ''
  const sheets = { overview, stock: ledger, balance, activity, count, low, expiry }
  return { summary, sheets, source, name, error, firstDay }
}
