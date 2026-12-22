// The drawings around the landing headline (redrawn 2026-12-22, user: "shapes being incorrect … good design on the
// shapes only"). One set, one grid: every drawing fills a 200 × 200 box with the same line weight and closed outlines.
// Four per subject, one per corner: top left, top right, bottom left, bottom right.
// Classes (live-landing.css): fill  fb blue tint · fl lime tint · fw white · fa solid blue · fi ink;
// line  b blue · l lime · w thicker · n no line · g dashed guide. No class = ink line, no fill.
export const SKETCHES: { name: string; d: string[] }[] = [
  {
    name: 'Physics',
    d: [
      '<circle class="fb n" cx="100" cy="100" r="50"/><ellipse cx="100" cy="100" rx="80" ry="30"/><ellipse cx="100" cy="100" rx="80" ry="30" transform="rotate(60 100 100)"/><ellipse cx="100" cy="100" rx="80" ry="30" transform="rotate(-60 100 100)"/><circle class="fa" cx="100" cy="100" r="13"/><circle class="fl" cx="180" cy="100" r="8"/><circle class="fl" cx="60" cy="169.3" r="8"/><circle class="fl" cx="60" cy="30.7" r="8"/>',
      '<path class="fl n" d="M24 100 C37.8 41 48.2 41 62 100 C75.8 159 86.2 159 100 100 C113.8 41 124.2 41 138 100 C151.8 159 162.2 159 176 100 Z"/><path d="M24 40 V160 M24 100 H184"/><path class="b" d="M24 100 C37.8 41 48.2 41 62 100 C75.8 159 86.2 159 100 100 C113.8 41 124.2 41 138 100 C151.8 159 162.2 159 176 100"/><circle class="fa" cx="43" cy="55.8" r="7"/><circle class="fa" cx="119" cy="55.8" r="7"/>',
      '<rect class="fb" x="46" y="22" width="108" height="16" rx="6"/><path class="g" d="M100 38 V134 M56 152 Q78 164 100 164"/><path d="M100 38 L56.5 131"/><circle class="fa" cx="49" cy="147" r="18"/><circle class="fl" cx="100" cy="152" r="18"/>',
      '<path class="fl" d="M80 138 C80 120 52 112 52 82 A48 48 0 0 1 148 82 C148 112 120 120 120 138 Z"/><path class="b" d="M91 138 L84 92 L95 102 L100 92 L105 102 L116 92 L109 138"/><rect class="fb" x="80" y="138" width="40" height="22" rx="6"/><path d="M80 149 H120 M91 170 H109"/><path d="M100 10 V20 M28 82 H38 M162 82 H172 M49 31 L56 38 M151 31 L144 38"/>',
    ],
  },
  {
    name: 'Maths',
    d: [
      '<path class="fb" d="M36 160 V44 L172 160 Z"/><path class="fw" d="M36 140 H56 V160 H36 Z"/><path class="b" d="M130 160 A42 42 0 0 1 140 132.8"/>',
      '<path class="fl n" d="M48 44 Q100 236 152 44 Z"/><path d="M22 140 H178 M100 172 V24 M170 132 L178 140 L170 148 M92 32 L100 24 L108 32"/><path class="b" d="M48 44 Q100 236 152 44"/><circle class="fa" cx="74" cy="116" r="7"/><circle class="fa" cx="126" cy="116" r="7"/>',
      '<circle class="fw" cx="100" cy="100" r="70"/><path class="fl" d="M100 100 H170 A70 70 0 0 0 135 39.4 Z"/><path class="b" d="M126 100 A26 26 0 0 0 113 77.5"/><circle class="fa" cx="100" cy="100" r="7"/>',
      '<rect class="fb" x="30" y="30" width="64" height="64" rx="14"/><rect class="fw" x="106" y="30" width="64" height="64" rx="14"/><rect class="fw" x="30" y="106" width="64" height="64" rx="14"/><rect class="fl" x="106" y="106" width="64" height="64" rx="14"/><path d="M62 48 V76 M48 62 H76 M124 62 H152 M52 128 L72 148 M72 128 L52 148 M124 138 H152"/><circle class="fi" cx="138" cy="126" r="3"/><circle class="fi" cx="138" cy="150" r="3"/>',
    ],
  },
  {
    name: 'Chemistry',
    d: [
      '<path class="fb" d="M100 26 L164.1 63 V137 L100 174 L35.9 137 V63 Z"/><circle class="fw b" cx="100" cy="100" r="40"/><circle class="fa" cx="100" cy="26" r="9"/><circle class="fa" cx="164.1" cy="137" r="9"/><circle class="fa" cx="35.9" cy="137" r="9"/>',
      '<path class="fw" d="M84 34 V80 L38 156 Q29 174 49 174 H151 Q171 174 162 156 L116 80 V34 Z"/><path class="fl" d="M60.2 119.3 L38 156 Q29 174 49 174 H151 Q171 174 162 156 L139.8 119.3 Q120 110 100 119.3 T60.2 119.3 Z"/><rect class="fb" x="74" y="22" width="52" height="14" rx="7"/><circle class="fw" cx="84" cy="148" r="8"/><circle class="fw" cx="116" cy="142" r="6"/><circle class="fa" cx="100" cy="96" r="4"/>',
      '<path d="M100 76 L46 128 M100 76 L154 128"/><circle class="fb" cx="100" cy="74" r="38"/><circle class="fl" cx="44" cy="130" r="23"/><circle class="fl" cx="156" cy="130" r="23"/><path class="b" d="M80 66 A22 22 0 0 1 94 53"/>',
      '<path class="fw" d="M52 34 V148 A19 19 0 0 0 90 148 V34 Z"/><path class="fb" d="M52 96 H90 V148 A19 19 0 0 1 52 148 Z"/><path class="fw" d="M110 34 V148 A19 19 0 0 0 148 148 V34 Z"/><path class="fl" d="M110 72 H148 V148 A19 19 0 0 1 110 148 Z"/><path d="M44 34 H98 M102 34 H156"/><circle class="fa" cx="70" cy="126" r="4"/><circle class="fw" cx="124" cy="104" r="5"/><circle class="fw" cx="134" cy="130" r="6"/>',
    ],
  },
  {
    name: 'Biology',
    d: [
      '<path class="fl" d="M100 34 C150 30 184 62 180 102 C176 146 138 168 96 166 C52 164 18 138 20 98 C22 58 54 38 100 34 Z"/><circle class="fb" cx="90" cy="96" r="30"/><circle class="fa" cx="84" cy="92" r="9"/><g transform="rotate(-28 146 126)"><ellipse class="fw" cx="146" cy="126" rx="21" ry="11"/><path d="M134 126 L140 121 L146 131 L152 121 L158 126"/></g><circle class="fw" cx="140" cy="72" r="8"/><circle class="fw" cx="58" cy="140" r="6"/>',
      '<path d="M127 36 H73 M136 48 H64 M127 60 H73 M73 88 H127 M64 100 H136 M73 112 H127 M127 140 H73 M136 152 H64 M127 164 H73"/><path class="b w" d="M100 22 C148 40.9 148 55.1 100 74 C52 92.9 52 107.1 100 126 C148 144.9 148 159.1 100 178"/><path class="l w" d="M100 22 C52 40.9 52 55.1 100 74 C148 92.9 148 107.1 100 126 C52 144.9 52 159.1 100 178"/>',
      '<path class="fl" d="M42 160 C28 88 84 34 166 34 C172 116 116 174 42 160 Z"/><path d="M24 178 L138 62 M70 131.2 V92 M70 131.2 H110 M98 102.7 V68 M98 102.7 H134"/>',
      '<path d="M100 120 V182"/><path class="fl" d="M100 168 C108 144 132 136 152 142 C148 164 124 176 100 168 Z"/><path class="fl" d="M100 156 C94 138 74 130 56 134 C60 154 80 164 100 156 Z"/><ellipse class="fw" cx="100" cy="42" rx="15" ry="22" transform="rotate(0 100 72)"/><ellipse class="fw" cx="100" cy="42" rx="15" ry="22" transform="rotate(60 100 72)"/><ellipse class="fw" cx="100" cy="42" rx="15" ry="22" transform="rotate(120 100 72)"/><ellipse class="fw" cx="100" cy="42" rx="15" ry="22" transform="rotate(180 100 72)"/><ellipse class="fw" cx="100" cy="42" rx="15" ry="22" transform="rotate(240 100 72)"/><ellipse class="fw" cx="100" cy="42" rx="15" ry="22" transform="rotate(300 100 72)"/><circle class="fa" cx="100" cy="72" r="14"/>',
    ],
  },
  {
    name: 'Accounts',
    d: [
      '<rect class="fb" x="40" y="128" width="30" height="38" rx="4"/><rect class="fl" x="85" y="104" width="30" height="62" rx="4"/><rect class="fb" x="130" y="78" width="30" height="88" rx="4"/><path d="M24 166 H176"/><path class="b" d="M40 98 L82 70 L108 80 L156 34 M134 34 H156 V56"/>',
      '<path class="fb" d="M94 106 V38 A68 68 0 1 0 162 106 Z"/><path d="M94 106 L45.9 154.1"/><path class="fl" d="M110 90 V22 A68 68 0 0 1 178 90 Z"/>',
      '<circle class="fl" cx="100" cy="100" r="72"/><circle class="fw" cx="100" cy="100" r="54"/><text x="100" y="117" text-anchor="middle">Rs</text>',
      '<rect class="fw" x="46" y="22" width="108" height="156" rx="16"/><rect class="fb" x="62" y="40" width="76" height="32" rx="6"/><path d="M118 56 H126"/><rect class="fw" x="62" y="90" width="20" height="16" rx="5"/><rect class="fw" x="90" y="90" width="20" height="16" rx="5"/><rect class="fl" x="118" y="90" width="20" height="16" rx="5"/><rect class="fw" x="62" y="118" width="20" height="16" rx="5"/><rect class="fw" x="90" y="118" width="20" height="16" rx="5"/><rect class="fl" x="118" y="118" width="20" height="16" rx="5"/><rect class="fw" x="62" y="146" width="20" height="16" rx="5"/><rect class="fw" x="90" y="146" width="20" height="16" rx="5"/><rect class="fa" x="118" y="146" width="20" height="16" rx="5"/>',
    ],
  },
  {
    name: 'Economics',
    d: [
      '<path class="g" d="M36 98 H106 V164"/><path d="M36 28 V164 H176 M28 36 L36 28 L44 36 M168 156 L176 164 L168 172"/><path class="b w" d="M56 50 L156 146"/><path class="l w" d="M56 146 L156 50"/><circle class="fa" cx="106" cy="98" r="9"/>',
      '<path class="fb n" d="M28 136 L64 100 L96 116 L134 66 L168 40 V164 H28 Z"/><path d="M28 28 V164 H176"/><path class="b" d="M28 136 L64 100 L96 116 L134 66 L168 40 M146 38 H170 V62"/><circle class="fl" cx="64" cy="100" r="8"/><circle class="fl" cx="96" cy="116" r="8"/><circle class="fl" cx="134" cy="66" r="8"/>',
      '<rect class="fw" x="36" y="42" width="148" height="86" rx="12"/><rect class="fl" x="18" y="64" width="148" height="86" rx="12"/><circle class="fw" cx="92" cy="107" r="26"/><text class="sm" x="92" y="116" text-anchor="middle">Rs</text><path d="M36 82 H48 M136 132 H148"/>',
      '<path d="M100 46 V164 M32 56 H168"/><path d="M44 56 L20 114 M44 56 L68 114 M156 56 L132 114 M156 56 L180 114"/><path class="fb" d="M14 114 H74 A30 30 0 0 1 14 114 Z"/><path class="fl" d="M126 114 H186 A30 30 0 0 1 126 114 Z"/><rect class="fw" x="64" y="162" width="72" height="14" rx="7"/><circle class="fa" cx="100" cy="42" r="12"/>',
    ],
  },
  {
    name: 'Computer',
    d: [
      '<path class="fw" d="M84 138 H116 L122 166 H78 Z"/><rect class="fb" x="22" y="32" width="156" height="106" rx="14"/><path d="M62 168 H138"/><path class="b" d="M70 66 L50 85 L70 104 M130 66 L150 85 L130 104 M110 60 L90 110"/>',
      '<path d="M100 42 L56 102 M100 42 L144 102 M56 102 L32 162 M56 102 L80 162 M144 102 L120 162 M144 102 L168 162"/><circle class="fa" cx="100" cy="40" r="17"/><circle class="fb" cx="56" cy="102" r="16"/><circle class="fb" cx="144" cy="102" r="16"/><circle class="fl" cx="32" cy="162" r="14"/><circle class="fl" cx="80" cy="162" r="14"/><circle class="fl" cx="120" cy="162" r="14"/><circle class="fl" cx="168" cy="162" r="14"/>',
      '<path d="M90 48 V66 M90 134 V152 M132 100 H168 V34 H132 M140 26 L132 34 L140 42"/><rect class="fb" x="50" y="20" width="80" height="28" rx="14"/><path class="fl" d="M90 66 L132 100 L90 134 L48 100 Z"/><rect class="fb" x="50" y="152" width="80" height="28" rx="6"/><circle class="fa" cx="90" cy="100" r="6"/>',
      '<path d="M72 28 V50 M100 28 V50 M128 28 V50 M72 150 V172 M100 150 V172 M128 150 V172 M28 72 H50 M28 100 H50 M28 128 H50 M150 72 H172 M150 100 H172 M150 128 H172"/><rect class="fb" x="50" y="50" width="100" height="100" rx="14"/><rect class="fl" x="74" y="74" width="52" height="52" rx="8"/><circle class="fa" cx="100" cy="100" r="8"/>',
    ],
  },
  {
    name: 'Engineering',
    d: [
      '<path class="fb" d="M154.1 85.5 L172.9 87.2 L172.9 112.8 L154.1 114.5 L148.5 128.0 L160.6 142.4 L142.4 160.6 L128.0 148.5 L114.5 154.1 L112.8 172.9 L87.2 172.9 L85.5 154.1 L72.0 148.5 L57.6 160.6 L39.4 142.4 L51.5 128.0 L45.9 114.5 L27.1 112.8 L27.1 87.2 L45.9 85.5 L51.5 72.0 L39.4 57.6 L57.6 39.4 L72.0 51.5 L85.5 45.9 L87.2 27.1 L112.8 27.1 L114.5 45.9 L128.0 51.5 L142.4 39.4 L160.6 57.6 L148.5 72.0 Z"/><circle class="fw" cx="100" cy="100" r="28"/><circle class="fa" cx="100" cy="100" r="9"/>',
      '<rect class="fl n" x="30" y="56" width="140" height="92" rx="10"/><path d="M62 56 H40 Q30 56 30 66 V138 Q30 148 40 148 H90 M110 148 H160 Q170 148 170 138 V66 Q170 56 160 56 H138"/><path class="b fw" d="M62 56 L68 40 L80 72 L92 40 L104 72 L116 40 L128 72 L138 56"/><path d="M90 126 V170 M110 136 V160"/>',
      '<path class="fl" d="M42 104 L24 138 H60 Z"/><circle class="fl" cx="158" cy="121" r="17"/><path d="M16 138 H68 M132 138 H184"/><rect class="fb" x="20" y="82" width="160" height="22" rx="6"/><path class="b" d="M60 34 V72 M52 64 L60 72 L68 64 M100 34 V72 M92 64 L100 72 L108 64 M140 34 V72 M132 64 L140 72 L148 64"/><path d="M42 166 H158 M42 158 V174 M158 158 V174"/>',
      '<path class="fb" d="M20 142 A80 80 0 0 1 180 142 Q180 152 170 152 H30 Q20 152 20 142 Z"/><path class="fw" d="M62 140 A38 38 0 0 1 138 140 Z"/><path d="M165.8 102.0 L155.4 108.0 M138.0 74.2 L132.0 84.6 M100.0 64.0 L100.0 76.0 M62.0 74.2 L68.0 84.6 M34.2 102.0 L44.6 108.0"/><path class="b" d="M100 140 L148 56.9"/><circle class="fa" cx="100" cy="140" r="8"/>',
    ],
  },
];
