import { withFacts, eventWarehouse } from './eventFacts.ts'
import { z } from 'zod'
import type { Command, Snapshot, Stock, Warehouse } from './contract.ts'

export interface Directory {
  demo: boolean
  warehouses: Warehouse[]
}
export const credentials = z.strictObject({
  account: z.string().trim().min(1).max(48),
  password: z.string().min(1).max(128),
  warehouse: z.string().max(20),
})
export type Credentials = z.infer<typeof credentials>
export type Session = { token: string; warehouse: string }
export const demoAccount = (warehouse: string): Credentials => ({
  warehouse,
  account: warehouse || 'admin',
  password: warehouse ? 'demo-' + warehouse : 'demo-admin',
})
export const roleName = (warehouse: string) => (warehouse ? '单仓管理员' : '仓库总管')

// Warehouse names (transfer destinations) and the material catalogue are station-wide.
// Only the two parties to a transfer can see the shipment and its handover events.
export function restrict(data: Snapshot, warehouse: string): Snapshot {
  if (!warehouse) return data
  return {
    ...data,
    bins: data.bins.filter((b) => b.warehouse === warehouse),
    policies: data.policies.filter((p) => p.warehouse === warehouse),
    stock: data.stock.filter((r) => r.warehouse === warehouse || r.dest === warehouse),
    events: data.events
      .filter((e) => e.warehouse === warehouse || e.destination === warehouse)
      .map((e) => ({
        ...e,
        before_json: null,
        after_json: '',
        facts: eventWarehouse(e) === warehouse ? withFacts(e).facts : undefined,
      })),
  }
}

export function permitted(warehouse: string, c: Command, stock?: Stock) {
  if (!warehouse) return true
  if (c.action === 'receive') return c.warehouse === warehouse
  if (c.action === 'accept') return c.warehouse === warehouse && stock?.dest === warehouse
  return stock?.warehouse === warehouse || (c.action === 'print' && stock?.dest === warehouse)
}
