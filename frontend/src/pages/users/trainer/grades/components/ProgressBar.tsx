/** A decorative bar. The counts it shows are always written next to it. */
export default function ProgressBar({ done, total, className = '' }: { done: number; total: number; className?: string }) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  return (
    <span aria-hidden="true" className={`block h-1.5 w-full overflow-hidden bg-slate-100 ${className}`}>
      <span
        className={`block h-full transition-all ${percent === 100 ? 'bg-green-600' : 'bg-blue-900'}`}
        style={{ width: `${percent}%` }}
      />
    </span>
  )
}
