export function ProgressBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const safeMax = Math.max(1, max);
  const percent = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));
  return <div className="progress-wrap" aria-label={label || `${value} of ${max}`}>
    <div className="progress-meta"><span>{label}</span><strong>{value}/{max}</strong></div>
    <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
  </div>;
}
