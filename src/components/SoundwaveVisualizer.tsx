import React from 'react';

export type SoundwaveMode = 'idle' | 'listening' | 'speaking' | 'paused';

interface SoundwaveVisualizerProps {
  mode: SoundwaveMode;
  levels?: number[];
  barCount?: number;
  size?: 'xs' | 'sm' | 'md';
  label?: string;
}

const DEFAULT_IDLE_PATTERN = [0.22, 0.32, 0.25, 0.4, 0.28, 0.36, 0.24, 0.38, 0.26, 0.34, 0.22, 0.3];

export const SoundwaveVisualizer: React.FC<SoundwaveVisualizerProps> = ({
  mode,
  levels,
  barCount = 12,
  size = 'md',
  label,
}) => {
  const heightClass =
    size === 'xs' ? 'h-3.5' : size === 'sm' ? 'h-4' : 'h-6';
  const barWidthClass =
    size === 'xs' ? 'w-[2px]' : size === 'sm' ? 'w-[2.5px]' : 'w-[3px]';
  const gapClass = size === 'xs' ? 'gap-[2px]' : 'gap-[3px]';

  const bars = Array.from({ length: barCount }, (_, idx) => {
    if (mode === 'idle') {
      return DEFAULT_IDLE_PATTERN[idx % DEFAULT_IDLE_PATTERN.length] * 0.45;
    }
    if (mode === 'paused') {
      return 0.18;
    }
    const raw =
      levels && levels.length > 0
        ? levels[idx % levels.length]
        : DEFAULT_IDLE_PATTERN[idx % DEFAULT_IDLE_PATTERN.length];
    return Math.min(1, Math.max(0.14, raw));
  });

  const barColorClass =
    mode === 'listening'
      ? 'bg-[#E11D48]'
      : mode === 'speaking'
      ? 'bg-rose-400'
      : mode === 'paused'
      ? 'bg-zinc-500'
      : 'bg-zinc-600';

  return (
    <div
      className={`inline-flex items-center ${gapClass} ${heightClass} shrink-0`}
      role="img"
      aria-label={
        label ||
        (mode === 'listening'
          ? 'Microphone input soundwave active'
          : mode === 'speaking'
          ? 'Voice narration soundwave active'
          : mode === 'paused'
          ? 'Voice narration paused'
          : 'Audio soundwave ready')
      }
    >
      {bars.map((amplitude, idx) => (
        <span
          key={idx}
          style={{
            transform: `scaleY(${amplitude.toFixed(3)})`,
            opacity: mode === 'idle' ? 0.55 : 0.65 + amplitude * 0.35,
          }}
          className={`${barWidthClass} h-full origin-center rounded-full transition-transform duration-100 ease-out ${barColorClass}`}
        />
      ))}
    </div>
  );
};
