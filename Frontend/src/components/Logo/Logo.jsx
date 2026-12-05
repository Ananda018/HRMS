export function Logo({ size = 34, showWordmark = true, lightText = false }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="KoraHR logo"
      >
        <defs>
          <linearGradient id="korahrLogoGrad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4154f1" />
            <stop offset="100%" stopColor="#6d7cff" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#korahrLogoGrad)" />
        <path d="M20 17v30" stroke="#ffffff" strokeWidth="5.5" strokeLinecap="round" />
        <path
          d="M43 18L26 32l17 14"
          stroke="#ffffff"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="45" cy="18" r="3.5" fill="#a5f3fc" />
      </svg>

      {showWordmark && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
          <span
            style={{
              fontSize: 17,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: lightText ? '#ffffff' : '#1a2347',
            }}
          >
            Kora<span style={{ color: lightText ? '#a5f3fc' : '#4154f1' }}>HR</span>
          </span>
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: lightText ? 'rgba(255,255,255,0.72)' : '#9aa3b5',
            }}
          >
            Workforce Suite
          </span>
        </div>
      )}
    </div>
  );
}
