export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 22"
      role="img"
      aria-label="BigTechFinancials"
      className={className}
    >
      <path d="M1.5 6.5h9.5c1.6 0 2.6.7 3.6 2.4" fill="none" stroke="#1868DB" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M1.5 12h14" fill="none" stroke="#101214" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M1.5 17.5h9.5c1.6 0 2.6-.7 3.6-2.4" fill="none" stroke="#1868DB" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16.2 12H22" fill="none" stroke="#101214" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="24.5" cy="12" r="2" fill="#1868DB" />
      <text
        x="32"
        y="16.5"
        fill="#101214"
        fontFamily="Manrope, sans-serif"
        fontSize="15"
        fontWeight="700"
        letterSpacing="-0.45"
      >
        Big
        <tspan fill="#1868DB">Tech</tspan>
        Financials
      </text>
    </svg>
  );
}
