import React from 'react';
import { Sparkles, X, MessageSquare } from 'lucide-react';

interface AIFloatingButtonProps {
  onClick: () => void;
  isOpen?: boolean;
  currentLocationLabel?: string;
  isVisible?: boolean;
}

export const AIFloatingButton: React.FC<AIFloatingButtonProps> = ({
  onClick,
  isOpen = false,
  currentLocationLabel,
  isVisible = true
}) => {
  if (!isVisible) return null;

  return (
    <aside
      className="fixed bottom-6 right-6 z-40 pointer-events-auto select-none"
      aria-label="SmartDine AI Assistant Quick Access"
    >
      <div className="relative group">
        {/* Ambient atmospheric glow halo */}
        <div
          className="absolute -inset-1.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 opacity-60 blur-md group-hover:opacity-100 group-hover:blur-lg transition-all duration-300 animate-pulse pointer-events-none"
          aria-hidden="true"
        />

        {/* Floating Action Button */}
        <button
          onClick={onClick}
          className={`relative flex items-center space-x-2.5 px-4 py-3 sm:px-4.5 sm:py-3.5 rounded-full bg-stone-900/98 hover:bg-stone-850 active:scale-95 text-stone-100 border ${
            isOpen ? 'border-amber-400 bg-stone-800' : 'border-amber-500/60 hover:border-amber-400'
          } shadow-2xl shadow-black/80 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-stone-950`}
          aria-label={isOpen ? 'Close AI mini chat' : 'Open AI Dining Assistant'}
          title={isOpen ? 'Close AI mini chat' : 'Ask SmartDine Conversational AI Assistant'}
        >
          {/* Glowing AI Icon / Close toggle */}
          <div className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-tr from-amber-600 to-amber-400 text-stone-950 flex items-center justify-center font-bold shadow-md shadow-amber-600/40 shrink-0">
            {isOpen ? (
              <X className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-stone-950" />
            ) : (
              <Sparkles className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-stone-950 animate-spin-slow" />
            )}
            {!isOpen && (
              <span
                className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5"
                title="Grounded AI online"
              >
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
            )}
          </div>

          {/* Button Text on desktop */}
          <div className="flex flex-col text-left leading-tight hidden sm:flex">
            <span className="text-xs font-bold text-fg group-hover:text-amber-300 transition-colors flex items-center space-x-1">
              <span>{isOpen ? 'Close Assistant' : 'Ask SmartDine AI'}</span>
            </span>
            <span className="text-[10px] text-stone-400 font-medium">
              {isOpen ? 'Click to minimize' : (currentLocationLabel ? `Explore in ${currentLocationLabel.split(',')[0]}` : 'Multi-turn discovery')}
            </span>
          </div>

          {/* Compact text badge on mobile */}
          <span className="sm:hidden text-xs font-bold text-amber-300">
            {isOpen ? 'Close' : 'AI Assistant'}
          </span>
        </button>
      </div>
    </aside>
  );
};
