import { Part } from './Artwork'
import { status } from '../model'
import type { Row, Show } from '../model'
import { actions } from '../../shared/contract'
import type { EventRow } from '../../shared/contract'

export function Badge({ row }: { row: Row }) {
  const [label, color] = status(row)
  return <span className={'badge ' + color}>{label}</span>
}
export function Identity({ row: r }: { row: Row }) {
  return (
    <div className="identity">
      <Part type={r.item.icon} />
      <div>
        <strong>{r.item.name}</strong>
        <small>{r.sku}</small>
      </div>
    </div>
  )
}
export function History({ events, show }: { events: EventRow[]; show: Show }) {
  return (
    <div className="history">
      {events.map((e) => (
        <article key={e.id}>
          <div>
            <strong>{actions[e.action]}</strong>{' '}
            <button className="link" onClick={() => show('detail', e.tag)}>
              {e.tag}
            </button>
            {e.related && (
              <>
                {' '}
                →{' '}
                <button className="link" onClick={() => show('detail', e.related!)}>
                  {e.related}
                </button>
              </>
            )}{' '}
          </div>
          <p>{e.note}</p>
          <small>
            {e.at}　{e.actor}　{e.warehouse}
            {e.destination ? ' → ' + e.destination : ''}
          </small>
        </article>
      ))}
    </div>
  )
}
