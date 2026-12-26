type TwiggyLogoProps = {
  size?: number;
  className?: string;
};

/**
 * Custom Twiggy Genie brand symbol:
 * Burgundy chat bubble with subtle amber gold rim holding a soft ivory fork,
 * muted sage-olive leaf, and delicate rising steam curves.
 */
export function TwiggyLogo({ size = 40, className = "" }: TwiggyLogoProps) {
  return (
    <span
      className={`brand-logo-wrap ${className}`.trim()}
      aria-hidden="true"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 40 40"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Burgundy chat bubble base */}
        <path
          d="M20 4C11.163 4 4 10.62 4 18.786C4 23.09 6.012 26.965 9.218 29.66L7.6 35.6C7.42 36.26 8.06 36.83 8.69 36.56L15.16 33.8C16.71 34.18 18.33 34.38 20 34.38C28.837 34.38 36 27.76 36 19.594C36 11.428 28.837 4 20 4Z"
          fill="#641F27"
        />
        {/* Subtle warm amber gold rim for crisp visibility on dark forest surfaces */}
        <path
          d="M20 5.5C12.04 5.5 5.5 11.48 5.5 18.8C5.5 22.84 7.45 26.44 10.52 28.92L9.35 33.2C9.24 33.6 9.64 33.94 10.02 33.78L15.22 31.58C16.75 31.96 18.35 32.18 20 32.18C27.96 32.18 34.5 26.2 34.5 18.88C34.5 11.56 27.96 5.5 20 5.5Z"
          stroke="#C49A58"
          strokeOpacity="0.62"
          strokeWidth="1"
        />
        {/* Soft ivory & amber rising steam curves */}
        <path
          d="M17.2 12.6C16.5 11.5 16.6 10.4 17.5 9.5"
          stroke="#F1E9DC"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path
          d="M22.2 11.8C21.5 10.7 21.6 9.6 22.5 8.7"
          stroke="#C49A58"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        {/* Muted sage leaf */}
        <path
          d="M21.2 26.2C21.2 20.8 24.4 15.8 29.5 14.3C29.7 20.2 26.9 25.1 21.2 26.2Z"
          fill="#6B8064"
        />
        <path
          d="M21.5 25.9C23.5 22.3 25.7 19 28.6 15.6"
          stroke="#F1E9DC"
          strokeWidth="1.15"
          strokeLinecap="round"
          strokeOpacity="0.82"
        />
        {/* Soft ivory minimalist fork */}
        <path
          d="M14.2 14.4V19.6C14.2 20.9 15.1 21.9 16.3 22.1V27.6"
          stroke="#F1E9DC"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16.3 14.4V20.2"
          stroke="#F1E9DC"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        <path
          d="M18.4 14.4V19.6C18.4 20.9 17.5 21.9 16.3 22.1"
          stroke="#F1E9DC"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
