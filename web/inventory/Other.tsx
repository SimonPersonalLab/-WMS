import { useState } from 'react'
import { QrCode, Search } from 'lucide-react'
import { actions } from '../../shared/contract'
import type { Snapshot } from '../../shared/contract'
import type { Show, View } from '../model'
import { History } from '../ui/Stock'
export function Other({
  data,
  scope,
  show,
  bins,
  v,
}: {
  data: Snapshot
  scope: string
  show: Show
  bins: boolean
  v: View
}) {
  const [q, set] = useState('')
  const hits = bins
    ? data.bins.filter((b) => (!scope || scope === b.warehouse) && b.code.includes(q.toUpperCase()))
    : []
  const events = data.events.filter(
    (e) =>
      (!scope || scope === e.warehouse || scope === e.destination) &&
      [e.tag, e.related, e.note, actions[e.action], e.id, e.actor].some((t) =>
        t?.toUpperCase().includes(q.toUpperCase()),
      ),
  )
  return (
    <section className="panel other">
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          placeholder={bins ? '搜索库位码' : '搜索实物码、单据、操作或人员'}
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {bins ? (
        <div className="binList">
          {hits.map((b) => (
            <button key={b.code} onClick={() => show('location', b.code)}>
              <QrCode size={22} />
              <div>
                {b.code}
                <small>
                  {data.warehouses.find((w) => w.id === b.warehouse)?.name}　
                  {v.rows.filter((r) => r.bin === b.code).length} 枚标签
                </small>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <History events={events} show={show} />
      )}
      {!(bins ? hits : events).length && <p className="empty">暂无匹配记录</p>}
    </section>
  )
}
