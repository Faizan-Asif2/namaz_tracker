// Clean, high-contrast gold Kaaba-inspired emblem used beside the Arabic-only wordmark.
export default function KaabaLogo({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_2px_6px_rgba(245,185,66,0.28)]"
    >
      <defs>
        <linearGradient id="ntGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f5b942" />
          <stop offset="100%" stopColor="#d9971f" />
        </linearGradient>
      </defs>
      {/* Cube base */}
      <path
        d="M24 6L41 15V33L24 42L7 33V15L24 6Z"
        fill="#0d352c"
        stroke="url(#ntGold)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Top diamond */}
      <path
        d="M24 6L41 15L24 24L7 15L24 6Z"
        fill="#154d40"
        stroke="url(#ntGold)"
        strokeWidth="1.5"
      />
      {/* Center vertical edge */}
      <path d="M24 24V42" stroke="url(#ntGold)" strokeWidth="1.6" opacity="0.9" />
      {/* Kiswah gold band */}
      <path
        d="M7 21.5L24 30.5L41 21.5"
        stroke="url(#ntGold)"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      {/* Subtle door detail */}
      <path
        d="M31 28.5L35 26.4V34.2L31 36.3V28.5Z"
        fill="url(#ntGold)"
      />
    </svg>
  );
}
