interface TeamTerminatorsLogoProps {
  className?: string;
  size?: number;
}

export function TeamTerminatorsLogo({
  className = '',
  size = 34,
}: TeamTerminatorsLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="tt-logo-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141822" />
          <stop offset="100%" stopColor="#07090D" />
        </linearGradient>
        <linearGradient id="tt-logo-ring" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3D396" />
          <stop offset="100%" stopColor="#E2B96F" />
        </linearGradient>
      </defs>
      <path
        d="M32 4L56 17.5V46.5L32 60L8 46.5V17.5L32 4Z"
        fill="url(#tt-logo-bg)"
        stroke="url(#tt-logo-ring)"
        strokeWidth="2.75"
        strokeLinejoin="round"
      />
      <path
        d="M32 10L50.5 20.4V43.6L32 54L13.5 43.6V20.4L32 10Z"
        stroke="rgba(245, 241, 232, 0.2)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path d="M16 22H30V26.5H25.2V43H20.8V26.5H16V22Z" fill="#F5F1E8" />
      <path d="M34 22H48V26.5H43.2V43H38.8V26.5H34V22Z" fill="#E2B96F" />
      <rect
        x="29.5"
        y="29.5"
        width="5"
        height="5"
        rx="0.5"
        transform="rotate(45 32 32)"
        fill="#F3D396"
      />
    </svg>
  );
}
