'use client';

import React from 'react';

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
 * Authentic 3D Faceted Pyramid 'A' from the official SAFIR CONSULTING logo:
 * - Left facet: Crisp White (#FFFFFF) with thin steel-blue outer stroke (#2A5C9A)
 * - Right facet: Vivid Safir Blue (#0072CE)
 * - Bottom base facet: Deep Royal Cobalt Blue (#0046A6)
 * - Internal 3D vertex: (52, 56)
 */
export function SafirPrismA({ size = 32, className = '' }: { size?: number; className?: string }) {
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
      {/* Left Crisp White Facet */}
      <polygon
        points="51,5 6,93 52,56"
        fill="#FFFFFF"
        stroke="#2A5C9A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Right Vivid Safir Blue Facet */}
      <polygon
        points="51,5 95,93 52,56"
        fill="#0072CE"
        stroke="#0072CE"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Bottom Deep Royal Cobalt Base Facet */}
      <polygon
        points="6,93 95,93 52,56"
        fill="#0046A6"
        stroke="#0046A6"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Full geometric vector wordmark faithful to the official SAFIR CONSULTING logo
 */
export function SafirWordmarkSvg({
  height = 38,
  className = '',
}: {
  height?: number;
  className?: string;
}) {
  const width = Math.round(height * (322 / 112));
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 322 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="SAFIR Consulting"
    >
      {/* S — Bold geometric Safir block S */}
      <path
        d="M52 8H19C9.6 8 3 14.4 3 23.2C3 31.5 8.8 36.8 19.5 40.4L34.2 45.3C39.2 47 41.5 49.5 41.5 53.5C41.5 58.2 37.6 61 30.2 61H4V77H31.5C46.8 77 58 68.5 58 53.6C58 42.6 51.8 36.4 38.8 32L24.5 27.2C20.2 25.7 18.5 24.1 18.5 21.5C18.5 18.8 20.9 17.2 25.8 17.2H52V8Z"
        fill="#0072CE"
        transform="translate(0, 2)"
      />

      {/* A — Official 3D Faceted Pyramid */}
      <polygon
        points="103,4 63,79 104,48"
        fill="#FFFFFF"
        stroke="#2A5C9A"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon
        points="103,4 143,79 104,48"
        fill="#0072CE"
        stroke="#0072CE"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <polygon
        points="63,79 143,79 104,48"
        fill="#0046A6"
        stroke="#0046A6"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* F — Crisp Geometric Block F */}
      <path
        d="M153 8H211V24H171V37H205V53H171V79H153V8Z"
        fill="#0072CE"
      />

      {/* I — Crisp Geometric Block Pillar */}
      <rect x="221" y="8" width="19" height="71" fill="#0072CE" />

      {/* R — Crisp Geometric Block R */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M253 8H291C305.5 8 315 16.5 315 29.8C315 39.8 309.2 47.1 299.4 50.1L317 79H296.5L281.2 52H271V79H253V8ZM271 23V37.5H288.5C294.2 37.5 297.5 34.6 297.5 30.2C297.5 25.8 294.2 23 288.5 23H271Z"
        fill="#0072CE"
      />

      {/* CONSULTING — Wide-tracked Safir Orange */}
      <text
        x="3"
        y="107"
        fill="#F37021"
        fontSize="22.5"
        fontWeight="800"
        letterSpacing="6.6"
        fontFamily="Plus Jakarta Sans, Segoe UI, system-ui, sans-serif"
      >
        CONSULTING
      </text>
    </svg>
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

  const textColor = isDark ? '#FFFFFF' : '#0A1F44';
  const subTextColor = isDark ? 'rgba(255, 255, 255, 0.74)' : '#485C7B';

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

  const svgHeight = isLg ? 44 : isSm ? 28 : 34;

  return (
    <div className={`inline-flex flex-col select-none ${className}`}>
      <div className="flex items-center gap-2.5">
        <SafirWordmarkSvg height={svgHeight} />

        {subTitle && subTitle !== 'CONSULTING' && (
          <div className="flex flex-col justify-center border-l-2 border-[#F37021]/80 pl-2.5">
            <span
              className={`font-black tracking-tight leading-none ${
                isLg ? 'text-2xl' : isSm ? 'text-[15px]' : 'text-lg'
              }`}
              style={{ color: textColor }}
            >
              {subTitle.charAt(0) + subTitle.slice(1).toLowerCase()}
            </span>
            {showPoweredBy && (
              <span
                className="font-bold uppercase tracking-[0.14em] leading-none text-[8px] mt-1 opacity-85"
                style={{ color: subTextColor }}
              >
                B2B SUITE
              </span>
            )}
          </div>
        )}
      </div>

      {showTagline && (
        <span
          className={`${isLg ? 'text-xs mt-2' : 'text-[10px] mt-1'} font-medium tracking-wide`}
          style={{ color: subTextColor }}
        >
          Du port d’origine au Hub Bamako.
        </span>
      )}
    </div>
  );
}
