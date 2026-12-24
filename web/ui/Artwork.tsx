import { useId } from 'react'
import stationMark from './lancang.svg?inline'

export function Logo() {
  return <img className="stationMark" src={stationMark} width="44" height="44" alt="" />
}

export function Dam() {
  return <span className="dam" aria-hidden="true" />
}

export function Part({ type }: { type: string }) {
  const id = useId()
  const steel = 'url(#' + id + ')'
  const edge = '#54667c'
  return (
    <span className="part">
      <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1=".05" y1=".4" x2=".95" y2=".2">
            {['#58687a', '#c9d8e3', '#f8fcff', '#96aaba', '#48596a', '#c2d0df'].map((c, i) => (
              <stop key={c} stopColor={c} offset={i * 0.2} />
            ))}
          </linearGradient>
        </defs>
        <ellipse cx="24" cy="38" rx="17" ry="3.3" fill="#344961" opacity=".12" />
        {type === 'bearing' ? (
          <g transform="rotate(-26 24 24)">
            <ellipse cx="24" cy="26" rx="19" ry="15" fill={steel} stroke={edge} />
            <ellipse cx="24" cy="21" rx="19" ry="15" fill={steel} stroke={edge} />
            <ellipse cx="24" cy="21" rx="15.5" ry="12" fill="#344459" stroke="white" />
            {Array.from({ length: 12 }, (_, i) => (
              <circle
                key={i}
                cx={24 + 12.45 * Math.cos((i * Math.PI) / 6)}
                cy={21 + 9.4 * Math.sin((i * Math.PI) / 6)}
                r="2.3"
                fill={steel}
              />
            ))}
            <ellipse cx="24" cy="21" rx="10" ry="8" fill={steel} stroke={edge} />
            <ellipse cx="24" cy="21" rx="7" ry="5.5" fill="#475468" />
            <ellipse cx="24" cy="22.5" rx="6" ry="4.2" fill="#f5f8fc" />
          </g>
        ) : type === 'seal' ? (
          <g transform="rotate(-27 24 24)">
            {[6, 0, -6].map((v) => (
              <g key={v}>
                <ellipse
                  cx="24"
                  cy={24 + v}
                  rx="16"
                  ry="9"
                  fill="none"
                  stroke="#202c39"
                  strokeWidth="4"
                />
                <ellipse
                  cx="24"
                  cy={23 + v}
                  rx="16"
                  ry="9"
                  fill="none"
                  stroke="#697481"
                  strokeWidth="1"
                />
              </g>
            ))}
          </g>
        ) : type === 'sensor' ? (
          <g transform="rotate(30 24 24)">
            <path fill={steel} stroke={edge} d="M20 18h9v22h-9z" />
            <path fill="#1053a0" d="M7 9h31v15H7z" />
            <ellipse cx="36" cy="16" rx="6" ry="9" fill="#237ac6" />
            <ellipse cx="16" cy="16" rx="11" ry="12" fill="#2484d8" />
            <circle cx="16" cy="16" r="9" fill={steel} />
            <circle cx="16" cy="16" r="7" fill="#304462" />
            <path fill="#bee1d6" d="M11 13h10v6H11z" />
            <rect x="15" y="28" width="19" height="6" fill={steel} stroke={edge} />
            <path stroke={edge} d="M20 36h9m-9 2h9" />
          </g>
        ) : type === 'relay' ? (
          <g>
            <path d="M6 12 24 5l18 6-18 8Z" fill="#9eafc4" />
            <path d="m6 12 18 6v24L6 35Z" fill="#566778" />
            <path d="m24 18 18-7v23l-18 8Z" fill="#273c50" />
            <path d="M9 13v14l12 4V17Z" fill="#ced8df" />
            <path d="M10 16v8l9 4v-9Z" fill="#9eafb8" />
            <path d="m26 21 14-6v9l-14 6Z" fill="#5e7e98" />
            <path d="m28 25 9-4" stroke="#e89941" strokeWidth="4" />
            <path stroke="#d2e4f3" strokeWidth="2" d="M9 31v3m4-1v3m4-2v3m12-2v3m5-6v3m5-5v3" />
          </g>
        ) : type === 'plug' ? (
          <g transform="rotate(45 24 24)">
            <rect x="18" y="3" width="12" height="12" fill={steel} />
            <rect x="14" y="11" width="20" height="21" rx="4" fill="#e8ecf2" stroke="#99abba" />
            <path fill="#1468cc" d="M11 23h26v14H11z" />
            <ellipse cx="24" cy="36" rx="13" ry="5" fill="#0b4692" />
            <path stroke="#dbbd76" strokeWidth="2.5" d="M18 36v7m6-7v7m6-7v7" />
            <path stroke="#a5b4bf" d="M17 12v9m4-9v9m4-9v9m4-9v9" />
          </g>
        ) : type === 'bolt' ? (
          <g transform="rotate(44 24 24)">
            <rect x="18" y="3" width="12" height="42" rx="2" fill={steel} stroke={edge} />
            {Array.from({ length: 16 }, (_, i) => (
              <path key={i} d={'M18 ' + (6 + i * 2.4) + 'l12 -2'} stroke={edge} />
            ))}
          </g>
        ) : (
          <g>
            <path d="M4 18 23 9l21 8v13L22 40 4 32Z" fill={steel} stroke={edge} />
            <path fill="#425366" d="m4 18 18 7v15L4 32z" />
            <path fill="#273e51" d="M3 19h13v13H3zm26-7h15v13H29z" />
            <rect x="18" y="10" width="10" height="16" fill={steel} stroke={edge} />
            <rect x="19" y="6" width="8" height="6" fill="#4384c3" />
            <circle cx="10" cy="25" r="5" fill={steel} />
            <circle cx="10" cy="25" r="3" fill="#273a4d" />
          </g>
        )}
      </svg>
    </span>
  )
}
