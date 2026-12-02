import React, { useState, useEffect, useRef } from 'react';
import { X, Sparkles, Award } from 'lucide-react';
import { PlanOption } from '../types/index.js';

interface SpinWheelModalProps {
  isOpen: boolean;
  onClose: () => void;
  options: PlanOption[];
  onSelectWinner: (optionId: string) => void;
}

const COLORS = [
  '#f97316', '#3b82f6', '#10b981', '#8b5cf6',
  '#ec4899', '#eab308', '#06b6d4', '#f43f5e'
];

export const SpinWheelModal: React.FC<SpinWheelModalProps> = ({
  isOpen,
  onClose,
  options,
  onSelectWinner
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<PlanOption | null>(null);
  const currentRotationRef = useRef<number>(0);

  const eligible = options.slice(0, 8);

  useEffect(() => {
    if (!isOpen || eligible.length === 0) return;
    drawWheel(currentRotationRef.current);
  }, [isOpen, eligible.length]);

  const drawWheel = (angleRad: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(centerX, centerY) - 15;
    const count = eligible.length;
    const sliceAngle = (2 * Math.PI) / count;

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < count; i++) {
      const start = angleRad + i * sliceAngle;
      const end = start + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, start, end);
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Draw label
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(start + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 4;
      const text = eligible[i].restaurant?.name || `Option ${i + 1}`;
      const truncated = text.length > 14 ? text.substring(0, 12) + '...' : text;
      ctx.fillText(truncated, radius - 15, 4);
      ctx.restore();
    }

    // Outer ring
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();

    // Center hub
    ctx.beginPath();
    ctx.arc(centerX, centerY, 24, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f97316';
    ctx.stroke();

    // Center indicator star
    ctx.fillStyle = '#f97316';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', centerX, centerY + 5);

    // Pointer at top (pointing downward into wheel)
    ctx.beginPath();
    ctx.moveTo(centerX - 12, centerY - radius - 8);
    ctx.lineTo(centerX + 12, centerY - radius - 8);
    ctx.lineTo(centerX, centerY - radius + 12);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  const handleSpin = () => {
    if (spinning || eligible.length < 2) return;
    setSpinning(true);
    setWinner(null);

    const fullSpins = 4 + Math.random() * 4; // 4 to 8 rotations
    const randomOffset = Math.random() * (2 * Math.PI);
    const targetAngle = currentRotationRef.current + fullSpins * 2 * Math.PI + randomOffset;
    const startAngle = currentRotationRef.current;
    const duration = 4000;
    const startTime = performance.now();

    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutCubic(progress);
      const currentAngle = startAngle + (targetAngle - startAngle) * eased;

      currentRotationRef.current = currentAngle;
      drawWheel(currentAngle);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        setSpinning(false);
        // Calculate winner option: pointer is at top (angle = -Math.PI / 2 or 3*Math.PI / 2)
        const count = eligible.length;
        const sliceAngle = (2 * Math.PI) / count;
        // Pointer angle relative to current wheel rotation
        const normalizedAngle = (3 * Math.PI / 2 - (currentAngle % (2 * Math.PI)) + 4 * Math.PI) % (2 * Math.PI);
        const winningIndex = Math.floor(normalizedAngle / sliceAngle) % count;
        const chosen = eligible[winningIndex];
        setWinner(chosen);
      }
    };

    requestAnimationFrame(animate);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-white dark:bg-[var(--surface)] rounded-3xl p-6 shadow-2xl border border-stone-200 dark:border-[var(--border)] text-stone-900 dark:text-fg flex flex-col items-center">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-stone-100 dark:hover:bg-[var(--surface-hover)] transition"
        >
          <X className="w-5 h-5 text-[var(--fg-subtle)]" />
        </button>

        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-5 h-5 text-amber-500" />
          <h3 className="text-xl font-bold tracking-tight">Spin the Wheel</h3>
        </div>
        <p className="text-xs text-[var(--fg-subtle)] dark:text-[var(--fg-subtle)] mb-4 text-center">
          Break dining ties fairly with a random group spin!
        </p>

        <div className="relative flex items-center justify-center mb-4">
          <canvas
            ref={canvasRef}
            width={320}
            height={320}
            className="rounded-full shadow-lg"
          />
        </div>

        {winner ? (
          <div className="w-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-4 text-center mb-4 animate-scale-in">
            <div className="flex items-center justify-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold mb-1">
              <Award className="w-5 h-5" />
              <span>We Have a Winner!</span>
            </div>
            <p className="text-lg font-extrabold text-stone-900 dark:text-fg">
              {winner.restaurant?.name || 'Selected Restaurant'}
            </p>
            <p className="text-xs text-[var(--fg-subtle)] dark:text-[var(--fg-subtle)] mt-1">
              {winner.restaurant?.address || 'Bangalore'}
            </p>
            <button
              onClick={() => onSelectWinner(winner.optionId)}
              className="mt-3 w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl text-sm transition shadow-md"
            >
              Lock in this Spot
            </button>
          </div>
        ) : (
          <button
            onClick={handleSpin}
            disabled={spinning || eligible.length < 2}
            className={`w-full py-3 px-6 rounded-2xl font-bold text-white text-base shadow-lg transition flex items-center justify-center gap-2 ${
              spinning || eligible.length < 2
                ? 'bg-stone-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-95'
            }`}
          >
            <Sparkles className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
            {spinning ? 'Spinning the Wheel...' : 'Spin the Wheel!'}
          </button>
        )}
      </div>
    </div>
  );
};
