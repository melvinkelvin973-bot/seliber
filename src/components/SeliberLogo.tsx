import React from 'react';

interface SeliberLogoProps {
  variant?: 'light' | 'dark' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const SeliberMark: React.FC<{
  variant?: 'light' | 'dark' | 'icon';
  className?: string;
}> = ({ variant = 'light', className = 'w-8 h-8' }) => {
  if (variant === 'icon') {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#0B1F3A" />
        <path d="M43 21A11 11 0 1 0 32 32" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="butt" />
        <path d="M21 43A11 11 0 1 0 32 32" stroke="#12B5A6" strokeWidth="9" strokeLinecap="butt" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M44 20A12 12 0 1 0 32 32"
        stroke={variant === 'dark' ? '#FFFFFF' : '#0B1F3A'}
        strokeWidth="10"
        strokeLinecap="butt"
      />
      <path d="M20 44A12 12 0 1 0 32 32" stroke="#12B5A6" strokeWidth="10" strokeLinecap="butt" />
    </svg>
  );
};

export const SeliberLogo: React.FC<SeliberLogoProps> = ({
  variant = 'light',
  size = 'md',
  className = '',
}) => {
  const markSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize =
    size === 'sm' ? 'text-[19px]' : size === 'lg' ? 'text-[28px]' : 'text-[22px]';
  const dotSize =
    size === 'sm'
      ? 'w-[4.5px] h-[4.5px] -top-[1px]'
      : size === 'lg'
        ? 'w-[6.5px] h-[6.5px] top-[0px]'
        : 'w-[5px] h-[5px] -top-[0.5px]';

  if (variant === 'icon') {
    return <SeliberMark variant="icon" className={`${markSize} ${className}`} />;
  }

  return (
    <span className={`inline-flex items-center gap-2 select-none whitespace-nowrap shrink-0 ${className}`}>
      <SeliberMark variant={variant} className={markSize} />
      <span
        className={`${textSize} font-bold tracking-[-0.03em] leading-none ${
          variant === 'dark' ? 'text-white' : 'text-[#0B1F3A]'
        }`}
      >
        Sel
        <span className="relative inline-block">
          &#305;
          <span
            aria-hidden="true"
            className={`absolute left-1/2 -translate-x-1/2 rounded-full bg-[#12B5A6] ${dotSize}`}
          />
        </span>
        ber
      </span>
    </span>
  );
};
