import { onSite } from './contract.ts'
import type { Command, EventRow, Stock } from './contract.ts'

// Report the change in on-site quantity for the original label. A partial issue
// leaves a smaller parent. Its new issued child must not be deducted a second time.
export function withFacts(event: EventRow, command?: Command): EventRow {
  if (event.facts || !event.after_json) return event
  const before: Stock | null = event.before_json ? JSON.parse(event.before_json) : null
  const result: Stock | { stock: Stock } = JSON.parse(event.after_json)
  const after = 'stock' in result ? result.stock : result
  const document =
    command && 'order' in command
      ? command.order
      : command?.action === 'inspect'
        ? command.report
        : event.action === 'receive'
          ? after.source
          : undefined
  return {
    ...event,
    facts: {
      sku: after.sku,
      ref: after.ref,
      before: before && onSite(before) ? before.qty : 0,
      after: onSite(after) ? after.qty : 0,
      document,
      ...(command?.action === 'count' ? { actual: command.actual, reason: command.reason } : {}),
    },
  }
}
export function eventWarehouse(e: Pick<EventRow, 'action' | 'warehouse' | 'destination'>) {
  return e.action === 'accept' ? e.destination : e.warehouse
}
