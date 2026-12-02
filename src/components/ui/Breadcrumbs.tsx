import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  current?: boolean;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  showHomeIcon?: boolean;
  className?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({
  items,
  showHomeIcon = true,
  className = ''
}) => {
  return (
    <nav aria-label="Breadcrumbs" className={`flex items-center text-xs text-[var(--fg-subtle)] ${className}`}>
      <ol className="flex items-center flex-wrap gap-1.5">
        {showHomeIcon && (
          <li className="flex items-center">
            <Link
              to="/"
              aria-label="Home"
              className="hover:text-[var(--fg)] transition-colors p-0.5 rounded focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
            >
              <Home className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />
            </Link>
          </li>
        )}
        {items.map((item, index) => {
          const isLast = index === items.length - 1 || item.current;

          return (
            <li key={index} className="flex items-center gap-1.5">
              {(showHomeIcon || index > 0) && (
                <ChevronRight className="w-3 h-3 text-[var(--border)] shrink-0" aria-hidden="true" />
              )}
              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="font-medium text-[var(--fg)] truncate max-w-[200px]"
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.href}
                  className="hover:text-[var(--fg)] hover:underline transition-colors truncate max-w-[150px] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] rounded"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
