import React from 'react';
import { Star } from 'lucide-react';

export interface RatingProps {
  score: number;
  reviewCount?: number;
  size?: 'sm' | 'md' | 'lg';
  showCount?: boolean;
  className?: string;
}

export const Rating: React.FC<RatingProps> = ({
  score,
  reviewCount,
  size = 'md',
  showCount = true,
  className = ''
}) => {
  const sizeClasses = {
    sm: 'text-xs px-1.5 py-0.5 gap-1',
    md: 'text-xs px-2 py-0.5 gap-1 font-bold',
    lg: 'text-sm px-2.5 py-1 gap-1.5 font-bold'
  };

  const starSizes = {
    sm: 'w-3 h-3',
    md: 'w-3.5 h-3.5',
    lg: 'w-4 h-4'
  };

  // Determine badge color based on food-industry convention
  const scoreBg =
    score >= 4.0
      ? 'bg-[var(--success)] text-white'
      : score >= 3.0
      ? 'bg-[var(--warning)] text-stone-950'
      : 'bg-stone-500 text-white';

  return (
    <div className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      <div className={`inline-flex items-center rounded-md font-semibold ${scoreBg} ${sizeClasses[size]}`}>
        <span>{Number(score).toFixed(1)}</span>
        <Star className={`${starSizes[size]} fill-current stroke-none`} aria-hidden="true" />
      </div>
      {showCount && reviewCount !== undefined && (
        <span className="text-[11px] text-[var(--fg-subtle)] font-medium">
          ({reviewCount.toLocaleString()})
        </span>
      )}
    </div>
  );
};
