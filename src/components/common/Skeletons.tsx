export function CardSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="skeleton h-4 w-1/2" />
      <div className="skeleton mt-3 h-8 w-1/3" />
      <div className="skeleton mt-4 h-2 w-full" />
      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="skeleton h-10" />
        <div className="skeleton h-10" />
        <div className="skeleton h-10" />
      </div>
    </div>
  );
}

export function KpiSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="skeleton h-3 w-1/3" />
      <div className="skeleton mt-3 h-8 w-1/2" />
    </div>
  );
}