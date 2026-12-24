import { useId } from 'react'

export function Logo() {
  return (
    <svg width="39" height="39" viewBox="0 0 40 40" aria-hidden="true">
      <path fill="#51d4fe" d="M3 12 20 2l17 10-7.5 4.5L20 11 10 17v9l-7 4Z" />
      <path fill="#4098ff" d="m37 15-7 4v5L20 30 10 24 3 29l17 10 17-10Z" />
      <path fill="#fff" d="m3 20 8-4c7-3 11 7 18 3l8-4v6l-8 4c-8 4-12-6-18-3l-8 4Z" />
    </svg>
  )
}
export function Dam() {
  return (
    <svg viewBox="0 0 236 189" className="dam" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="water" x2="0" y2="1">
          <stop stopColor="#2282c7" stopOpacity=".36" />
          <stop offset="1" stopColor="#3984c6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 94 52 62l15 6 39-41 19 5 14 21 32-31 14 2 27-23 24 14v99H0Z" fill="#163656" />
      <path
        d="m0 55 32 18 43-25 17 3 14-24 19 5 13 20 33-30 14 2 27-23 24 14M0 41l21 11 19-3 12 6 18-8 25-26 26 12M152 41l20-11 15 2 26-26"
        stroke="#2b5075"
      />
      <path d="M0 32 39 61l16-1 46 30 50-28 12-1 45-31 28 12v82H0Z" fill="#1c4369" />
      <path stroke="#33628e" d="M0 32 39 61l16-1 46 30 50-28 12-1 45-31 28 12" />
      <path fill="url(#water)" d="M0 81h236v108H0Z" />
      <g stroke="#457aa7" strokeWidth=".7">
        <path d="M0 85h78m-70 4h37m97-3h70m-15-3h39M14 97h20m73 37h41m-80 22h33m15-9h39m-42 5h30m15-8h49M0 124h64M0 132h113m-37 9h26m44 21h44" />
      </g>
      <g fill="#18436a" stroke="#4987b5" strokeWidth=".9" strokeLinejoin="round">
        <path d="M-8 87 52 73l184 12v28l-68 33-121-33-55 7Z" />
        <path d="m-9 87 67-15 148 16-16 5L57 78l-66 15Z" />
        <path d="m57 78 133 15 8 41-30 12-121-33Z" />
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={'translate(' + (58 + i * 16) + ' ' + (78 + i * 1.85) + ')'}>
            <path d={'M0 0h10v13L4 ' + (35 + 2 * i) + 'l-12 -3L0 13Z'} fill="#102e51" />
            <path
              d={'M-1 14h10l-4 ' + (16 + 2 * i) + ' 7 5 -31 1 10 -6Z'}
              fill="#68add7"
              opacity=".46"
            />
            <path d="M-1 -4 3 -7l11 1-4 3V0L-1 -1Z" />
          </g>
        ))}
        <path d="M189 93 236 66v35l-39 33Z" />
        <path d="m182 87 54-27v6l-47 27Z" />
        <path d="M26 79V61l14-9 14 3v18l-13 4Z" />
        <path d="M26 61 41 64l13-9M41 64v13" />
        <path d="M29 64v7m4-6v6m4-6v7m6-6 9-6" />
      </g>
      <path d="M55 115q4-4 9 1 5-5 13 1t19 4q6-3 16 4t27 6q6-2 15 3t23 2" stroke="#639ec7" />
    </svg>
  )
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
