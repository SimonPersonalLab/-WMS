import { withFacts } from '../../shared/eventFacts'
import { timeInChina, validity, command, actions } from '../../shared/contract'
import type { Command, Receipt, Stock } from '../../shared/contract'
import { project, tasks } from '../model'
import { demoHistory } from '../../shared/demoHistory'
import { fixtures } from './fixtures'

// In-memory front-end interaction demo. Production authorization and inventory logic belong on the API.
const data = fixtures()
data.events = data.events.map((e) => withFacts(e))
const receipts = new Map<string, { receipt: Receipt; body: string }>()
const newTag = () => 'LW-' + crypto.randomUUID().slice(0, 8).toUpperCase()
export function loadDemo() {
  data.updated = timeInChina(new Date())
  data.today = data.updated.slice(0, 10)
  return structuredClone(data)
}
function check(test: unknown, message: string): asserts test {
  if (!test) throw new Error(message)
}
export function submitDemo(input: Command, key: string, actor: string, now = new Date()): Receipt {
  const c = command.parse(input)
  const body = JSON.stringify({ c, actor })
  const previous = receipts.get(key)
  if (previous) {
    check(body === previous.body, '请求号已被使用')
    return { ...previous.receipt, replay: true }
  }
  const before = 'tag' in c ? data.stock.find((r) => r.tag === c.tag) : undefined
  const at = timeInChina(now)
  let r: Stock
  let split: Stock | undefined
  let note: string = actions[c.action]
  if (c.action === 'receive') {
    const item = data.materials.find((m) => m.sku === c.sku)
    check(item, '请选择物资')
    if (item.tracking === 'serial') {
      check(c.qty === 1, '序列件请逐件收货')
      check(!data.stock.some((v) => v.sku === c.sku && v.ref === c.ref), '此序列号已登记')
    }
    r = {
      tag: newTag(),
      sku: c.sku,
      qty: c.qty,
      ref: c.ref,
      source: c.source,
      warehouse: c.warehouse,
      expiry: c.expiry,
      version: 1,
      state: 'pending',
      dest: null,
      bin: null,
    }
    note = c.source + '，收货 ' + c.qty + item.unit
  } else {
    check(before && before.version === c.version, '请刷新后重新核实库存')
    const row = project(data, '').all.find((v) => v.tag === c.tag)
    check(row && (c.action === 'print' || tasks(row).includes(c.action)), '当前状态不可执行此操作')
    if ('scan' in c) check(c.scan === c.tag, '实物码不符，请核对标签')
    if ('bin' in c) {
      const wh = c.action === 'accept' ? before.dest : before.warehouse
      check(
        data.bins.some((b) => b.warehouse === wh && b.code === c.bin),
        '库位不属于目标仓',
      )
    }
    r = { ...before }
    if (c.action !== 'print') r.version++
    switch (c.action) {
      case 'inspect':
        check(!c.pass || !row.expired, '过期物资请隔离')
        r.state = c.pass ? 'ready' : 'held'
        note = (c.pass ? '合格，' : '隔离，') + c.report
        break
      case 'putaway':
        r.bin = c.bin
        r.state = 'available'
        note = '上架至 ' + c.bin
        break
      case 'transfer':
        check(c.dest !== r.warehouse, '请选择其他仓库')
        r.state = 'transit'
        r.dest = c.dest
        r.bin = null
        note = c.order + '，发往 ' + c.dest
        break
      case 'accept':
        check(r.dest === c.warehouse, '签收仓不符')
        r.warehouse = c.warehouse
        r.dest = null
        r.state = validity(r, at.slice(0, 10)) === 'expired' ? 'held' : 'available'
        r.bin = r.state === 'held' ? null : c.bin
        note = r.bin ? '签收至 ' + r.bin : '到期隔离'
        break
      case 'issue':
        check(c.qty <= r.qty, '领用数量超过库存')
        if (c.qty === r.qty) {
          r.state = 'issued'
          r.bin = null
        } else {
          split = { ...r, tag: newTag(), state: 'issued', qty: c.qty, bin: null, version: 1 }
          r.qty -= c.qty
        }
        note = [c.order, c.department, c.person, c.equipment, c.purpose, '领用 ' + c.qty].join(' / ')
        break
      case 'return':
        r.state = 'pending'
        note = c.reason
        break
      case 'count':
        check(c.bin === r.bin, '盘点库位不符')
        if (c.actual !== r.qty) r.state = 'frozen'
        note = '账面 ' + r.qty + '，实盘 ' + c.actual + '，' + c.reason
        break
      case 'print':
        note = c.reason
        break
    }
  }
  if (before) data.stock[data.stock.indexOf(before)] = r
  else data.stock.unshift(r)
  if (split) data.stock.unshift(split)
  data.events.unshift(
    withFacts(
      {
        id: key,
        action: c.action,
        actor,
        at,
        tag: r.tag,
        related: split?.tag ?? null,
        warehouse: before?.warehouse ?? r.warehouse,
        destination: r.dest ?? before?.dest ?? null,
        note,
        before_json: before ? JSON.stringify(before) : null,
        after_json: JSON.stringify(r),
      },
      c,
    ),
  )
  const receipt = { id: key, tag: split?.tag ?? r.tag, replay: false }
  receipts.set(key, { receipt, body })
  return receipt
}

for (const { at, command } of demoHistory(data)) {
  submitDemo(command, crypto.randomUUID(), '演示数据', at)
}
