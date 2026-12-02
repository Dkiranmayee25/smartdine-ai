import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from './IconButton.js';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  className = ''
}) => {
  if (totalPages <= 1) return null;

  return (
    <nav role="navigation" aria-label="Pagination Navigation" className={`flex items-center justify-center gap-1.5 select-none ${className}`}>
      <IconButton
        aria-label="Previous Page"
        size="sm"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
      >
        <ChevronLeft className="w-4 h-4" />
      </IconButton>

      <span className="text-xs font-medium text-[var(--fg-muted)] px-3">
        Page <span className="font-bold text-[var(--fg)]">{currentPage}</span> of{' '}
        <span className="font-bold text-[var(--fg)]">{totalPages}</span>
      </span>

      <IconButton
        aria-label="Next Page"
        size="sm"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
      >
        <ChevronRight className="w-4 h-4" />
      </IconButton>
    </nav>
  );
};
