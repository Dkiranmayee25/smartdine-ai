import React from 'react';
import { PriceLevel } from '../../types/index.js';

export interface PriceTagProps {
  priceLevel?: PriceLevel;
  costForTwo?: number;
  perPerson?: number;
  className?: string;
}

export const PriceTag: React.FC<PriceTagProps> = ({
  priceLevel,
  costForTwo,
  perPerson,
  className = ''
}) => {
  const getSymbol = (level?: PriceLevel) => {
    switch (level) {
      case 'budget':
        return '₹';
      case 'moderate':
        return '₹₹';
      case 'expensive':
        return '₹₹₹';
      case 'luxury':
        return '₹₹₹₹';
      default:
        return '₹₹';
    }
  };

  const displayText = perPerson
    ? `₹${perPerson} for one`
    : costForTwo
    ? `₹${costForTwo} for two`
    : getSymbol(priceLevel);

  return (
    <span
      className={`inline-flex items-center text-xs font-medium text-[var(--fg-muted)] tracking-tight ${className}`}
    >
      {displayText}
    </span>
  );
};
