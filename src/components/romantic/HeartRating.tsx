import React from 'react';
import { Heart } from './Heart';

export interface HeartRatingProps {
  /** Rating value, e.g. 4.3 */
  value: number;
  max?: number;
  /** Heart size in px */
  size?: number;
  /** Show the number next to the hearts */
  showValue?: boolean;
  className?: string;
}

/**
 * Replaces star ratings in the Romantic theme. Hearts fill proportionally,
 * so 4.3 shows four full hearts and a heart that is 30% filled.
 * Screen readers get "4.3 out of 5" instead of five separate icons.
 */
export const HeartRating: React.FC<HeartRatingProps> = ({
  value,
  max = 5,
  size = 14,
  showValue = true,
  className = '',
}) => {
  const safe = Number.isFinite(value) ? Math.min(Math.max(value, 0), max) : 0;
  const label = `${safe.toFixed(1)} out of ${max}`;

  return (
    <span
      role="img"
      aria-label={label}
      className={`romantic-heart-rating ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        verticalAlign: 'middle',
        gap: 2,
        lineHeight: 1,
      }}
    >
      {Array.from({ length: max }, (_, i) => {
        const fraction = Math.min(Math.max(safe - i, 0), 1);
        return (
          <span
            key={i}
            aria-hidden="true"
            className="romantic-heart-rating__item"
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: size,
              height: size,
              flexShrink: 0,
              lineHeight: 1,
            }}
          >
            {/* Outline base heart */}
            <Heart
              variant="outline"
              size={size}
              style={{
                opacity: 0.55,
                display: 'block',
                width: size,
                height: size,
                flexShrink: 0,
              }}
            />

            {/* Filled overlay heart clipped to the exact fraction */}
            {fraction > 0 && (
              <span
                className="romantic-heart-rating__fill"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  bottom: 0,
                  width: `${fraction * 100}%`,
                  overflow: 'hidden',
                  pointerEvents: 'none',
                  lineHeight: 1,
                }}
              >
                <Heart
                  variant="solid"
                  size={size}
                  style={{
                    display: 'block',
                    width: size,
                    minWidth: size,
                    maxWidth: 'none',
                    height: size,
                    flexShrink: 0,
                  }}
                />
              </span>
            )}
          </span>
        );
      })}
      {showValue && (
        <span
          aria-hidden="true"
          style={{
            marginLeft: 4,
            fontVariantNumeric: 'tabular-nums',
            lineHeight: 1,
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          {safe.toFixed(1)}
        </span>
      )}
    </span>
  );
};

export default HeartRating;
