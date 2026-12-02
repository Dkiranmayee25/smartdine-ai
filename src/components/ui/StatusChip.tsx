import React from 'react';

export interface StatusChipProps {
  status: 'open' | 'closed' | 'closing_soon' | 'arrived' | 'on_the_way' | 'running_late' | 'not_started' | 'confirmed' | 'cancelled';
  customLabel?: string;
  className?: string;
}

export const StatusChip: React.FC<StatusChipProps> = ({
  status,
  customLabel,
  className = ''
}) => {
  const configs = {
    open: {
      label: 'Open Now',
      classes: 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/30',
      dot: 'bg-[var(--success)]'
    },
    closed: {
      label: 'Closed',
      classes: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30',
      dot: 'bg-[var(--danger)]'
    },
    closing_soon: {
      label: 'Closing Soon',
      classes: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30',
      dot: 'bg-[var(--warning)]'
    },
    arrived: {
      label: 'Arrived',
      classes: 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/30',
      dot: 'bg-[var(--success)]'
    },
    on_the_way: {
      label: 'On the way',
      classes: 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/30',
      dot: 'bg-[var(--accent)]'
    },
    running_late: {
      label: 'Running late',
      classes: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30',
      dot: 'bg-[var(--warning)]'
    },
    not_started: {
      label: 'Not started',
      classes: 'bg-stone-500/10 text-[var(--fg-subtle)] border-stone-500/20',
      dot: 'bg-stone-400'
    },
    confirmed: {
      label: 'Confirmed',
      classes: 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/30',
      dot: 'bg-[var(--success)]'
    },
    cancelled: {
      label: 'Cancelled',
      classes: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30',
      dot: 'bg-[var(--danger)]'
    }
  };

  const current = configs[status] || configs.open;
  const label = customLabel || current.label;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border tracking-wide uppercase select-none ${current.classes} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${current.dot} shrink-0 animate-pulse`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
