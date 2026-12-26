import { useTheme } from 'styled-components'
import { initial, initialGround, patinaAngle } from '../theme/whimsical/look'

// IlluminatedInitial
// Inputs: letter, one capital letter.
// Output: the letter in a gilded square with foliage, like the first
// letter of an old book, worn like the stickers. Its size comes from the parent.
// Effects: none.
export function IlluminatedInitial({ letter }: { letter: string }) {
  const theme = useTheme()
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <rect x="1" y="1" width="58" height="58" fill={initial.border} />
      <rect x="4" y="4" width="52" height="52" fill={initialGround(letter)} />
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 30 30)`}>
          <path d={initial.stems} fill="none" stroke={initial.foliage} strokeWidth="1.6" />
          <circle cx="9" cy="22" r="2.2" fill={initial.berries[0]} />
          <circle cx="22" cy="9" r="2.2" fill={initial.berries[1]} />
          <path d={initial.leaf} fill={initial.foliage} />
        </g>
      ))}
      <rect x="4" y="4" width="52" height="52" fill="none" stroke={initial.gold} />
      <text
        x="30"
        y="45"
        textAnchor="middle"
        fontFamily={theme.fonts.title}
        fontSize="46"
        fill={initial.gold}
        stroke={initial.edge}
        strokeWidth=".7"
      >
        {letter}
      </text>
      <image
        href={initial.patina}
        x="1"
        y="1"
        width="58"
        height="58"
        transform={`rotate(${patinaAngle(letter)} 30 30)`}
      />
    </svg>
  )
}
