/**
 * Small flat illustrations in the colors of the Startup Village logo (DESIGN.md §4).
 * They are decorative: the text next to them always says the same thing.
 */

interface IllustrationProps {
  size?: number;
}

const SHADOW = <ellipse cx="60" cy="104" rx="42" ry="7" fill="#033958" opacity="0.12" />;

/** A parcel with brand-blue tape and a white label. */
export function ParcelIllustration({ size = 120 }: IllustrationProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      {SHADOW}
      <path d="M20 40l40-18 40 18v46l-40 18-40-18z" fill="#E8C48E" />
      <path d="M60 58v46l40-18V40z" fill="#D4A86A" />
      <path d="M20 40l40 18 40-18-40-18z" fill="#F4DCB2" />
      <path d="M38 31l40 18v14l-8 4V53L30 35z" fill="#16AEE5" />
      <path d="M70 75l18-8v12l-18 8z" fill="#FFFFFF" />
    </svg>
  );
}

/** An envelope with a colored stamp; with `leaving`, an arrow shows it is sent out. */
export function EnvelopeIllustration({
  size = 120,
  leaving = false,
  stamp = '#6CBB61',
}: IllustrationProps & { leaving?: boolean; stamp?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      {SHADOW}
      <rect
        x="14"
        y="40"
        width="92"
        height="58"
        rx="4"
        fill="#FFFFFF"
        stroke="#033958"
        strokeWidth="3"
      />
      <path d="M14 44l46 32 46-32" fill="none" stroke="#033958" strokeWidth="3" />
      <path d="M14 98l34-28M106 98L72 70" stroke="#033958" strokeWidth="3" />
      <rect x="82" y="48" width="16" height="18" fill={stamp} />
      {leaving && (
        <path
          d="M78 20h26M94 10l10 10-10 10"
          stroke={stamp}
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

/** A phone showing a QR code (pickup at the counter). */
export function QrIllustration({ size = 120 }: IllustrationProps) {
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width="13" height="13" fill="none" stroke="#033958" strokeWidth="3" />
      <rect x={x + 4} y={y + 4} width="5" height="5" fill="#033958" />
    </g>
  );
  // A fixed pattern, so the drawing is the same on every render.
  const cells = [
    [3, 0],
    [4, 1],
    [2, 2],
    [5, 2],
    [3, 3],
    [6, 3],
    [0, 4],
    [2, 4],
    [4, 4],
    [3, 5],
    [5, 5],
    [6, 5],
    [2, 6],
    [4, 6],
    [6, 6],
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <ellipse cx="60" cy="108" rx="30" ry="5" fill="#033958" opacity="0.12" />
      <rect x="28" y="14" width="64" height="92" rx="10" fill="#033958" />
      <rect x="33" y="24" width="54" height="72" rx="3" fill="#FFFFFF" />
      {finder(36, 28)}
      {finder(71, 28)}
      {finder(36, 63)}
      {cells.map(([column, row]) => (
        <rect
          key={`${column}-${row}`}
          x={38 + column * 7}
          y={30 + row * 7}
          width="6"
          height="6"
          fill="#033958"
        />
      ))}
      <rect x="33" y="58" width="54" height="3" fill="#FCB332" />
    </svg>
  );
}

/** A damaged parcel with a pink alert (incidents). */
export function DamagedParcelIllustration({ size = 120 }: IllustrationProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      {SHADOW}
      <path d="M20 44l40-18 40 18v42l-40 18-40-18z" fill="#E8C48E" />
      <path d="M60 62v42l40-18V44z" fill="#D4A86A" />
      <path d="M20 44l40 18 18-8-4-10 8-4-2-8-20-6z" fill="#F4DCB2" />
      <path
        d="M66 70l6 8-4 6 6 8"
        stroke="#EE265D"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="96" cy="22" r="14" fill="#EE265D" />
      <path d="M96 14v10M96 29v1" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** The four blocks of the logo, in a row (decoration of titles and colored panels). */
export function LogoBlocks({ size = 16 }: IllustrationProps) {
  const colors = ['var(--sv-blue)', 'var(--sv-yellow)', 'var(--sv-pink)', 'var(--sv-green)'];
  return (
    <span style={{ display: 'inline-flex', gap: Math.round(size / 4) }} aria-hidden="true">
      {colors.map((color) => (
        <span
          key={color}
          style={{
            width: size,
            height: Math.round(size * 1.25),
            background: color,
            clipPath: 'polygon(0 22%, 100% 0, 100% 100%, 0 78%)',
          }}
        />
      ))}
    </span>
  );
}
