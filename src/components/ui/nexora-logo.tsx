import React from "react";

interface NexoraLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  collapsed?: boolean;
  showSubtitle?: boolean;
}

/**
 * Nexora Studio Official Vector Logo Mark & Typography
 * Futuristic Nexus 'N' glyph with holographic Indigo-Violet-Cyan gradient
 */
export function NexoraLogo({
  className = "",
  size = "md",
  collapsed = false,
  showSubtitle = true,
}: NexoraLogoProps) {
  const iconDimensions = {
    sm: "h-7 w-7",
    md: "h-9 w-9",
    lg: "h-11 w-11",
  }[size];

  const textSize = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-lg",
  }[size];

  return (
    <div className={`flex items-center gap-2.5 overflow-hidden ${className}`}>
      {/* Nexus Glyph Icon */}
      <div
        className={`relative flex ${iconDimensions} shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#12121A] via-[#161622] to-[#0A0A0E] p-1.5 shadow-lg shadow-indigo-500/20 ring-1 ring-white/10`}
      >
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
        >
          <defs>
            {/* Primary Nexus Gradient */}
            <linearGradient id="nexoraGrad1" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#818CF8" />
              <stop offset="50%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>

            {/* Cyan Dynamic Accent Gradient */}
            <linearGradient id="nexoraGrad2" x1="42" y1="6" x2="6" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="60%" stopColor="#818CF8" />
              <stop offset="100%" stopColor="#C084FC" />
            </linearGradient>

            {/* Glowing Aura Filter */}
            <filter id="nexoraGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Left Vertical Pillar of the 'N' */}
          <path
            d="M10 38V10C10 8.89543 10.8954 8 12 8H14C15.1046 8 16 8.89543 16 10V38C16 39.1046 15.1046 40 14 40H12C10.8954 40 10 39.1046 10 38Z"
            fill="url(#nexoraGrad1)"
          />

          {/* Dynamic Diagonal Nexus Beam */}
          <path
            d="M12.5 9.5L34.5 37.5C35.2 38.4 36.6 38.2 37 37.1L37.5 35.5C38 34 37.5 32 36.2 30.5L16.5 7.5C15.5 6.3 13.5 7 13 8.5L12.5 9.5Z"
            fill="url(#nexoraGrad2)"
            filter="url(#nexoraGlow)"
          />

          {/* Right Vertical Pillar of the 'N' */}
          <path
            d="M32 38V10C32 8.89543 32.8954 8 34 8H36C37.1046 8 38 8.89543 38 10V38C38 39.1046 37.1046 40 36 40H34C32.8954 40 32 39.1046 32 38Z"
            fill="url(#nexoraGrad1)"
          />

          {/* Central Futuristic Energy Core Spark */}
          <circle cx="24" cy="24" r="3" fill="#38BDF8" className="animate-pulse" />
        </svg>
      </div>

      {/* Typography Wordmark */}
      {!collapsed && (
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 leading-none">
            <span className={`${textSize} font-extrabold tracking-tight text-white`}>
              NEXORA
            </span>
            <span className="rounded bg-gradient-to-r from-indigo-500/25 to-violet-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-300 ring-1 ring-indigo-500/40">
              Studio
            </span>
          </div>
          {showSubtitle && (
            <span className="mt-1 truncate text-[10px] font-medium text-zinc-400">
              AI CEO Suite & Auto-Content
            </span>
          )}
        </div>
      )}
    </div>
  );
}
