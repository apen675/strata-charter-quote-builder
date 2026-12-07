interface StrataLogoProps {
  size?: 'sm' | 'md' | 'lg'
  showWordmark?: boolean
  className?: string
}

export default function StrataLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: StrataLogoProps) {
  const iconDimensions =
    size === 'sm'
      ? 'w-6 h-6'
      : size === 'lg'
        ? 'w-10 h-10'
        : 'w-8 h-8'

  const textSize =
    size === 'sm'
      ? 'text-lg'
      : size === 'lg'
        ? 'text-3xl'
        : 'text-2xl sm:text-[26px]'

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDimensions} shrink-0 text-current`}
        aria-hidden="true"
      >
        <g transform="translate(25.5, 10.5) rotate(45)">
          {/* Sleek Swept-Wing Business Jet Silhouette */}
          <path
            d="M0 -7.6 L1.15 -3.6 L7.2 1.6 L7.2 2.7 L1.2 1.1 L1.05 4.2 L3.5 5.9 L3.5 6.8 L0 5.8 L-3.5 6.8 L-3.5 5.9 L-1.05 4.2 L-1.2 1.1 L-7.2 2.7 L-7.2 1.6 L-1.15 -3.6 Z"
            fill="currentColor"
          />
          {/* Left Ascending Contrail Bar */}
          <path
            d="M-3.5 8.2 L-1.1 8.2 L-1.1 21.8 L-3.5 24.2 Z"
            fill="currentColor"
          />
          {/* Right Ascending Contrail Bar */}
          <path
            d="M1.1 8.2 L3.5 8.2 L3.5 24.2 L1.1 21.8 Z"
            fill="currentColor"
          />
        </g>
      </svg>

      {showWordmark && (
        <span
          className={`${textSize} font-semibold tracking-tight leading-none text-current`}
        >
          Strata
        </span>
      )}
    </div>
  )
}