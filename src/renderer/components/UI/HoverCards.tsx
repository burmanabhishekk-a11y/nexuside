import React, { useState } from 'react';

// Type definitions for hover card props
export interface HoverCardContent {
  title: string;
  description: string;
  icon?: React.ReactNode;
  tags?: string[];
  stats?: { label: string; value: string }[];
  action?: {
    label: string;
    onClick: () => void;
  };
}

export interface HoverCardProps {
  content: HoverCardContent;
  children?: React.ReactNode;
  variant?: 'default' | 'glass' | 'gradient' | 'cyber';
  animation?: 'slide' | 'fade' | 'scale' | 'flip' | 'reveal';
  className?: string;
}

// Base hover card component with multiple variants and animations
export function HoverCard({
  content,
  children,
  variant = 'default',
  animation = 'slide',
  className = '',
}: HoverCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  // Variant styles
  const variantStyles = {
    default: `
      bg-[#161b22] border border-[#30363d] 
      hover:border-[#58a6ff] hover:shadow-[0_0_20px_rgba(88,166,255,0.15)]
    `,
    glass: `
      bg-[#161b22]/80 backdrop-blur-md border border-[#30363d]/50
      hover:border-[#58a6ff]/50 hover:shadow-[0_8px_32px_rgba(0,0,0,0.4)]
    `,
    gradient: `
      bg-gradient-to-br from-[#161b22] via-[#1c2128] to-[#0d1117] border border-[#30363d]
      hover:border-[#7ee787] hover:shadow-[0_0_30px_rgba(126,231,135,0.2)]
    `,
    cyber: `
      bg-[#0d1117] border border-[#30363d]
      relative overflow-hidden
      before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-[#58a6ff]/10 before:to-transparent
      hover:before:animate-[shimmer_1.5s_infinite]
    `,
  };

  // Animation classes
  const animationClasses = {
    slide: {
      container: 'group',
      reveal: isHovered 
        ? 'translate-y-0 opacity-100' 
        : 'translate-y-4 opacity-0',
    },
    fade: {
      container: 'group',
      reveal: isHovered 
        ? 'opacity-100 scale-100' 
        : 'opacity-0 scale-95',
    },
    scale: {
      container: 'group-hover:scale-[1.02]',
      reveal: isHovered 
        ? 'opacity-100 translate-y-0' 
        : 'opacity-0 translate-y-2',
    },
    flip: {
      container: 'perspective-1000',
      reveal: isHovered 
        ? 'rotate-x-0 opacity-100' 
        : 'rotate-x-90 opacity-0',
    },
    reveal: {
      container: 'group',
      reveal: isHovered 
        ? 'clip-path-reveal opacity-100' 
        : 'clip-path-hidden opacity-0',
    },
  };

  const anim = animationClasses[animation];

  return (
    <div
      className={`
        group relative rounded-xl p-5 cursor-pointer
        transition-all duration-300 ease-out
        ${variantStyles[variant]}
        ${anim.container}
        ${className}
      `}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Card Header - Always Visible */}
      <div className="flex items-start gap-3 mb-3">
        {content.icon && (
          <div className="text-[#58a6ff] text-xl">
            {content.icon}
          </div>
        )}
        <h3 className="text-[#e6edf3] font-semibold text-lg leading-tight">
          {content.title}
        </h3>
      </div>

      {/* Description - Always visible */}
      <p className="text-[#8b949e] text-sm leading-relaxed mb-3">
        {content.description}
      </p>

      {/* Dynamic Content - Reveals on Hover */}
      <div
        className={`
          transition-all duration-500 ease-out
          ${anim.reveal}
        `}
      >
        {/* Tags */}
        {content.tags && content.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {content.tags.map((tag, index) => (
              <span
                key={index}
                className="
                  px-2 py-1 text-xs rounded-md
                  bg-[#21262d] text-[#8b949e]
                  border border-[#30363d]
                  hover:border-[#58a6ff] hover:text-[#58a6ff]
                  transition-colors
                "
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Stats */}
        {content.stats && content.stats.length > 0 && (
          <div className="grid grid-cols-2 gap-2 mb-3">
            {content.stats.map((stat, index) => (
              <div
                key={index}
                className="
                  p-2 rounded-lg bg-[#0d1117]/50
                  border border-[#21262d]
                "
              >
                <div className="text-[#6e7681] text-xs">{stat.label}</div>
                <div className="text-[#e6edf3] font-medium">{stat.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* Action Button */}
        {content.action && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              content.action?.onClick();
            }}
            className="
              w-full py-2 px-4 rounded-lg
              bg-[#238636] hover:bg-[#2ea043]
              text-white text-sm font-medium
              transition-colors duration-200
              hover:shadow-[0_0_15px_rgba(46,160,67,0.4)]
            "
          >
            {content.action.label}
          </button>
        )}

        {/* Custom Children */}
        {children}
      </div>

      {/* Decorative corner accents */}
      <div className="absolute top-0 right-0 w-16 h-16 overflow-hidden">
        <div className="absolute top-2 right-2 w-8 h-8 border-t-2 border-r-2 border-[#30363d] rounded-tr-lg transform translate-x-4 -translate-y-4 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:border-[#58a6ff] transition-all duration-300" />
      </div>
      <div className="absolute bottom-0 left-0 w-16 h-16 overflow-hidden">
        <div className="absolute bottom-2 left-2 w-8 h-8 border-b-2 border-l-2 border-[#30363d] rounded-bl-lg transform -translate-x-4 translate-y-4 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:border-[#58a6ff] transition-all duration-300" />
      </div>
    </div>
  );
}

// Stacked cards with 3D depth effect
export function StackedHoverCard({
  content,
  stackIndex = 0,
}: {
  content: HoverCardContent;
  stackIndex?: number;
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      className={`
        relative rounded-xl p-5 cursor-pointer
        transition-all duration-300 ease-out
        bg-[#161b22] border border-[#30363d]
        hover:border-[#58a6ff]
        hover:shadow-[0_0_30px_rgba(88,166,255,0.2)]
        nx-stacked-card
        [--stack-index:${stackIndex}]
      `}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="flex items-start gap-3">
        {content.icon && (
          <div className="text-[#58a6ff] text-xl">
            {content.icon}
          </div>
        )}
        <div>
          <h3 className="text-[#e6edf3] font-semibold text-lg">
            {content.title}
          </h3>
          <p className="text-[#8b949e] text-sm mt-1">
            {content.description}
          </p>
        </div>
      </div>
      
      {content.tags && (
        <div className="flex flex-wrap gap-2 mt-3">
          {content.tags.map((tag, i) => (
            <span key={i} className="px-2 py-1 text-xs bg-[#21262d] text-[#8b949e] rounded-md">
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// Flip card with front/back
export function FlipHoverCard({
  frontContent,
  backContent,
  className = '',
}: {
  frontContent: HoverCardContent;
  backContent: HoverCardContent;
  className?: string;
}) {
  const [isFlipped, setIsFlipped] = useState(false);

  return (
    <div
      className={`
        relative w-full h-[200px] cursor-pointer
        perspective-1000
        ${className}
      `}
      onMouseEnter={() => setIsFlipped(true)}
      onMouseLeave={() => setIsFlipped(false)}
    >
      <div
        className={`
          absolute inset-0 transition-transform duration-500 preserve-3d
          ${isFlipped ? 'rotate-y-180' : ''}
        `}
      >
        {/* Front */}
        <div
          className="
            absolute inset-0 rounded-xl p-5
            bg-[#161b22] border border-[#30363d]
            backface-hidden
          "
        >
          <div className="flex items-start gap-3">
            {frontContent.icon && (
              <div className="text-[#58a6ff] text-xl">
                {frontContent.icon}
              </div>
            )}
            <div>
              <h3 className="text-[#e6edf3] font-semibold text-lg">
                {frontContent.title}
              </h3>
              <p className="text-[#8b949e] text-sm mt-1">
                {frontContent.description}
              </p>
            </div>
          </div>
        </div>

        {/* Back */}
        <div
          className="
            absolute inset-0 rounded-xl p-5
            bg-gradient-to-br from-[#161b22] to-[#0d1117]
            border border-[#58a6ff]
            backface-hidden rotate-y-180
          "
        >
          <div className="h-full flex flex-col justify-between">
            <div>
              <h3 className="text-[#e6edf3] font-semibold text-lg mb-2">
                {backContent.title}
              </h3>
              <p className="text-[#8b949e] text-sm">
                {backContent.description}
              </p>
            </div>
            {backContent.stats && (
              <div className="grid grid-cols-2 gap-2">
                {backContent.stats.map((stat, i) => (
                  <div key={i} className="p-2 bg-[#0d1117]/50 rounded-lg">
                    <div className="text-[#6e7681] text-xs">{stat.label}</div>
                    <div className="text-[#58a6ff] font-medium">{stat.value}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Magnetic hover effect card
export function MagneticHoverCard({
  content,
  className = '',
}: {
  content: HoverCardContent;
  className?: string;
}) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const cardRef = React.useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) / 10;
    const y = (e.clientY - rect.top - rect.height / 2) / 10;
    setPosition({ x, y });
  };

  return (
    <div
      ref={cardRef}
      className={`
        relative rounded-xl p-5 cursor-pointer
        bg-[#161b22] border border-[#30363d]
        transition-shadow duration-300
        hover:shadow-[0_0_40px_rgba(88,166,255,0.25)]
        hover:border-[#58a6ff]
        nx-magnetic-card
        ${className}
        ${isHovered ? `[--rotate-x:${position.y}deg] [--rotate-y:${position.x}deg]` : '[--rotate-x:0deg] [--rotate-y:0deg]'}
      `}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setPosition({ x: 0, y: 0 });
      }}
    >
      {/* Glow effect following cursor */}
      <div
        className={`
          absolute inset-0 rounded-xl opacity-0
          transition-opacity duration-300
          bg-gradient-to-r from-[#58a6ff]/10 via-[#7ee787]/10 to-[#58a6ff]/10
          pointer-events-none
          nx-glow-overlay
          [--glow-opacity:${isHovered ? 1 : 0}]
        `}
      />

      <div className="relative z-10">
        <div className="flex items-start gap-3 mb-3">
          {content.icon && (
            <div className="text-[#58a6ff] text-xl">
              {content.icon}
            </div>
          )}
          <h3 className="text-[#e6edf3] font-semibold text-lg">
            {content.title}
          </h3>
        </div>
        <p className="text-[#8b949e] text-sm">
          {content.description}
        </p>
        {content.tags && (
          <div className="flex flex-wrap gap-2 mt-3">
            {content.tags.map((tag, i) => (
              <span key={i} className="px-2 py-1 text-xs bg-[#21262d] text-[#8b949e] rounded-md">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default HoverCard;
