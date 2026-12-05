interface ProgressBarProps {
  value: number;
  max: number;
  label?: string;
}

export function ProgressBar({ value, max, label }: ProgressBarProps) {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  return (
    <div
      className="w-full h-4 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-label={label ?? 'Progress'}
    >
      <div
        className="relative h-full bg-duo-green rounded-full transition-all duration-300 ease-out"
        style={{ width: `${pct}%` }}
      >
        {pct > 8 && (
          <div className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/30" />
        )}
      </div>
    </div>
  );
}
