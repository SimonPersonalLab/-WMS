import { useId, useLayoutEffect, useRef, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import type { Snapshot } from '../../shared/contract'
import { dailyMovements } from './movements'
import type { WindowDays } from './movements'
import './trend.css'

const series = [
  { key: 'inbound', label: '入库', color: '#1e5eae' },
  { key: 'outbound', label: '出库', color: '#009b94' },
] as const

function ticksFor(max: number) {
  const base = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)))
  const step = [1, 2, 3, 5, 10].find((n) => n * base * 4 >= max)! * base
  return Array.from({ length: Math.max(3, Math.ceil(max / step)) + 1 }, (_, i) => i * step)
}

function Plot({ points }: { points: ReturnType<typeof dailyMovements> }) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const [{ width, height }, resize] = useState({ width: 600, height: 180 })
  const [active, select] = useState<number>()
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const last = points.length - 1
  const axis = ticksFor(Math.max(...points.flatMap((p) => [p.inbound, p.outbound])))
  const max = axis[axis.length - 1]
  const left = String(max).length * 7 + 15
  const right = width - 18
  const bottom = height - 28
  const x = (i: number) => left + ((right - left) * i) / last
  const y = (value: number) => bottom - ((bottom - 10) * value) / max
  const clamp = (i: number) => Math.min(last, Math.max(0, i))
  const steps =
    last === 6
      ? right - left >= 240
        ? 6
        : 3
      : Math.min(10, Math.max(3, Math.floor((right - left) / 55)))
  const labels = Array.from({ length: steps + 1 }, (_, i) => Math.round((last * i) / steps))
  const selected = active ?? last
  const point = points[selected]
  const empty = points.every((p) => !p.inbound && !p.outbound)

  return (
    <div
      className="movementPlot"
      role="slider"
      aria-label="每日出入库笔数"
      tabIndex={0}
      aria-valuemin={1}
      aria-valuemax={points.length}
      aria-valuenow={selected + 1}
      aria-valuetext={point.date + '，入库 ' + point.inbound + ' 笔，出库 ' + point.outbound + ' 笔'}
      ref={ref}
      onFocus={() => select((i) => i ?? last)}
      onBlur={() => select(undefined)}
      onKeyDown={(e) => {
        switch (e.key) {
          case 'ArrowLeft':
          case 'ArrowDown':
            select(clamp(selected - 1))
            break
          case 'ArrowRight':
          case 'ArrowUp':
            select(clamp(selected + 1))
            break
          case 'Home':
            select(0)
            break
          case 'End':
            select(last)
            break
          case 'Escape':
            select(undefined)
            break
          default:
            return
        }
        e.preventDefault()
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.buttons) pick(e.clientX)
      }}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') select(undefined)
      }}
      onPointerCancel={() => select(undefined)}
    >
      <svg width="100%" height="100%" aria-hidden="true">
        <defs>
          {series.map(({ key, color }) => (
            <linearGradient key={key} id={id + key} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor={color} stopOpacity=".12" />
              <stop offset="1" stopColor={color} stopOpacity=".01" />
            </linearGradient>
          ))}
        </defs>
        {axis.map((t) => (
          <g key={t}>
            <line
              x1={left}
              x2={right}
              y1={y(t)}
              y2={y(t)}
              stroke={t ? '#e1e8f2' : '#ced9e7'}
              strokeDasharray={t ? '4 4' : undefined}
            />
            <text x={left - 11} y={y(t) + 4} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {labels.map((i) => (
          <text key={i} x={x(i)} y={height - 5} textAnchor="middle">
            {points[i].date.slice(5).replace('-', '/')}
          </text>
        ))}
        {active !== undefined && (
          <line
            x1={x(active)}
            x2={x(active)}
            y1={6}
            y2={bottom}
            stroke="#9bacc4"
            strokeDasharray="4 3"
          />
        )}
        {!empty &&
          series.map(({ key, color }) => {
            const line = points.map((p, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(p[key])).join(' ')
            return (
              <g key={key}>
                <path fill={'url(#' + id + key + ')'} d={line + ' V' + bottom + ' H' + left + ' Z'} />
                <path
                  d={line}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {points.map((p, i) => {
                  if (last > 6 && active !== i) return null
                  const r = active === i ? 5 : 3.5
                  return (
                    <circle
                      key={i}
                      cx={x(i)}
                      cy={y(p[key])}
                      r={r}
                      stroke={color}
                      strokeWidth={2.3}
                      fill="white"
                    />
                  )
                })}
              </g>
            )
          })}
      </svg>
      {empty && <span className="noMovements">这段时间暂无出入库记录</span>}
      {active !== undefined && (
        <div
          className="movementTip"
          aria-hidden="true"
          style={{ left: x(active) + (x(active) > width / 2 ? -128 : 12) }}
        >
          <strong>{point.date}</strong>
          {series.map(({ key, label, color }) => (
            <span key={key}>
              <i style={{ background: color }} />
              {label}
              <b>{point[key]} 笔</b>
            </span>
          ))}
        </div>
      )}
    </div>
  )

  function pick(clientX: number) {
    const offset = clientX - ref.current!.getBoundingClientRect().left - left
    select(clamp(Math.round((offset * last) / (right - left))))
  }
}

export function MovementTrend({ data, scope }: { data: Snapshot; scope: string }) {
  const [days, setDays] = useState<WindowDays>(7)
  const points = dailyMovements(data.events, data.today, scope, days)
  const name = scope ? data.warehouses.find((w) => w.id === scope)?.name : '全部仓库'
  const title = useId()
  return (
    <section className="panel movementTrend" aria-labelledby={title}>
      <header>
        <div className="trendTitle">
          <h2 id={title}>出入库趋势</h2>
          <div className="trendHelp">
            <button className="iconBtn" aria-label="出入库统计口径" aria-describedby={title + '-help'}>
              <CircleHelp size={16} />
            </button>
            <div role="tooltip" id={title + '-help'}>
              按作业笔数统计，包含今天。
              <br />
              入库含收货、退库和调拨签收。
              <br />
              出库含领用和调拨发运。
            </div>
          </div>
          <small>{name}</small>
        </div>
        <div className="movementLegend" aria-live="polite">
          {series.map(({ key, label, color }) => (
            <span key={key}>
              <i style={{ color }} />
              {label}
              <b>{points.reduce((n, p) => n + p[key], 0)}</b> 笔
            </span>
          ))}
        </div>
        <div className="trendPeriod" role="group" aria-label="趋势时间范围">
          {([7, 30] as const).map((n) => (
            <button key={n} aria-pressed={n === days} onClick={() => setDays(n)}>
              近{n}天
            </button>
          ))}
        </div>
      </header>
      <Plot key={scope + '/' + days + '/' + data.today} points={points} />
    </section>
  )
}
