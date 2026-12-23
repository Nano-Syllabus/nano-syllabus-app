// The Mock up exam's picture on the course page (2026-12-20, user: "gamified thumbnail … so it feels like there is a game
// inside"): the game itself in one look. An answer sheet being marked ✓ ✓ ✗ by the red pen, a PLAY button, and the
// three stars, lit by the student's own best. The pen and the stars move under the pointer (`.group` is the link).
const STAR = 'M0-12 3.5-4.2 12-3.4 5.6 2.3 7.5 10.6 0 6.2-7.5 10.6-5.6 2.3-12-3.4-3.5-4.2Z';
const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);
const BITS: [number, number, number, string][] = [[34, 44, 20, '#FFD54A'], [58, 112, -30, '#5EE6B0'], [26, 146, 40, '#FF8FB1'], [286, 40, -20, '#5EE6B0'], [296, 106, 35, '#FFD54A'], [270, 152, 10, '#8FD0FF'], [74, 24, 50, '#8FD0FF'], [246, 22, 15, '#FF8FB1']];

/** The name stands above the game (2026-12-23, user), except on phones, where the row says it beside the picture. */
export function ExamThumb({ stars, open, minutes }: { stars: number; open: boolean; minutes?: number | null }) {
  const move = 'transition-transform duration-300 ease-out [transform-box:fill-box] [transform-origin:center] ';
  return (
    <svg viewBox="0 0 320 180" aria-hidden className="block h-full w-full" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="180" fill="#4A35D6" />
      <g transform="translate(160 98)" fill="#fff" opacity=".09">
        {RAYS.map((a) => <path key={a} d="M0 0 240-30 240 30Z" transform={`rotate(${a})`} />)}
      </g>
      <circle cx="160" cy="98" r="84" fill="#7C6BFF" opacity=".55" />
      {BITS.map(([x, y, r, c]) => <rect key={`${x}-${y}`} x={x} y={y} width="9" height="5" rx="1.5" fill={c} transform={`rotate(${r} ${x} ${y})`} />)}

      <text x="160" y="22" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="17" fontWeight="700" fill="#fff" className="max-sm:hidden">Mock up exam{minutes ? ` · ${minutes} min` : ''}</text>

      <g className="[transform-box:view-box] [transform-origin:50%_100%] sm:scale-[.84]">
      {/* the answer sheet */}
      <g transform="rotate(-5 160 104)">
        <rect x="97" y="53" width="126" height="108" rx="9" fill="#23136F" opacity=".35" />
        <rect x="95" y="48" width="126" height="108" rx="9" fill="#fff" />
        <rect x="107" y="60" width="62" height="7" rx="3.5" fill="#4A35D6" />
        {[78, 98].map((y, i) => (
          <g key={y}>
            <rect x="107" y={y} width={i ? 66 : 76} height="6" rx="3" fill="#CDD2E4" />
            <path d={`M196 ${y + 2}l5 6 10-13`} fill="none" stroke="#1FA866" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
        <rect x="107" y="118" width="72" height="6" rx="3" fill="#F2A7A2" />
        <path d="M197 114l12 13M209 114l-12 13" stroke="#E0352B" strokeWidth="4.5" strokeLinecap="round" />
      </g>

      {/* the red pen, its tip at the cross */}
      <g className="transition-transform duration-300 ease-out motion-safe:group-hover:-translate-x-[5px] motion-safe:group-hover:translate-y-[5px]">
        <g transform="translate(216 112) rotate(-48)">
          <path d="M0 0 16-8V8Z" fill="#FFE0B8" /><path d="M0 0 6-3V3Z" fill="#7A120C" />
          <rect x="16" y="-8" width="62" height="16" fill="#F04438" /><rect x="16" y="-8" width="62" height="5" fill="#FF8A80" />
          <rect x="62" y="-8" width="6" height="16" fill="#FFD54A" /><rect x="76" y="-8" width="14" height="16" rx="5" fill="#B42318" />
        </g>
      </g>

      {/* stars: 1 bronze, 2 silver, 3 gold */}
      {[[126, 31, 1.15], [160, 25, 1.5], [194, 31, 1.15]].map(([x, y, k], i) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
          <path className={move + (i < stars ? 'motion-safe:group-hover:scale-125' : '')} d={STAR} fill={i < stars ? '#FFD02E' : '#2C1C8C'} stroke={i < stars ? '#fff' : '#9C8FFF'} strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      ))}

      <g className={move + 'motion-safe:group-hover:scale-105'}>
        <rect x="109" y="137" width="102" height="36" rx="18" fill="#B87700" /><rect x="109" y="132" width="102" height="36" rx="18" fill="#FFCB2E" />
        {open ? <path d="M129 141.500v17l14-8.500z" fill="#3B2300" /> : <path d="M128 148h14v11h-14zM131 148v-3a4 4 0 0 1 8 0v3" fill="#3B2300" stroke="#3B2300" strokeWidth="2" fillOpacity={open ? 0 : 1} />}
        <text x="149" y="156.500" fontFamily="Inter, system-ui, sans-serif" fontSize="18" fontWeight="800" letterSpacing=".5" fill="#3B2300">PLAY</text>
      </g>
      </g>
    </svg>
  );
}
