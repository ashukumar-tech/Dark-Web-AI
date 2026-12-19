import React, { useState } from 'react';
import { Terminal } from 'lucide-react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'h-5 w-5 rounded',
  sm: 'h-6 w-6 rounded-md',
  md: 'h-8 w-8 rounded-lg',
  lg: 'h-14 w-14 rounded-xl',
};

const ICON_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'h-3 w-3',
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-7 w-7',
};

export const DARK_WEB_AI_LOGO_URL = './src/assets/images/dark_web_ai_logo_1797663883846.jpg';

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-[#E11D48]/40 bg-[#09090B] text-[#E11D48] ${SIZE_CLASSES[size]} ${className}`}
      >
        <Terminal className={ICON_CLASSES[size]} />
      </span>
    );
  }

  return (
    <img
      src={DARK_WEB_AI_LOGO_URL}
      alt="Dark Web AI logo"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 border border-zinc-800 bg-[#08090C] object-cover ${SIZE_CLASSES[size]} ${className}`}
    />
  );
};
