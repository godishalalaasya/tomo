export function BoarMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 3.5c8.4 0 14 5.2 14 12.2 0 5-2.8 8.4-6.1 10.4L25.8 35 20 31.8 14.2 35l-2.1-8.9C8.8 24.1 6 20.7 6 15.7c0-7 5.6-12.2 14-12.2z"
        fill="#f2e8d5"
        stroke="#c9b48e"
        strokeWidth="1.6"
      />
      <path d="M9 11L13 4l2.4 7.1L9 11z" fill="#1b2436" />
      <path d="M31 11L27 4l-2.4 7.1L31 11z" fill="#1b2436" />
      <ellipse cx="15" cy="18" rx="3.2" ry="4.2" fill="#0b0e14" />
      <ellipse cx="25" cy="18" rx="3.2" ry="4.2" fill="#0b0e14" />
      <circle cx="15" cy="18" r="1.25" fill="#4ec9b0" />
      <circle cx="25" cy="18" r="1.25" fill="#4ec9b0" />
      <ellipse cx="20" cy="26.5" rx="4.4" ry="3" fill="#1b2436" opacity="0.85" />
      <path d="M17 31.5h6" stroke="#d4572b" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

