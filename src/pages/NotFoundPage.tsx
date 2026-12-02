import React from 'react';
import { Link } from 'react-router-dom';
import { Utensils, Home, Compass } from 'lucide-react';
import { PageMeta } from '../components/PageMeta.js';
import { Button } from '../components/ui/Button.js';

export interface NotFoundPageProps {
  partnerNotice?: boolean;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ partnerNotice = false }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 py-16 space-y-6 max-w-md mx-auto">
      <PageMeta
        title="404 - Page Not Found"
        description="The dining page or restaurant option you requested could not be found."
        noindex
      />

      <div className="w-20 h-20 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-center text-[var(--accent)] shadow-sm animate-bounce">
        <Utensils className="w-10 h-10" />
      </div>

      <div className="space-y-2">
        <span className="font-mono text-sm font-bold text-[var(--accent)] uppercase tracking-wider">
          404 Error
        </span>
        <h1 className="font-serif text-3xl font-bold text-[var(--fg)] tracking-tight">
          Dining Spot Not Found
        </h1>
        <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">
          The page or restaurant link you were looking for might have been moved, closed, or does not exist.
        </p>
      </div>

      {partnerNotice && (
        <div className="w-full p-4 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] text-xs text-[var(--fg-muted)] space-y-1.5 text-center">
          <p className="font-medium text-[var(--fg)]">Looking for restaurant venue management?</p>
          <p className="text-[11px] text-[var(--fg-subtle)]">
            Explore partner features, list your venue, or access the partner portal at{' '}
            <Link to="/partners" className="text-amber-500 hover:text-amber-400 font-bold underline">
              SmartDine for Restaurants
            </Link>.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link to="/">
          <Button variant="primary" size="md" leftIcon={<Home className="w-4 h-4" />}>
            Back to Home
          </Button>
        </Link>
        <Link to="/explore">
          <Button variant="secondary" size="md" leftIcon={<Compass className="w-4 h-4" />}>
            Explore Restaurants
          </Button>
        </Link>
      </div>
    </div>
  );
};
