export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`bg-surface-sunken rounded-lg animate-pulse ${className}`} />
}

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="bg-surface border border-border rounded-2xl p-4">
            <Skeleton className="w-8 h-8 rounded-lg mb-3" />
            <Skeleton className="h-3 w-16 mb-2" />
            <Skeleton className="h-7 w-20" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[1.3fr_1fr] gap-4">
        <div className="bg-surface border border-border rounded-2xl p-5">
          <Skeleton className="h-4 w-32 mb-4" />
          <Skeleton className="h-[190px] w-full" />
        </div>
        <div className="bg-surface border border-border rounded-2xl p-5">
          <Skeleton className="h-4 w-32 mb-4" />
          <Skeleton className="h-[220px] w-full" />
        </div>
      </div>
    </div>
  )
}
