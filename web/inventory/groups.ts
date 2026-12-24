import type { Page, Row, View } from '../model'
import { tasks } from '../model'
import type { State } from '../../shared/contract'

export function groupsFor(page: Page, v: View): Record<string, Row[]> {
  const state = (value: State) => v.rows.filter((r) => r.state === value)
  const allowed = (task: 'issue' | 'transfer') => v.rows.filter((r) => tasks(r).includes(task))
  switch (page) {
    case 'alerts':
      return {
        全部预警: v.risks,
        低库存: v.onsite.filter((r) => r.low),
        临近效期: v.onsite.filter((r) => r.soon),
        已过期: v.onsite.filter((r) => r.expired),
        隔离与冻结: v.onsite.filter((r) => ['held', 'frozen'].includes(r.state)),
      }
    case 'inbound':
      return { 待验收: state('pending'), 待上架: state('ready'), 已隔离: state('held') }
    case 'outbound':
      return { 可领用: allowed('issue'), 已领用: state('issued') }
    case 'transfer':
      return { 调拨在途: state('transit'), 可调出: allowed('transfer') }
    case 'count':
      return { 可盘点: state('available'), 盘点冻结: state('frozen') }
    case 'labels':
      return { 全部标签: v.rows }
    default:
      return {
        全部库存: v.onsite,
        可用: allowed('issue'),
        待验收: state('pending'),
        待上架: state('ready'),
        受限: v.onsite.filter((r) => r.expired || r.state === 'held' || r.state === 'frozen'),
      }
  }
}
