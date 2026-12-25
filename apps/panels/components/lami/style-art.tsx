import type { StyleKey } from "@/lib/lami/options";

/** A simple drawn card for a style that has no finished Lami post yet. Not a fake post: only shapes. */
export function StyleArt({ style }: { style: StyleKey }) {
  const box = { width: "100%", height: "100%", display: "block" } as const;
  const bottle = (x: number, y: number, s: number, fill: string, cap: string) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-9" y="-46" width="18" height="16" rx="3" fill={cap} />
      <rect x="-22" y="-30" width="44" height="76" rx="12" fill={fill} />
    </g>
  );
  const art: Record<StyleKey, React.ReactNode> = {
    choose: (
      <>
        <rect width="160" height="200" fill="#005DE0" />
        {[0, 1, 2].map((i) => <rect key={i} x={26 + i * 18} y={34 + i * 16} width="76" height="98" rx="14" fill={["#7aa9ee", "#dbe7fb", "#ffffff"][i]} transform={`rotate(${-10 + i * 8} 80 100)`} />)}
        <circle cx="93" cy="112" r="6" fill="#16264a" /><circle cx="117" cy="115" r="6" fill="#16264a" /><path d="M94 130c7 7 15 8 22 2" stroke="#16264a" strokeWidth="5" fill="none" strokeLinecap="round" />
      </>
    ),
    clean: (<><rect width="160" height="200" fill="#f3f5f8" /><ellipse cx="80" cy="152" rx="42" ry="6" fill="#d8dee8" />{bottle(80, 104, 1, "#16264a", "#5a6884")}<rect x="58" y="174" width="44" height="5" rx="2.5" fill="#16264a" /></>),
    full: (
      <>
        <rect width="160" height="200" fill="#dbe7fb" /><rect x="12" y="14" width="96" height="14" rx="4" fill="#16264a" /><rect x="12" y="34" width="62" height="8" rx="4" fill="#005de0" />
        {bottle(100, 112, 1.05, "#005de0", "#16264a")}
        {[0, 1, 2].map((i) => <g key={i}><circle cx="22" cy={72 + i * 26} r="8" fill="#16264a" /><rect x="36" y={68 + i * 26} width="28" height="7" rx="3.5" fill="#5a6884" /></g>)}
        <rect x="0" y="172" width="160" height="28" fill="#16264a" /><rect x="14" y="182" width="70" height="8" rx="4" fill="#fff" />
      </>
    ),
    dark: (<><rect width="160" height="200" fill="#0b1020" /><path d="M80 0 128 200H32Z" fill="#1d2a4d" /><ellipse cx="80" cy="158" rx="46" ry="7" fill="#2b3b68" />{bottle(80, 110, 1, "#c9d6ef", "#ffffff")}<rect x="50" y="22" width="60" height="4" rx="2" fill="#c9d6ef" /><rect x="62" y="32" width="36" height="3" rx="1.5" fill="#7f90b5" /></>),
    bright: (<><rect width="160" height="200" fill="#ffd23f" /><circle cx="80" cy="112" r="54" fill="#ff6b4a" /><circle cx="63" cy="100" r="8" fill="#16264a" /><circle cx="97" cy="100" r="8" fill="#16264a" /><path d="M58 122c12 20 32 20 44 0Z" fill="#fff" /><rect x="24" y="18" width="112" height="20" rx="6" fill="#16264a" transform="rotate(-4 80 28)" /></>),
    paper: (
      <>
        <rect width="160" height="200" fill="#f5e9d6" /><path d="M0 128 24 116l22 14 26-16 22 12 26-14 40 16v70H0Z" fill="#2a68d9" /><path d="M0 150l30-10 24 12 30-12 28 12 48-12v60H0Z" fill="#16264a" />
        <path d="M58 58l44-6 6 74-54 4Z" fill="#fff" /><path d="M66 68l28-4 4 52-34 3Z" fill="#e4572e" /><circle cx="124" cy="36" r="16" fill="#f2b134" />
      </>
    ),
    photo: (<><rect width="160" height="200" fill="#b9cbe4" /><path d="M0 132h160v68H0Z" fill="#8a6a4f" /><path d="M0 132h160v8H0Z" fill="#a5836a" /><rect x="104" y="20" width="42" height="62" fill="#eaf3ff" /><path d="M125 20v62M104 50h42" stroke="#b9cbe4" strokeWidth="4" />{bottle(66, 112, 1, "#e9eef6", "#16264a")}<ellipse cx="82" cy="164" rx="42" ry="6" fill="#6d523c" /></>),
    bold: (<><rect width="160" height="200" fill="#005de0" /><text x="8" y="80" fontSize="84" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif" letterSpacing="-6">Aa</text><rect x="12" y="102" width="136" height="24" fill="#fff" /><rect x="12" y="134" width="96" height="24" fill="#fff" /><rect x="12" y="172" width="50" height="8" fill="#16264a" /></>),
  };
  return <svg viewBox="0 0 160 200" preserveAspectRatio="xMidYMid slice" style={box} aria-hidden="true">{art[style]}</svg>;
}
