/**
 * Original, simplified line drawings of each monument, used as a dashed "guide outline"
 * inside an empty motif window. Drawn for this app, not traced from banknote artwork.
 * viewBox 0 0 160 100, stroked with currentColor.
 */
import type { ReactNode } from 'react';

const wheel = () => {
  const cx = 80, cy = 50;
  const spokes: ReactNode[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const r0 = 9, r1 = 33;
    spokes.push(
      <line key={i} x1={cx + r0 * Math.cos(a)} y1={cy + r0 * Math.sin(a)} x2={cx + r1 * Math.cos(a)} y2={cy + r1 * Math.sin(a)}
        strokeWidth={i % 2 === 0 ? 2.6 : 1.1} />,
    );
  }
  const beads: ReactNode[] = [];
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    beads.push(<circle key={i} cx={cx + 40 * Math.cos(a)} cy={cy + 40 * Math.sin(a)} r={0.9} />);
  }
  return (
    <>
      <circle cx={cx} cy={cy} r={43} />
      <circle cx={cx} cy={cy} r={37} />
      <circle cx={cx} cy={cy} r={33} />
      <circle cx={cx} cy={cy} r={9} />
      <circle cx={cx} cy={cy} r={4} />
      {spokes}
      {beads}
    </>
  );
};

const MOTIFS: Record<string, () => ReactNode> = {
  konark: wheel,

  // Kailasa temple, Ellora: a stepped rock-cut shrine set into a carved cliff
  ellora: () => (
    <>
      <path d="M6 92 L6 30 Q20 22 34 28 L34 92" />
      <path d="M154 92 L154 30 Q140 22 126 28 L126 92" />
      <path d="M2 92 H158" />
      <path d="M44 92 V64 H116 V92" />
      <path d="M52 64 V52 H108 V64" />
      <path d="M60 52 L66 40 H94 L100 52" />
      <path d="M68 40 L72 30 H88 L92 40" />
      <path d="M74 30 Q80 20 86 30" />
      <path d="M80 20 V15" />
      <path d="M72 92 V76 Q80 68 88 76 V92" />
      <path d="M50 92 V70 M110 92 V70" />
      <path d="M38 92 V74 H44 M122 92 V74 H116" />
    </>
  ),

  // The stone chariot at Vijaya Vitthala, Hampi
  hampi: () => (
    <>
      <path d="M2 94 H158" />
      <path d="M40 86 H120 V74 H40 Z" />
      <path d="M46 74 V70 H114 V74" />
      <circle cx={60} cy={84} r={11} />
      <circle cx={60} cy={84} r={3} />
      <circle cx={100} cy={84} r={11} />
      <circle cx={100} cy={84} r={3} />
      <path d="M52 70 V44 H108 V70" />
      <path d="M58 70 V50 H102 V70" />
      <path d="M48 44 H112 L106 36 H54 Z" />
      <path d="M60 36 L66 26 H94 L100 36" />
      <path d="M70 26 Q80 12 90 26" />
      <path d="M80 14 V9" />
      <path d="M72 70 V58 Q80 52 88 58 V70" />
      <path d="M30 86 L40 80 M130 86 L120 80" />
      <path d="M22 94 L26 84 L34 82 L36 94 M138 94 L134 84 L126 82 L124 94" />
    </>
  ),

  // Rani ki Vav: tiers of pillared galleries stepping down into the well
  'rani-ki-vav': () => (
    <>
      <path d="M2 14 H158" />
      <path d="M8 14 L22 34 H138 L152 14" />
      <path d="M22 34 L36 54 H124 L138 34" />
      <path d="M36 54 L50 74 H110 L124 54" />
      <path d="M50 74 L60 90 H100 L110 74" />
      {[30, 46, 62, 78, 94, 110, 126].map((x) => <path key={`a${x}`} d={`M${x} 18 V32`} />)}
      {[44, 58, 72, 88, 102, 116].map((x) => <path key={`b${x}`} d={`M${x} 38 V52`} />)}
      {[58, 70, 80, 90, 102].map((x) => <path key={`c${x}`} d={`M${x} 58 V72`} />)}
      <path d="M68 90 V80 Q80 72 92 80 V90" />
      <path d="M14 22 H146 M28 42 H132 M42 62 H118" strokeDasharray="1 3" />
    </>
  ),

  // The Great Stupa at Sanchi with a torana gateway
  sanchi: () => (
    <>
      <path d="M2 92 H158" />
      <path d="M50 92 V84 H150 V92" />
      <path d="M56 84 V78 H144 V84" />
      <path d="M62 78 A38 34 0 0 1 138 78" />
      <path d="M92 44 V36 H108 V44" />
      <path d="M100 36 V20" />
      <path d="M92 30 H108 M94 25 H106 M96 21 H104" />
      <path d="M58 78 H142" strokeDasharray="2 2" />
      <path d="M14 92 V30 M40 92 V30" />
      <path d="M8 34 Q27 28 46 34" />
      <path d="M8 44 Q27 38 46 44" />
      <path d="M8 54 Q27 48 46 54" />
      <path d="M8 30 L6 26 M46 30 L48 26" />
      <path d="M20 34 V54 M27 34 V54 M34 34 V54" strokeDasharray="1 2" />
    </>
  ),

  // Lahori Gate of the Red Fort: wall, central arch, flanking towers with chhatris
  'red-fort': () => (
    <>
      <path d="M2 92 H158" />
      <path d="M4 92 V54 H44 V92 M116 92 V54 H156 V92" />
      {[6, 14, 22, 30, 38, 118, 126, 134, 142, 150].map((x) => <path key={x} d={`M${x} 54 V50 H${x + 4} V54`} />)}
      <path d="M44 92 V34 H116 V92" />
      <path d="M66 92 V64 Q80 46 94 64 V92" />
      <path d="M58 92 V58 Q80 34 102 58 V92" />
      <path d="M48 34 V26 H112 V34" />
      {[56, 68, 80, 92, 104].map((x) => <path key={`d${x}`} d={`M${x - 4} 26 Q${x} 18 ${x + 4} 26`} />)}
      <path d="M36 92 V30 H52 V92 M108 92 V30 H124 V92" />
      <path d="M34 30 Q44 14 54 30 M106 30 Q116 14 126 30" />
      <path d="M44 16 V12 M116 16 V12" />
      <path d="M50 44 H110" />
    </>
  ),
};

export function NoteMotif({ placeId, className, guide }: { placeId: string; className?: string; guide?: boolean }) {
  const draw = MOTIFS[placeId];
  return (
    <svg
      viewBox="0 0 160 100"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={guide ? '3.5 2.5' : undefined}
      aria-hidden="true"
    >
      {draw?.()}
    </svg>
  );
}
