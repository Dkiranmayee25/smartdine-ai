import React, { useEffect, useMemo, useState } from 'react';
import { Heart } from './Heart';

export type RomanceIntensity = 'subtle' | 'classic' | 'full';

export interface RomanticAmbienceProps {
  /** How many hearts drift and how visible they are. Default: subtle. */
  intensity?: RomanceIntensity;
}

const COUNT: Record<RomanceIntensity, number> = { subtle: 10, classic: 16, full: 24 };
const OPACITY_SCALE: Record<RomanceIntensity, number> = { subtle: 0.75, classic: 1, full: 1.3 };

/** Small seeded generator: the same hearts appear on every render, so nothing jumps around. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function useIsSmallScreen(): boolean {
  const query = '(max-width: 640px)';
  const [small, setSmall] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setSmall(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return small;
}

function usePageHidden(): boolean {
  const [hidden, setHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  );
  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return hidden;
}

/**
 * Slowly floating hearts behind the page.
 * Mount ONLY when the Romantic theme is active, e.g.
 *   {theme === 'romantic' && <RomanticAmbience intensity={intensity} />}
 * Pure CSS animation, no pointer events, paused when the tab is hidden,
 * and reduced to still hearts for people who prefer less motion (see romantic.css).
 */
export const RomanticAmbience: React.FC<RomanticAmbienceProps> = ({ intensity = 'subtle' }) => {
  const small = useIsSmallScreen();
  const hidden = usePageHidden();
  const count = Math.round(COUNT[intensity] * (small ? 0.6 : 1));

  const hearts = useMemo(() => {
    const rand = mulberry32(2026);
    return Array.from({ length: count }, (_, i) => {
      const size = 8 + rand() * 20; // 8-28 px
      return {
        id: i,
        x: rand() * 96, // % from left
        y: rand() * 90, // % from bottom, used only by the still (reduced-motion) layout
        size,
        opacity: 0.08 + rand() * 0.22, // 0.08-0.30
        duration: 16 + rand() * 16, // seconds, slower for bigger hearts feels calmer
        delay: -rand() * 30, // negative: hearts are already mid-air on load
        sway: 8 + rand() * 22, // px
        rotate: 6 + rand() * 14, // deg
        variant: (i % 3 === 0 ? 'outline' : 'solid') as 'outline' | 'solid',
      };
    });
  }, [count]);

  return (
    <div
      className={`romantic-ambience${hidden ? ' is-paused' : ''}`}
      aria-hidden="true"
      style={{ ['--intensity' as string]: OPACITY_SCALE[intensity] }}
    >
      {hearts.map((h) => (
        <span
          key={h.id}
          className="romantic-ambience__heart"
          style={
            {
              '--x': `${h.x}%`,
              '--y': `${h.y}%`,
              '--dur': `${h.duration}s`,
              '--delay': `${h.delay}s`,
              '--heart-opacity': h.opacity,
            } as React.CSSProperties
          }
        >
          <span
            className="romantic-ambience__sway"
            style={{ '--sway': `${h.sway}px`, '--rot': `${h.rotate}deg` } as React.CSSProperties}
          >
            <Heart variant={h.variant} size={h.size} />
          </span>
        </span>
      ))}
    </div>
  );
};

export default RomanticAmbience;
