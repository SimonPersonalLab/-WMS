import { eventWarehouse } from '../../shared/eventFacts.ts'
import type { EventRow } from '../../shared/contract.ts'

export type WindowDays = 7 | 30
type Movement = Pick<EventRow, 'action' | 'warehouse' | 'destination' | 'at'>

// The server supplies both today and event times in the station's calendar.
// Only a dispatch counts at the source, and only its receipt counts at the destination.
export function dailyMovements(events: Movement[], today: string, scope: string, days: WindowDays) {
  const end = Date.parse(today)
  const points = Array.from({ length: days }, (_, i) => ({
    date: new Date(end - (days - 1 - i) * 86400000).toISOString().slice(0, 10),
    inbound: 0,
    outbound: 0,
  }))
  const byDate = new Map(points.map((point) => [point.date, point]))
  for (const event of events) {
    const point = byDate.get(event.at.slice(0, 10))
    if (!point) continue
    const warehouse = eventWarehouse(event)
    if (!warehouse || (scope && warehouse !== scope)) continue
    switch (event.action) {
      case 'receive':
      case 'return':
      case 'accept':
        point.inbound++
        break
      case 'issue':
      case 'transfer':
        point.outbound++
    }
  }
  return points
}
