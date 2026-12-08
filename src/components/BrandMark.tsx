interface BrandMarkProps {
  className?: string;
}

/** Matches the app icon: two opposing arrows for money in and out. */
export function BrandMark({ className = 'size-8' }: BrandMarkProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[28%] bg-[#0b1220] shadow-sm ring-1 ring-black/5 dark:ring-white/10 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 512 512" className="size-[78%]" fill="none">
        <path
          d="M118 196h246"
          stroke="#34d399"
          strokeWidth="42"
          strokeLinecap="round"
        />
        <path
          d="m336 150 58 46-58 46"
          stroke="#34d399"
          strokeWidth="42"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M394 316H148"
          stroke="#fb7185"
          strokeWidth="42"
          strokeLinecap="round"
        />
        <path
          d="m176 270-58 46 58 46"
          stroke="#fb7185"
          strokeWidth="42"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
