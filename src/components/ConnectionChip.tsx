import React from 'react';
import { useRealtime } from '../context/RealtimeContext.js';
import { Radio } from 'lucide-react';

export const ConnectionChip: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { status } = useRealtime();
  const isConnected = status === 'connected';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium transition-all ${
        isConnected
          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
      } ${className}`}
      title={isConnected ? 'Real-time dining updates connected' : 'Connecting to live updates...'}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
        }`}
        aria-hidden="true"
      />
      <span className="hidden sm:inline font-mono tracking-wider uppercase text-[9px]">
        {isConnected ? 'Live' : 'Syncing'}
      </span>
      <Radio className="w-2.5 h-2.5 opacity-70" aria-hidden="true" />
    </div>
  );
};
