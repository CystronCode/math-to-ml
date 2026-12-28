export default function Loading() {
  return (
    <div className="space-y-5 py-4" aria-busy="true" aria-label="Loading view">
      <div className="flex items-center justify-between">
        <div className="h-7 w-48 rounded-lg bg-[var(--surface-subtle)] skeleton-shimmer" />
        <div className="h-8 w-44 rounded-lg bg-[var(--surface-subtle)] skeleton-shimmer" />
      </div>
      <div className="h-36 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] skeleton-shimmer" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-44 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] skeleton-shimmer" />
        <div className="h-44 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] skeleton-shimmer" />
        <div className="h-44 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] skeleton-shimmer" />
      </div>
    </div>
  );
}
