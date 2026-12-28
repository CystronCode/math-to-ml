export default function Loading() {
  return (
    <div className="space-y-4 py-4" aria-busy="true" aria-label="Loading view">
      <div className="h-8 w-64 rounded-lg bg-[var(--surface-subtle)] skeleton-shimmer" />
      <div className="h-12 w-full rounded-lg bg-[var(--surface-subtle)] skeleton-shimmer" />
      <div className="h-[520px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] skeleton-shimmer" />
    </div>
  );
}
