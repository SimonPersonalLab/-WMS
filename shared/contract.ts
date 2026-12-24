import { z } from 'zod'

export const states = {
  available: '可用',
  pending: '待验收',
  ready: '待上架',
  held: '已隔离',
  transit: '调拨在途',
  frozen: '盘点冻结',
  issued: '已领用',
} as const
export const actions = {
  initial: '期初登记',
  receive: '收货登记',
  inspect: '质量验收',
  putaway: '扫码上架',
  issue: '工单领用',
  return: '退库送检',
  transfer: '调拨发运',
  accept: '调拨签收',
  count: '实物盘点',
  print: '申请打印',
} as const
export type State = keyof typeof states
export type Action = keyof typeof actions
export interface Material {
  sku: string
  name: string
  spec: string
  brand: string
  category: string
  unit: string
  tracking: 'serial' | 'batch'
  icon: string
}
export interface Warehouse {
  id: string
  name: string
  station: string
}
export interface Bin {
  code: string
  warehouse: string
}
export interface Policy {
  sku: string
  warehouse: string
  minimum: number
}
export interface Stock {
  tag: string
  sku: string
  ref: string
  qty: number
  expiry: string | null
  state: State
  warehouse: string
  bin: string | null
  dest: string | null
  version: number
  source: string
}
export interface EventRow {
  id: string
  action: Action
  actor: string
  at: string
  tag: string
  related: string | null
  warehouse: string
  destination: string | null
  note: string
  before_json: string | null
  after_json: string
  facts?: {
    sku: string
    ref: string
    before: number
    after: number
    document?: string
    actual?: number
    reason?: string
  }
}
export interface Snapshot {
  mode: 'demo' | 'kes'
  actor: string
  today: string
  updated: string
  warehouses: Warehouse[]
  materials: Material[]
  bins: Bin[]
  policies: Policy[]
  stock: Stock[]
  events: EventRow[]
}
const field = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[^\p{Cc}]+$/u)
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9#][A-Z0-9#._/-]{0,39}$/)
const quantity = z.number().int().min(1).max(9999999)
const target = { tag: code, version: z.number().int().positive() }
export const command = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('receive'),
    warehouse: code,
    sku: code,
    ref: code,
    qty: quantity,
    expiry: z.iso.date().nullable(),
    source: field,
  }),
  z.strictObject({ action: z.literal('inspect'), ...target, pass: z.boolean(), report: field }),
  z.strictObject({ action: z.literal('putaway'), ...target, scan: code, bin: code }),
  z.strictObject({
    action: z.literal('issue'),
    ...target,
    scan: code,
    qty: quantity,
    order: field,
    department: field,
    person: field,
    equipment: field,
    purpose: field,
  }),
  z.strictObject({ action: z.literal('return'), ...target, scan: code, reason: field }),
  z.strictObject({ action: z.literal('transfer'), ...target, scan: code, dest: code, order: field }),
  z.strictObject({ action: z.literal('accept'), ...target, scan: code, bin: code, warehouse: code }),
  z.strictObject({
    action: z.literal('count'),
    ...target,
    scan: code,
    bin: code,
    actual: z.number().int().min(0).max(9999999),
    reason: field,
  }),
  z.strictObject({ action: z.literal('print'), ...target, reason: field }),
])
export type Command = z.infer<typeof command>
export const request = z.strictObject({ key: z.uuid(), data: command })
export type RequestBody = z.infer<typeof request>
export interface Receipt {
  tag: string
  id: string
  replay: boolean
}

export function timeInChina(date: Date) {
  return new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ')
}
export function validity(stock: Stock, today: string) {
  if (!stock.expiry) return 'none'
  const days = (Date.parse(stock.expiry) - Date.parse(today)) / 86400000
  return days < 0 ? 'expired' : days <= 30 ? 'soon' : 'normal'
}
export const onSite = (r: Stock) => r.state !== 'issued' && r.state !== 'transit'
export const usable = (r: Stock, today: string) =>
  r.state === 'available' && validity(r, today) !== 'expired'
