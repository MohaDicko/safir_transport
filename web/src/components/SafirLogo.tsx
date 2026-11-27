'use client';

import React, { useId } from 'react';

interface SafirLogoProps {
  variant?: 'dark-bg' | 'light-bg';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  collapsed?: boolean;
  showPoweredBy?: boolean;
  showTagline?: boolean;
  subTitle?: 'COMMERCE' | 'CONSULTING' | 'TRANSPORT';
  className?: string;
}

/**
 * Authentic 3D Faceted Pyramid 'A' from the official SAFIR CONSULTING identity
 */
export function SafirPrismA({ size = 32, className = '' }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const leftId = `prismLeft_${uid}`;
  const rightId = `prismRight_${uid}`;
  const bottomId = `prismBottom_${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={leftId} x1="50" y1="6" x2="22" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#E6F1FD" />
          <stop offset="100%" stopColor="#B8D8FA" />
        </linearGradient>
        <linearGradient id={rightId} x1="50" y1="6" x2="82" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0084EA" />
          <stop offset="100%" stopColor="#0066BE" />
        </linearGradient>
        <linearGradient id={bottomId} x1="50" y1="56" x2="50" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0052B4" />
          <stop offset="100%" stopColor="#00398A" />
        </linearGradient>
      </defs>

      <polygon
        points="51,6 6,93 52,56"
        fill={`url(#${leftId})`}
        stroke="#4B84C4"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon
        points="51,6 95,93 52,56"
        fill={`url(#${rightId})`}
        stroke="#0066BE"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <polygon
        points="6,93 95,93 52,56"
        fill={`url(#${bottomId})`}
        stroke="#00398A"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SapGoldPartnerBadge({ className = '' }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/95 border border-[#D4E0F0] shadow-sm select-none ${className}`}
      title="Safir Consulting — SAP Gold Partner"
    >
      <span className="px-1.5 py-0.5 rounded bg-[#008FD3] text-white font-black text-[11px] tracking-tight leading-none">
        SAP
      </span>
      <span className="text-[11px] font-extrabold text-[#9A6700] leading-none">
        Gold Partner
      </span>
    </div>
  );
}

export default function SafirLogo({
  variant = 'dark-bg',
  size = 'sm',
  collapsed = false,
  showPoweredBy = true,
  showTagline = false,
  subTitle = 'TRANSPORT',
  className = '',
}: SafirLogoProps) {
  const isLg = size === 'lg' || size === 'xl';
  const isSm = size === 'sm';
  const isDark = variant === 'dark-bg';

  const brandBlue = isDark ? '#3898FF' : '#0072CE';
  const textColor = isDark ? '#FFFFFF' : '#0A1F44';
  const subTextColor = isDark ? '#CBD5E1' : '#475569';
  const consultingColor = isDark ? '#FB923C' : '#C2410C';

  if (collapsed) {
    return (
      <div
        className="w-10 h-10 rounded-xl bg-[#071B3B] border border-[#133E82] flex items-center justify-center p-1.5 shadow-sm"
        title="Safir Transport"
      >
        <SafirPrismA size={26} />
      </div>
    );
  }

  const prismSize = isLg ? 34 : isSm ? 21 : 26;
  const safirTextClass = isLg ? 'text-[34px]' : isSm ? 'text-[21px]' : 'text-[26px]';
  const subTitleClass = isLg ? 'text-[26px]' : isSm ? 'text-[16px]' : 'text-[20px]';

  return (
    <div className={`inline-flex flex-col select-none ${className}`}>
      <div className="flex items-center">
        <span
          className={`font-extrabold tracking-[-0.04em] leading-none ${safirTextClass}`}
          style={{ color: brandBlue }}
        >
          S
        </span>
        <div className="mx-[1px] flex items-center justify-center">
          <SafirPrismA size={prismSize} />
        </div>
        <span
          className={`font-extrabold tracking-[-0.04em] leading-none ${safirTextClass}`}
          style={{ color: brandBlue }}
        >
          FIR
        </span>

        {subTitle && subTitle !== 'CONSULTING' && (
          <div className="ml-2.5 pl-2.5 border-l-2 border-[#F37021] flex items-baseline">
            <span
              className={`font-extrabold tracking-[-0.02em] leading-none ${subTitleClass}`}
              style={{ color: textColor }}
            >
              {subTitle.charAt(0) + subTitle.slice(1).toLowerCase()}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 mt-1">
        <span
          className="font-extrabold uppercase tracking-[0.24em] leading-none text-[11px]"
          style={{ color: consultingColor }}
        >
          CONSULTING
        </span>
        {showPoweredBy && (
          <span
            className="font-bold uppercase tracking-[0.1em] leading-none text-[11px]"
            style={{ color: subTextColor }}
          >
            B2B SUITE
          </span>
        )}
      </div>

      {showTagline && (
        <span
          className={`${isLg ? 'text-xs mt-2' : 'text-[11px] mt-1'} font-medium`}
          style={{ color: subTextColor }}
        >
          Du port d’origine au Hub Bamako.
        </span>
      )}
    </div>
  );
}
